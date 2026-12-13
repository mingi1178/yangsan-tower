import { launch, open, shot } from './browser.mjs'
import assert from 'node:assert/strict'

// Two views calibrated against independent photographs using the tower, the
// rim of the gallery, and both tank centres. Focal lengths are in image pixels.
const sites = {
  riverside: [1200, 1200, -396.99, 3.02, 157.66, 1.35168, 0.19525, 2136.58],
  levee: [1390, 832, -242, 3, 137, 0.919, -0.003, 982],
  aerial: [1200, 1010, 67.85, 189.87, -296.69, -2.88248, -0.20655, 1498.25],
  works: [1440, 950, -274, 106, 24, 1.94, -0.39, 1210],
  flue: [1280, 900, -207, 38, 121, 1.65, -0.06, 1090],
  cladding: [1280, 900, 85, 38, 123, -0.935, -0.156, 1170],
}
const b = await launch()
try {
  const { page: p, errors } = await open(b, 1200, 1200, false, { reducedMotion: 'reduce' })
  await p.addStyleTag({ content: '.hud,header{display:none!important}' })
  await p.evaluate(async () => {
    const { world: w, c } = ys
    c.cancel()
    await w.beyond.prepare()
    w.beyond.toggle(true)
    w.terrain.base.visible = false
  })
  const list = process.argv.slice(2)
  for (const name of list.length ? list : Object.keys(sites)) {
    const [width, height, ...args] = sites[name]
    await p.setViewportSize({ width, height })
    await p.waitForFunction(([w, h]) => ys.c.w === w && ys.c.h === h, [width, height])
    await p.evaluate(
      ([x, y, z, yaw, tilt, f, h, hour]) => {
        const { day, world: w, c } = ys
        c.active = c.perspective
        const cam = c.active
        cam.fov = (2 * Math.atan(h / (2 * f)) * 180) / Math.PI
        cam.near = 0.15
        cam.position.set(x, y, z)
        cam.rotation.set(tilt, -yaw, 0, 'YXZ')
        cam.updateProjectionMatrix()
        cam.updateMatrixWorld()
        w.beyond.sky.dome.position.copy(cam.position)
        day.minute = hour * 60
        day.invalidate()
        day.update(0)
      },
      [...args, height, Number(process.env.HOUR || 14)],
    )
    await p.waitForTimeout(230)
    await shot(p, name, process.env.PREFIX || '')
  }
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
