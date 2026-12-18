// T2c round 3 test-analysis probes (rev-ta). Copy into tests/ of a tree with the T2c-3 commit (they import
// ./curves-draw and ./realism) and run one file at a time:
//   node --import tsx --test tests/t2c3-probe.test.ts
// Each probe drives the real Traffic.tick() and reads a decision literally. The header of each test names the mutant it
// kills or the finding it shows.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Network, Route } from '../src/model'
import { Path, STEP } from '../src/sim/path'
import { Traffic, Vehicle } from '../src/sim/traffic'
import { draw, network, route } from './curves-draw'
import { Realism } from './realism'

const BEND = 5,
  BAR = 2
// D2's window, written out (not imported: a probe that read windowOf would move its own straights with a mutated window).
const windowOf = (vLow: number) => 4.8 * vLow + 14.4
const DRIVERS: [number, number][] = [
  [0, 0.9],
  [0, 1.0],
  [0, 1.07],
  [1, 0.95],
  [2, 0.865],
]
const SERIALS = [1, 2, 3, 4, 5, 6, 7, 8, 101, 102, 103, 12345]

interface Trace {
  d: number[]
  v: number[]
  cmd: number[]
  why: number[]
  brake: boolean[]
}
function drive(
  net: Network,
  first: string,
  serial: number,
  kind: number,
  factor: number,
  until: number,
) {
  const t = new Traffic(net, 0)
  // rand 0.01: the first branch at every fork.
  const car = new Vehicle(serial, t.lanes.get(first)!, kind, 0, factor, () => 0.01)
  t.active.push(car)
  const r: Trace = { d: [], v: [], cmd: [], why: [], brake: [] }
  for (let k = 0; k < 20 * 300 && car.d < until && t.active.includes(car); k++) {
    t.tick(STEP, false)
    r.d.push(car.d)
    r.v.push(car.speed)
    r.cmd.push(car.cmd)
    r.why.push(car.prevWhy)
    r.brake.push(car.brake)
  }
  return { t, car, r }
}
/** Largest rise-then-fall of the speed between d0 and d1, and brake-light switch-ons there. */
function saw(r: Trace, d0: number, d1: number) {
  let lo = Infinity,
    hi = -Infinity,
    worst = 0,
    on = 0
  for (let i = 1; i < r.v.length; i++) {
    if (r.d[i] < d0 || r.d[i] > d1) continue
    if (r.v[i] < lo) lo = hi = r.v[i]
    hi = Math.max(hi, r.v[i])
    worst = Math.max(worst, Math.min(hi - lo, hi - r.v[i]))
    if (r.brake[i] && !r.brake[i - 1]) on++
  }
  return { worst, on }
}

// ------------------------------------------------------------------------------------------------ D2 in four topologies
type Topo = 'one lane' | 'two lanes (1:1)' | 'a fork' | 'a merge'
const TOPOS: Topo[] = ['one lane', 'two lanes (1:1)', 'a fork', 'a merge']
const LEAD = 250
/** Two R arcs (left, then right) with `straight` m between them, drawn as one lane or split in the middle of the straight. */
function twoArcs(topo: Topo, straight: number, R = 15, speed = 13.9) {
  const pen = { x: 0, z: 0, phi: 0.3 }
  if (topo === 'one lane') {
    const pts = draw(pen, [
      { line: LEAD },
      { arc: Math.PI / 2, R },
      { line: straight },
      { arc: -Math.PI / 2, R },
      { line: 200 },
    ])
    return network([route('a', pts, speed)])
  }
  const a = draw(pen, [{ line: LEAD }, { arc: Math.PI / 2, R }, { line: straight / 2 }])
  const at = { ...pen }
  const b = draw(pen, [{ line: straight / 2 }, { arc: -Math.PI / 2, R }, { line: 200 }])
  const routes: Route[] = []
  if (topo === 'a fork') {
    routes.push(route('a', a, speed, ['b', 'c'], [0.5, 0.5]))
    routes.push(route('c', draw({ ...at, phi: at.phi + 0.9 }, [{ line: 120 }]), speed))
  } else routes.push(route('a', a, speed, ['b']))
  routes.push(route('b', b, speed))
  if (topo === 'a merge') {
    const m = draw(
      {
        x: at.x - 100 * Math.cos(at.phi + 0.5),
        z: at.z - 100 * Math.sin(at.phi + 0.5),
        phi: at.phi + 0.5,
      },
      [{ line: 100 }],
    )
    m[m.length - 1] = [at.x, 0, at.z]
    routes.push(route('m', m, speed, ['b']))
  }
  return network(routes)
}
/** For one driver on the route from 'a': the end of the first arc's binding runs, the start of the second's, the lowest limit. */
function bindingGap(
  net: Network,
  serial: number,
  kind: number,
  factor: number,
  straight: number,
  R = 15,
) {
  const t = new Traffic(net, 0)
  const car = new Vehicle(serial, t.lanes.get('a')!, kind, 0, factor, () => 0.01)
  const mid = LEAD + (R * Math.PI) / 2 + straight / 2
  let end1 = -Infinity,
    start2 = Infinity,
    low = Infinity
  for (let i = 0; i < car.itinerary.length; i++) {
    const lane = car.itinerary[i],
      runs = lane.runs,
      free = car.freeSpeed(lane)
    for (let j = 0; j < runs.length; j += 3) {
      const lim = car.drv.aLat / runs[j + 2]
      if (lim >= free * free) continue
      const from = car.starts[i] + runs[j],
        to = car.starts[i] + runs[j + 1]
      if (to <= mid) end1 = Math.max(end1, to)
      else if (from >= mid) start2 = Math.min(start2, from)
      else return null // a run across the middle: the arcs are not apart
      low = Math.min(low, Math.sqrt(lim))
    }
  }
  return { gap: start2 - end1, end1, start2, low }
}

