import { launch, open, shot } from './browser.mjs'
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'

const b = await launch()
const report = {}
const pause = (p) =>
  p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
try {
  for (const touch of [false, true]) {
    const { page: p, errors } = await open(b, touch ? 390 : 1440, touch ? 844 : 900, touch, {
      reducedMotion: 'reduce',
    })
    const tap = (s) => (touch ? p.tap(s) : p.click(s))
    const prefix = (process.env.PREFIX || '') + (touch ? 'mobile-' : '')
    await tap('[data-place="river"]')
    await pause(p)
    await shot(p, 'cycle-choices', prefix)
    if (!touch) {
      report.ground = await p.evaluate(() => {
        // The creek path crosses a paved square that belongs to the levee.
        const { world: w, c } = ys,
          lanes = ['cycleways', 'levee-works'].map((name) => w.scene.getObjectByName(name))
        const ways = new Set(w.crowd.riders.map((b) => b.way))
        const start = c.active.position.clone(),
          down = start.clone().set(0, -1, 0)
        const gaps = [],
          byRoute = {}
        let worst,
          missed = 0,
          max = 0
        for (const way of ways) {
          let peak = 0
          for (let s = 0; s < way.length; s += 0.382) {
            const a = way.sample(s)
            for (const sign of [-1, 1]) {
              const d = 0.518 * sign
              const x = a.x + d * a.dx,
                z = a.z + d * a.dz
              c.ray.set(start.set(x, a.y + 2, z), down)
              const hit = c.ray.intersectObjects(lanes)[0]
              if (!hit) {
                missed++
                continue
              }
              const gap = Math.abs(a.y - 0.009 + d * Math.sin(a.pitch) - hit.point.y)
              if (max < gap) {
                max = gap
                worst = [way.id, s, x, z]
              }
              peak = Math.max(peak, gap)
              gaps.push(gap)
            }
          }
          byRoute[way.id] = +peak.toFixed(4)
        }
        gaps.sort((a, b) => a - b)
        return {
          samples: gaps.length,
          missed,
          byRoute,
          worst,
          p99: +gaps[Math.floor(gaps.length * 0.99)].toFixed(4),
          max: +max.toFixed(4),
          walkers: w.crowd.walkers.length,
          riders: w.crowd.riders.length,
        }
      })
      console.log(report.ground)
    }
    const hit = await p.evaluate((touch) => {
      const { world: w, c, picker } = ys
      const hits = []
      for (const { walker, position, shown } of w.crowd.visible) {
        if (!shown || !walker.way.cycling) continue
        const q = position.clone()
        q.y += 1.0
        q.project(c.active)
        const x = Math.round((q.x + 1) * c.w * 0.5),
          y = Math.round((1 - q.y) * c.h * 0.5)
        const margin = Math.min(x, c.w - x, y - 95, c.h - y - 170)
        if (margin < 6 || document.elementFromPoint(x, y)?.id !== 'view') continue
        const h = picker.pick(x, y, touch)
        if (h?.id === walker.id && h?.label === '자전거') hits.push({ id: h.id, x, y, margin })
      }
      return hits.sort((a, b) => b.margin - a.margin)[0]
    }, touch)
    assert.ok(hit, 'no visible rider in river preset')
    if (!touch) {
      await p.mouse.move(hit.x, hit.y)
      await p.waitForFunction(
        () => document.querySelector('#follow-target span').textContent === '자전거 따라가기',
      )
      await shot(p, 'cycle-hover', prefix)
      await p.mouse.click(hit.x, hit.y)
    } else await p.touchscreen.tap(hit.x, hit.y)
    await p.waitForFunction((id) => ys.explorer.tracking === id, hit.id)
    await pause(p)
    assert.equal(await p.locator('#field-name').innerText(), '자전거 추적')
    await tap('#back')
    await tap('#ride-bike')
    await p.waitForFunction(() => ys.explorer.pedestrian?.way.id === 'cycle-east')
    await pause(p)
    await shot(p, 'cycle-follow', prefix)
    const a = await p.evaluate(() => ys.c.active.position.toArray())
    await tap('#play')
    await p.waitForTimeout(425)
    await tap('#play')
    const info = await p.evaluate(() => ({
      id: ys.explorer.tracking,
      pos: ys.c.active.position.toArray(),
      time: ys.world.sim.elapsed,
    }))
    assert.ok(info.time > 0.18)
    assert.notDeepEqual(a, info.pos)
    assert.ok(!(await p.isVisible('#keys')) && !(await p.isVisible('#joystick')))
    for (const [name, angle, dist, tilt, elapsed, hour] of [
      ['side', 1.47, 0.68, -0.185, 0.8, 15],
      ['bend', 0.67, 1.15, 0.14, 39, 16],
      ['underpass', -0.32, 1.01, 0.1, 43.3, 17],
      ['dusk', -0.65, 0.77, 0.01, 0, 19.43],
      ['night', 0.18, 1.34, 0.025, 10, 21.5],
    ]) {
      await p.evaluate(
        ([angle, dist, tilt, elapsed, hour]) => {
          const { world: w, explorer: e, day } = ys
          e.distance = dist
          e.rotation = angle
          e.tilt = tilt
          w.sim.elapsed = elapsed
          w.sim.remainder = 0
          day.minute = Math.round(hour * 60)
          day.invalidate()
          e.snap = true
          e.tick(0.016)
          day.update(0)
        },
        [angle, dist, tilt, elapsed, hour],
      )
      await p.waitForTimeout(175)
      await shot(p, 'cycle-' + name, prefix)
    }
    assert.equal(await p.evaluate(() => ys.explorer.tracking), info.id)
    await tap('#back')
    await pause(p)
    assert.deepEqual(await p.evaluate(() => [ys.explorer.mode, ys.c.preset]), ['diorama', 'river'])
    const sizes = touch
      ? [
          [320, 640],
          [360, 740],
          [844, 390],
        ]
      : [[1280, 720]]
    for (const [width, height] of sizes) {
      await p.setViewportSize({ width, height })
      await pause(p)
      const safe = await p.evaluate(() =>
        [...document.querySelectorAll('#actions button')].every((el) => {
          const r = el.getBoundingClientRect()
          return (
            r.left >= 0 &&
            r.right <= innerWidth &&
            r.height >= 42 &&
            el.contains(document.elementFromPoint(r.x + r.width * 0.5, r.y + r.height * 0.5))
          )
        }),
      )
      assert.ok(safe, 'river action clipped at ' + width)
    }
    assert.deepEqual(errors, [])
    report[touch ? 'touch' : 'mouse'] = { hit: hit.id, button: info.id, sizes }
    await p.close()
  }
  console.log(report)
  if (process.env.REPORT) await writeFile(process.env.REPORT, JSON.stringify(report, null, 2) + '\n')
  assert.equal(report.ground.missed, 0)
  // Pavings overlap where paths meet, and the square has a raised border.
  assert.ok(report.ground.max < 0.12 && report.ground.p99 < 0.02)
} finally {
  await b.close()
}
