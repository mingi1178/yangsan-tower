import fs from 'node:fs/promises'
import { launch, open } from './browser.mjs'

const browser = await launch()
try {
  const mobile = !!process.env.MOBILE
  const { page, errors } = await open(browser, mobile ? 390 : 1440, mobile ? 844 : 900, mobile)
  const stats = await page.evaluate(() => {
    const g = ys.renderer.getContext()
    return {
      width: innerWidth,
      height: innerHeight,
      dpr: devicePixelRatio,
      scale: ys.renderer.getPixelRatio(),
      gpu: g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
    }
  })
  const seconds = Number(process.env.DURATION || 30),
    preheat = Number(process.env.WARMUP || 10)
  const report = { browser: browser.version(), ...stats, seconds, preheat, cases: {} }
  const arg = process.argv.slice(2)
  const cases = arg.length ? arg : ['all', 'tower', 'rail']
  for (const name of cases) {
    const info = await page.evaluate(
      async ([mode, warmup, duration]) => {
        const { c, explorer: e, renderer: r, world: w } = ys
        e.exit()
        w.sim.paused = false
        w.sim.rate = 1
        if (mode === 'rail') {
          const train = w.train.run
          train.current = train.previous = train.stop - 585
          train.dwell = 0
          train.speed = 14
          train.departing = false
          await e.enter('rail')
        } else if (
          mode === 'walk' ||
          mode === 'drive' ||
          mode === 'drone' ||
          mode === 'tour' ||
          mode === 'deck'
        ) {
          await e.enter(mode)
        } else c.go(mode, true)
        const samples = [],
          calls = [],
          triangles = []
        let last = 0,
          begin = 0
        await new Promise((resolve) => {
          const draw = (now) => {
            if (!begin) begin = now
            const elapsed = (now - begin) / 1000
            if (mode === 'all' || mode === 'tower') c.orbit((now - last) * 0.019, 0)
            if (elapsed > warmup && last > 0) {
              samples.push(now - last)
              calls.push(r.info.render.calls)
              triangles.push(r.info.render.triangles)
            }
            last = now
            if (elapsed >= warmup + duration) resolve()
            else requestAnimationFrame(draw)
          }
          requestAnimationFrame(draw)
        })
        const q = (n, f = 0.5) => n.sort((a, b) => a - b)[Math.floor((n.length - 1) * f)]
        const round = (v) => Math.round(v * 100) / 100
        return {
          mode: e.mode,
          frames: samples.length,
          medianFps: round(1000 / q(samples)),
          p50: round(q(samples)),
          p95: round(q(samples, 0.95)),
          meanFps: round((samples.length * 1000) / samples.reduce((a, b) => a + b)),
          calls: q(calls),
          triangles: q(triangles),
          textures: r.info.memory.textures,
          scale: r.getPixelRatio(),
        }
      },
      [name, preheat, seconds],
    )
    report.cases[name] = info
    console.log(name, JSON.stringify(info))
    if (process.env.REPORT)
      await fs.writeFile(process.env.REPORT, JSON.stringify(report, null, 2) + '\n')
  }
  if (errors.length) throw new Error(errors.join(','))
} finally {
  await browser.close()
}