test('D2 1.5 x window (one lane, two lanes 1:1, a fork, a merge): with the binding runs 1.5 x the window of the lower limit apart, every driver speeds up by 1 m/s or more between them [kills window-1.6x, window-huge behaviourally]', () => {
  const bad: string[] = []
  let n = 0
  for (const topo of TOPOS)
    for (const serial of SERIALS.slice(0, 6))
      for (const [kind, factor] of DRIVERS) {
        // Find the straight that puts this driver's binding runs 1.52 windows apart (two corrections: the runs shift with it).
        let straight = 90,
          g = bindingGap(twoArcs(topo, straight), serial, kind, factor, straight)
        for (let k = 0; k < 8 && g && Math.abs(g.gap / windowOf(g.low) - 1.52) > 0.02; k++) {
          straight += 1.52 * windowOf(g.low) - g.gap + (k > 3 ? 0.5 * (k - 3) : 0)
          g = bindingGap(twoArcs(topo, straight), serial, kind, factor, straight)
        }
        assert.ok(g, `${topo}: the arcs merged`)
        const ratio = g.gap / windowOf(g.low)
        assert.ok(ratio > 1.49 && ratio < 1.58, `${topo}: gap ratio ${ratio.toFixed(3)}`)
        const net = twoArcs(topo, straight)
        const { r } = drive(net, 'a', serial, kind, factor, g.start2 + 5)
        const top = Math.max(...r.v.filter((_, i) => r.d[i] > g!.end1 && r.d[i] < g!.start2))
        n++
        if (top < g.low + 1)
          bad.push(
            `${topo}, serial ${serial} kind ${kind} f ${factor}: top ${top.toFixed(2)} for the limit ${g.low.toFixed(2)} (gap ${g.gap.toFixed(1)} m = ${ratio.toFixed(2)} windows)`,
          )
      }
  assert.equal(n, 4 * 30)
  assert.deepEqual(bad, [])
})

test('D2 inside the window across a 1:1 joint (and one lane, a fork, a merge, the same drawing): no rise-and-fall over 0.5 m/s and no brake-light switch-on between the arcs', () => {
  const bad: string[] = []
  const straight = 40,
    R = 15
  for (const topo of TOPOS) {
    const net = twoArcs(topo, straight, R)
    const c1 = LEAD + (R * Math.PI) / 4,
      c2 = LEAD + (R * Math.PI) / 2 + straight + (R * Math.PI) / 4
    for (const serial of SERIALS)
      for (const [kind, factor] of DRIVERS) {
        const { r } = drive(net, 'a', serial, kind, factor, c2 + 20)
        const s = saw(r, c1, c2)
        if (s.worst > 0.5 || s.on > 0)
          bad.push(
            `${topo}, serial ${serial} kind ${kind} f ${factor}: sawtooth ${s.worst.toFixed(2)}, switch-ons ${s.on}`,
          )
      }
  }
  assert.deepEqual(bad.slice(0, 10), [], bad.length + ' bad')
})

