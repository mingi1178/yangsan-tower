import assert from 'node:assert/strict'
import { launch, open, shot } from './browser.mjs'

// Checks draw submissions and image continuity, not the speed of the host GPU.
const browser = await launch()
try {
  const { page, errors } = await open(browser, 390, 844, true, {
    deviceScaleFactor: 3,
    userAgent:
      'Mozilla/5.0 (Linux; Android 13; SM-A325N) AppleWebKit/537.36 SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36',
  })
  assert.deepEqual(
    await page.evaluate(() => [
      document.querySelector('#lite').getAttribute('aria-checked'),
      ys.renderer.getContext().getContextAttributes().antialias,
      ys.renderer.shadowMap.enabled,
      ys.renderer.domElement.width * ys.renderer.domElement.height <= 320000,
    ]),
    ['true', false, false, true],
  )

  async function compare(id) {
    const metrics = await page.evaluate(async (id) => {
      const { renderer: r, c, world: w, day } = ys
      const gl = r.getContext()
      const copy = w.scene.getObjectByName('board-cache')
      const render = r.render.bind(r)
      const snap = () => {
        const width = gl.drawingBufferWidth,
          height = gl.drawingBufferHeight
        const a = new Uint8Array(width * height * 4)
        gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, a)
        return a
      }
      const start = w.sim.elapsed
      let direct,
        cached,
        full,
        live,
        calls,
        fills = 0,
        count = 0
      r.render = (scene, camera) => {
        render(scene, camera)
        if (scene !== w.scene) return
        if (r.getRenderTarget()) {
          fills++
          return
        }
        if (copy.visible) {
          if (!cached) cached = snap()
          live = r.info.render.triangles
          calls = r.info.render.calls
          count++
        } else {
          direct = snap()
          full = r.info.render.triangles
          cached = undefined
          count = 0
        }
      }
      try {
        if (id === 'all' || id === 'deck') ys.setQuality(true)
        if (id === 'tower') c.go('tower', true)
        if (id === 'night') {
          day.minute = 1260
          day.season = 3
        }
        const end = performance.now() + 9000
        while (count < 4 && performance.now() < end)
          await new Promise((res) => requestAnimationFrame(res))
        if (!direct || !cached || direct.length !== cached.length)
          throw Error('missing board pass ' + id)
        let diff = 0,
          solid = 0
        for (let i = 0; i < cached.length; i += 4) {
          if (direct[i + 3] > 128) solid++
          if (
            Math.abs(cached[i] - direct[i]) +
              Math.abs(cached[i + 1] - direct[i + 1]) +
              Math.abs(cached[i + 2] - direct[i + 2]) +
              Math.abs(cached[i + 3] - direct[i + 3]) >
            36
          )
            diff++
        }
        return {
          full,
          live,
          calls,
          fills,
          count,
          changed: diff / solid,
          solid,
          elapsed: w.sim.elapsed - start,
        }
      } finally {
        r.render = render
      }
    }, id)
    console.log(id, metrics)
    assert(metrics.elapsed > 0 && metrics.count >= 4 && metrics.fills > 0)
    assert(metrics.solid > 12000 && metrics.changed < 0.04)
    assert(metrics.live < 300000 && metrics.live < metrics.full / 2)
    await shot(page, id, 'a32-')
  }
  await compare('all')
  await compare('tower')
  await compare('night')
  await page.setViewportSize({ width: 844, height: 390 })
  await page.waitForFunction(() => ys.c.w === 844 && ys.renderer.info.render.triangles < 300000)
  await shot(page, 'landscape', 'a32-')
  await page.evaluate(() => ys.explorer.enter('deck'))
  await page.waitForFunction(() => ys.explorer.mode === 'deck' && !ys.c.onBoard)
  await page.waitForTimeout(650)
  await compare('deck')
  await page.evaluate(() => ys.setQuality(false))
  await page.waitForFunction(
    () => ys.renderer.shadowMap.enabled && ys.world.sun.shadow.map?.width === 2048,
  )
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
