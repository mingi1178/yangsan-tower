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
          clock: ys.day.minute,
          scene: ys.world.landmark.night.value,
          choices: document.querySelectorAll('[data-lights], #tower-lights').length,
          overflow: el.scrollWidth - el.clientWidth,
          scroll: el.scrollHeight - el.clientHeight,
        }
      })
    const before = await state()
    // There is one night look. The panel offers no tower colour choice.
    assert.equal(before.choices, 0)
    assert.equal(before.scene, 0)
    assert.ok(before.overflow < 2 && before.scroll < 2)
    await hit('[data-hour="21"]')
    await p.waitForFunction(() => ys.world.landmark.night.value === 1)
    const night = await state()
    assert.equal(night.clock, 1260)
    assert.equal(night.scene, 1)
    assert.equal(night.choices, 0)
    assert.ok(night.overflow < 2 && night.scroll < 2)
    const widths = await p.evaluate(() => [
      document.querySelector('#hours').getBoundingClientRect().width,
      document.querySelector('#hours-list').getBoundingClientRect().width,
    ])
    assert.ok(widths[1] > widths[0] * 0.9)
    const x = await p.locator('#sky-close').boundingBox()
    const heading = await p.locator('#sky-title').boundingBox()
    assert.ok(
      x.x > heading.x + 105 && Math.abs(x.y + x.height * 0.5 - heading.y - heading.height * 0.5) < 6,
    )
    await shot(p, 'lighting-' + width)
    await p.keyboard.press('Escape')
    await shot(p, 'tower-night-' + width)
    await hit('#climate')
    await hit('[data-hour="15"]')
    await p.waitForFunction(() => ys.world.landmark.night.value === 0)
    console.log(width, night)
    assert.deepEqual(errors, [])
    await p.close()
  }
} finally {
  await b.close()
}
