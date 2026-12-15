import { launch, open } from './browser.mjs'
import assert from 'node:assert/strict'
const b = await launch()
try {
  const { page, errors } = await open(b)
  for (const [w, h] of [
    [1440, 900],
    [390, 844],
    [844, 390],
    [360, 740],
    [320, 568],
    [568, 320],
    [1280, 540],
    [1920, 1080],
    [2560, 1080],
  ]) {
    await page.setViewportSize({ width: w, height: h })
    await page.waitForFunction(([w, h]) => ys.c.w === w && ys.c.h === h, [w, h])
    const check = await page.evaluate(() => {
      const { c, data, world } = ys
      const section = world.terrain.base.getObjectByName('cutaway').geometry
      section.computeBoundingBox()
      const underside = section.boundingBox.min.y
      const xyz = (x, y, z) => c.state.center.clone().set(x, y, z)
      const screen = (pt, cam) => {
        const p = pt.clone().project(cam)
        return [((1 + p.x) * c.w) / 2, ((1 - p.y) * c.h) / 2]
      }
      const nav = document.querySelector('nav').getBoundingClientRect()
      const edge = {}
      for (const id of ['all', 'plan']) {
        c.go(id, true)
        const points = []
        for (const x of [-1002, 1002])
          for (const z of [-1002, 1002]) {
            for (const y of [underside, data.height(x, z)]) points.push(screen(xyz(x, y, z), c.active))
          }
        edge[id] = Math.min(...points.flatMap(([x, y]) => [x, y, c.w - x, nav.y - y]))
      }
      const north = screen(xyz(0, 0, -900), c.ortho)[1] < screen(xyz(0, 0, 900), c.ortho)[1]
      c.go('tower', true)
      c.state.width = (120 * c.w) / c.h
      c.apply()
      const distance = c.matchPerspective()
      const samples = []
      for (const dx of [-12, 0, 12])
        for (const dy of [-15, 0, 15]) {
          const pt = xyz(dx, dy, 0).applyQuaternion(c.ortho.quaternion).add(c.state.center)
          const [x, y] = screen(pt, c.active),
            [u, v] = screen(pt, c.perspective)
          samples.push(Math.hypot(x - u, y - v))
        }
      const hits = [c.ortho, c.perspective].map((camera) => {
        c.active = camera
        const hit = c.pick(c.w * 0.5, c.h * 0.5, [data.tower])
        return hit?.object.name || ''
      })
      c.active = c.ortho
      c.go('all', true)
      return { edge, north, distance, projectionError: Math.max(...samples), hits }
    })
    console.log(w, h, check)
    assert.ok(check.north && check.edge.all > 0 && check.edge.plan > 0)
    assert.ok(Math.abs(check.distance - 103.923) < 0.01 && check.projectionError < 0.001)
    assert.ok(check.hits[0] && check.hits[0] === check.hits[1])
  }
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
