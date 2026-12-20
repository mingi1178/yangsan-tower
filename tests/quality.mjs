import assert from 'node:assert/strict'
import { launch, open, shot } from './browser.mjs'

const browser = await launch()
try {
  const device = {
    deviceScaleFactor: 3,
    deviceMemory: 4,
    userAgent:
      'Mozilla/5.0 (Linux; Android 13; SM-A325N) AppleWebKit/537.36 SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36',
  }
  const { page, errors } = await open(browser, 390, 844, true, device)
  const slider = page.getByRole('slider', { name: '그래픽 품질' })
  const auto = page.locator('#quality-auto')
  const state = () =>
    page.evaluate(() => [
      document.querySelector('#quality').valueAsNumber,
      document.querySelector('#quality-auto').getAttribute('aria-pressed'),
      ys.renderer.domElement.width,
      ys.renderer.shadowMap.enabled,
    ])
  await page.tap('#climate')
  assert.deepEqual(await state(), [2, 'true', 271, false])
  await shot(page, 'quality-auto')
  await page.evaluate(() => {
    window.writes = 0
    new MutationObserver((records) => (window.writes += records.length)).observe(
      ys.renderer.domElement,
      {
        attributes: true,
        attributeFilter: ['width', 'height'],
      },
    )
  })
  const box = await slider.boundingBox()
  const session = await page.context().newCDPSession(page)
  const touch = (type, fraction) =>
    session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints:
        fraction === undefined
          ? []
          : [{ x: box.x + box.width * fraction, y: box.y + box.height / 2, id: 0 }],
    })
  await touch('touchStart', 0.25)
  for (const f of [0.7, 0.98, 0.6, 0.25, 0.01]) await touch('touchMove', f)
  await page.waitForFunction(() => document.querySelector('#quality').value === '1')
  assert.match(await slider.getAttribute('aria-valuetext'), /1단계/)
  assert.equal(await page.evaluate(() => window.writes), 0)
  await touch('touchEnd')
  await page.waitForFunction(() => ys.renderer.domElement.width === 214)
  assert.deepEqual(await state(), [1, 'false', 214, false])
  assert.equal(await page.evaluate(() => window.writes), 2)
  await page.waitForTimeout(200)
  assert(await page.isVisible('#quality-note'))
  await shot(page, 'quality-manual')
  await page.reload()
  await page.waitForSelector('body[data-ready]')
  await page.tap('#climate')
  assert.deepEqual(await state(), [1, 'false', 214, false])
  assert(await page.isHidden('#quality-note'))
  assert.equal(await page.evaluate(() => ys.data.soil.image.width), 625)
  for (const [i, width] of [271, 331, 384, 440].entries()) {
    await slider.press('ArrowRight')
    assert.deepEqual(await state(), [i + 2, 'false', width, false])
  }
  await auto.tap()
  assert.deepEqual(await state(), [2, 'true', 271, false])
  await page.reload()
  await page.waitForSelector('body[data-ready]')
  assert.deepEqual(await state(), [2, 'true', 271, false])
  assert.equal(await page.evaluate(() => ys.data.soil.image.width), 750)
  assert.deepEqual(errors, [])
  await page.close()

  // Keep the exact same model and vary only the reported memory.
  const regular = await open(browser, 390, 844, true, { ...device, deviceMemory: 8 })
  await regular.page.tap('#climate')
  assert.equal(await regular.page.inputValue('#quality'), '2')
  assert.equal(await regular.page.evaluate(() => ys.renderer.domElement.width), 384)
  await regular.page.locator('#quality').press('End')
  assert.equal(await regular.page.evaluate(() => ys.renderer.shadowMap.enabled), true)
  await shot(regular.page, 'quality-regular')
  assert.deepEqual(regular.errors, [])
  console.log('A32 slider touch, release, all five levels, persistence and auto reset passed')
} finally {
  await browser.close()
}
