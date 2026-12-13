import { launch, open, shot } from './browser.mjs'
import assert from 'node:assert/strict'
const b = await launch()
try {
  const { page, errors } = await open(b, 1152, 864, false, { reducedMotion: 'reduce' })
  await page.addStyleTag({ content: '.hud,header{display:none!important}' })
  const result = await page.evaluate(async () => {
    const { c, world: w } = ys
    await w.beyond.prepare()
    w.beyond.toggle(true)
    w.terrain.base.visible = false
    const camera = c.perspective
    c.cancel()
    c.active = camera
    camera.fov = 68
    camera.near = 0.16
    camera.updateProjectionMatrix()
    let entry = w.plant.entry
    entry.updateWorldMatrix(true, true)
    const local = (x, y, z) => entry.localToWorld(camera.position.clone().set(x, y, z))
    const foot = local(0, 1.79, 11)
    const curb = local(0, 1.79, 65)
    const bearing = (Math.atan2(curb.x - foot.x, foot.z - curb.z) * 180) / Math.PI
    const road = c.data.city.roads.find((r) => r.id === 471335246)
    const delta = road.points.map((p) => entry.worldToLocal(camera.position.clone().fromArray(p)))
    const lateral = Math.min(...delta.map((p) => p.x))
    const forward = Math.max(...delta.map((p) => p.z))
    camera.position.copy(local(2, 1.92, 31.2))
    camera.lookAt(local(0, 9.57, 10.3))
    w.beyond.sky.dome.position.copy(camera.position)
    camera.updateMatrixWorld()
    return { bearing, lateral, forward, foot: foot.toArray() }
  })
  console.log(result)
  assert.ok(
    Math.abs(result.bearing - 52.3) < 1 &&
      result.lateral > 10 &&
      result.lateral < 13 &&
      result.forward > 57,
  )
  await shot(page, 'lobby')
  await page.evaluate(() => {
    const { c, world: w } = ys,
      p = c.perspective,
      loc = (u, y, v) => w.plant.entry.localToWorld(p.position.clone().set(u, y, v))
    p.position.copy(loc(15.3, 1.8, 51.7))
    p.lookAt(loc(8, 7, 4))
    p.updateMatrixWorld()
  })
  await shot(page, 'from-parking')
  await page.setViewportSize({ width: 944, height: 626 })
  await page.evaluate(() => {
    const { c, world: w } = ys,
      p = c.perspective,
      loc = (u, y, v) => w.plant.entry.localToWorld(p.position.clone().set(u, y, v))
    w.sun.position.set(2240, 2110, 174)
    w.beyond.sky.u.sunDirection.value.copy(w.sun.position).normalize()
    Object.assign(w.sun.shadow.camera, { left: -112, right: 112, top: 112, bottom: -112 })
    w.sun.shadow.normalBias = 0.027
    w.sun.shadow.bias = -0.000007
    w.sun.shadow.camera.updateProjectionMatrix()
    ys.renderer.shadowMap.needsUpdate = true
    p.fov = 54.1
    p.updateProjectionMatrix()
    p.position.copy(loc(0.12, 1.833, 28.17654))
    p.lookAt(loc(0.12, 4.184, 10))
    p.updateMatrixWorld()
  })
  await shot(page, 'court-day')
  for (const [name, width, height, pos, aim, fov] of [
    ['court-autumn', 966, 725, [0.41, 1.57, 28.87], [0.47, 4.63, 10.5], 52],
    ['court-pair', 960, 720, [-0.32, 1.939, 25.23], [0.074, 3.17, 11.076], 55],
    ['court-bikes', 1050, 700, [-5.47, 1.68, 28.31], [1.04, 3.09, 11.026], 64],
    ['court-side', 1024, 687, [5.28, 1.55, 24.68], [-2.34, 2.917, 14.26], 67],
    ['court-door', 1056, 696, [1.12, 1.863, 17.85], [0.76, 3.88, 10.21], 59],
  ]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(
      ({ pos, aim, fov }) => {
        const { c, world: w } = ys,
          p = c.perspective,
          loc = (pt) => w.plant.entry.localToWorld(p.position.clone().fromArray(pt))
        p.fov = fov
        p.updateProjectionMatrix()
        p.position.copy(loc(pos))
        p.lookAt(loc(aim))
        p.updateMatrixWorld()
        w.beyond.sky.dome.position.copy(p.position)
      },
      { pos, aim, fov },
    )
    await shot(page, name)
  }
  await page.setViewportSize({ width: 512, height: 548 })
  await page.evaluate(() => {
    const { c, world: w } = ys,
      p = c.perspective,
      loc = (u, y, v) => w.plant.entry.localToWorld(p.position.clone().set(u, y, v))
    p.fov = 57
    p.updateProjectionMatrix()
    p.position.copy(loc(-0.1, 1.72, 31.03))
    p.lookAt(loc(0, 6.77, 10))
    p.updateMatrixWorld()
    w.beyond.sky.u.darkness.value = 1
    w.beyond.sky.u.skyTop.value.setHex(0x132d60)
    w.beyond.sky.u.haze.value.setHex(0x4d6fa3)
    w.beyond.sky.u.sunColor.value.setHex(0x7184a8)
    w.sun.color.setHex(0xb6c3fc)
    w.plant.lobby.downlight.intensity = 89
    w.sun.intensity = 0.55
    w.sky.intensity = 0.59
    w.sky.color.setHex(0xa1c0f5)
    w.landmark.night.value = 1
    w.plant.lobby.glow.emissiveIntensity = 4
    w.plant.lobby.panes.emissiveIntensity = 2.98
    w.plant.lobby.under.emissiveIntensity = 0.89
    w.plant.sign.emissiveIntensity = 1.15
  })
  await shot(page, 'court-dusk')
  assert.equal(errors.length, 0)
} finally {
  await b.close()
}
