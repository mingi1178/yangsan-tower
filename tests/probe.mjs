// This script only runs in the local __qa entry served by tests/serve.mjs.
const options = new URLSearchParams(location.search)
const name = options.get('name') || 'desktop-smoke'
const result = {
  state: 'start',
  ua: navigator.userAgent,
  viewport: [innerWidth, innerHeight],
  devicePixelRatio,
  errors: [],
  cases: {},
}
const send = async (state, error) => {
  result.state = state
  if (error) result.error = String(error)
  await fetch('/__report?name=' + encodeURIComponent(name), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(result),
  })
}
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const frame = () => new Promise((r) => requestAnimationFrame(r))
const button = (selector) => document.querySelector(selector).click()
window.addEventListener('error', (e) => {
  if (e.message) result.errors.push(e.message)
})
document.addEventListener('webglcontextlost', () => result.errors.push('GL context lost'), true)
async function main() {
  await send('opening')
  for (let i = 0; i < 850; i++) {
    if (document.body.dataset.ready === 'true') break
    if (document.body.hasAttribute('data-failed'))
      throw new Error(document.querySelector('#error').innerText)
    await wait(100)
  }
  if (!window.ys || !document.body.dataset.ready)
    throw new Error(
      'not ready, hidden=' + document.hidden + ', ' + document.querySelector('#spinner').innerText,
    )
  const { day, world: w, c, explorer: e, renderer: r } = window.ys
  const gl = r.getContext(),
    ext = gl.getExtension('WEBGL_debug_renderer_info')
  result.gpu = ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
  result.readyMs = Math.round(performance.getEntriesByName('interactive')[0].startTime)
  result.ratio = r.getPixelRatio()
  if (options.has('lite')) {
    button('#climate')
    window.ys.setQuality(2)
    button('#sky-close')
  }
  // Replay the same camera path in mobile browsers without CDP. This
  // isolates frame submission from touch processing (mobile-gestures.mjs).
  if (options.has('gestures')) {
    w.sim.paused = false
    await send('ready')
    for (const mode of ['overview', 'pinch', 'orbit', 'pan', 'close']) {
      c.go(mode === 'overview' || mode === 'pinch' ? 'all' : 'tower', true)
      if (mode === 'close') c.zoom(0.26)
      await wait(420)
      c.grab(innerWidth * 0.5, innerHeight * 0.5)
      c.drag = true
      const start = performance.now(),
        ts = [],
        ns = [],
        cs = []
      let last = 0,
        prev = 0
      while (performance.now() - start < 3700 || (ts.length < 5 && performance.now() - start < 30000)) {
        const now = await frame()
        const t = (now - start) / 1e3
        const k = Math.sin(t * 1.72)
        if (mode === 'pinch') c.zoom(Math.exp((k - prev) * 1.42))
        else if (mode === 'pan') c.pan((k - prev) * 118, (k - prev) * 42)
        else c.orbit((k - prev) * 133, 0)
        prev = k
        if (last > 0 && t > 0.35) {
          ts.push(now - last)
          ns.push(r.info.render.triangles)
          cs.push(r.info.render.calls)
        }
        last = now
      }
      const q = (v, t = 0.5) => v.sort((a, b) => a - b)[Math.floor((v.length - 1) * t)]
      result.cases[mode] = {
        n: ts.length,
        meanFPS: +((1e3 * ts.length) / ts.reduce((a, b) => a + b, 0)).toFixed(1),
        p95: q(ts, 0.95),
        tri: q(ns),
        calls: q(cs),
        scale: r.getPixelRatio(),
      }
      c.drag = false
      c.release()
      await frame()
      await wait(300)
      if (r.getPixelRatio() !== result.ratio) throw Error('resolution')
      await send(mode)
    }
    return send('done')
  }
  const sample = document.createElement('canvas')
  sample.width = 64
  sample.height = 48
  const context = sample.getContext('2d', { willReadFrequently: true })
  await send('ready')
  const hold = Number(options.get('hold') || 320)
  for (const label of (
    options.get('modes') || 'all,tower,lobby,walk,drive,rail,deck,drone,tour,night'
  ).split(',')) {
    e.exit()
    day.minute = label === 'night' ? 1260 : 900
    day.season = label === 'night' ? 2 : 1
    if (label === 'rail') {
      const train = w.train.run
      train.current = train.previous = train.stop - 420
      train.dwell = 0
      train.departing = false
      train.speed = 14
    }
    const mode = label === 'night' ? 'drone' : label === 'lobby' ? 'walk' : label
    if (['all', 'tower', 'station', 'river', 'plan', 'ic'].includes(label)) c.go(label, true)
    else {
      await e.enter(mode, label === 'lobby' ? 'lobby' : '')
      if (e.mode !== mode) throw new Error('Cannot enter ' + mode)
    }
    const ts = []
    await frame()
    const start = performance.now()
    let last = 0
    do {
      const now = await frame()
      if (last > 0) ts.push(now - last)
      last = now
    } while (performance.now() - start < hold)
    ts.sort((a, b) => a - b)
    const q = (f) => Math.round((ts[Math.floor((ts.length - 1) * f)] || 0) * 10) / 10
    // Inspect the actual frame. A live HUD and a ready bit can outlast a lost GPU.
    r.render(w.scene, c.active)
    context.clearRect(0, 0, 64, 48)
    context.drawImage(r.domElement, 0, 0, 64, 48)
    const rgba = context.getImageData(0, 0, 64, 48).data
    const tones = new Set()
    let occupied = 0
    for (let i = 0; i < rgba.length; i += 4) {
      if (rgba[i + 3] < 8) continue
      tones.add(rgba[i] + 256 * rgba[i + 1] + 65536 * rgba[i + 2])
      occupied++
    }
    const error = gl.getError()
    if (error || gl.isContextLost() || occupied < 48 || tones.size < 16)
      throw Error('Invalid WebGL frame ' + label + ': ' + [error, occupied, tones.size])
    result.cases[label] = {
      occupied,
      tones: tones.size,
      mode: e.mode,
      frames: ts.length,
      p50: q(0.5),
      p95: q(0.95),
      calls: r.info.render.calls,
      triangles: r.info.render.triangles,
      textures: r.info.memory.textures,
      scale: r.getPixelRatio(),
    }
    await send(label)
  }
  await send('complete')
}
main().catch((e) => send('error', e))
