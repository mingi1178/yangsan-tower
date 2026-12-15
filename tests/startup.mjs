// The start picture must sit where the first 3D frame puts the board.
//   APP_URL=... node --import tsx tests/startup.mjs
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import { launch, url, dir } from './browser.mjs'
import { OPENING, POSTERS, posterBox } from '../src/ui/poster.ts'
import { fittedCorners } from '../src/view/board.ts'

const b = await launch()
const tool = await b.newPage()
await tool.goto('about:blank')
// Pixels that differ between a shot with and without the layer, as a mask.
const masks = (withLayer, without) =>
  tool.evaluate(
    async ([a, c]) => {
      const load = async (data) => {
        const bitmap = await createImageBitmap(
          await (await fetch('data:image/png;base64,' + data)).blob(),
        )
        const cv = new OffscreenCanvas(bitmap.width, bitmap.height)
        const ctx = cv.getContext('2d')
        ctx.drawImage(bitmap, 0, 0)
        return ctx.getImageData(0, 0, bitmap.width, bitmap.height)
      }
      const [x, y] = await Promise.all([load(a), load(c)])
      const mask = new Uint8Array(x.width * x.height)
      for (let i = 0; i < mask.length; i++)
        mask[i] =
          Math.max(
            Math.abs(x.data[i * 4] - y.data[i * 4]),
            Math.abs(x.data[i * 4 + 1] - y.data[i * 4 + 1]),
            Math.abs(x.data[i * 4 + 2] - y.data[i * 4 + 2]),
          ) > 40
            ? 1
            : 0
      return { w: x.width, h: x.height, mask: Array.from(mask) }
    },
    [withLayer.toString('base64'), without.toString('base64')],
  )
const compare = (p, s) => {
  let both = 0,
    either = 0,
    sums = [0, 0, 0, 0, 0, 0]
  p.mask.forEach((v, i) => {
    const w = s.mask[i]
    both += v & w
    either += v | w
    const x = i % p.w,
      y = (i / p.w) | 0
    if (v) {
      sums[0]++
      sums[1] += x
      sums[2] += y
    }
    if (w) {
      sums[3]++
      sums[4] += x
      sums[5] += y
    }
  })
  return {
    iou: both / either,
    cover: Math.min(sums[0], sums[3]) / p.mask.length,
    shift: Math.hypot(sums[1] / sums[0] - sums[4] / sums[3], sums[2] / sums[0] - sums[5] / sums[3]),
  }
}
const png = (page, name) => page.screenshot({ path: `${dir}/startup-${name}.png` })
try {
  await fs.mkdir(dir, { recursive: true })
  for (const [w, h, dsf, touch] of [
    [1440, 900, 1, false],
    [390, 844, 2, true],
  ]) {
    const page = await b.newPage({
      viewport: { width: w, height: h },
      deviceScaleFactor: dsf,
      isMobile: touch,
      hasTouch: touch,
      reducedMotion: 'reduce',
      locale: 'ko-KR',
    })
    let release
    const gate = new Promise((r) => {
      release = r
    })
    await page.route('**/scene/manifest.json', async (r) => {
      await gate
      await r.continue()
    })
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await page.waitForSelector('#fallback img[data-shown]')
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
    // Poster phase.
    const file = await page.evaluate(() => document.querySelector('#fallback img').currentSrc)
    const geometry = POSTERS.find((p) => file.endsWith('/' + p.file))
    assert.ok(geometry, file)
    const expected = posterBox(geometry, w, h)
    const box = await page.locator('#fallback img').boundingBox()
    for (const [k, v] of [
      ['x', expected.left],
      ['y', expected.top],
      ['width', expected.width],
      ['height', expected.height],
    ])
      assert.ok(Math.abs(box[k] - v) < 0.5, `${w}x${h} poster ${k} ${box[k]} vs ${v}`)
    const P = await page.screenshot()
    await png(page, `${w}-poster`)
    await page.addStyleTag({ content: '#fallback{visibility:hidden!important}' })
    const P0 = await page.screenshot()
    release()
    await page.waitForSelector('body[data-ready="true"]', { timeout: 120000 })
    await page.waitForSelector('#fallback', { state: 'attached' })
    await page.waitForFunction(() => document.querySelector('#fallback').hidden)
    // 3D phase: tiles idle, two frames.
    const corners = fittedCorners(w, h, OPENING.yaw, OPENING.pitch)
    const placed = await page.evaluate(async () => {
      const { c, world } = window.ys
      const frames = (n) =>
        new Promise((r) => {
          const f = () => (--n > 0 ? requestAnimationFrame(f) : r())
          f()
        })
      let calm = 0
      for (let i = 0; i < 480 && calm < 3; i++) {
        await new Promise((r) => setTimeout(r, 250))
        calm = world.tiles.loading.size + world.tiles.failed.size === 0 ? calm + 1 : 0
      }
      await frames(2)
      const t = world.tiles
      return {
        preset: c.preset,
        active: c.active === c.board,
        calm,
        tiles: t.cells.size + t.loading.size + t.failed.size,
      }
    })
    assert.equal(placed.preset, 'all')
    assert.ok(placed.active && placed.calm >= 3)
    // The opening view is wider than 980 m, so it requests no detail tiles (src/world/tiles.ts).
    assert.equal(placed.tiles, 0, 'opening view requested detail tiles')
    const error = await page.evaluate(async (corners) => {
      const { c } = window.ys
      const { BOX } = await import('/src/view/board.ts')
      let worst = 0
      BOX.forEach((p, i) => {
        const s = c.state.center
          .clone()
          .set(...p)
          .project(c.active)
        const x = (s.x + 1) * c.w * 0.5,
          y = (1 - s.y) * c.h * 0.5
        worst = Math.max(worst, Math.hypot(x - corners[i][0], y - corners[i][1]))
      })
      return worst
    }, corners)
    assert.ok(error < 0.01, `${w}x${h} projected corners off by ${error}`)
    const S = await page.screenshot()
    await png(page, `${w}-3d`)
    await page.addStyleTag({ content: '#view{visibility:hidden!important}' })
    const S0 = await page.screenshot()
    const mp = await masks(P, P0),
      ms = await masks(S, S0)
    const r = compare(mp, ms)
    console.log(
      `${w}x${h} dsf ${dsf} ${geometry.file} misfit ${expected.misfit.toFixed(2)} px, IoU ${r.iou.toFixed(4)}, centroid shift ${r.shift.toFixed(2)} px, board covers ${(r.cover * 100).toFixed(1)}%, projected corner error ${error.toExponential(1)}`,
    )
    assert.ok(r.cover > 0.05, 'mask too small')
    assert.ok(r.iou >= 0.95, `IoU ${r.iou}`)
    assert.ok(r.shift < 3, `centroid shift ${r.shift}`)
    await page.close()
  }
} finally {
  await b.close()
}
