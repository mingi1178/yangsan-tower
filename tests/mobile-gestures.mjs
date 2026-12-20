import { launch, open, shot } from './browser.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'

// Exercise the actual touch handlers. The optional GPU timer measures the
// WebGL draw on this host, not frame rates on a physical handset.
const browser = await launch()
try {
  const wide = !!process.env.WIDE
  const baseline = !!process.env.BASELINE
  const { page: p, errors } = await open(browser, wide ? 844 : 390, wide ? 390 : 844, true, {
    deviceScaleFactor: 3,
  })
  if (process.env.LITE) await p.evaluate(() => ys.setQuality(true))
  const session = await p.context().newCDPSession(p)
  const send = (type, points) =>
    session.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([x, y], id) => ({ id, x, y })),
    })
  const report = await p.evaluate(() => {
    const { renderer: r } = ys,
      gl = r.getContext()
    const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2')
    const queries = [],
      samples = []
    let last = 0
    const original = r.render.bind(r)
    r.render = (scene, cam) => {
      if (scene !== ys.world.scene || cam !== ys.c.active || !ys.c.drag) return original(scene, cam)
      const t = performance.now()
      const q = ext ? gl.createQuery() : null
      if (q) gl.beginQuery(ext.TIME_ELAPSED_EXT, q)
      original(scene, cam)
      if (q) gl.endQuery(ext.TIME_ELAPSED_EXT)
      const rec = {
        tri: r.info.render.triangles,
        calls: r.info.render.calls,
        cpu: performance.now() - t,
        dt: last ? t - last : 0,
      }
      if (q) queries.push([q, rec])
      samples.push(rec)
      last = t
    }
    window.gestureSamples = async () => {
      for (
        let i = 0;
        i < 40 && queries.length && !gl.getQueryParameter(queries.at(-1)[0], gl.QUERY_RESULT_AVAILABLE);
        i++
      )
        await new Promise((r) => requestAnimationFrame(r))
      const valid = ext && !gl.getParameter(ext.GPU_DISJOINT_EXT)
      for (const [q, sample] of queries) {
        if (valid && gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE))
          sample.gpu = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6
        gl.deleteQuery(q)
      }
      queries.length = 0
      last = 0
      return samples.splice(0)
    }
    const debug = gl.getExtension('WEBGL_debug_renderer_info')
    return {
      viewport: [innerWidth, innerHeight],
      gpu: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : null,
      cases: {},
    }
  })
  if (process.env.SLOW)
    await session.send('Emulation.setCPUThrottlingRate', { rate: Number(process.env.SLOW) })
  const state = () =>
    p.evaluate(() => {
      const { c, world, renderer: r } = ys
      const mesh = world.scene.getObjectByName('housing-shells')
      return {
        drag: c.drag,
        w: c.state.width,
        center: c.state.center.toArray(),
        yaw: c.state.yaw,
        ratio: r.getPixelRatio(),
        tri: r.info.render.triangles,
        dirty: r.shadowMap.needsUpdate,
        restored: !Array.isArray(mesh.material) && !mesh.geometry.groups.length,
        frame: r.info.render.frame,
      }
    })
  const frames = () =>
    p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  for (const name of ['overview', 'pinch', 'orbit', 'pan', 'close']) {
    await p.evaluate((n) => {
      ys.c.go(n === 'overview' || n === 'pinch' ? 'all' : 'tower', true)
      if (n === 'close') ys.c.zoom(0.29)
    }, name)
    await p.waitForTimeout(420)
    const start = await state()
    const coords = (i) => {
      const x = report.viewport[0] / 2,
        y = report.viewport[1] / 2
      if (name === 'pinch')
        return [
          [x - 24 - 130 * i, y],
          [x + 24 + 130 * i, y],
        ]
      if (name === 'pan')
        return [
          [x - 120 + 135 * i, y - 56 + 40 * i],
          [x + 12 + 135 * i, y + 56 + 40 * i],
        ]
      return [[x - 120 + 240 * i, y - 15 + 30 * i]]
    }
    await send('touchStart', coords(0))
    const count = Number(process.env.FRAMES || 64)
    for (let j = 1; j <= count; j++) await send('touchMove', coords(j / count))
    await frames()
    const moved = await state()
    assert(moved.drag, name)
    assert(moved.restored)
    if (!baseline) assert(moved.ratio < start.ratio, name + ' motion resolution')
    if (process.env.SHOTS_PREFIX) await shot(p, name, process.env.SHOTS_PREFIX)
    await send('touchEnd', [])
    await p.waitForTimeout(380)
    const end = await state()
    if (process.env.SHOTS_PREFIX) await shot(p, name, process.env.SHOTS_PREFIX + 'end-')
    const rows = await p.evaluate(() => window.gestureSamples())
    const q = (k, t = 0.5) => {
      const v = rows
        .map((s) => s[k])
        .filter((x) => x > 0)
        .sort((a, b) => a - b)
      return v.length ? Number(v[Math.floor((v.length - 1) * t)].toFixed(3)) : null
    }
    const rec = {
      scale: moved.ratio,
      frames: rows.length,
      tri: q('tri'),
      calls: q('calls'),
      cpu: q('cpu'),
      gpu: q('gpu'),
      gpu95: q('gpu', 0.95),
      dt95: q('dt', 0.95),
      rest: end.tri,
    }
    report.cases[name] = rec
    console.log(name, JSON.stringify(rec))
    assert(!end.drag && start.ratio === end.ratio && !end.dirty && end.restored)
    if (!baseline && !wide)
      assert(
        rec.tri < (['overview', 'pinch'].includes(name) ? 3400000 : 2300000),
        name + ' triangle budget',
      )
    if (process.env.LITE && !wide && !baseline) {
      assert(rec.tri < 1700000 && rec.rest < 350000, name + ' lite geometry')
    }
    assert(rows.length >= 5)
    if (name === 'pan')
      assert(
        Math.abs(moved.w / start.w - 1) < 0.015 &&
          moved.center.some((x, i) => Math.abs(x - start.center[i]) > 2),
      )
    else if (name === 'pinch') assert(moved.w < start.w * 0.25)
    else assert(Math.abs(moved.yaw - start.yaw) > 0.3)
  }
  if (!baseline) {
    // A final stationary frame is required even if the sim has stopped and
    // the cancelled pointers release without moving the camera again.
    await p.evaluate(() => {
      ys.world.sim.paused = true
      ys.day.running = false
      ys.setQuality(true)
      ys.c.go('tower', true)
    })
    await frames()
    const full = await state()
    await send('touchStart', [
      [110, 192],
      [245, 192],
    ])
    await send('touchMove', [
      [125, 202],
      [260, 202],
    ])
    await frames()
    const still = await state()
    assert(still.drag && still.ratio < full.ratio)
    assert(Math.abs(still.w - full.w) < 0.001)
    await send('touchCancel', [])
    await frames()
    const restored = await state()
    assert(
      !restored.drag &&
        restored.ratio === full.ratio &&
        restored.frame > still.frame &&
        restored.restored &&
        !restored.dirty,
    )
  }
  assert.deepEqual(errors, [])
  if (process.env.REPORT) await fs.writeFile(process.env.REPORT, JSON.stringify(report, null, 2) + '\n')
} finally {
  await browser.close()
}
