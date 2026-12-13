import { launch, open, shot } from './browser.mjs'
import assert from 'node:assert/strict'

const b = await launch()
const { page: p, errors } = await open(b, 1440, 900, false, { reducedMotion: 'reduce' })
try {
  await p.addStyleTag({ content: '.hud,header{display:none!important}' })
  await p.evaluate(async () => {
    const { world: w, c } = ys
    w.sim.paused = true
    c.cancel()
    await w.beyond.prepare()
    w.beyond.toggle(true)
    w.terrain.base.visible = false
  })
  // First two values are seconds of dwell left. -1 puts the car on the viaduct.
  const shots = {
    cab: [-1, 0, 0, [18, 2.42, 3.9], [7, 1.939, 0], 30],
    rear: [0, -1, 1, [-18, 2.42, 3.9], [-7, 1.939, 0], 30, 5],
    side: [-1, 0, 0, [23, 6.4, 11], [-1, 2, 0], 31],
    dark: [0, -1, 1, [22, 4.8, 6], [3, 2, 0], 27],
    apart: [6, 0, null, [5.1, 2.711, 8.819], [7, 2.277, 3.644], 52],
    shut: [0.4, 0, null, [5.1, 2.711, 8.819], [7, 2.277, 3.644], 52],
    west: [0, 6, null, [2, 2.72, -7.875], [9, 2.61, -4.02], 60],
    inside: [6, 0, null, [10.783, 2.61, 1.657], [11, 2.39, 7], 59],
    roof: [6, 6, null, [66.6, 3.521, -0.417], [50, 2.424, 0], 32],
  }
  for (const [name, args] of Object.entries(shots)) {
    if (process.argv.length > 2 && !process.argv.slice(2).includes(name)) continue
    const metrics = await p.evaluate(
      ([name, [a, d, index, eye, to, fov, car = 0]]) => {
        const { day, world: w, c } = ys
        const station = w.station.station
        const measurements = w.trains.map(({ run, update, group }, i) => {
          const dwell = i ? d : a
          run.current = run.previous = run.stop - (dwell === -1 ? 314 : 0)
          run.speed = dwell === -1 ? 14 : 0
          run.dwell = Math.max(0, dwell)
          update(1)
          group.updateMatrixWorld(true)
          const gaps = (mesh, half) => {
            const m = mesh.instanceMatrix.array
            const gaps = []
            for (let k = 0; k < mesh.count; k += 2) gaps.push(m[16 * k + 28] - m[16 * k + 12] - half)
            return gaps
          }
          const gate = gaps(station.getObjectByName('platform-doors-' + (i ? -1 : 1)), 0.87)
          const doors = group.children.flatMap((o) => gaps(o.getObjectByName('metro-doors'), 0.764))
          return { doors, gate, dwell }
        })
        c.active = c.perspective
        const cam = c.active
        const origin = index === null ? station : w.trains[index].group.children[car]
        const spot = (v) => origin.localToWorld(cam.position.clone().fromArray(v))
        cam.clearViewOffset()
        cam.fov = fov
        cam.near = 0.055
        cam.position.copy(spot(eye))
        cam.lookAt(spot(to))
        cam.updateProjectionMatrix()
        cam.updateMatrixWorld()
        w.beyond.sky.dome.position.copy(cam.position)
        day.minute = 60 * (name === 'dark' || name === 'roof' || name === 'west' ? 21 : 14)
        day.invalidate()
        day.update(0)
        return measurements
      },
      [name, args],
    )
    for (const { doors, gate, dwell } of metrics) {
      assert.equal(doors.length, 24)
      assert.equal(gate.length, 24)
      assert.ok(doors.every((g) => Math.abs(g - (dwell === 6 ? 1.528 : 0)) < 0.0001))
      assert.ok(gate.every((g) => Math.abs(g - (dwell === 6 ? 1.74 : 0)) < 0.0001))
    }
    await p.waitForTimeout(175)
    await shot(p, 'metro-' + name, process.env.PREFIX || '')
  }
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
