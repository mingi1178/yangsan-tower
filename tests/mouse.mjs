import assert from 'node:assert/strict'
import { launch, open } from './browser.mjs'

const browser = await launch()
try {
  const { page, errors } = await open(browser, 1440, 900, false, { reducedMotion: 'reduce' })
  const pose = (grab = false) =>
    page.evaluate((grab) => {
      const { c, explorer: e } = ys
      if (grab) window.dragSpot = c.findPivot(620, 380)?.clone()
      const p = (window.dragSpot ?? c.state.center).clone().project(c.active)
      return {
        center: c.state.center.toArray(),
        yaw: c.state.yaw,
        pitch: c.state.pitch,
        width: c.state.width,
        location: c.active.position.toArray(),
        facing: c.active.quaternion.toArray(),
        projected: [((p.x + 1) * innerWidth) / 2, ((1 - p.y) * innerHeight) / 2],
        drag: e.drag,
      }
    }, grab)
  const drag = async (button, dx, dy, steps = 6) => {
    await page.mouse.move(620, 380)
    await page.mouse.down({ button })
    await page.mouse.move(620 + dx, 380 + dy, { steps })
    await page.mouse.up({ button })
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  }
  await page.evaluate(() => {
    window.defaults = []
    for (const name of ['pointerdown', 'contextmenu', 'auxclick'])
      document.addEventListener(name, (ev) => {
        if (ev.button === 1 || ev.button === 2) window.defaults.push([ev.type, ev.defaultPrevented])
      })
  })
  for (const button of ['right', 'middle']) {
    for (const id of ['all', 'plan', 'tower']) {
      await page.click('[data-place="' + id + '"]')
      const a = await pose(true)
      await drag(button, 102, -66)
      const b = await pose()
      assert.ok(
        Math.abs(b.projected[0] - a.projected[0] - 102) < 0.01 &&
          Math.abs(b.projected[1] - a.projected[1] + 66) < 0.01,
        JSON.stringify([a, b]),
      )
      assert.deepEqual([b.yaw, b.pitch, b.width, b.drag], [a.yaw, a.pitch, a.width, false])
      await page.mouse.move(620, 380)
      await page.mouse.click(620, 380, { button })
      assert.deepEqual(await pose(), b)
    }
    for (const id of ['drone', 'walk']) {
      await page.evaluate((id) => ys.explorer.enter(id), id)
      await page.waitForFunction(() => ys.c.active === ys.c.perspective)
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)))
      const a = await pose()
      await drag(button, 0, 120)
      const b = await pose()
      assert.ok(Math.hypot(...b.location.map((v, i) => v - a.location[i])) > 0.31)
      assert.deepEqual(b.facing, a.facing)
      await page.keyboard.press('Escape')
    }
  }
  // A mouse turns the drone towards the drag (right and up here); walking still drags the scenery.
  for (const [id, way] of [
    ['drone', 1],
    ['walk', -1],
  ]) {
    await page.evaluate((id) => ys.explorer.enter(id), id)
    await page.waitForFunction(() => ys.c.active === ys.c.perspective)
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(r)))
    const look = () => page.evaluate(() => [ys.explorer.rotation, ys.explorer.tilt])
    const [r0, t0] = await look()
    await drag('left', 80, -40)
    const [r1, t1] = await look()
    assert.ok(way * (r1 - r0) > 0.2 && way * (t1 - t0) > 0.1, JSON.stringify({ id, r0, r1, t0, t1 }))
    await page.keyboard.press('Escape')
  }
  const intercepted = await page.evaluate(() => window.defaults)
  assert.ok(
    intercepted.length > 10 && intercepted.every(([, blocked]) => blocked),
    JSON.stringify(intercepted),
  )
  for (const id of ['all', 'tower', 'river', 'station', 'ic', 'plan']) {
    await page.click('[data-place="' + id + '"]')
    for (const dx of [60, -60]) {
      const pt = await page.evaluate(() => {
        const { center, yaw, width } = ys.c.state
        const near = center.clone()
        near.x += Math.sin(yaw) * width * 0.12
        near.z -= Math.cos(yaw) * width * 0.12
        return near.toArray()
      })
      const projected = () =>
        page.evaluate(
          (pt) => (ys.c.state.center.clone().fromArray(pt).project(ys.c.active).x * innerWidth) / 2,
          pt,
        )
      const before = await projected()
      await drag('left', dx, 0)
      const delta = (await projected()) - before
      assert.ok(dx * delta > 0, JSON.stringify({ id, dx, delta }))
    }
  }
  const a = await pose()
  await drag('left', 48, 30)
  const b = await pose()
  assert.notEqual(b.yaw, a.yaw)
  assert.deepEqual(b.center, a.center)
  await page.mouse.wheel(0, -120)
  await page.waitForFunction((w) => ys.c.state.width < w, b.width)
  await page.click('#info')
  await page.check('#flip-orbit')
  await page.check('#flip-pan')
  await page.keyboard.press('Escape')
  const first = await pose(true)
  await drag('middle', 60, 24)
  const second = await pose()
  assert.ok(Math.abs(second.projected[0] - first.projected[0] + 60) < 0.01)
  assert.ok(Math.abs(second.projected[1] - first.projected[1] - 24) < 0.01)
  await drag('left', 60, 0)
  assert.ok((await pose()).yaw < second.yaw)
  await page.reload()
  await page.waitForSelector('body[data-ready="true"]')
  assert.ok((await page.isChecked('#flip-orbit')) && (await page.isChecked('#flip-pan')))
  assert.deepEqual(errors, [])
  console.log(
    'Mouse drag moved the point by (+102, −66) px in 6 perspective and plan-view tests. Both orbit directions passed in all six presets. Free flight, walking, defaults, orbit and zoom passed.',
  )
} finally {
  await browser.close()
}
