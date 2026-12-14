import { launch, open, shot } from './browser.mjs'
import assert from 'node:assert/strict'
import site from '../data/overrides/tower.json' with { type: 'json' }
const b = await launch()
try {
  for (const touch of [false, true]) {
    const { page: p, errors } = await open(b, touch ? 390 : 1440, touch ? 844 : 900, touch, {
      reducedMotion: 'reduce',
    })
    const prefix = touch ? 'm-high-' : 'high-'
    await p.evaluate(() => ys.explorer.enter('drone'))
    for (const h of [500, 1400, 2800, 5000]) {
      const result = await p.evaluate(
        ([h, x, z]) => {
          const { explorer: e, c } = ys
          for (let i = 0; i < 400 && e.drone.altitude < h - 0.001; i++) {
            e.move(0, 0, 1, 0.04, true)
          }
          e.tick(0)
          const cam = c.perspective
          const points = [
            [-1000, 0, -1000],
            [-1000, 0, 1000],
            [1000, 0, -1000],
            [1000, 0, 1000],
          ]
          const corners = points.map((pt) => cam.position.clone().fromArray(pt).project(cam))
          const tower = cam.position.clone().set(x, 67.4, z).project(cam)
          return [
            e.drone.altitude,
            Math.max(...corners.map((p) => Math.max(Math.abs(p.x), Math.abs(p.y)))),
            Math.hypot(tower.x, tower.y),
          ]
        },
        [h, site.x, site.z],
      )
      console.log(prefix, h, result)
      assert.ok(result[2] < 0.00001 && result[0] >= h - 0.01 && result[0] < 5000.01)
      if (h === 5000) assert.ok(result[1] < 1)
      await shot(p, String(h), prefix)
    }
    const test = await p.evaluate(() => {
      const { c, explorer: e } = ys
      e.orbit(30, 116)
      e.tick(0)
      const q = c.perspective.quaternion.clone()
      for (let i = 0; i < 15; i++) e.move(0, 0, -1, 0.1, true)
      e.tick(0)
      return [q.angleTo(c.perspective.quaternion), e.drone.altitude]
    })
    assert.ok(test[0] < 1e-6 && test[1] < 4900)
    await p.click('#align')
    await p.keyboard.press('Escape')
    assert.equal(await p.evaluate(() => ys.explorer.mode), 'diorama')
    assert.deepEqual(errors, [])
    await p.close()
  }
} finally {
  await b.close()
}
