import { launch, open, shot } from './browser.mjs'
import assert from 'node:assert/strict'
const b = await launch()
const ready = (page) => page.waitForFunction(() => !ys.c.tween && !ys.explorer.switching)
const pose = (page) => page.evaluate(() => ({ ...ys.c.state, center: ys.c.state.center.toArray() }))
async function flow(mobile) {
  const { page: p, errors } = await open(b, mobile ? 390 : 1440, mobile ? 844 : 900, mobile)
  const press = (s) => (mobile ? p.tap(s) : p.click(s))
  const place = async (id) => {
    await press('[data-place="' + id + '"]')
    await ready(p)
  }
  const prefix = mobile ? 'm-flow-' : 'flow-'
  const mode = async (id) => {
    await press('#action')
    await p.waitForFunction((id) => ys.explorer.mode === id, id)
    await ready(p)
    await p.waitForTimeout(340)
    await shot(p, id, prefix)
  }
  try {
    await place('all')
    await place('tower')
    await shot(p, 'tower', prefix)
    const first = await pose(p)
    await mode('deck')
    if (mobile) {
      await p.setViewportSize({ width: 844, height: 390 })
      await p.waitForFunction(() => ys.c.w === 844)
      await shot(p, 'landscape-deck', prefix)
      await p.setViewportSize({ width: 390, height: 844 })
      await p.waitForFunction(() => ys.c.w === 390)
    }
    await p.keyboard.down('ArrowLeft')
    await p.waitForTimeout(136)
    await p.keyboard.up('ArrowLeft')
    assert.equal(await p.evaluate(() => ys.c.active.position.y), 121.6)
    await press('#align')
    await press('#back')
    assert.deepEqual(await pose(p), first)
    await place('river')
    await place('station')
    await press('#zoom-in')
    if (!mobile) {
      await p.mouse.move(564, 370)
      await p.mouse.down()
      await p.mouse.move(672, 395, { steps: 4 })
      await p.mouse.up()
    }
    await p.waitForFunction(() => ys.c.pendingDepth < 0 && !ys.c.tween)
    const before = await pose(p),
      previousTime = await p.evaluate(() => ys.world.sim.elapsed)
    await mode('rail')
    await press('#play')
    const last = await p.evaluate(() => ys.world.train.run.current)
    await p.waitForTimeout(180)
    assert.equal(last, await p.evaluate(() => ys.world.train.run.current))
    await press('#play')
    if (mobile) await press('#back')
    else await p.keyboard.press('Escape')
    assert.deepEqual(await pose(p), before)
    assert.ok((await p.evaluate(() => ys.world.sim.elapsed)) > previousTime)
    await place('ic')
    await place('plan')
    await place('all')
    assert.equal(await p.evaluate(() => ys.explorer.mode), 'diorama')
    assert.deepEqual(errors, [])
    console.log('pass', mobile ? 'touch' : 'mouse')
  } finally {
    await p.close()
  }
}
async function abort() {
  const { page: p, errors } = await open(b, 1280, 780, false, { reducedMotion: 'reduce' })
  let resume
  const delay = new Promise((r) => {
    resume = r
  })
  await p.route('**/scene/ridge.bin.gz', async (r) => {
    await delay
    await r.continue()
  })
  await p.click('[data-place=station]')
  await p.click('#action')
  await p.waitForFunction(() => ys.explorer.pending === 'rail')
  await p.click('[data-place=tower]')
  resume()
  await p.waitForTimeout(620)
  assert.equal(await p.evaluate(() => ys.c.preset), 'tower')
  assert.equal(await p.evaluate(() => ys.explorer.mode), 'diorama')
  assert.equal(await p.evaluate(() => ys.world.sim.elapsed), 0)
  await p.click('[data-place=station]')
  await p.click('#action')
  await p.waitForFunction(() => ys.explorer.mode === 'rail')
  await p.evaluate(() => {
    ys.world.train.run.run++
  })
  await p.waitForFunction(() => ys.explorer.mode === 'diorama')
  assert.equal(await p.evaluate(() => ys.c.preset), 'station')
  assert.deepEqual(errors, [])
  await p.close()
  console.log('pass stale response, reduced motion and target exit')
}
try {
  await flow(false)
  await flow(true)
  await abort()
} finally {
  await b.close()
}
