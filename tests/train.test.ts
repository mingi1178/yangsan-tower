import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { TrainRun } from '../src/sim/train'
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
