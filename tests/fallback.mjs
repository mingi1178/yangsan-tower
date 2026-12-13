import { launch, url } from './browser.mjs'
import assert from 'node:assert/strict'
const b = await launch()
try {
  const page = await b.newPage({ viewport: { width: 390, height: 844 } })
  await page.addInitScript(() => {
    if (sessionStorage.getItem('interrupted') === 'yes') return
    const old = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (type, ...args) {
      return type === 'webgl2' ? null : old.call(this, type, ...args)
    }
    sessionStorage.setItem('interrupted', 'yes')
  })
  await page.goto(url)
  await page.waitForSelector('#retry')
  await page.waitForFunction(() => document.querySelector('#fallback img').naturalWidth > 0)
  assert.equal(await page.isVisible('#retry'), true)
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
  console.log('WebGL 2 off, mandatory GLB 404, guide & reload passed')
} finally {
  await b.close()
}
