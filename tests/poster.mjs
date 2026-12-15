// Re-shoots the start pictures (public/scene/overview*.webp) and the link
// preview (public/og.jpg) from the current model.
//   APP_URL=http://127.0.0.1:5243/ node --import tsx tests/poster.mjs [--write] [social.jpg]
// Without --write it runs every check and prints what it would write.
// Needs a dev server of your own (not 5187): the page loads src/ui/export.ts.
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import { launch } from './browser.mjs'
import { OPENING, POSTERS } from '../src/ui/poster.ts'

const base = process.env.APP_URL
if (!base) throw new Error('Set APP_URL to a dev server of your own.')
if (new URL(base).port === '5187') throw new Error('Never use 5187.')
const args = process.argv.slice(2)
const doWrite = args.includes('--write')
const social = args.find((a) => !a.startsWith('--')) ?? 'work/social-preview.jpg'

const views = JSON.parse(await fs.readFile('public/scene/views.json', 'utf8'))
const all = views.presets.find((p) => p.id === 'all')
assert.deepEqual(
  [all.bearing, all.elevation, all.width, ...all.pivot],
  [225, 37, 0, 0, 0, 0],
  'views.json "all" changed: update OPENING',
)
assert.ok(
  Math.abs(OPENING.yaw - (all.bearing * Math.PI) / 180) < 1e-12 &&
    Math.abs(OPENING.pitch - (all.elevation * Math.PI) / 180) < 1e-12,
)

// Every output is encoded and checked first; files are written only at the end.
const report = []
const outputs = []
const errors = []

