import { launch, open, shot } from './browser.mjs'
import assert from 'node:assert/strict'
const b = await launch()
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [320, 568],
    [736, 339],
  ]) {
    const touch = width < 1000
    const { page: p, errors } = await open(b, width, height, touch, { reducedMotion: 'reduce' })
    const hit = (sel) => (touch ? p.tap(sel) : p.click(sel))
    await p.evaluate(() => ys.c.go('tower', true))
    await hit('#climate')
    const state = () =>
      p.evaluate(() => {
        const el = document.querySelector('#sky-panel')
        return {
          palette: ys.day.towerLights,
          mode: ys.world.landmark.amber.value,
          clock: ys.day.minute,
          scene: ys.world.landmark.night.value,
          options: Array.from(
            el.querySelectorAll('[data-lights][aria-pressed=true]'),
            (b) => b.dataset.lights,
          ),
          overflow: el.scrollWidth - el.clientWidth,
          scroll: el.scrollHeight - el.clientHeight,
        }
      })
    const before = await state()
    assert.equal(before.palette, 'amber')
    assert.equal(before.mode, 1)
    assert.deepEqual(before.options, ['amber'])
    assert.equal(before.scene, 0)
    assert.ok(before.overflow < 2 && before.scroll < 2)
    // The night shortcut must show orange without a prior palette click.
    await hit('[data-hour="21"]')
    await p.waitForFunction(() => ys.world.landmark.night.value === 1)
    const firstNight = await state()
    assert.deepEqual(firstNight.options, ['amber'])
    assert.equal(firstNight.palette, 'amber')
    assert.equal(firstNight.mode, 1)
    await p.keyboard.press('Escape')
    await shot(p, 'night-default-' + width)
    await hit('#climate')
    await hit('[data-hour="15"]')
    await hit('[data-lights=amber]')
    await p.waitForFunction(
      () => ys.world.landmark.amber.value === 1 && ys.world.landmark.night.value === 1,
    )
    const after = await state()
    assert.equal(after.clock, 1260)
    assert.equal(after.scene, 1)
    assert.deepEqual(after.options, ['amber'])
    const x = await p.locator('#sky-close').boundingBox()
    const heading = await p.locator('#sky-title').boundingBox()
    assert.ok(
      x.x > heading.x + 105 && Math.abs(x.y + x.height * 0.5 - heading.y - heading.height * 0.5) < 6,
    )
    await shot(p, 'lighting-' + width)
    await hit('[data-hour=evening]')
    const sunset = await state()
    await hit('[data-lights=cyan]')
    await p.waitForFunction(() => ys.world.landmark.amber.value === 0)
    const changed = await state()
    assert.equal(changed.clock, sunset.clock)
    assert.deepEqual(changed.options, ['cyan'])
    await hit('[data-hour="21"]')
    await p.keyboard.press('Escape')
    await shot(p, 'tower-cyan-' + width)
    assert.equal((await state()).mode, 0)
    await hit('#climate')
    await hit('[data-lights=amber]')
    await p.keyboard.press('Escape')
    await shot(p, 'tower-amber-' + width)
    await hit('#climate')
    await hit('[data-hour="15"]')
    await p.waitForFunction(() => ys.world.landmark.night.value === 0)
    assert.equal((await state()).palette, 'amber')
    console.log(width, after)
    assert.deepEqual(errors, [])
    await p.close()
  }
} finally {
  await b.close()
}
