import { launch, open, shot } from './browser.mjs'
import assert from 'node:assert/strict'
const b = await launch()
const ready = (p) => p.waitForFunction(() => !ys.c.tween && !ys.explorer.switching)
const feet = (p) => p.evaluate(() => ys.explorer.walker.feet.toArray())
async function journey(touch) {
  const { page: p, errors } = await open(b, touch ? 390 : 1440, touch ? 844 : 900, touch)
  const hit = async (s) => (touch ? p.tap(s) : p.click(s))
  const place = async (id) => {
    await hit('[data-place=' + id + ']')
    await ready(p)
  }
  const mode = async (id) => {
    await p.waitForFunction((id) => ys.explorer.mode === id, id)
    await ready(p)
  }
  const prefix = touch ? 'm-exp-' : 'exp-'
  const save = async (s) => {
    await p.waitForTimeout(280)
    await shot(p, s, prefix)
  }
  const wait = async (t) => p.waitForTimeout(t)
  try {
    await place('tower')
    await hit('#more')
    await mode('walk')
    await save('entry')
    const original = await feet(p)
    if (touch) {
      const client = await p.context().newCDPSession(p)
      const { x, y, width, height } = await p.locator('#joystick').boundingBox()
      const stick = { x: x + width / 2, y: y + height / 2 }
      const tap = (type, touchPoints) => client.send('Input.dispatchTouchEvent', { type, touchPoints })
      await tap('touchStart', [stick])
      await tap('touchMove', [{ ...stick, y: stick.y - 38 }])
      await wait(436)
      await tap('touchEnd', [])
    } else {
      await p.keyboard.down('KeyW')
      await wait(420)
      await p.evaluate(() => window.dispatchEvent(new Event('blur')))
      const stop = await feet(p)
      await wait(166)
      assert.deepEqual(stop, await feet(p))
      await p.keyboard.up('KeyW')
    }
    assert.ok(Math.hypot(...(await feet(p)).map((v, i) => v - original[i])) > 0.2)
    const block = await p.evaluate(() => {
      const e = ys.explorer
      for (let i = 0; i < 120; i++) e.move(1, 0, 0, 0.1)
      return ys.world.plant.entry.worldToLocal(e.walker.feet.clone()).toArray()
    })
    assert.ok(block[2] > 21.55 && block[2] < 21.86, JSON.stringify(block))
    await hit('#back')
    await place('river')
    await hit('#action')
    await mode('walk')
    await save('river')
    const clamp = await p.evaluate(() => {
      const { walker: a } = ys.explorer
      for (let i = 0; i < 130; i++) a.move(0, -1, 0.1, a.heading)
      const { x, y, z } = a.feet,
        p = a.on.path,
        s = p.project(x, z)
      const q = p.at(s)
      return { distance: Math.hypot(x - q[0], z - q[2]), limit: a.on.limit, dy: y - q[1] }
    })
    assert.ok(
      Math.abs(clamp.distance - clamp.limit) < 0.09 && Math.abs(clamp.dy) < 0.018,
      JSON.stringify(clamp),
    )
    await hit('#back')
    await hit('#more')
    await mode('walk')
    await save('bridge')
    assert.ok(await p.evaluate(() => ys.explorer.walker.footbridge))
    await p.evaluate(() => {
      const e = ys.explorer
      for (let i = 0; i < 145; i++) e.move(0, -1, 0, 0.1)
    })
    const margin = await p.evaluate(() => {
      const a = ys.explorer.walker,
        p = a.on.path,
        { x, z } = a.feet,
        q = p.at(p.project(x, z))
      return Math.hypot(x - q[0], z - q[2])
    })
    assert.ok(margin > 1.73 && margin < 1.94, margin)
    await hit('#back')
    await place('ic')
    await save('ic')
    await hit('#more')
    assert.ok((await p.locator('#ride-list button').count()) >= 3)
    await save('vehicles')
    await hit('#ride-list button:first-child')
    await mode('drive')
    await hit('#play')
    const sample = () =>
      p.evaluate(() => {
        const e = ys.explorer
        return [e.tracking, e.car?.d, ys.c.perspective.fov, ys.world.sim.elapsed]
      })
    const pose = await sample()
    assert.ok(pose[0].startsWith('car-'))
    await hit('#play-state')
    assert.equal(2, await p.evaluate(() => ys.world.sim.rate))
    await wait(200)
    assert.deepEqual(pose, await sample())
    await save('drive')
    await hit('#play-state')
    assert.equal(0.5, await p.evaluate(() => ys.world.sim.rate))
    await hit('#play')
    await wait(230)
    assert.ok((await sample())[3] > pose[3])
    await hit('#play')
    await p.evaluate(() => {
      const v = ys.explorer.car
      v.d = v.total - 2
    })
    await mode('diorama')
    assert.equal(await p.evaluate(() => ys.c.preset), 'ic')
    assert.match(await p.locator('#notice').innerText(), /구간/)
    await place('all')
    assert.deepEqual(errors, [])
    console.log('walk and drive', touch ? 'touch' : 'mouse', clamp, margin)
  } finally {
    await p.close()
  }
}
try {
  await journey(false)
  await journey(true)
} finally {
  await b.close()
}