test('D2 the window is that of the lower limit: R 15, a straight of 1.3 windows of the R 15 limit (under the window of the R 60 limit), R 60; the car speeds up by 2 m/s or more between them [kills chain-window-higher]', () => {
  const R1 = 15,
    R2 = 60
  const make = (straight: number) =>
    network([
      route(
        'a',
        draw({ x: 0, z: 0, phi: 0.3 }, [
          { line: LEAD },
          { arc: Math.PI / 2, R: R1 },
          { line: straight },
          { arc: -Math.PI / 2, R: R2 },
          { line: 200 },
        ]),
        16.7,
      ),
    ])
  const limits = (net: Network, serial: number, kind: number, factor: number, straight: number) => {
    const t = new Traffic(net, 0)
    const car = new Vehicle(serial, t.lanes.get('a')!, kind, 0, factor, () => 0.01)
    const lane = car.itinerary[0],
      runs = lane.runs,
      free = car.freeSpeed(lane),
      mid = LEAD + (R1 * Math.PI) / 2 + straight / 2
    let end1 = -Infinity,
      start2 = Infinity,
      low1 = Infinity,
      low2 = Infinity
    for (let j = 0; j < runs.length; j += 3) {
      const lim = car.drv.aLat / runs[j + 2]
      if (lim >= free * free) continue
      if (runs[j + 1] <= mid) {
        end1 = Math.max(end1, runs[j + 1])
        low1 = Math.min(low1, Math.sqrt(lim))
      } else if (runs[j] >= mid) {
        start2 = Math.min(start2, runs[j])
        low2 = Math.min(low2, Math.sqrt(lim))
      } else return null
    }
    return { gap: start2 - end1, end1, start2, low1, low2 }
  }
  const bad: string[] = []
  let n = 0
  for (const serial of SERIALS.slice(0, 6))
    for (const [kind, factor] of DRIVERS) {
      let straight = 60,
        g = limits(make(straight), serial, kind, factor, straight)
      for (let k = 0; k < 6 && g && Math.abs(g.gap / windowOf(g.low1) - 1.3) > 0.03; k++) {
        straight += 1.3 * windowOf(g.low1) - g.gap
        g = limits(make(straight), serial, kind, factor, straight)
      }
      assert.ok(g, 'the arcs merged')
      assert.ok(g.low2 > g.low1 + 3, `limits ${g.low1.toFixed(2)} and ${g.low2.toFixed(2)}`)
      const ratio = g.gap / windowOf(g.low1)
      // The straight is short of the window of the higher limit, so a window of the higher limit would hold the car.
      assert.ok(
        ratio > 1.25 && ratio < 1.36 && g.gap < windowOf(g.low2) - 5,
        `gap ${g.gap.toFixed(1)} ratio ${ratio.toFixed(3)}`,
      )
      const { r } = drive(make(straight), 'a', serial, kind, factor, g.start2 + 5)
      const top = Math.max(...r.v.filter((_, i) => r.d[i] > g!.end1 && r.d[i] < g!.start2))
      n++
      if (top < g.low1 + 2)
        bad.push(
          `serial ${serial} kind ${kind} f ${factor}: top ${top.toFixed(2)}, R 15 limit ${g.low1.toFixed(2)}, R 60 limit ${g.low2.toFixed(2)}`,
        )
    }
  assert.equal(n, 30)
  assert.deepEqual(bad.slice(0, 10), [], bad.length + ' bad')
})

test('D2 chain over lane joints: three arcs of falling limits (R 40, 25, 12) with close gaps on three lanes (split in the gaps) are one chain: the car brakes once, to the lowest limit, as on one lane [kills xjoint-chain-off]', () => {
  const pen = { x: 0, z: 0, phi: 0.2 }
  const l1 = draw(pen, [{ line: 250 }, { arc: Math.PI / 2, R: 40 }, { line: 12.5 }])
  const l2 = draw(pen, [{ line: 12.5 }, { arc: -Math.PI / 2, R: 25 }, { line: 10 }])
  const l3 = draw(pen, [{ line: 10 }, { arc: Math.PI / 2, R: 12 }, { line: 150 }])
  const net = network([route('a', l1, 13.9, ['b']), route('b', l2, 13.9, ['c']), route('c', l3, 13.9)])
  const end = 250 + 40 * (Math.PI / 2) + 25 + 25 * (Math.PI / 2) + 20 + 12 * (Math.PI / 2)
  const bad: string[] = []
  for (const serial of SERIALS)
    for (const [kind, factor] of DRIVERS) {
      const { r } = drive(net, 'a', serial, kind, factor, end + 20)
      const s = saw(r, 150, end)
      if (s.on > 1 || s.worst > 0.5)
        bad.push(
          `serial ${serial} kind ${kind} f ${factor}: ${s.on} switch-ons, sawtooth ${s.worst.toFixed(2)}`,
        )
    }
  assert.deepEqual(bad.slice(0, 10), [], bad.length + ' bad')
})

