import assert from 'node:assert/strict'
import { launch, open, shot } from './browser.mjs'
const b = await launch()
async function run(touch) {
  const { page: p, errors } = await open(b, touch ? 390 : 1440, touch ? 844 : 900, touch, {
    reducedMotion: 'reduce',
  })
  const prefix = touch ? 'mobile-' : ''
  const settle = () =>
    p.evaluate(() => new Promise((f) => requestAnimationFrame(() => requestAnimationFrame(f))))
  const id = await p.evaluate((reverse) => {
    const { c, world: w } = ys
    const t = w.trial.run
    w.sim.paused = true
    t.direction = reverse ? -1 : 1
    t.previous = t.current = t.first + 111
    w.trial.update(0)
    c.cancel()
    c.state.width = reverse ? 44 : 86
    c.state.center.fromArray(t.path.at(t.current))
    c.state.pitch = 0.44
    c.state.yaw = 4.31
    c.apply()
    return t.id
  }, touch)
  await settle()
  const hit = await p.evaluate((touch) => {
    const { world: w, c, picker } = ys
    for (const coach of w.trial.group.children) {
      const v = coach.position.clone()
      v.y += 1.94
      v.project(c.active)
      const x = Math.round(((1 + v.x) * c.w) / 2),
        y = Math.round(((1 - v.y) * c.h) / 2)
      if (document.elementFromPoint(x, y)?.id !== 'view') continue
      const target = picker.pick(x, y, touch)
      if (target?.id === w.trial.run.id) return { x, y, label: target.label }
    }
  }, touch)
  assert.ok(hit)
  assert.match(hit.label, /양산선.*시운전/)
  await shot(p, 'yangsan-select', prefix)
  if (touch) await p.touchscreen.tap(hit.x, hit.y)
  else await p.mouse.click(hit.x, hit.y)
  await p.waitForFunction((id) => ys.explorer.tracking === id, id, { timeout: 5000 })
  await settle()
  assert.equal(await p.locator('#field-name').innerText(), '도시철도 양산선 시운전')
  await shot(p, 'yangsan-follow', prefix)
  const check = await p.evaluate(() => {
    const { c, world: w, explorer: e } = ys
    const { run, group, update } = w.trial
    const min = run.first + 9.5,
      max = run.last - 9.5
    let frames = 0,
      split = 0,
      fail = 0,
      los = 0,
      defaultIsLine2 = true
    for (let i = 0; i <= 316; i++) {
      const s = run.direction === 1 ? min + ((max - min) * i) / 316 : max - ((max - min) * i) / 316
      run.current = run.previous = s
      update(0)
      e.snap = true
      e.tick(0.05)
      const cam = c.active
      const centre = cam.position.clone().fromArray(run.path.at(s))
      centre.y += 1.89
      const pt = centre.clone().project(cam)
      if (Math.abs(pt.x) > 0.71 || Math.abs(pt.y) > 0.824 || pt.z > 1) fail++
      if (w.obstacles.sweep(cam.position, centre, 0.1, true) < 1) los++
      const [a, b] = group.children
      split = Math.max(split, Math.abs(a.position.distanceTo(b.position) - 9.34))
      defaultIsLine2 &&= w.trains.includes(w.findTrain())
      frames++
    }
    run.current = run.previous = run.direction === 1 ? max + 1 : min - 1
    e.tick(0.05)
    return { mode: e.mode, frames, split, fail, los, defaultIsLine2 }
  })
  console.log(hit, check)
  assert.equal(check.mode, 'diorama')
  assert.equal(check.fail, 0)
  assert.equal(check.los, 0)
  assert.ok(check.defaultIsLine2 && check.split < 0.045)
  assert.deepEqual(errors, [])
  await p.close()
}
try {
  await run(false)
  await run(true)
} finally {
  await b.close()
}
