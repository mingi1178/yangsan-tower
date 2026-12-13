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
    const lateral = Math.min(...delta.map((p) => Math.abs(p.x)))
    const forward = Math.max(...delta.map((p) => p.z))
    camera.position.copy(local(2, 1.92, 31.2))
    camera.lookAt(local(0, 9.57, 10.3))
    w.beyond.sky.dome.position.copy(camera.position)
    camera.updateMatrixWorld()
    return { bearing, lateral, forward, foot: foot.toArray() }
  })
  console.log(result)
  assert.ok(Math.abs(result.bearing - 52.3) < 1 && result.lateral < 1 && result.forward > 60)
  await shot(page, 'lobby')
  await page.evaluate(() => {
    const { c, world: w } = ys,
      p = c.perspective,
      loc = (u, y, v) => w.plant.entry.localToWorld(p.position.clone().set(u, y, v))
    p.position.copy(loc(-0.6, 1.8, 41.6))
    p.lookAt(loc(-2, 17, 7))
    p.updateMatrixWorld()
  })
  await shot(page, 'from-parking')
  assert.equal(errors.length, 0)
} finally {
  await b.close()
}