test('D2 a run that binds nobody starts no fill: R 25, 20 m, R 25 (one chain), then a gentle R 130 arc (stored, binding nobody) 10 m on and an R 12 15 m after it; the R 12 is far from the second R 25 (over the window), so the first two arcs and the gap between them are held at their own limit, not at the R 12 limit [kills chain-nonbinding]', () => {
  const pts = draw({ x: 0, z: 0, phi: 0.2 }, [
    { line: 250 },
    { arc: Math.PI / 2, R: 25 },
    { line: 20 },
    { arc: -Math.PI / 2, R: 25 },
    { line: 10 },
    { arc: Math.PI / 3, R: 130 },
    { line: 15 },
    { arc: -Math.PI / 2, R: 12 },
    { line: 150 },
  ])
  const net = network([route('a', pts, 13.9)])
  const lane = new Traffic(net, 0).lanes.get('a')!
  const q = (Math.PI / 2) * 25
  const b0 = 250 + q + 20,
    b1 = b0 + q,
    c0 = b1 + 10,
    c1 = c0 + (130 * Math.PI) / 3
  // The gentle arc is stored as runs (so a chain could link through it).
  let gentle = false
  for (let j = 0; j < lane.runs.length; j += 3)
    if (lane.runs[j + 1] > c0 + 10 && lane.runs[j] < c1 - 10) gentle = true
  assert.ok(gentle, 'the R 130 arc is stored')
  const bad: string[] = []
  for (const serial of SERIALS)
    for (const [kind, factor] of DRIVERS) {
      const { car, r } = drive(net, 'a', serial, kind, factor, b1)
      const free = car.freeSpeed(lane)
      for (let j = 0; j < lane.runs.length; j += 3)
        if (lane.runs[j + 1] > c0 + 10 && lane.runs[j] < c1 - 10)
          assert.ok(
            car.drv.aLat / lane.runs[j + 2] >= free * free,
            'the R 130 arc binds a driver: pick a gentler one',
          )
      const v25 = Math.sqrt(car.drv.aLat * 25),
        v12 = Math.sqrt(car.drv.aLat * 12)
      // From the middle of the first R 25 arc over the gap to the second: held at the R 25 limit (the chain of the two).
      const low = Math.min(...r.v.filter((_, i) => r.d[i] > 250 + q / 2 && r.d[i] < b0))
      if (low < v25 - 0.6)
        bad.push(
          `serial ${serial} kind ${kind} f ${factor}: ${low.toFixed(2)} from the first R 25 arc to the second (their limit ${v25.toFixed(2)}, the R 12 limit ${v12.toFixed(2)})`,
        )
    }
  assert.deepEqual(bad.slice(0, 10), [], bad.length + ' bad')
})

test('D2 an arc is its binding pieces: an R 15 arc that eases out over R 25, 40, 60 and 90 into a gentle R 140 arc (touching, stored, binding the driver not), with another R 15 arc 15 m after the gentle one (far from the binding pieces: over the window), lets the car speed up over the easing pieces [kills arc-nonbinding]', () => {
  const R = 15,
    deg = Math.PI / 180
  const pts = draw({ x: 0, z: 0, phi: 0.2 }, [
    { line: 250 },
    { arc: Math.PI / 2, R },
    { arc: 20 * deg, R: 25 },
    { arc: 20 * deg, R: 40 },
    { arc: 15 * deg, R: 60 },
    { arc: 15 * deg, R: 90 },
    { arc: 25 * deg, R: 140 },
    { line: 15 },
    { arc: -Math.PI / 2, R },
    { line: 150 },
  ])
  const net = network([route('a', pts, 13.9)])
  const lane = new Traffic(net, 0).lanes.get('a')!
  const a1 = 250 + (R * Math.PI) / 2,
    g0 = a1 + 20 * deg * (25 + 40) + 15 * deg * (60 + 90),
    g1 = g0 + 25 * deg * 140
  // The run over the gentle arc, and where it starts (it also holds the end of the easing: the cut is 1.6 x).
  let gs = Infinity
  for (let j = 0; j < lane.runs.length; j += 3)
    if (lane.runs[j + 1] > g0 + 8 && lane.runs[j] < g1 - 8) gs = Math.min(gs, lane.runs[j])
  assert.ok(gs < g0, 'the R 140 arc is stored')
  const bad: string[] = []
  let n = 0
  for (const serial of SERIALS)
    for (const [kind, factor] of DRIVERS) {
      const { car, r } = drive(net, 'a', serial, kind, factor, g0)
      const free = car.freeSpeed(lane)
      // The run over the gentle arc also holds the end of the easing (cut at 1.6 x): skip a driver it binds.
      let binds = false
      for (let j = 0; j < lane.runs.length; j += 3)
        if (
          lane.runs[j + 1] > g0 + 8 &&
          lane.runs[j] < g1 - 8 &&
          car.drv.aLat / lane.runs[j + 2] < free * free
        )
          binds = true
      if (binds) continue
      n++
      const vlim = Math.sqrt(car.drv.aLat * R)
      // Over the binding easing pieces, before the gentle run.
      const top = Math.max(...r.v.filter((_, i) => r.d[i] > a1 + 10 && r.d[i] < gs - 2))
      if (top < vlim + 1)
        bad.push(
          `serial ${serial} kind ${kind} f ${factor}: top ${top.toFixed(2)} over the easing pieces, R 15 limit ${vlim.toFixed(2)}`,
        )
    }
  assert.ok(n >= 50, 'drivers the gentle arc binds nobody for: ' + n)
  assert.deepEqual(bad.slice(0, 10), [], bad.length + ' bad')
})

