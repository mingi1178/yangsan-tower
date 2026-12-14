import { launch, open, shot, url } from './browser.mjs'
import assert from 'node:assert/strict'

const browser = await launch()
async function ready(p) {
  await p.waitForSelector('body[data-ready],body[data-failed]')
  assert.equal(await p.getAttribute('body', 'data-ready'), 'true', await p.locator('body').innerText())
}
async function contextAndTiles() {
  const { page: p, errors } = await open(browser, 1170, 752, false, { reducedMotion: 'reduce' })
  try {
    await p.route('**/scene/tiles/*.json.gz', (r) => r.fulfill({ status: 404 }))
    await p.click('[data-place=tower]')
    await p.waitForSelector('#issue')
    assert.equal(await p.evaluate(() => ys.c.preset), 'tower')
    const missing = await p.evaluate(() => ys.world.tiles.failed.size)
    assert.ok(missing > 0)
    await p.unroute('**/scene/tiles/*.json.gz')
    await p.click('#issue')
    await p.waitForFunction(
      (n) => ys.world.tiles.cells.size >= n && !ys.world.tiles.loading.size,
      missing,
    )
    assert.equal(await p.isVisible('#issue'), false)
    await p.click('#more')
    await p.waitForFunction(() => ys.explorer.mode === 'walk')
    await p.click('#climate')
    await p.click('[data-season="3"]')
    await p.click('[data-hour="21"]')
    await p.keyboard.press('Escape')
    await p.waitForTimeout(350)
    const idle = () => p.evaluate(() => ys.renderer.info.render.frame)
    const start = await idle()
    await p.waitForTimeout(260)
    assert.equal(await idle(), start)
    await p.click('#modes')
    await p.click('[data-go=drone]')
    await p.waitForFunction(() => ys.explorer.mode === 'drone' && !ys.world.tiles.loading.size)
    await p.mouse.move(604, 363)
    await p.mouse.down()
    await p.mouse.move(658, 382, { steps: 3 })
    await p.mouse.up()
    await p.waitForTimeout(315)
    const state = () =>
      p.evaluate(() => [
        ys.explorer.mode,
        ys.day.season,
        ys.day.minute,
        ys.world.sim.elapsed,
        ...ys.c.active.matrixWorld.elements,
      ])
    const saved = await state()
    const sample = () =>
      p.evaluate(() => {
        const { renderer: r, c, world: w } = ys
        r.render(w.scene, c.active)
        const tmp = document.createElement('canvas')
        tmp.width = 100
        tmp.height = 64
        const ctx = tmp.getContext('2d')
        ctx.drawImage(r.domElement, 0, 0, 100, 64)
        return Array.from(ctx.getImageData(0, 0, 100, 64).data)
      })
    await shot(p, 'restore-before')
    const before = await sample()
    await p.evaluate(() => {
      const ext = ys.renderer.getContext().getExtension('WEBGL_lose_context')
      if (!ext) throw new Error('WEBGL_lose_context unavailable')
      window.recoverGraphics = () => ext.restoreContext()
      ext.loseContext()
    })
    await p.waitForSelector('body[data-failed]')
    await p.waitForSelector('#retry')
    await shot(p, 'restore-poster')
    await p.evaluate(() => window.recoverGraphics())
    await p.waitForSelector('body[data-ready]')
    await p.waitForTimeout(320)
    await shot(p, 'restore-after')
    assert.deepEqual(saved, await state())
    const after = await sample()
    const diff = before.reduce((s, n, i) => s + Math.abs(n - after[i]), 0) / before.length
    assert.ok(diff < 2, diff)
    await p.click('#back')
    assert.equal(await p.evaluate(() => ys.c.preset), 'tower')
    assert.deepEqual(
      errors.filter((s) => !s.includes('404')),
      [],
    )
    console.log(
      'recovered',
      JSON.stringify({ missing, meanChannelError: diff, mode: saved[0], noIdleFrames: true }),
    )
  } finally {
    await p.close()
  }
}

async function badLayers() {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
  })
  try {
    await p.route('**/scene/mobility.json', (r) => r.fulfill({ status: 404 }))
    await p.goto(url)
    await ready(p)
    await p.tap('[data-place=station]')
    assert.equal(
      await p.evaluate(
        () => Boolean(ys.world.station) && !ys.world.train && !ys.world.traffic.active.length,
      ),
      true,
    )
    await p.waitForSelector('#action')
    assert.match(await p.locator('#action').innerText(), /다시/)
    await shot(p, 'missing-mobility')
    await p.unroute('**/scene/mobility.json')
    await p.tap('#action')
    await ready(p)
    await p.waitForFunction(
      () =>
        !!ys.world.train &&
        ys.world.traffic.active.some((v) => v.bus) &&
        ys.world.traffic.lanes.has('gok-left'),
    )
    await p.route('**/scene/region.webp', (r) => r.fulfill({ status: 404 }))
    await p.tap('[data-place=tower]')
    await p.tap('#action')
    await p.waitForFunction(
      () => !ys.explorer.pending && document.querySelector('#notice').innerText.includes('원경'),
    )
    assert.equal(await p.evaluate(() => ys.explorer.mode), 'diorama')
    await p.unroute('**/scene/region.webp')
    await p.tap('#action')
    await p.waitForFunction(() => ys.explorer.mode === 'deck')
    await p.route('**/scene/manifest.json', async (r) => {
      const response = await r.fetch()
      const manifest = await response.json()
      await r.fulfill({ json: { ...manifest, projectedCrs: 'EPSG:4326' } })
    })
    await p.reload()
    await p.waitForSelector('#retry')
    assert.equal(await p.isVisible('#view'), false)
    console.log('missing routes, interrupted horizon and invalid CRS recovered or shown in fallback')
  } finally {
    await p.close()
  }
}
try {
  await contextAndTiles()
  await badLayers()
} finally {
  await browser.close()
}
