// The report-only fields of the measurement kit (stopped, stoppedZone, phaseWasted) on a small network with
// known answers. The traffic tick is replaced by a no-op so that the cars stay where the test puts them and
// the signals stay in the phase and mode the test forces.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { STEP } from '../src/sim/path'
import { Traffic, Vehicle } from '../src/sim/traffic'
import { draw, network, route } from './curves-draw'
import { Realism } from './realism'
import type { Network } from '../src/model'

const lane = (id: string, points: number[][], speed: number, next: string[]) => ({
  id,
  mode: 'car' as const,
  points,
  stops: [],
  name: id,
  speedMps: speed,
  next,
  sM: [],
  sourceWayIds: [],
})
const move = (id: string, enter: string, sM: number) => ({
  id,
  enter,
  exit: ['X'],
  sM,
  clearM: 20,
  group: id,
  conflicts: [],
})
const row = (z: number) => [
  [-200, 0, z],
  [200, 0, z],
]
// Lanes are 400 m long. A has two gates: a (zone x, line at 150 m) and c (zone y, line at 300 m).
// A2 has a2 (x) and B has b (x), both at 300 m; B runs at 16 m/s, so its near window is 40 m instead of 30 m.
// G has the merge gate g (zone m) at 300 m. X has no gate.
const net = (): Network => ({
  paths: [
    lane('A', row(0), 8, ['X']),
    lane('A2', row(10), 8, ['X']),
    lane('B', row(20), 16, ['X']),
    lane('G', row(30), 8, ['X']),
    lane(
      'X',
      [
        [200, 0, 0],
        [400, 0, 0],
      ],
      8,
      [],
    ),
  ],
  junctions: [
    {
      id: 'x',
      kind: 'signal',
      movements: [move('a', 'A', 150), move('a2', 'A2', 300), move('b', 'B', 300)],
    },
    { id: 'y', kind: 'signal', movements: [move('c', 'A', 300)] },
    { id: 'm', kind: 'merge', movements: [move('g', 'G', 300)] },
  ],
  signals: [
    {
      id: 'x',
      phases: [
        { seconds: 30, kind: 'veh', allow: ['a', 'a2'] },
        { seconds: 30, kind: 'veh', allow: ['b'] },
        { seconds: 10, kind: 'clear', allow: [] },
      ],
    },
    { id: 'y', phases: [{ seconds: 30, kind: 'veh', allow: ['c'] }] },
  ],
  entries: [],
})

interface Spec {
  lane: string
  // Metres between the nose of the car and the stop line of its next gate (negative: past the line).
  dist?: number
  // Or the position of the centre of the car on the lane, m.
  d?: number
  gate?: number
  speed?: number
  // The car stands in the junction behind this gate (index into its lane's gates), this far past the line.
  held?: number
  past?: number
}
const DT = 0.5
function rig() {
  const t = new Traffic(net(), 0)
  ;(t as unknown as { tick: (dt: number) => void }).tick = (dt) => {
    t.time += dt
  }
  const kit = new Realism(t)
  let serial = 0
  // One tick with exactly these cars on the road.
  const scene = (cars: Spec[]) => {
    t.active = cars.map((c) => {
      const l = t.lanes.get(c.lane)!
      const v = new Vehicle(++serial, l, 0, 0, 1, () => 0)
      const k = c.held ?? c.gate ?? 0
      v.nextGate = c.gate ?? 0
      if (c.held !== undefined) {
        v.nextGate = l.gates.length
        v.held = v.turns[k]
        v.d = v.turns[k].line - v.half + c.past!
      } else if (c.d !== undefined) v.d = c.d
      else v.d = v.turns[k].line - v.half - c.dist!
      v.previous = v.d
      v.speed = c.speed ?? 0
      return v
    })
    kit.step(DT)
  }
  return { t, kit, scene }
}

test('K1 stopped counts car-seconds below 0.1 m/s per hour; stoppedZone only for a signal gate within 150 m of the next line', () => {
  const { kit, scene } = rig()
  const cars: Spec[] = [
    { lane: 'A', dist: 100 }, // zone x
    { lane: 'A2', dist: 20, speed: 0.099 }, // zone x, just under the limit
    { lane: 'B', dist: 20, speed: 0.1 }, // at the limit: moving
    { lane: 'A', gate: 1, d: 300 - 149.9 }, // next gate c: zone y, line 149.9 m ahead of the centre
    { lane: 'A', gate: 1, d: 300 - 150.1 }, // 150.1 m ahead: counted in all, not in a zone
    { lane: 'A', d: 0.5 }, // next gate a (the first gate of two): 149.5 m, zone x
    { lane: 'G', dist: 10 }, // a merge gate has no zone
    { lane: 'X', d: 50 }, // no gate ahead
  ]
  for (let i = 0; i < 4; i++) scene(cars)
  // Seven of the eight cars stand still for 4 ticks of 0.5 s: 2 s each.
  const r = kit.report(0.5)
  assert.equal(r.realism.stopped, Math.round((7 * 2) / 0.5), 'seven standing cars of the eight')
  assert.deepEqual(r.detail.stoppedZone, { x: Math.round((3 * 2) / 0.5), y: Math.round(2 / 0.5) })
  // The same run read as two hours: the divisor is the hours of the run.
  assert.equal(kit.report(2).realism.stopped, Math.round(14 / 2))
})

