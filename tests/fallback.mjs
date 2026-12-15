import { launch, url } from './browser.mjs'
import assert from 'node:assert/strict'
import { posterBox, POSTERS } from '../src/ui/poster.ts'
const b = await launch()
const hold = async (page) => {
  let release
  const gate = new Promise((r) => {
    release = r
  })
  await page.route('**/scene/manifest.json', async (r) => {
    await gate
    await r.continue()
  })
  return release
}
// The start picture is visible and sits where posterBox puts it (within 1 px).
const assertPlaced = async (page, what) => {
  await page.waitForSelector('#fallback img[data-shown]')
  await page.waitForTimeout(300)
  const r = await page.evaluate(() => {
    const img = document.querySelector('#fallback img')
    const b = img.getBoundingClientRect()
    return {
      src: img.currentSrc,
      visible: !img.hidden && getComputedStyle(img).opacity === '1',
      box: [b.left, b.top, b.width, b.height],
      w: innerWidth,
      h: innerHeight,
    }
  })
  assert.ok(r.visible, what + ': picture not visible')
  const g = POSTERS.find((p) => r.src.endsWith('/' + p.file))
  assert.ok(g, `${what}: no poster geometry for ${r.src}`)
  const e = posterBox(g, r.w, r.h)
  for (const [i, v] of [e.left, e.top, e.width, e.height].entries())
    assert.ok(Math.abs(r.box[i] - v) <= 1, `${what}: box[${i}] ${r.box[i]} vs ${v}`)
}
// Records what is on top of the page centre when the fade begins.
const watchFade = (page) =>
  page.addInitScript(() => {
    new MutationObserver(() => {
      const s = document.querySelector('#fallback')
      if (s?.hasAttribute('data-fading') && !window.__fade)
        window.__fade = document.elementFromPoint(innerWidth / 2, innerHeight / 2)?.id || 'none'
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-fading'] })
  })
try {
  const page = await b.newPage({ viewport: { width: 390, height: 844 } })
  const loading = await b.newPage({ viewport: { width: 1140, height: 726 } })
  const posters = []
  loading.on('request', (r) => {
    const m = r.url().match(/\/(overview[\w-]*\.webp)$/)
    if (m) posters.push(m[1])
  })
  const warned = []
  loading.on('console', (m) => {
    if (m.text().startsWith('start picture:')) warned.push(m.text())
  })
  await watchFade(loading)
  const release = await hold(loading)
  await loading.goto(url, { waitUntil: 'domcontentloaded' })
  await loading.waitForSelector('#fallback img[data-shown]')
  const shown = await loading.evaluate(() => {
    const img = document.querySelector('#fallback img')
    return { ok: img.complete && img.naturalWidth > 0, src: img.currentSrc }
  })
  assert.ok(shown.ok)
  assert.ok(shown.src.endsWith('/overview.webp'), shown.src)
  await assertPlaced(loading, 'loading')
  assert.equal(await loading.isVisible('#fallback article'), false)
  assert.equal(await loading.isVisible('#spinner'), true)
  await loading.screenshot({ path: 'work/shots/startup.png' })
  release()
  await loading.waitForSelector('body[data-ready="true"]')
  await loading.waitForSelector('#fallback[hidden]', { state: 'attached', timeout: 1500 })
  assert.equal(await loading.evaluate(() => window.__fade), 'view', 'canvas under the fade')
  assert.deepEqual(posters, ['overview.webp'])
  assert.equal(await loading.isVisible('#spinner'), false)
  // Rotating after the picture is gone must not fetch the other picture.
  await loading.setViewportSize({ width: 400, height: 900 })
  await loading.waitForTimeout(500)
  assert.deepEqual(posters, ['overview.webp'], 'rotation fetched another picture')
  // Losing the context after the picture is gone brings it back in place.
  await loading.setViewportSize({ width: 1140, height: 726 })
  await loading.waitForTimeout(500)
  // Chrome fires `load` again when pin() sets <source>.media; do the same here.
  await loading.evaluate(() => document.querySelector('#fallback img').dispatchEvent(new Event('load')))
  await loading.evaluate(() =>
    window.ys.renderer.getContext().getExtension('WEBGL_lose_context').loseContext(),
  )
  await loading.waitForSelector('body[data-failed]', { timeout: 20000 })
  await assertPlaced(loading, 'lost after start')
  assert.deepEqual(warned, [], 'warnings during a normal start')
  await loading.close()

  // A poster that cannot load leaves just the spinner, as before.
  const missing = await b.newPage({ viewport: { width: 1140, height: 726 } })
  await missing.route('**/scene/overview*.webp', (r) => r.fulfill({ status: 404 }))
  const free = await hold(missing)
  await missing.goto(url, { waitUntil: 'domcontentloaded' })
  await missing.waitForSelector('#fallback img[hidden]', { state: 'attached' })
  assert.equal(await missing.isVisible('#spinner'), true)
  assert.equal(await missing.isVisible('#fallback img'), false)
  free()
  await missing.waitForSelector('body[data-ready="true"]')
  await missing.waitForSelector('#fallback[hidden]', { state: 'attached', timeout: 1500 })
  await missing.close()

  // Losing the context during the fade cancels it and shows the error.
  const lost = await b.newPage({ viewport: { width: 1140, height: 726 } })
  await lost.addInitScript(() => {
    new MutationObserver(() => {
      if (!document.querySelector('#fallback')?.hasAttribute('data-fading') || window.__lost) return
      window.__lost = true
      window.__ext = window.ys.renderer.getContext().getExtension('WEBGL_lose_context')
      window.__ext.loseContext()
    }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-fading'] })
  })
  const go = await hold(lost)
  await lost.goto(url, { waitUntil: 'domcontentloaded' })
  await lost.waitForSelector('#fallback img[data-shown]')
  go()
  await lost.waitForSelector('body[data-failed]', { timeout: 20000 })
  await lost.waitForTimeout(600)
  const state = await lost.evaluate(() => {
    const s = document.querySelector('#fallback')
    return {
      hidden: s.hidden,
      fading: s.hasAttribute('data-fading'),
      article: getComputedStyle(s.querySelector('article')).display,
      opacity: getComputedStyle(s.querySelector('img')).opacity,
    }
  })
  assert.deepEqual(state, { hidden: false, fading: false, article: 'block', opacity: '1' })
  await assertPlaced(lost, 'context lost')
  await lost.evaluate(() => window.__ext.restoreContext())
  await lost.waitForSelector('body[data-ready="true"]', { timeout: 20000 })
  await lost.waitForSelector('#fallback[hidden]', { state: 'attached', timeout: 1000 })
  await lost.close()

  await page.addInitScript(() => {
    if (sessionStorage.getItem('interrupted') === 'yes') return
    const old = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : old.call(this, type, ...args)
    }
    sessionStorage.setItem('interrupted', 'yes')
  })
  const phone = []
  page.on('request', (r) => {
    const m = r.url().match(/\/(overview[\w-]*\.webp)$/)
    if (m) phone.push(m[1])
  })
  await page.goto(url)
  await page.waitForSelector('#retry')
  await page.waitForFunction(() => document.querySelector('#fallback img').naturalWidth > 0)
  assert.equal(await page.isVisible('#retry'), true)
  assert.equal(await page.isVisible('#fallback article'), true)
  await assertPlaced(page, 'WebGL 2 off')
  assert.ok(
    await page.evaluate(() =>
      document.querySelector('#fallback img').currentSrc.endsWith('/overview-portrait.webp'),
    ),
  )
  assert.deepEqual(phone, ['overview-portrait.webp'])
  await page.click('#info')
  assert.ok((await page.locator('#guide a').count()) >= 5)
  await page.keyboard.press('Escape')
  await page.click('#retry')
  await page.waitForSelector('body[data-ready]')
  await page.route('**/scene/overview.glb', (r) => r.fulfill({ status: 404 }))
  await page.reload()
  await page.waitForSelector('#retry')
  await page.unroute('**/scene/overview.glb')
  await page.click('#retry')
  await page.waitForSelector('body[data-ready]')
  console.log(
    'start picture, poster 404, context loss in the fade, WebGL 2 off, GLB 404, guide & reload passed',
  )
} finally {
  await b.close()
}
