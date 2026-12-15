import assert from 'node:assert/strict'
import { launch, open, shot } from './browser.mjs'

const b = await launch()
try {
  const { page: p, errors } = await open(b, 1440, 900, false, { reducedMotion: 'reduce' })
  const before = process.env.BEFORE === '1'
  const prefix = before ? 'old-near-' : 'near-'
  for (const target of ['court', 'crown', 'car', 'tank', 'flue', 'square', 'occluded']) {
    const orig = await p.evaluate((target) => {
      const { c, world: w } = ys
      c.go('tower', true)
      const a = c.state
      a.width = 630
      let pt = a.center.clone()
      if (target === 'court') pt = w.plant.entry.localToWorld(pt.set(-0.25, 1.3, 20.8))
      else if (target === 'tank') pt.set(-133.46, 19, 117.43)
      else if (target === 'square') pt.set(-152.1, 58, 174.6)
      else if (target === 'flue' || target === 'occluded') pt.set(-112.59, 58, 154.1)
      else if (target === 'car') {
        // Follow the centre of the drawn vehicle's box, which the picker
        // grabs. The traffic decides which car this is.
        const v = w.traffic.choices()[0].car
        const at = v.at(v.sample(w.sim.alpha))
        const m = c.active.matrixWorld.clone()
        let best = Infinity
        for (const mesh of w.fleet.group.children) {
          if (!mesh.isInstancedMesh) continue
          if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox()
          for (let i = 0; i < mesh.count; i++) {
            mesh.getMatrixAt(i, m)
            const d = Math.hypot(m.elements[12] - at[0], m.elements[14] - at[2])
            if (d >= best) continue
            best = d
            mesh.geometry.boundingBox.getCenter(pt).applyMatrix4(m).applyMatrix4(mesh.matrixWorld)
          }
        }
      } else pt.copy(w.landmark.group.position).setY(116)
      a.center.set(pt.x, target === 'crown' ? 0 : 116, pt.z)
      a.pitch = ((target === 'car' ? 50 : target === 'court' ? 25 : 22) * Math.PI) / 180
      a.yaw = ((target === 'court' ? 52.3 : target === 'flue' ? 198 : 245) * Math.PI) / 180
      c.apply()
      const q = pt.clone().project(c.active)
      const incidence = pt.clone().sub(c.active.position)
      c.grab(((q.x + 1) * c.w) / 2, ((1 - q.y) * c.h) / 2)
      c.pan((-q.x * c.w) / 2, (q.y * c.h) / 2)
      c.release()
      c.zoom((target === 'crown' ? 58 : target === 'court' ? 43 : 38) / a.width)
      // At bearing 245° the new rectangular stack hides the round one.
      // Keep the original ray and check that its foreground target stays still.
      if (target === 'occluded') {
        const dx = Math.sin(a.yaw),
          dz = -Math.cos(a.yaw)
        const u = (-152.1 - pt.x) * dx + (174.6 - pt.z) * dz
        pt.x += dx * u
        pt.z += dz * u
        pt.y -= (u * incidence.y) / Math.hypot(incidence.x, incidence.z)
      }
      window.trackPoint = pt
      return [a.center.distanceTo(pt), pt.toArray()]
    }, target)
    await p.waitForTimeout(245)
    await shot(p, target + '-start', prefix)
    const read = () =>
      p.evaluate(() => {
        const { c } = ys
        const spot = window.trackPoint.clone().project(c.active)
        return [
          c.state.center.distanceTo(window.trackPoint),
          Math.hypot((spot.x * c.w) / 2, (spot.y * c.h) / 2),
          c.state.yaw,
          c.state.width,
        ]
      })
    const first = await read()
    await p.mouse.move(534, 442)
    await p.mouse.down()
    await p.mouse.move(594, 442, { steps: 10 })
    await p.mouse.up()
    const after = await read()
    await shot(p, target + '-orbit', prefix)
    console.log(
      target,
      JSON.stringify({ orig, first, after, deg: ((after[2] - first[2]) * 180) / Math.PI }),
    )
    if (!before) {
      // The nominal heart landmark differs a few cm from the
      // bounding-box centre used to grab its depth.
      assert.ok(first[1] < (target === 'court' ? 0.15 : 0.02))
      assert.ok(after[1] < 2)
      assert.ok(after[2] > first[2] && after[2] - first[2] < 0.25)
      assert.equal(after[3], first[3])
    }
  }
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