// ------------------------------------------------------------------------------------------------ D3
test('D3 spawn cap over the lane horizon: a car put on a 22 m/s entry lane enters no faster than the speed from which it brakes at b / 2 to each binding run within the horizon, also beyond 125 m [kills cap-125, spawn-cap-off]', () => {
  const pts = draw({ x: 0, z: 0, phi: 0.1 }, [
    { line: 175 },
    { arc: Math.PI / 2, R: 12 },
    { line: 300 },
  ])
  const net: Network = { ...network([route('e', pts, 22)]), entries: [{ id: 'e', interval: 9 }] }
  const t = new Traffic(net, 0, 7)
  const lane = t.lanes.get('e')!
  assert.ok(lane.horizon > 200, 'horizon ' + lane.horizon.toFixed(0))
  const bad: string[] = []
  let n = 0,
    beyond = 0
  for (let k = 0; k < 20 * 150; k++) {
    const known = new Set(t.active)
    t.tick(STEP, true)
    for (const v of t.active) {
      if (known.has(v)) continue
      n++
      // v.previous: where it was put (the tick moved it on).
      const free = v.freeSpeed(lane),
        at = v.previous
      let cap = Infinity,
        capFrom = 0
      for (let j = 0; j < lane.runs.length; j += 3) {
        const from = lane.runs[j]
        if (from - at > lane.horizon) break
        const lim = v.drv.aLat / lane.runs[j + 2]
        if (lim >= free * free) continue
        const c = Math.sqrt(lim + v.drv.b * Math.max(0, from - at))
        if (c < cap) {
          cap = c
          capFrom = from - at
        }
      }
      // The speed seen is the entering speed plus one tick of the car's own acceleration.
      const entered = v.speed - v.cmd * STEP
      if (cap < free - 1 && capFrom > 125) beyond++
      if (entered > Math.min(free, cap) + 0.05)
        bad.push(
          `car ${v.serial} kind ${v.kind}: entered at ${entered.toFixed(2)}, cap ${cap.toFixed(2)} from a run ${capFrom.toFixed(0)} m on (free ${free.toFixed(2)}, b ${v.drv.b.toFixed(2)})`,
        )
    }
  }
  assert.ok(n >= 10, 'cars ' + n)
  assert.ok(beyond >= 3, 'cars capped by a run beyond 125 m: ' + beyond)
  assert.deepEqual(bad, [])
})

/** A 22 m/s lane 'a' of 300 m into lane 'b', which turns R 12 `into` m after its start; for each driver the hardest the
 * bend term brakes on the way in, against b. */
function nextLaneArc(into: number) {
  const pen = { x: 0, z: 0, phi: 0.1 }
  const a = draw(pen, [{ line: 300 }])
  const b = draw(pen, [{ line: into }, { arc: Math.PI / 2, R: 12 }, { line: 200 }])
  const net = network([route('a', a, 22, ['b']), route('b', b, 22)])
  const t0 = new Traffic(net, 0)
  const runs = t0.lanes.get('b')!.runs
  const low = Math.sqrt(2 / Math.max(...[...runs].filter((_, i) => i % 3 === 2)))
  const top = 22 * 1.07
  const bad: string[] = []
  for (const serial of SERIALS.slice(0, 6))
    for (const [kind, factor] of DRIVERS) {
      const t = new Traffic(net, 0)
      const car = new Vehicle(serial, t.lanes.get('a')!, kind, 0, factor, () => 0.5)
      car.speed = car.freeSpeed(t.lanes.get('a')!)
      t.active.push(car)
      let worst = 0
      for (let k = 0; k < 20 * 60 && car.d < 300 + into; k++) {
        t.tick(STEP, false)
        if (car.prevWhy === BEND) worst = Math.max(worst, -car.cmd)
      }
      if (worst > 0.6 * car.drv.b + 0.1)
        bad.push(
          `serial ${serial} kind ${kind} f ${factor}: the bend term brakes at ${worst.toFixed(2)} (b ${car.drv.b.toFixed(2)})`,
        )
    }
  return { horizon: t0.lanes.get('a')!.horizon, need: (top * top - low * low) / 2 + 25, bad }
}

