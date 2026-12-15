import { launch, open } from './browser.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'

// Independent clearances for the rendered plaza, including the flared
// approaches. A route-level gap check alone would miss a diverging bumper.
const browser = await launch()
try {
  const { page, errors } = await open(browser, 1240, 780, false, { reducedMotion: 'reduce' })
  const report = await page.evaluate(() => {
    const { world: w, explorer: e } = ys
    const obstacles = w.obstacles
    const Vehicle = w.traffic.active[0].constructor
    const Chase = e.chase.constructor
    const start = e.chase.eye.clone(),
      end = start.clone()
    const failures = {},
      used = new Set()
    let samples = 0,
      runs = 0,
      clearance = Infinity,
      overhead = Infinity,
      misses = 0
    for (const id of ['toll-in', 'toll-out']) {
      const lane = w.traffic.lanes.get(id)
      const plaza = lane.plaza
      for (const kind of [0, 1, 2, 3]) {
        const count = kind > 1 ? 1 : plaza.open[id === 'toll-in' ? 0 : 1].length
        for (let serial = 1; serial <= count; serial++) {
          const car = new Vehicle(serial, lane, kind, 0, 1, () => 0.1)
          const camera = new Chase(obstacles)
          const { width, height } = car.model
          let snap = true,
            seen = false
          runs++
          for (let d = 0; d < lane.length; d += 0.26) {
            car.d = car.previous = d
            const p = car.at(d)
            const u = plaza.along(p),
              v = plaza.across(p)
            if (u < -110 || u > 108 || Math.abs(v) > 30) continue
            const [dx, dy, dz] = car.direction(d)
            const [x, y, z] = p
            if (Math.abs(u) < 0.25) {
              used.add(Math.round(v * 2))
              seen = true
            }
            samples++
            if (!camera.update(car, car.follow(1), 0, 0, 1, snap, 1 / 30)) misses++
            snap = false
            for (const side of [-0.5, 0, 0.5]) {
              const sx = x - dz * side * width,
                sz = z + dx * side * width
              for (const h of [0.43, height]) {
                start.set(sx - dx * car.half, y + h - dy * car.half, sz - dz * car.half)
                end.set(sx + dx * car.half, y + h + dy * car.half, sz + dz * car.half)
                if (obstacles.sweep(start, end, 0.04) < 1) {
                  const name = [id, serial, kind, obstacles.last].join('/')
                  failures[name] ??= [Math.round(u), Math.round(u), 0]
                  failures[name][1] = Math.round(u)
                  failures[name][2]++
                }
              }
            }
            // Booths and guards stand out from the middle of the kerbs. Both
            // outer kerbs are narrow.
            for (const [i, [middle, from, to]] of plaza.gate.islands.entries())
              if (u > from && u < to)
                clearance = Math.min(
                  clearance,
                  Math.abs(v - middle) -
                    (i % 8 === 0 ? 0.3 : Math.abs(u) < 15 ? 1.07 : 0.81) -
                    width / 2,
                )
            if (Math.abs(u) < 14.88) overhead = Math.min(overhead, 5.3 + plaza.level - y - height)
          }
          if (!seen) throw new Error('No passage: ' + id)
        }
      }
    }
    return {
      runs,
      samples,
      channels: used.size,
      clearance: +clearance.toFixed(3),
      overhead: +overhead.toFixed(3),
      misses,
      failures,
    }
  })
  console.log(JSON.stringify(report))
  if (process.env.REPORT) await fs.writeFile(process.env.REPORT, JSON.stringify(report, null, 2) + '\n')
  assert.deepEqual(errors, [])
  assert.deepEqual(report.failures, {})
  assert.equal(report.misses, 0)
  // One of the eight lanes is closed.
  assert.equal(report.channels, 7)
  assert.ok(report.clearance > 0.45 && report.overhead > 2)
} finally {
  await browser.close()
}
