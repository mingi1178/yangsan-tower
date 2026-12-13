import { launch, open } from './browser.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
const b = await launch()
try {
  const { page, errors } = await open(b, 1280, 780, false, { reducedMotion: 'reduce' })
  const report = await page.evaluate(() => {
    const { world: w, explorer: e } = ys
    const ob = w.obstacles
    const report = {
      samples: 0,
      lanes: w.traffic.lanes.size,
      fps: [30, 60],
      blocked: {},
      penetrations: [],
      turned: [],
      fails: [],
      minWidth: 100,
      orbits: 0,
    }
    const Chase = e.chase.constructor
    const Vehicle = w.traffic.active[0].constructor
    const pos = e.chase.eye.clone(),
      anchor = pos.clone(),
      front = pos.clone(),
      last = pos.clone()
    for (const lane of w.traffic.lanes.values()) {
      const turning = ['turn-w', 'turn-n'].includes(lane.id)
      const make = (kind) => new Vehicle(1, lane, kind, 0, 1, () => 0.1)
      for (const fps of report.fps)
        for (const kind of [0, 3]) {
          const car = make(kind),
            camera = new Chase(ob)
          const step = lane.source.speedMps / fps
          let snap = true,
            active = true,
            stable = true
          const check = (a = 0, tilt = 0, zoom = 1) => {
            const f = car.follow(1)
            anchor.fromArray(f.position).y += car.model.height + 0.19
            pos.copy(camera.eye)
            const ok = camera.update(car, f, a, tilt, zoom, snap, 1 / fps)
            report.samples++
            if (!ok) {
              ob.sweep(anchor, camera.eye, 0.25)
              const k = lane.id + '/' + (ob.last || 'short')
              const prev = report.blocked[k]
              report.blocked[k] = [
                prev?.[0] ?? Math.round(car.d),
                Math.round(car.d),
                1 + (prev?.[2] || 0),
              ]
              if (active && report.fails.length < 30)
                report.fails.push([lane.id, kind, fps, Math.round(car.d), a, ob.last])
              active = false
              snap = true
              return
            }
            active = true
            if (
              ob.sweep(snap ? camera.eye : pos, camera.eye, 0.25) < 1 &&
              report.penetrations.length < 12
            ) {
              report.penetrations.push([lane.id, fps, Math.round(car.d), ob.last])
            }
            if (!a)
              report.minWidth = Math.min(report.minWidth, camera.eye.distanceTo(anchor) - car.half)
            front.set(0, 0, -1).applyQuaternion(camera.rotation)
            if (!snap && stable && last.dot(front) < -0.1) report.turned.push([lane.id, fps, car.d])
            last.copy(front)
            snap = false
          }
          for (let d = turning ? 1 : 2; d < lane.length - 1; d += step) {
            car.previous = car.d = d
            const [x, , z] = car.at(d)
            if (Math.max(Math.abs(x), Math.abs(z)) > 975) continue
            check()
          }
          if (['exit-w', 'rivera', 'ne1', 'sapa'].includes(lane.id) && !kind) {
            car.d = car.previous = { 'exit-w': 635, rivera: 1340, ne1: 622, sapa: 1138.3 }[lane.id]
            snap = true
            car.speed = 0
            for (let i = 0; i < fps * 2; i++) check()
            stable = false
            for (let i = 0; i < fps * 6; i++) {
              const q = (Math.PI * 2 * i) / (fps * 6)
              check(q, 0.37 * Math.sin(q), 1 + 0.25 * Math.cos(q))
              report.orbits++
            }
          }
        }
    }
    return report
  })
  console.log(JSON.stringify(report, null, 0).slice(0, 2800))
  if (process.env.REPORT) await fs.writeFile(process.env.REPORT, JSON.stringify(report, null, 2) + '\n')
  assert.deepEqual(errors, [])
  assert.deepEqual(report.penetrations, [])
  assert.deepEqual(report.turned, [])
  assert.deepEqual(report.fails, [])
} finally {
  await b.close()
}