test('D3 horizon over the next lanes: a 22 m/s lane whose successor turns R 12 60 m after the joint looks ahead the braking distance to that limit (b / 2, + 25 m), and its cars brake for it at about b / 2, not harder [kills horizon-own-lane]', () => {
  const r = nextLaneArc(60)
  assert.ok(
    r.horizon >= r.need - 1e-6,
    `horizon of a ${r.horizon.toFixed(0)}, braking distance + 25 = ${r.need.toFixed(0)}`,
  )
  assert.deepEqual(r.bad.slice(0, 10), [], r.bad.length + ' bad')
})

test('D3 horizon over the next lanes, run past 125 m: the same with the R 12 arc 150 m after the joint (inside the braking distance, beyond 125 m) [FINDING on 0d6c063: horizonOf only grows from runs within 125 m of the lane end]', () => {
  const r = nextLaneArc(150)
  assert.ok(
    r.horizon >= r.need - 1e-6,
    `horizon of a ${r.horizon.toFixed(0)}, braking distance + 25 = ${r.need.toFixed(0)}`,
  )
  assert.deepEqual(r.bad.slice(0, 10), [], r.bad.length + ' bad')
})

test('D3 hysteresis on the bend state, not on why: a car whose bend term is on (braking at 0.3 b for an arc 80 m ahead) and whose last tick was set by another term keeps braking for the arc [kills hyst-why]', () => {
  const pts = draw({ x: 0, z: 0, phi: 0.4 }, [
    { line: 300 },
    { arc: Math.PI / 2, R: 20 },
    { line: 150 },
  ])
  const net = network([route('a', pts, 13.9)])
  const bad: string[] = []
  let n = 0
  for (const serial of SERIALS.slice(0, 6))
    for (const [kind, factor] of DRIVERS) {
      const t = new Traffic(net, 0)
      const lane = t.lanes.get('a')!
      const car = new Vehicle(serial, lane, kind, 0, factor, () => 0.5)
      let q = 0
      for (let j = 0; j < lane.runs.length; j += 3) if (lane.runs[j + 2] > lane.runs[q + 2]) q = j
      const vb = Math.sqrt(car.drv.aLat / lane.runs[q + 2]),
        N = 0.3 * car.drv.b,
        D = 80
      car.d = car.previous = lane.runs[q] - D
      // The speed from which a constant N brings the car to the run's limit (+ the slack) at its start.
      car.speed = Math.sqrt((vb + 0.15) ** 2 + 2 * N * D)
      if (car.speed > car.freeSpeed(lane)) continue
      n++
      car.cmd = car.bendA = -N
      car.bendOn = true
      car.prevWhy = 1 // LEADER: the last tick was set by a leader that has gone
      t.active.push(car)
      t.tick(STEP, false)
      // The term keeps its need (a release would lift the command by 2.2 m/s³ x 0.05 s = 0.11 m/s²).
      if (!car.bendOn || car.prevWhy !== BEND || car.cmd > -N + 0.05)
        bad.push(
          `serial ${serial} kind ${kind} f ${factor}: bendOn ${car.bendOn}, why ${car.prevWhy}, cmd ${car.cmd.toFixed(2)} (need about ${(-N).toFixed(2)})`,
        )
    }
  assert.ok(n >= 20, 'drivers ' + n)
  assert.deepEqual(bad.slice(0, 10), [], bad.length + ' bad')
})

