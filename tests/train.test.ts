import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { TrainRun, COACHES, CAR_SPAN, HALF, DOORS } from '../src/sim/train'
import station from '../data/overrides/station.json'
import { Simulation, STEP } from '../src/sim/path'

const routes = JSON.parse(readFileSync('public/scene/mobility.json', 'utf8')).paths
for (const r of routes.filter((r: { mode: string }) => r.mode === 'rail'))
  test(r.id + ' station stop, dwell, continuity and run identity', () => {
    const run = new TrainRun(r)
    let dwell = 0,
      stops = 0,
      last = run.id
    for (let i = 0; i < 16000; i++) {
      run.tick(STEP)
      if (run.id === last) assert.ok(run.current >= run.previous && run.current - run.previous < 0.86)
      last = run.id
      if (run.dwell > 0) {
        assert.equal(run.current, run.stop)
        assert.equal(run.speed, 0)
        dwell++
      } else if (dwell) {
        assert.equal(dwell, 240)
        stops++
        dwell = 0
        if (stops === 3) break
      }
    }
    assert.equal(stops, 3)
    assert.equal(run.run, 3)
  })
test('fixed step and pause', () => {
  function replay(fps: number) {
    const run = new TrainRun(routes[0]),
      sim = new Simulation((dt) => run.tick(dt))
    for (let i = 0; i < fps * 92; i++) sim.tick(1 / fps)
    const f = run.follow(sim.alpha)
    sim.paused = true
    sim.tick(1)
    assert.equal(f.sM, run.follow(sim.alpha).sM)
    return f.sM
  }
  assert.ok(Math.abs(replay(30) - replay(60)) < 1e-8)
})

test('Namyangsan · every coach door aligns on the correct platform at a stop', () => {
  const { angle, x, z, stop } = station
  const c = Math.cos(angle),
    s = Math.sin(angle)
  let checked = 0
  for (const r of routes.filter((r: { mode: string }) => r.mode === 'rail')) {
    const train = new TrainRun(r)
    for (let i = 0; i < COACHES; i++) {
      const d = train.stop + HALF - (i + 0.5) * CAR_SPAN
      const a = train.path.at(d - 5.9),
        b = train.path.at(d + 5.9)
      const k = Math.hypot(b[0] - a[0], b[2] - a[2])
      const tx = (b[0] - a[0]) / k,
        tz = (b[2] - a[2]) / k
      for (const door of DOORS) {
        const worldX = (a[0] + b[0]) * 0.5 + tx * door - tz * 1.456 - x
        const worldZ = (a[2] + b[2]) * 0.5 + tz * door + tx * 1.456 - z
        const along = c * worldX - s * worldZ
        const lateral = s * worldX + c * worldZ
        const sign = r.id === 'track-A' ? 1 : -1
        const target = stop + sign * ((2.5 - i) * CAR_SPAN + door)
        assert.ok(Math.abs(target - along) < 0.003)
        assert.ok(sign * lateral < 3.73 && sign * lateral > 3.55)
        assert.equal(a[1], station.rail)
        assert.equal(b[1], station.rail)
        checked++
      }
    }
  }
  assert.equal(checked, 48)
})

test('paired doors stay locked on approach, pause with dwell, then close before motion', () => {
  const rail = routes.filter((r: { mode: string }) => r.mode === 'rail')
  const runs = [new TrainRun(rail[0]), new TrainRun(rail[1], rail[1].stops[0].sM - 491)]
  const sim = new Simulation((dt) => runs.forEach((t) => t.tick(dt)))
  const seen = new Set<string>()
  for (let i = 0; i < 1800; i++) {
    sim.tick(STEP)
    for (const run of runs) {
      const f = run.openFraction
      assert.ok(f >= 0 && f <= 1)
      if (run.speed > 0 || run.dwell < 0.83 || run.dwell > 11.48) assert.equal(f, 0)
      if (run.dwell > 2.36 && run.dwell < 10.27) assert.equal(f, 1)
      if (f > 0) {
        assert.equal(run.current, run.stop)
        assert.equal(run.speed, 0)
        if (f < 1 && !seen.has(run.id)) {
          seen.add(run.id)
          sim.paused = true
          sim.tick(0.5)
          assert.equal(run.openFraction, f)
          sim.paused = false
        }
      }
    }
  }
  assert.deepEqual([...seen], ['track-A-1', 'track-B-1'])
  assert.deepEqual(
    runs.map((t) => t.destination),
    ['양산', '장산'],
  )
  assert.ok(runs.every((t) => t.departing && t.speed > 0))
})