test('K2 phaseWasted counts green ticks per vehicle phase, with that phase gates only', () => {
  const { t, kit, scene } = rig()
  // Segment 1: x phase 0 (gates a, a2) and y phase 0 (gate c) are green for 10 ticks.
  // x0: a car near a2 in ticks 1-4 (near its own gate: not wasted); a car at b all the time (not a gate of x0).
  // y0 on lane A at gate c (window 30 m): 29.9 m near, 30.1 m wasted, -0.9 m past the line near, -1.1 m wasted.
  const b = { lane: 'B', dist: 5 }
  for (let i = 0; i < 4; i++) scene([b, { lane: 'A2', dist: 10, speed: 3 }])
  const c = (dist: number): Spec => ({ lane: 'A', gate: 1, dist, speed: 3 })
  scene([b, c(29.9)])
  scene([b, c(29.9)])
  scene([b, c(30.1)])
  scene([b, c(30.1)])
  scene([b, c(-0.9)])
  scene([b, c(-1.1)])
  // Segment 2: x phase 1 (gate b, window 40 m at 16 m/s) for 8 ticks.
  t.signals.force('x', 1, 'green', 10)
  scene([{ lane: 'B', dist: 39.9, speed: 3 }])
  scene([{ lane: 'B', dist: 39.9, speed: 3 }])
  scene([{ lane: 'B', dist: 40.1, speed: 3 }])
  scene([{ lane: 'B', dist: 40.1, speed: 3 }])
  scene([{ lane: 'B', dist: -0.9, speed: 3 }])
  scene([{ lane: 'B', dist: -1.1, speed: 3 }])
  // A car standing in the junction less than 1 m past the line counts as present; 1.05 m does not.
  scene([{ lane: 'B', held: 0, past: 0.95 }])
  scene([{ lane: 'B', held: 0, past: 1.05 }])
  // Segment 3: no green is counted in amber or in a fixed phase (3 ticks each); y stays green.
  t.signals.force('x', 0, 'amber', 1)
  for (let i = 0; i < 3; i++) scene([])
  t.signals.force('x', 2, 'fixed', 5)
  for (let i = 0; i < 3; i++) scene([])
  const h = 0.01
  const w = kit.report(h).detail.phaseWasted as Record<
    string,
    { gates: string[]; greenS: number; wasted: number }
  >
  assert.deepEqual(
    Object.keys(w),
    ['x|0', 'x|1', 'y|0'],
    'keys are zone|phase index; only vehicle phases',
  )
  assert.deepEqual(w['x|0'], { gates: ['a', 'a2'], greenS: (10 * DT) / h, wasted: 0.6 })
  assert.deepEqual(w['x|1'], { gates: ['b'], greenS: (8 * DT) / h, wasted: 0.5 })
  // y0 is green in all 10 + 8 + 6 ticks and has a car near its gate in 3 of them (29.9 m twice, -0.9 m once).
  assert.deepEqual(w['y|0'], { gates: ['c'], greenS: (24 * DT) / h, wasted: 0.875 })
})

test('K3 floorBend counts ticks at the 4.6 floor set by the bend term (0 for a driver who sees the bend), latLanes lists the lanes over 3 m/s² for more than 1 % of the ticks', () => {
  const pts = draw({ x: 0, z: 0, phi: 0.4 }, [
    { line: 300 },
    { arc: Math.PI / 2, R: 20 },
    { line: 150 },
  ])
  const run = (setup: (v: Vehicle) => void, before = 0) => {
    const t = new Traffic(network([route('a', pts, 13.9)]), 0)
    const kit = new Realism(t)
    const v = new Vehicle(1, t.lanes.get('a')!, 0, 0, 1, () => 0.5)
    setup(v)
    // `before` metres ahead of the start of the sharpest stretch of the bend (0: the start of the lane).
    const runs = t.lanes.get('a')!.runs
    let top = 0
    for (let j = 2; j < runs.length; j += 3) if (runs[j] > runs[top + 2]) top = j - 2
    v.d = v.previous = before ? runs[top] - before : 0
    t.active.push(v)
    for (let k = 0; k < 20 * 60 && t.active.includes(v); k++) kit.step(STEP)
    return kit.report(60 / 3600)
  }
  // A normal driver slows for the bend: no floor tick from it, nobody over 3 m/s², no lane listed.
  const calm = run(() => {})
  assert.equal(calm.safety.floorBend, 0)
  assert.deepEqual(calm.detail.latLanes, [])
  assert.ok(calm.realism.latP99 <= 3, 'lateral p99 ' + calm.realism.latP99)
  // The same bend taken by a driver who accepts 100 m/s²: the lane is listed, still no floor tick.
  const wild = run((v) => (v.drv.aLat = 100))
  assert.equal(wild.safety.floorBend, 0)
  assert.deepEqual(
    (wild.detail.latLanes as [string, number][]).map(([id]) => id),
    ['a'],
  )
  assert.ok(wild.realism.latP99 > 3)
  // A car that first meets the sharp part of the bend 4 m before it (and 14 m/s): D3, the bend term never asks for more
  // than b, so it takes the bend too fast but no tick of it reaches the 4.6 floor (the counter stays 0; the arrival
  // audit of the real data keeps such cars from existing).
  const late = run((v) => (v.speed = 13.9), 4)
  assert.equal(late.safety.floorBend, 0, 'floorBend ' + late.safety.floorBend)
})
