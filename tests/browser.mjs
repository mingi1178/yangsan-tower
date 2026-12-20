import { chromium } from 'playwright'
import fs from 'node:fs/promises'
export const url = process.env.APP_URL || 'http://127.0.0.1:5187/'
export const dir = process.env.SHOTS || 'work/shots'
export const launch = () =>
  chromium.launch({
    channel: 'chrome',
    headless: true,
    args: ['--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
  })
export async function open(browser, w = 1440, h = 900, touch = false, extra = {}) {
  const { deviceMemory, ...options } = extra
  const page = await browser.newPage({
    viewport: { width: w, height: h },
    deviceScaleFactor: Number(process.env.DPR || 1),
    hasTouch: touch,
    isMobile: touch,
    locale: 'ko-KR',
    ...options,
  })
  if (deviceMemory !== undefined) {
    await page.addInitScript((gb) => {
      Object.defineProperty(navigator, 'deviceMemory', { get: () => gb })
    }, deviceMemory)
  }
  const errors = []
  page.on('console', (m) => {
    if (['warning', 'error'].includes(m.type())) {
      console.log(m.text().slice(0, 2400))
      if (m.type() === 'error' || /GL_INVALID_|GL_OUT_OF_MEMORY|CONTEXT_LOST_WEBGL/.test(m.text()))
        errors.push(m.text())
    }
  })
  page.on('pageerror', (e) => {
    errors.push(String(e))
    console.error(e)
  })
  await page.goto(url)
  await page.waitForSelector('body[data-ready="true"]', { timeout: 15000 })
  // The start picture fades out over 0.4 s; keep it out of the first shot.
  await page.waitForSelector('#fallback', { state: 'hidden', timeout: 5000 })
  await fs.mkdir(dir, { recursive: true })
  return { page, errors }
}
export async function shot(page, id, prefix = '') {
  await page.evaluate(
    () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
  )
  const path = dir + '/' + prefix + id + '.png'
  await page.screenshot({ path, timeout: 15000 })
  console.log(path)
}
