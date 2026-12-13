import { launch, open, shot } from './browser.mjs'
import assert from 'node:assert/strict'

const b = await launch()
try {
  const { page: p, errors } = await open(b, 1440, 900, false, { reducedMotion: 'reduce' })
  await p.addStyleTag({ content: '.hud,header{display:none!important}' })
  const stop = Number(process.env.STOP || 4544)
  const state = await p.evaluate(
    async ([stop, delay, line]) => {
      const { world: w, c } = ys
      w.sim.paused = true
      c.cancel()
      await w.beyond.prepare()
      w.beyond.toggle(true)
      w.terrain.base.visible = false
      for (let i = 0; i < 13000; i++) {
        const v = w.traffic.active.find(
          (v) =>
            v.bus?.next?.id === stop &&
            (!line || v.bus.line === line) &&
            v.bus.door === 1 &&
            v.bus.previous === 1 &&
            v.bus.elapsed >= delay,
        )
        if (v) return [v.id, v.bus.label, v.bus.next.name, Math.round(i / 20)]
        w.sim.update(0.05)
        w.sim.elapsed += 0.05
      }
    },
    [stop, Number(process.env.DWELL || 2.63), process.env.LINE],
  )
  assert.ok(state)
  console.log(state)
  const views = {
    'bus-kerb': [10.6, 1.625, 5.401, 1, 1.5, 0.7, 865],
    'bus-tail': [-11.28, 2.27, 5.657, -0.39, 1.4, 1, 955],
    'bus-entry': [9.019, 1.614, -8.202, 1.443, 1.462, 0, 934],
    'bus-door': [5.463, 1.438, 3.327, 3.966, 1.332, 1.24, 1006],
    'bus-aisle': [1.49, 1.496, 3.282, -0.477, 1.263, 1.163, 954],
    'bus-side': [3.4, 1.679, -10.649, 0.13, 1.515, -0.239, 1328],
    'bus-top': [14.6, 17.5, -8.943, 0.1, 1.416, 1.43, 1300],
  }
  const list = process.argv.slice(2)
  for (const name of list.length ? list : Object.keys(views)) {
    await p.evaluate(
      ([id, view, hour]) => {
        const { world: w, c, day } = ys
        const bus = w.traffic.find(id)
        const [u, h, v, U, H, V, f] = view
        const [x, y, z] = bus.at(bus.d)
        const [a, , b] = bus.direction(bus.d)
        const at = (u, h, v) => [x + u * a - v * b, y + h, z + u * b + v * a]
        c.active = c.perspective
        const cam = c.active
        cam.fov = (360 / Math.PI) * Math.atan(450 / f)
        cam.near = 0.07
        cam.position.set(...at(u, h, v))
        cam.lookAt(...at(U, H, V))
        cam.updateProjectionMatrix()
        cam.updateMatrixWorld()
        w.beyond.sky.dome.position.copy(cam.position)
        day.minute = hour * 60
        day.invalidate()
        day.update(0)
      },
      [state[0], views[name], Number(process.env.HOUR || 14)],
    )
    await p.waitForTimeout(175)
    await shot(p, name, process.env.PREFIX || '')
  }
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
