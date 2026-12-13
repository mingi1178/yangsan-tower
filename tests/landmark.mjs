import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { launch, open, shot } from './browser.mjs'

const b = await launch()
try {
  const { page: p, errors } = await open(b, 1036, 1046, false, { reducedMotion: 'reduce' })
  await p.addStyleTag({ content: '.hud,header {display:none!important}' })
  await p.evaluate(() => {
    const { c } = ys
    c.go('tower', true)
    c.cancel()
    c.active = c.ortho
    c.state.width = 24.3
    c.state.center.copy(
      ys.world.plant.entry.localToWorld(c.state.center.clone().set(-10.72, 8.18, 18.72)),
    )
    c.state.yaw = 0.45
    c.state.pitch = 0.58
    c.apply()
  })
  await p.waitForTimeout(430)
  await shot(p, 'entry-corner', process.env.PREFIX || '')
  const report = await p.evaluate(() => {
    const { c, world: w } = ys
    w.scene.updateMatrixWorld(true)
    const ray = c.ray
    const vector = (x = 0, y = 0, z = 0) => c.active.position.clone().set(x, y, z)
    const plant = w.plant.group
    const tower = w.landmark.group
    const pt = (x, y, z) => plant.localToWorld(vector(x, y, z))
    const cast = (a, b, root) => {
      ray.set(a, b.clone().sub(a).normalize())
      return ray.intersectObjects([root], true).filter((q) => q.distance <= a.distanceTo(b) + 0.001)
    }
    const blocked = [],
      solids = []
    for (let i = 0; i < 9; i++)
      for (let j = 0; j < 9; j++) {
        const x = -23.33 + i * 1.08,
          z = -22.91 + j * 1.086
        const a = pt(x, 37, z),
          b = pt(x, 1.5, z)
        const hit = cast(a, b, plant)[0]
        if (hit) blocked.push([i, j, hit.object.name])
        if (w.obstacles.sweep(a, b, 0.06) < 1) solids.push(w.obstacles.last)
      }
    let openBay = 0,
      visibleShaft = 0
    for (const u of [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5])
      for (let y = 4; y < 31; y += 2) {
        const a = pt(u, y, -61),
          b = pt(u, y, 0)
        if (!cast(a, b, plant).length) openBay++
        if (cast(a, b, tower)[0]?.object.name === 'shaft') visibleShaft++
      }
    const local = (u, y, v) => w.plant.entry.localToWorld(vector(u, y, v))
    // Oblique view through the opening. Test both the lit shaft and
    // the patch of sky beyond the thin pier, filtering out vegetation.
    let skyThroughGate = 0,
      shaftThroughGate = 0,
      facadeSamples = 0
    const from = local(-18.55, 1.901, 33.22)
    for (let j = 0; j < 12; j++) {
      for (let i = 0; i < 32; i++) {
        const edge = local(-3.89 + i * 0.25, 8.6 + j * 1.57, 11.588)
        const to = from.clone().lerp(edge, 6)
        const wall = cast(from, to, plant)[0],
          cylinder = cast(from, to, tower)[0]
        if (!wall && !cylinder) skyThroughGate++
        if (cylinder?.object.name === 'shaft' && (!wall || wall.distance > cylinder.distance))
          shaftThroughGate++
        facadeSamples++
      }
    }
    let openRings = 0,
      metalRings = 0,
      prev,
      switches = 0
    for (let j = 0; j < 226; j++) {
      const r = 6.94 + j * 0.02,
        x = r * Math.cos(0.188),
        z = r * Math.sin(0.188)
      const air = !cast(
        vector(x, 131.2, z).add(tower.position),
        vector(x, 129.7, z).add(tower.position),
        tower,
      ).length
      if (air) openRings++
      else metalRings++
      if (j && air !== prev) switches++
      prev = air
    }
    return {
      blocked: blocked.length,
      solids: solids.length,
      openBay,
      visibleShaft,
      facadeSamples,
      skyThroughGate,
      shaftThroughGate,
      openRings,
      metalRings,
      switches,
    }
  })
  console.log(report)
  if (process.env.REPORT) await writeFile(process.env.REPORT, JSON.stringify(report, null, 2) + '\n')
  assert.equal(report.blocked, 0)
  assert.equal(report.solids, 0)
  assert.equal(report.openBay, 84)
  assert.equal(report.visibleShaft, 84)
  assert.ok(report.skyThroughGate > 0 && report.shaftThroughGate > 0)
  assert.ok(report.openRings > 70 && report.metalRings > 70 && report.switches >= 10)
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