test('D1 dead band: a car 0.32 m/s over the limit inside a long arc is pulled back without the brake light, for 2 s (not one tick) [kills dead0]', () => {
  const pts = draw({ x: 0, z: 0, phi: 0.2 }, [{ line: 200 }, { arc: Math.PI, R: 40 }, { line: 100 }])
  const net = network([route('a', pts, 13.9)])
  const bad: string[] = []
  for (const serial of SERIALS)
    for (const [kind, factor] of DRIVERS) {
      const t = new Traffic(net, 0)
      const lane = t.lanes.get('a')!
      const car = new Vehicle(serial, lane, kind, 0, factor, () => 0.5)
      const mid = 200 + 40 * (Math.PI / 4)
      let j = -1
      for (let q = 0; q < lane.runs.length; q += 3)
        if (lane.runs[q] <= mid && lane.runs[q + 1] > mid + 40) j = q
      assert.ok(j >= 0, 'a run holds the middle of the arc')
      const vb = Math.sqrt(car.drv.aLat / lane.runs[j + 2])
      if (!(vb < car.freeSpeed(lane))) continue
      car.d = car.previous = mid
      car.speed = vb + 0.32
      t.active.push(car)
      let on = 0
      for (let k = 0; k < 40; k++) {
        t.tick(STEP, false)
        if (car.brake) on++
      }
      if (on)
        bad.push(`serial ${serial} kind ${kind} f ${factor}: brake light on for ${on} of 40 ticks`)
    }
  assert.deepEqual(bad.slice(0, 10), [], bad.length + ' bad')
})

test('D3 attribution: a car whose hard brake for a bar lets go while the bend term is on (the city case on yangsan-s) has no tick reported as the bend term with a deceleration over b [FINDING on 0d6c063]', () => {
  const pts = draw({ x: 0, z: 0, phi: 0.4 }, [
    { line: 300 },
    { arc: Math.PI / 2, R: 20 },
    { line: 150 },
  ])
  const net = network([route('a', pts, 13.9)])
  const bad: string[] = []
  for (const serial of SERIALS)
    for (const [kind, factor] of DRIVERS) {
      const t = new Traffic(net, 0)
      const lane = t.lanes.get('a')!
      const car = new Vehicle(serial, lane, kind, 0, factor, () => 0.5)
      let q = 0
      for (let j = 0; j < lane.runs.length; j += 3) if (lane.runs[j + 2] > lane.runs[q + 2]) q = j
      // Braking hard for a bar that has just let it go (the bar term is gone this tick), 35 m before the arc's sharp run.
      car.d = car.previous = lane.runs[q] - 35
      car.speed = Math.min(13, car.freeSpeed(lane))
      car.cmd = -4.6
      car.prevWhy = BAR
      t.active.push(car)
      let worst = 0,
        ticks = 0
      for (let k = 0; k < 40; k++) {
        t.tick(STEP, false)
        if (car.prevWhy !== BEND) continue
        ticks++
        worst = Math.max(worst, -car.cmd - car.drv.b)
      }
      if (ticks && worst > 0.05)
        bad.push(`serial ${serial} kind ${kind} f ${factor}: a bend tick at ${worst.toFixed(2)} over b`)
    }
  assert.deepEqual(bad.slice(0, 6), [], bad.length + ' of 60 drivers')
})

// ------------------------------------------------------------------------------------------------ cursor
test('D5 cursor: a car driven through three lanes of arcs passes each run once (the scan goes on from where it was; it does not start over each tick) [kills rescan-0, rescan-prev]', () => {
  const pen = { x: 0, z: 0, phi: 0.3 }
  // One pen: each lane starts where the one before ends.
  const lanes = [0, 1, 2].map((i) =>
    draw(pen, [{ line: 40 }, { arc: ((i % 2 ? -1 : 1) * Math.PI) / 2, R: 15 }, { line: 40 }]),
  )
  const net = network(lanes.map((p, i) => route('l' + i, p, 13.9, i < 2 ? ['l' + (i + 1)] : [])))
  const t = new Traffic(net, 0)
  const car = new Vehicle(1, t.lanes.get('l0')!, 0, 0, 1, () => 0.5)
  t.active.push(car)
  const runs = [0, 1, 2].reduce((s, i) => s + t.lanes.get('l' + i)!.runs.length / 3, 0)
  const end = car.starts[2] + t.lanes.get('l2')!.runs[t.lanes.get('l2')!.runs.length - 2] + 1
  for (let k = 0; k < 20 * 120 && t.active.includes(car) && car.d < end; k++) t.tick(STEP, false)
  assert.ok(
    car.d >= end,
    'the car got past the last run: ' + car.d.toFixed(1) + ' of ' + end.toFixed(1),
  )
  assert.ok(runs > 9, 'runs ' + runs)
  // Each run is passed once; the last one or two may still wait for the cursor (a quiet tick does not move it).
  assert.ok(t.bendVisits <= runs && t.bendVisits >= runs - 2, `visits ${t.bendVisits} for ${runs} runs`)
})

