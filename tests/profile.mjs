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
  const report = {
    browser: browser.version(),
    hardware: process.env.HARDWARE,
    mobileEmulation: mobile,
    quality: 'default',
    ...stats,
    seconds,
    preheat,
    cases: {},
  }
  const arg = process.argv.slice(2)
  const cases = arg.length ? arg : ['all', 'tower', 'deck', 'rail', 'walk', 'drive', 'drone', 'tour']
  for (const name of cases) {
    const info = await page.evaluate(
      async ([mode, warmup, duration]) => {
        const { c, explorer: e, renderer: r, world: w } = ys
        e.exit()
        w.sim.paused = false
        w.sim.rate = 1
        if (mode === 'drive') {
          let vehicle
          for (let i = 0; i < 400 && !vehicle; i++) {
            vehicle = w.traffic.active
              .filter(
                (v) =>
                  v.lane.id === 'exit-w' &&
                  v.total - v.d > 780 &&
                  v.canFollow &&
                  v.s > 190 &&
                  v.s < 411,
              )
              .sort((a, b) => Math.abs(320 - a.s) - Math.abs(320 - b.s))[0]
            if (!vehicle) w.sim.tick(0.1)
          }
          if (!vehicle) throw Error('no westbound ramp car')
          await e.enter('drive', vehicle.id)
        } else if (mode === 'rail') {
          const train = w.train.run
          train.current = train.previous = train.stop - 585
          train.dwell = 0
          train.speed = 14
          train.departing = false
          await e.enter('rail')
        } else if (mode === 'walk' || mode === 'drone' || mode === 'tour' || mode === 'deck') {
          await e.enter(mode)
        } else c.go(mode, true)
        const from = c.active.position.clone()
        let crossed = false,
          travel = 0
        const panes =
          mode === 'deck'
            ? Array.from(document.querySelectorAll('#deck-windows button'), (b) => b.dataset.window)
            : []
        let windowIndex = -1
        const samples = [],
          calls = [],
          triangles = []
        let last = 0,
          begin = 0
        await new Promise((resolve) => {
          const draw = (now) => {
            if (!begin) begin = now
            const elapsed = (now - begin) / 1000
            const dt = last ? Math.min(0.1, (now - last) * 0.001) : 0
            if (mode === 'all' || mode === 'tower') c.orbit(dt * 23, 0)
            if (mode === 'walk') e.move(1, 0, 0, dt)
            if (mode === 'deck') {
              const current = Math.max(
                0,
                Math.min(panes.length - 1, Math.floor(((elapsed - warmup) * panes.length) / duration)),
              )
              if (current !== windowIndex) {
                windowIndex = current
                e.changeWindow(panes[current])
              }
              e.orbit(dt * 14, 0)
            }
            if (mode === 'drone') {
              e.move(0, 1, 0, dt)
              e.orbit((dt * 27) / 233 / 0.0049, 0)
            }
            if (elapsed > warmup && last > 0) {
              samples.push(now - last)
              calls.push(r.info.render.calls + ys.reflections.metrics.calls)
              triangles.push(r.info.render.triangles + ys.reflections.metrics.triangles)
              if (mode === 'drive' && e.car?.lane.id === 'exit-w' && Math.abs(e.car.s - 636) < 8)
                crossed = true
              if (samples.length === 1) from.copy(c.active.position)
              travel = Math.max(travel, c.active.position.distanceTo(from))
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
          p95Calls: q(calls, 0.95),
          p95Triangles: q(triangles, 0.95),
          maxDisplacementM: round(travel),
          bearings: mode === 'deck' ? windowIndex + 1 : undefined,
          underpass: mode === 'drive' ? crossed : undefined,
          geometries: r.info.memory.geometries,
          textures: r.info.memory.textures,
          scale: r.getPixelRatio(),
        }
      },
      [name, preheat, seconds],
    )
    if (
      info.mode !== (['all', 'tower'].includes(name) ? 'diorama' : name) ||
      info.maxDisplacementM === 0
    )
      throw Error('interrupted or stationary ' + name + JSON.stringify(info))
    if (name === 'deck' && info.bearings !== 8) throw Error('missing compass views')
    if (seconds >= 30 && name === 'drive' && !info.underpass) throw Error('missing underpass')
    if (name === 'walk' && info.maxDisplacementM < seconds * 1.35)
      throw Error('short walk ' + JSON.stringify(info))
    report.cases[name] = info
    console.log(name, JSON.stringify(info))
    if (process.env.REPORT)
      await fs.writeFile(process.env.REPORT, JSON.stringify(report, null, 2) + '\n')
  }
  if (errors.length) throw new Error(errors.join(','))
} finally {
  await browser.close()
}
