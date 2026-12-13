import { launch, open, shot } from './browser.mjs'
import assert from 'node:assert/strict'
const browser = await launch()
async function fly(touch) {
  const { page: p, errors } = await open(browser, touch ? 360 : 1440, touch ? 740 : 900, touch, {
    reducedMotion: touch ? 'reduce' : 'no-preference',
  })
  const hit = (s) => (touch ? p.tap(s) : p.click(s))
  const wait = (t) => p.waitForTimeout(t)
  const mode = async (id) =>
    p.waitForFunction((id) => ys.explorer.mode === id && !ys.explorer.switching, id)
  const prefix = touch ? 'mf-' : 'f-'
  const enter = async (id) => {
    await hit('#modes')
    await hit('[data-go=' + id + ']')
    await mode(['lobby', 'footbridge'].includes(id) ? 'walk' : id)
  }
  try {
    await hit('#modes')
    await shot(p, 'menu', prefix)
    await p.keyboard.press('Escape')
    assert.ok(await p.evaluate(() => document.activeElement.id === 'modes'))
    await hit('[data-place=tower]')
    await p.waitForFunction(() => !ys.c.tween)
    const pose = () =>
      p.evaluate(() => [
        ys.c.preset,
        ...ys.c.state.center.toArray(),
        ys.c.state.yaw,
        ys.c.state.pitch,
        ys.c.state.width,
      ])
    const before = await pose()
    await enter('drone')
    const position = () => p.evaluate(() => ys.explorer.drone.position.toArray())
    await wait(325)
    await shot(p, 'drone', prefix)
    const a = await position()
    if (touch) {
      const client = await p.context().newCDPSession(p)
      const { x, y, width, height } = await p.locator('#rise').boundingBox()
      await client.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: x + width / 2, y: y + height / 2 }],
      })
      await wait(220)
      await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      await p.setViewportSize({ width: 844, height: 390 })
      await shot(p, 'landscape', prefix)
      await p.setViewportSize({ width: 360, height: 740 })
    } else {
      await p.keyboard.down('KeyE')
      await wait(260)
      await p.keyboard.up('KeyE')
    }
    assert.ok((await position())[1] > a[1] + 0.25)
    const stable = await position()
    await wait(135)
    assert.deepEqual(stable, await position())
    const [passed, details] = await p.evaluate(() => {
      const e = ys.explorer,
        drone = e.drone
      const p = drone.position
      let hit = 0,
        min = 100,
        max = 0,
        samples = 0
      const v = p.clone()
      for (const [f, r, y, angle, n] of [
        [0, 0, -1, 0, 185],
        [0, 0, 1, 0, 370],
        [1, 1, 0, 0, 500],
        [0, -1, 0, 0, 400],
        [-1, 0, 0, 0, 400],
        [0, 1, 0, 0, 400],
      ]) {
        for (let i = 0; i < n; i++) {
          v.copy(p)
          drone.step(f, r, y, angle, 0.1, true)
          if (
            Math.max(Math.abs(p.x), Math.abs(p.z)) > 980 ||
            drone.altitude < 9.9999 ||
            drone.altitude > 5000.0001 ||
            ys.world.obstacles.sweep(v, p, 0.72) < 1
          )
            return [false, p.toArray()]
          samples++
          max = Math.max(max, drone.altitude)
          min = Math.min(min, drone.altitude)
        }
      }
      drone.place()
      for (let i = 0; i < 175; i++) {
        v.copy(p)
        drone.step(1, 0, 0, drone.heading, 0.08)
        if (drone.blocked) hit++
        if (ys.world.obstacles.sweep(v, p, 0.72) < 1) return [false, [...p.toArray(), i]]
      }
      return [hit > 0 && min < 10.01 && max >= 4999.99, { samples, min, max, hit }]
    })
    assert.ok(passed, JSON.stringify(details))
    await enter('lobby')
    assert.equal(await p.locator('#field-name').innerText(), '입구 광장')
    await enter('walk')
    assert.equal(await p.locator('#field-name').innerText(), '양산천 산책')
    await hit('#back')
    assert.deepEqual(before, await pose())
    await enter('tour')
    await wait(350)
    await shot(p, 'tour', prefix)
    if (touch) {
      assert.ok(!(await p.isVisible('#tour-play')))
      const sec = () => p.evaluate(() => ys.explorer.tour.seconds)
      const secA = await sec()
      await wait(145)
      assert.equal(await sec(), secA)
      for (const chapter of ['남양산역', '양산타워']) {
        await hit('#tour-skip')
        await p.waitForFunction((c) => ys.explorer.tour.name === c, chapter)
      }
      await hit('#tour-skip')
    } else {
      await hit('#tour-play')
      const state = () => p.evaluate(() => [ys.explorer.tour.seconds, ys.world.sim.elapsed])
      const current = await state()
      assert.ok(current[0] > 0.05)
      await wait(275)
      const after = await state()
      assert.equal(after[0], current[0])
      assert.ok(after[1] > current[1])
      await hit('#tour-play')
      await wait(110)
      assert.ok((await state())[0] > after[0])
      await p.mouse.move(453, 222)
      await p.mouse.down()
      await p.mouse.move(649, 263, { steps: 9 })
      await p.mouse.up()
    }
    await mode('diorama')
    assert.deepEqual(before, await pose())
    await enter('tour')
    if (touch) await hit('#back')
    else
      await p.evaluate(() => {
        ys.explorer.tour.seconds = 71.99
      })
    await mode('diorama')
    assert.deepEqual(before, await pose())
    await hit('#zoom-in')
    const end = await pose()
    assert.ok(Math.abs(end.at(-1) / before.at(-1) - 0.7) < 1e-5)
    assert.deepEqual(errors, [])
    console.log('flight', touch ? 'touch' : 'desktop', details)
  } finally {
    await p.close()
  }
}
try {
  await fly(false)
  await fly(true)
} finally {
  await browser.close()
}