// ------------------------------------------------------------------------------------------------ kit and display
test('K3 latLanes: a lane with about 2 % of its ticks over 3 m/s² is listed (the line is 1 %, not 5 %) [T2c-2 probe, not adopted; kills kit-latlanes-5pc]', () => {
  const pts = draw({ x: 0, z: 0, phi: 0.4 }, [
    { line: 300 },
    { arc: Math.PI / 2, R: 20 },
    { line: 1200 },
  ])
  const t = new Traffic(network([route('a', pts, 13.9)]), 0)
  const kit = new Realism(t)
  const v = new Vehicle(1, t.lanes.get('a')!, 0, 0, 1, () => 0.5)
  v.drv.aLat = 100
  t.active.push(v)
  for (let k = 0; k < 20 * 200 && t.active.includes(v); k++) kit.step(STEP)
  const lanes = kit.report(200 / 3600).detail.latLanes as [string, number][]
  assert.equal(lanes.length, 1, JSON.stringify(lanes))
  assert.ok(lanes[0][1] > 0.01 && lanes[0][1] < 0.05, 'share ' + lanes[0][1])
})

test('K3 floorBend counts the bend term only: a car that brakes at the floor for a much slower next lane is counted as floorNext, not floorBend (the bend slot is 0 by construction, so only another slot can show a misread) [kills kit-floorbend-next]', () => {
  const pen = { x: 0, z: 0, phi: 0.3 }
  const a = draw(pen, [{ line: 200 }]),
    b = draw(pen, [{ line: 200 }])
  const t = new Traffic(network([route('a', a, 22, ['b']), route('b', b, 5)]), 0)
  const kit = new Realism(t)
  const v = new Vehicle(1, t.lanes.get('a')!, 0, 0, 1, () => 0.5)
  v.d = v.previous = 180
  v.speed = 22
  t.active.push(v)
  for (let k = 0; k < 20 * 20 && t.active.includes(v); k++) kit.step(STEP)
  const r = kit.report(20 / 3600)
  assert.ok(
    r.safety.floorNext > 0,
    'the set-up brakes at the floor for the next lane: ' + JSON.stringify(r.safety),
  )
  assert.equal(r.safety.floorBend, 0)
})

test('brake light: on above 0.4 m/s² (lifting off the pedal in gear slows a car by 0.3 to 0.5 m/s²), and once on it stays on down to 0.12 m/s² [kills brake-no-hyst, brake-on-024]', () => {
  const pts = draw({ x: 0, z: 0, phi: 0.2 }, [{ line: 200 }, { arc: Math.PI, R: 40 }, { line: 100 }])
  const net = network([route('a', pts, 13.9)])
  // over: speed above vb + 0.15 (m/s). Inside the run the pull is 2 * over - 0.2 m/s².
  const result = (was: boolean, over: number, lo: number, hi: number) => {
    const t = new Traffic(net, 0)
    const lane = t.lanes.get('a')!
    const car = new Vehicle(3, lane, 0, 0, 1, () => 0.5)
    const mid = 200 + 40 * (Math.PI / 2)
    let j = 0
    for (let q = 0; q < lane.runs.length; q += 3)
      if (lane.runs[q] <= mid && lane.runs[q + 1] > mid) j = q
    const vb = Math.sqrt(car.drv.aLat / lane.runs[j + 2])
    car.d = car.previous = mid
    car.speed = vb + 0.15 + over
    car.cmd = car.bendA = -(2 * over - 0.2)
    car.bendOn = true
    car.brake = was
    t.active.push(car)
    const x = car.speed
    t.tick(STEP, false)
    const dec = (x - car.speed) / STEP
    assert.ok(dec > lo && dec < hi, 'deceleration ' + dec.toFixed(3))
    return car.brake
  }
  assert.equal(result(true, 0.19, 0.13, 0.23), true, 'a light that is on stays on at 0.18 m/s²')
  assert.equal(
    result(false, 0.19, 0.13, 0.23),
    false,
    'a light that is off does not come on at 0.18 m/s²',
  )
  assert.equal(result(true, 0.25, 0.25, 0.35), true, 'a light that is on stays on at 0.3 m/s²')
  assert.equal(
    result(false, 0.25, 0.25, 0.35),
    false,
    'a light that is off does not come on at 0.3 m/s² (a lift-off)',
  )
  assert.equal(result(false, 0.325, 0.4, 0.5), true, 'a pull of 0.45 m/s² switches the light on')
  assert.equal(result(true, 0.15, 0.05, 0.15), false, 'a pull of 0.1 m/s² switches it off')
})

void Path
