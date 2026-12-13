import { launch } from './browser.mjs'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'

const url = process.env.APP_URL || 'http://127.0.0.1:5189/'
const network = {
  offline: false,
  latency: 50,
  downloadThroughput: 2_500_000,
  uploadThroughput: 2_500_000,
  connectionType: 'wifi',
}
const browser = await launch()
const report = { browser: browser.version(), network, gzip: true, cacheDisabled: true, cases: {} }
const sum = (a) => a.reduce((x, y) => x + y, 0)
const middle = (a) => a.sort((x, y) => x - y)[Math.floor(a.length / 2)]
const timing = () => {
  const files = [
    ...performance.getEntriesByType('navigation'),
    ...performance.getEntriesByType('resource'),
  ]
  const resources = Object.fromEntries(
    files.filter((r) => r.transferSize).map((r) => [new URL(r.name).pathname, r.transferSize]),
  )
  return {
    now: Math.round(performance.now()),
    ready: Math.round(performance.getEntriesByName('interactive')[0].startTime),
    lastResponse: Math.round(Math.max(...files.map((r) => r.responseEnd))),
    scale: ys.renderer.getPixelRatio(),
    resources,
    frames: ys.renderer.info.render.frame,
    yaw: ys.c.state.yaw,
  }
}

async function run(touch) {
  const viewport = touch ? { width: 390, height: 844 } : { width: 1440, height: 900 }
  const page = await browser.newPage({
    viewport,
    deviceScaleFactor: touch ? 3 : 1,
    locale: 'ko-KR',
    hasTouch: touch,
    isMobile: touch,
    reducedMotion: 'no-preference',
  })
  try {
    const c = await page.context().newCDPSession(page)
    const errors = []
    page.on('pageerror', (e) => errors.push(String(e)))
    await c.send('Network.enable')
    await c.send('Network.setCacheDisabled', { cacheDisabled: true })
    await c.send('Network.emulateNetworkConditions', network)
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 })
    await page.waitForFunction(() => document.body.dataset.ready === 'true', null, { timeout: 60000 })
    const a = await page.evaluate(timing)
    const x = Math.round(viewport.width * 0.45),
      y = 360
    if (touch) {
      const send = (type, touchPoints) => c.send('Input.dispatchTouchEvent', { type, touchPoints })
      await send('touchStart', [{ x, y }])
      await send('touchMove', [{ x: x + 40, y }])
      await send('touchEnd', [])
    } else {
      await page.mouse.move(x, y)
      await page.mouse.down()
      await page.mouse.move(x + 40, y)
      await page.mouse.up()
    }
    await page.waitForFunction(
      (t) => ys.c.state.yaw !== t.yaw && ys.renderer.info.render.frame > t.frames,
      a,
      { timeout: 9000 },
    )
    const b = await page.evaluate(timing)
    const firstBytes = sum(Object.values(b.resources))
    const entry = await page.evaluate(async () => {
      const begin = performance.now()
      await ys.explorer.enter('deck')
      if (ys.explorer.mode !== 'deck') throw Error('deck entry failed')
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      return Math.round(performance.now() - begin)
    })
    await page.waitForFunction(() => ys.world.tiles.loading.size === 0)
    const d = await page.evaluate(timing)
    const deckBytes = sum(Object.values(d.resources)) - firstBytes
    assert.deepEqual(errors, [])
    return {
      readyMs: b.ready,
      dragMs: b.now,
      lastResponseMs: b.lastResponse,
      firstBytes,
      deckMs: entry,
      deckBytes,
      scale: b.scale,
      resources: d.resources,
    }
  } finally {
    await page.close()
  }
}
try {
  for (const touch of [false, true]) {
    const key = touch ? 'emulated390x844' : 'desktop1440x900'
    const runs = []
    for (let i = 0; i < Number(process.env.REPEAT || 3); i++) {
      const row = await run(touch)
      runs.push(row)
      const { resources, ...timings } = row
      console.log(key, i, timings)
    }
    const median = Object.fromEntries(
      ['readyMs', 'dragMs', 'lastResponseMs', 'firstBytes', 'deckMs', 'deckBytes'].map((k) => [
        k,
        middle(runs.map((s) => s[k])),
      ]),
    )
    report.cases[key] = { dpr: touch ? 3 : 1, median, runs }
    if (process.env.REPORT)
      await fs.writeFile(process.env.REPORT, JSON.stringify(report, null, 2) + '\n')
  }
} finally {
  await browser.close()
}
