import { launch, open, shot } from './browser.mjs'
import assert from 'node:assert/strict'
const b = await launch()
try {
  for (const [width, height] of [
    [320, 740],
    [390, 844],
    [844, 390],
    [1440, 900],
  ]) {
    const { page: p, errors } = await open(b, width, height, width < 900, { reducedMotion: 'reduce' })
    async function check(selector, text) {
      const el = p.locator(selector)
      await el.waitFor({ state: 'visible' })
      const box = await el.evaluate((e) => {
        const rect = e.getBoundingClientRect()
        return {
          s: e.textContent.trim(),
          overflow: e.scrollWidth - e.clientWidth,
          over: e.scrollHeight - e.clientHeight,
          left: rect.left,
          right: window.innerWidth - rect.right,
        }
      })
      assert.ok(box.s.includes(text), box.s)
      assert.ok(
        box.overflow < 2 && box.over < 2 && box.left >= 0 && box.right >= 0,
        JSON.stringify(box),
      )
      return box.s
    }
    await p.click('[data-place=station]')
    await p.waitForFunction(() => !ys.c.tween)
    await check('#action', '도시철도 따라가기')
    await p.click('#modes')
    const title = await check('[data-go=rail]', '도시철도 추적')
    await shot(p, 'metro-list-' + width)
    await p.click('[data-go=rail]')
    await p.waitForFunction(() => ys.explorer.mode === 'rail' && !ys.explorer.switching)
    const hud = await check('#field-name', '도시철도 2호선 추적')
    await shot(p, 'metro-label-' + width)
    await p.click('#back')
    await p.waitForFunction(() => !ys.explorer.switching)
    assert.deepEqual(errors, [])
    console.log(width, title, hud)
    await p.close()
  }
} finally {
  await b.close()
}