const b = await launch()
try {
  for (const p of POSTERS) {
    const touch = p.w < 740
    const page = await b.newPage({
      viewport: { width: p.w, height: p.h },
      deviceScaleFactor: p.dsf,
      isMobile: touch,
      hasTouch: touch,
      reducedMotion: 'reduce',
      locale: 'ko-KR',
    })
    page.on('pageerror', (e) => {
      errors.push(String(e))
      console.error('PAGEERROR', String(e))
    })
    page.on('console', (m) => {
      if (m.type() === 'error' || /GL_INVALID_|GL_OUT_OF_MEMORY|CONTEXT_LOST_WEBGL/.test(m.text())) {
        errors.push(m.text())
        console.error('CONSOLE', m.text().slice(0, 2400))
      }
    })
    await page.goto(base)
    await page.waitForSelector('body[data-ready="true"]', { timeout: 120000 })
    await page.waitForSelector('#fallback', { state: 'hidden' })
    const info = await page.evaluate(async (p) => {
      const { c, day, renderer, world, setQuality } = window.ys
      // Mobile emulation can leave the first fit at a stale viewport size.
      window.dispatchEvent(new Event('resize'))
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      const check = (ok, msg) => {
        if (!ok) throw new Error(msg)
      }
      check(c.preset === 'all' && !c.custom && c.active === c.board, 'opening view changed')
      check(day.season === 1 && day.minute === 900 && !day.running, 'default sky changed')
      check(
        renderer.getPixelRatio() === p.ratio,
        'pixel ratio ' +
          renderer.getPixelRatio() +
          ' ' +
          innerWidth +
          'x' +
          innerHeight +
          ' dpr ' +
          devicePixelRatio,
      )
      const gl = renderer.getContext()
      // gl.RENDERER is masked ('WebKit WebGL'), so only the debug extension can prove a GPU.
      const ext = gl.getExtension('WEBGL_debug_renderer_info')
      check(ext, 'cannot verify the GPU renderer (WEBGL_debug_renderer_info missing)')
      const gpu = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL))
      check(gpu.trim() !== '' && !/unknown/i.test(gpu), 'renderer unknown: "' + gpu + '"')
      check(!/SwiftShader|llvmpipe|software/i.test(gpu), 'software renderer: ' + gpu)
      setQuality(false)
      const frames = (n) =>
        new Promise((r) => {
          const f = () => (--n > 0 ? requestAnimationFrame(f) : r())
          f()
        })
      // The opening view requests no detail tiles, so this returns at once; kept as a guard.
      let calm = 0
      for (let i = 0; i < 600 && calm < 3; i++) {
        await new Promise((r) => setTimeout(r, 250))
        calm = world.tiles.loading.size + world.tiles.failed.size === 0 ? calm + 1 : 0
      }
      check(calm >= 3, 'tiles never settled')
      await frames(12)
      await new Promise((r) => setTimeout(r, 500))
      renderer.render(world.scene, c.active)
      const shot = document.createElement('canvas')
      const w = (shot.width = renderer.domElement.width)
      const h = (shot.height = renderer.domElement.height)
      check(w === Math.floor(p.w * p.ratio) && h === Math.floor(p.h * p.ratio), `size ${w}x${h}`)
      const ctx = shot.getContext('2d')
      ctx.drawImage(renderer.domElement, 0, 0)
      const px = ctx.getImageData(0, 0, w, h).data
      const a = (x, y) => px[(y * w + x) * 4 + 3]
      for (const [x, y] of [
        [0, 0],
        [w - 1, 0],
        [0, h - 1],
        [w - 1, h - 1],
      ])
        check(a(x, y) === 0, 'corner not transparent')
      for (let x = 0; x < w; x++) check(a(x, 0) < 32 && a(x, h - 1) < 32, 'board touches edge')
      for (let y = 0; y < h; y++) check(a(0, y) < 32 && a(w - 1, y) < 32, 'board touches edge')
      let solid = 0
      for (let i = 3; i < px.length; i += 4) if (px[i] >= 32) solid++
      check(solid > 0.05 * w * h, 'board missing from the frame')
      window.__shot = shot
      return { w, h, gpu }
    }, p)
    console.log(p.file, info.w + 'x' + info.h, info.gpu)
    let q = 0.86,
      out
    for (let i = 0; i < 10; i++) {
      q = (86 - 4 * i) / 100
      out = await page.evaluate(
        (q) =>
          new Promise((res, rej) =>
            window.__shot.toBlob(
              async (blob) => {
                if (!blob) return rej(new Error('toBlob returned null for webp'))
                const buf = new Uint8Array(await blob.arrayBuffer())
                let s = ''
                for (let i = 0; i < buf.length; i += 0x8000)
                  s += String.fromCharCode(...buf.subarray(i, i + 0x8000))
                res({ size: buf.length, data: btoa(s) })
              },
              'image/webp',
              q,
            ),
          ),
        q,
      )
      if (out.size <= p.budget) break
    }
    assert.ok(out.size <= p.budget, `${p.file} ${out.size} B over budget at q=${q.toFixed(2)}`)
    outputs.push({ file: 'public/scene/' + p.file, data: out.data })
    report.push(`${p.file} ${info.w}x${info.h} ${out.size} B q=${q.toFixed(2)}`)

    if (p.file === 'overview.webp') {
      for (const [file, W, H] of [
        ['public/og.jpg', 1200, 630],
        [social, 1280, 640],
      ]) {
        const r = await page.evaluate(
          async ([W, H]) => {
            const { drawCredit } = await import('/src/ui/export.ts')
            const { day } = window.ys
            const src = window.__shot
            const sctx = src.getContext('2d')
            const px = sctx.getImageData(0, 0, src.width, src.height).data
            let x0 = src.width,
              y0 = src.height,
              x1 = 0,
              y1 = 0
            for (let y = 0; y < src.height; y++)
              for (let x = 0; x < src.width; x++)
                if (px[(y * src.width + x) * 4 + 3] >= 24) {
                  x0 = Math.min(x0, x)
                  x1 = Math.max(x1, x)
                  y0 = Math.min(y0, y)
                  y1 = Math.max(y1, y)
                }
            const bw = x1 - x0 + 1,
              bh = y1 - y0 + 1
            const k = Math.min((W - 56) / bw, (H - 56) / bh)
            const dx = (W - bw * k) / 2 - x0 * k,
              dy = (H - bh * k) / 2 - y0 * k
            const font = 15,
              margin = 24
            const make = (alpha) => {
              const cv = document.createElement('canvas')
              cv.width = W
              cv.height = H
              const ctx = cv.getContext('2d', { alpha })
              return [cv, ctx]
            }
            const [cv, ctx] = make(false)
            const sx = Math.sin(Math.PI / 9),
              sy = Math.cos(Math.PI / 9),
              span = (W * sx + H * sy) / 2
            const bg = ctx.createLinearGradient(
              W * 0.5 - sx * span,
              H * 0.5 - sy * span,
              W * 0.5 + sx * span,
              H * 0.5 + sy * span,
            )
            for (const [i, stop] of [0, 0.78, 1].entries()) bg.addColorStop(stop, day.paper[i])
            ctx.fillStyle = bg
            ctx.fillRect(0, 0, W, H)
            ctx.imageSmoothingQuality = 'high'
            ctx.drawImage(src, dx, dy, src.width * k, src.height * k)
            // The credit pill must not cover any board pixel.
            const [probe, pctx] = make(true)
            pctx.imageSmoothingQuality = 'high'
            pctx.drawImage(src, dx, dy, src.width * k, src.height * k)
            const before = pctx.getImageData(0, 0, W, H).data
            pctx.globalCompositeOperation = 'source-over'
            drawCredit(ctx, W, H, font, margin)
            const [, mctx] = make(true)
            drawCredit(mctx, W, H, font, margin)
            const pill = mctx.getImageData(0, 0, W, H).data
            for (let i = 3; i < pill.length; i += 4)
              if (pill[i] > 0 && before[i] >= 32) throw new Error('credit pill covers the board')
            void probe
            let q, blob
            for (let i = 0; i < 5; i++) {
              q = (90 - 5 * i) / 100
              blob = await new Promise((res, rej) =>
                cv.toBlob(
                  (b) => (b ? res(b) : rej(new Error('toBlob returned null for jpeg'))),
                  'image/jpeg',
                  q,
                ),
              )
              if (blob.size <= 300e3) break
            }
            const buf = new Uint8Array(await blob.arrayBuffer())
            let s = ''
            for (let i = 0; i < buf.length; i += 0x8000)
              s += String.fromCharCode(...buf.subarray(i, i + 0x8000))
            return { q, size: buf.length, data: btoa(s), bbox: [bw, bh, k] }
          },
          [W, H],
        )
        assert.ok(r.size <= 300e3, `${file} ${r.size} B over 300 KB`)
        const bytes = Buffer.from(r.data, 'base64')
        assert.ok(!bytes.includes(Buffer.from('Exif\0\0')), 'JPEG carries Exif')
        outputs.push({ file, data: r.data })
        report.push(
          `${file} ${W}x${H} ${r.size} B q=${r.q.toFixed(2)} board=${r.bbox.map((v) => +v.toFixed(2))}`,
        )
      }
    }
    assert.equal(await page.locator('body[data-failed]').count(), 0, 'body has data-failed')
    await page.close()
  }
} finally {
  await b.close()
}
assert.deepEqual(errors, [], 'page errors')
console.log(report.join('\n'))
if (doWrite) {
  outputs.sort((a, b) => Number(b.file === social) - Number(a.file === social))
  for (const o of outputs) {
    await fs.mkdir(path.dirname(o.file), { recursive: true })
    await fs.writeFile(o.file, Buffer.from(o.data, 'base64'))
  }
  console.log('Wrote ' + outputs.length + ' files.')
} else {
  console.log('All checks passed. Nothing written (add --write to write ' + outputs.length + ' files).')
}
console.log(
  [
    'Next:',
    '  UV_NO_SYNC=1 npm run scene   # refresh public/scene/manifest.json',
    '  APP_URL=' + base + ' node --import tsx tests/startup.mjs   # check the placement',
    '  Upload the social preview by hand in GitHub Settings.',
  ].join('\n'),
)
