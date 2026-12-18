// T2c follow-up: the speed limit holds along an arc (D1), a short gap between arcs does not give a speed-up and a
// brake (D2), the bend term is ramped in (D3), and the plumbing around it (look-ahead edge, cache, predecessors).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Network, Point, Route } from '../src/model'
import { Path, STEP } from '../src/sim/path'
import { curveOf, networkBends, networkCurves, shortGap, windowOf } from '../src/sim/curves'
import { readFileSync } from 'node:fs'
import { Traffic, Vehicle } from '../src/sim/traffic'
import { draw, network, route } from './curves-draw'

const BEND = 5
const J_BEND = 2.2
const pathsOf = (net: Network) => new Map(net.paths.map((r) => [r.id, new Path(r.points)]))
const DRIVERS: [number, number][] = [
  [0, 0.9],
  [0, 1.0],
  [0, 1.07],
  [1, 0.95],
  [2, 0.865],
]
const SERIALS = [1, 2, 3, 4, 5, 6, 7, 8, 101, 102, 103, 12345]

test('arc hold: on an R = 20 m, 90 degree arc every driver keeps its lateral acceleration near its own aLat from arc entry to exit', () => {
  const lead = 300,
    R = 20,
    turn = Math.PI / 2
  const pts = draw({ x: 0, z: 0, phi: 0.4 }, [{ line: lead }, { arc: turn, R }, { line: 150 }])
  const net = network([route('a', pts, 13.9)])
  const bad: string[] = []
  let n = 0,
    worst = 0
  for (const serial of SERIALS)
    for (const [kind, factor] of DRIVERS) {
      const t = new Traffic(net, 0)
      const car = new Vehicle(serial, t.lanes.get('a')!, kind, 0, factor, () => 0.5)
      t.active.push(car)
      let peak = 0
      for (let k = 0; k < 20 * 120 && car.d < lead + R * turn + 1; k++) {
        t.tick(STEP, false)
        if (car.d >= lead && car.d <= lead + R * turn)
          peak = Math.max(peak, (car.speed * car.speed) / R)
      }
      n++
      worst = Math.max(worst, peak / car.drv.aLat)
      if (peak > 1.1 * car.drv.aLat + 0.2)
        bad.push(
          `serial ${serial} kind ${kind} f ${factor}: aLat ${car.drv.aLat.toFixed(2)}, max ${peak.toFixed(2)}`,
        )
    }
  assert.equal(n, 60)
  assert.deepEqual(bad, [], 'worst ratio ' + worst.toFixed(2))
})

/** One car alone through two equal bends, centre to centre `apart` m; speed, distance and brake light every tick. */
function twoBends(apart: number, serial: number, kind: number, factor: number) {
  const R = 12,
    turn = Math.PI / 2,
    arc = R * turn
  const pts = draw({ x: 0, z: 0, phi: 0.2 }, [
    { line: 250 },
    { arc: turn, R },
    { line: apart - arc },
    { arc: -turn, R },
    { line: 200 },
  ])
  const t = new Traffic(network([route('a', pts, 13.9)]), 0)
  const car = new Vehicle(serial, t.lanes.get('a')!, kind, 0, factor, () => 0.5)
  t.active.push(car)
  const first = 250 + arc / 2,
    second = first + apart
  const sp: number[] = [],
    ds: number[] = [],
    lights: boolean[] = []
  for (let k = 0; k < 20 * 120 && car.d < second + 30; k++) {
    t.tick(STEP, false)
    sp.push(car.speed)
    ds.push(car.d)
    lights.push(car.brake)
  }
  return { sp, ds, lights, first, second }
}

/** Largest rise-then-fall between the two peaks (the smaller of the rise from the lowest speed so far and the fall from the highest since), and brake-light switch-ons. */
export function sawtooth(r: ReturnType<typeof twoBends>) {
  let lo = Infinity,
    hi = -Infinity,
    saw = 0,
    on = 0
  for (let i = 1; i < r.sp.length; i++) {
    if (r.ds[i] < r.first || r.ds[i] > r.second) continue
    if (r.sp[i] < lo) lo = hi = r.sp[i]
    hi = Math.max(hi, r.sp[i])
    saw = Math.max(saw, Math.min(hi - lo, hi - r.sp[i]))
    if (r.lights[i] && !r.lights[i - 1]) on++
  }
  return { saw, on }
}

test('close bends: between two binding bends 40 m apart the speed does not rise and fall again, and the brake light does not switch on', () => {
  const bad: string[] = []
  let total = 0
  for (const serial of SERIALS)
    for (const [kind, factor] of DRIVERS) {
      const { saw, on } = sawtooth(twoBends(40, serial, kind, factor))
      total++
      if (saw > 0.5 || on > 0)
        bad.push(
          `serial ${serial} kind ${kind} f ${factor}: sawtooth ${saw.toFixed(2)}, switch-ons ${on}`,
        )
    }
  assert.equal(total, 60)
  assert.deepEqual(bad, [])
})

test('onset: while the bend term sets the acceleration it falls by at most 2.2 m/s³, and never reaches the floor', () => {
  const pts = draw({ x: 0, z: 0, phi: 0.4 }, [
    { line: 300 },
    { arc: Math.PI / 2, R: 20 },
    { line: 150 },
  ])
  const net = network([route('a', pts, 13.9)])
  let worst = 0,
    ticks = 0
  for (const serial of SERIALS)
    for (const [kind, factor] of DRIVERS) {
      const t = new Traffic(net, 0)
      const car = new Vehicle(serial, t.lanes.get('a')!, kind, 0, factor, () => 0.5)
      t.active.push(car)
      for (let k = 0; k < 20 * 120 && car.d < 360; k++) {
        const prev = car.cmd
        t.tick(STEP, false)
        if (car.prevWhy === BEND && k > 1) {
          worst = Math.max(worst, (prev - car.cmd) / STEP)
          ticks++
        }
      }
      assert.equal(t.audit.floor[BEND], 0, 'no tick at the floor from the bend')
    }
  assert.ok(ticks > 1000, 'bend-limited ticks: ' + ticks)
  assert.ok(worst <= 2.2 + 1e-6, 'steepest fall of the acceleration ' + worst.toFixed(2) + ' m/s³')
})

test('look-ahead edge: a run stored before the start of the next lane (s < 0) is seen from the look-ahead before it, not before the lane', () => {
  // a (400 m straight) forks into b (6 m straight, then a 90 degree turn) and c (straight). a has two successors, so
  // it stores nothing of the turn; b stores runs before its start (it has a as its only predecessor).
  const pen = { x: 0, z: 0, phi: 0.7 }
  const a = draw(pen, [{ line: 400 }])
  const b = draw({ ...pen, x: a[a.length - 1][0], z: a[a.length - 1][2] }, [
    { line: 6 },
    { arc: Math.PI / 2, R: 15 },
    { line: 150 },
  ])
  const side = draw({ ...pen, x: a[a.length - 1][0], z: a[a.length - 1][2] }, [{ line: 150 }])
  const net = network([
    route('a', a, 22, ['b', 'c'], [0.5, 0.5]),
    route('b', b, 22),
    route('c', side, 22),
  ])
  const c = networkCurves(net, pathsOf(net))
  const runs = c.runs.get('b')!
  assert.ok(runs.length > 0 && runs[0] < -3, 'b stores a run before its start: ' + [...runs])
  assert.ok(c.lead >= -runs[0])
  assert.equal(c.runs.get('a')!.length, 0, 'a forks: it sees nothing past its end')
  // The first run of b that is strongly binding for a car at 21 m/s (limit under 12 m/s) starts before b: a car on a that is just inside the look-ahead of
  // that run (while lane b starts beyond it) brakes for it; with the lead gone it does not see lane b yet.
  const k = [...Array(runs.length / 3).keys()].find((i) => Math.sqrt(2.5 / runs[3 * i + 2]) < 12)!
  assert.ok(runs[3 * k] < -2, 'that run starts before lane b: ' + [...runs])
  // The look-ahead of lane a is set to 125 m here: a car that is faster than anything on the road brakes for the run as
  // soon as it sees it, and sees it at the edge only when the lead of lane b is counted.
  const probe = (lead: boolean, ahead: number, speed: number) => {
    const t = new Traffic(net, 0)
    if (!lead) t.bendLead = 0
    const lane = t.lanes.get('a')!
    lane.horizon = 125
    const car = new Vehicle(1, lane, 0, 0, 1.05, () => 0.1)
    t.active.push(car)
    car.speed = speed
    car.d = car.previous = 400 + runs[3 * k] - (125 - ahead)
    t.tick(STEP, false)
    return car.bendOn
  }
  let speed = 0
  for (let v = 24; v <= 60 && !speed; v += 2) if (probe(true, 1, v)) speed = v
  assert.ok(speed > 0, 'some speed brakes for a run 1 m inside the look-ahead')
  assert.ok(!probe(true, -30, speed), 'a run 30 m beyond the look-ahead is not braked for')
  assert.ok(
    !probe(false, 1, speed),
    'without the lead, lane b (which starts further out) is not scanned yet',
  )
})

test('cache: the curves follow a change of lane speed or points on the same Network', () => {
  const pts = draw({ x: 0, z: 0, phi: 0.3 }, [
    { line: 100 },
    { arc: Math.PI / 3, R: 80 },
    { line: 100 },
  ])
  const net = network([route('a', pts, 8)])
  const slow = networkBends(net, pathsOf(net)).get('a')!
  assert.equal(slow.length, 0, 'at 8 m/s the bend does not bind')
  assert.equal(
    networkBends(net, pathsOf(net)),
    networkBends(net, pathsOf(net)),
    'unchanged: the cached map',
  )
  net.paths[0].speedMps = 25
  const fast = networkBends(net, pathsOf(net)).get('a')!
  assert.ok(fast.length > 0, 'at 25 m/s it does: ' + [...fast])
  const moved: Point[] = pts.map((p) => [p[0], p[1], p[2] * 0.2])
  net.paths[0].points = moved
  net.paths[0].speedMps = 8
  const flat = networkBends(net, pathsOf(net)).get('a')!
  assert.deepEqual([...flat], [...curveOf({ path: new Path(moved), speed: 8 }).bends])
  net.paths[0].points = pts.map((p, i) => (i === 40 ? ([p[0], p[1], p[2] + 3] as Point) : p))
  net.paths[0].speedMps = 25
  const kink = networkBends(net, pathsOf(net)).get('a')!
  assert.notDeepEqual([...kink], [...fast], 'one moved point changes the bends')
})

test('predecessors: only car lanes count (a walking path that lists a lane as next does not make it a merge)', () => {
  const a = draw({ x: 0, z: 0, phi: 0.5 }, [{ line: 80 }])
  const b = draw({ x: 0, z: 0, phi: 0.5 }, [{ line: 5 }, { kink: 0.6 }, { line: 80 }])
  const walk: Route = { ...route('w', a, 1.2, ['b']), mode: 'walk' }
  const withWalk = network([route('a', a, 14, ['b']), route('b', b, 14), walk])
  const without = network([route('a', a, 14, ['b']), route('b', b, 14)])
  const car = (net: Network) => new Map([...pathsOf(net)].filter(([id]) => id !== 'w'))
  // b has one car predecessor: a sees the kink at b's start past its own end only through a merge, so with a walker
  // counted as a second predecessor the kink would be stored on a (a merge lane) and b would lose its look-back.
  for (const id of ['a', 'b'])
    assert.deepEqual(
      [...networkBends(withWalk, car(withWalk)).get(id)!],
      [...networkBends(without, car(without)).get(id)!],
      id,
    )
})

test('gap: the close-bend window is one number of the lower limit, 4.8 v + 14.4 m', () => {
  // D2: one window of the lower limit, 4.8 v + 14.4 m (about 58 m at 9 m/s, 38 m at 5 m/s).
  assert.ok(shortGap(9, 9, 57) && !shortGap(9, 9, 59))
  assert.ok(shortGap(5, 5, 38) && !shortGap(5, 5, 39))
  assert.ok(shortGap(5, 18, 30) && !shortGap(5, 18, 40), 'the lower limit sets the window')
  assert.ok(shortGap(5, 6, 20))
  assert.equal(windowOf(8), 4.8 * 8 + 14.4)
})

test('merge joint: an arc that runs across the joint of a lane that feeds a merge keeps its limit after the joint', () => {
  // a and m (both 300 m straight + 20 m of an R = 25 m, 90 degree arc) merge into b (the rest of the arc, then a
  // straight). b has two car predecessors, so its curvature at the joint is stored on a and m, past their ends.
  const R = 25,
    turn = Math.PI / 2,
    first = 20 / R,
    pen = { x: 0, z: 0, phi: 0.3 }
  const a = draw(pen, [{ line: 300 }, { arc: first, R }])
  const m = draw({ ...pen, x: 40 * Math.cos(1.87), z: 40 * Math.sin(1.87) }, [
    { line: 300 },
    { arc: first, R },
  ])
  const end = a[a.length - 1],
    prev = a[a.length - 2]
  const b = draw({ x: end[0], z: end[2], phi: Math.atan2(end[2] - prev[2], end[0] - prev[0]) }, [
    { arc: turn - first, R },
    { line: 150 },
  ])
  // m must end where a ends for the merge to be a merge; take b's start as the end of both.
  const mEnd = [...m.slice(0, -1), end]
  const net = network([route('a', a, 13.9, ['b']), route('m', mEnd, 13.9, ['b']), route('b', b, 13.9)])
  const bad: string[] = []
  let n = 0
  for (const serial of SERIALS)
    for (const [kind, factor] of DRIVERS) {
      const t = new Traffic(net, 0)
      const car = new Vehicle(serial, t.lanes.get('a')!, kind, 0, factor, () => 0.5)
      t.active.push(car)
      const aLen = t.lanes.get('a')!.length
      let peak = 0
      for (let k = 0; k < 20 * 120 && car.d < aLen + R * (turn - first) + 1; k++) {
        t.tick(STEP, false)
        if (car.d >= aLen && car.d <= aLen + R * (turn - first))
          peak = Math.max(peak, (car.speed * car.speed) / R)
      }
      n++
      if (peak > 1.1 * car.drv.aLat + 0.2)
        bad.push(
          `serial ${serial} kind ${kind}: aLat ${car.drv.aLat.toFixed(2)}, max ${peak.toFixed(2)}`,
        )
    }
  assert.equal(n, 60)
  assert.deepEqual(bad, [])
})

test('rate: on every tick of onset and release the bend term moves the command by at most 2.2 m/s³, up and down, until it has let go', () => {
  const geos: [string, number, ReturnType<typeof draw>][] = [
    [
      'R20 90 deg 13.9',
      13.9,
      draw({ x: 0, z: 0, phi: 0.4 }, [{ line: 300 }, { arc: Math.PI / 2, R: 20 }, { line: 200 }]),
    ],
    [
      'R150 60 deg 22',
      22,
      draw({ x: 0, z: 0, phi: 0.4 }, [{ line: 500 }, { arc: Math.PI / 3, R: 150 }, { line: 300 }]),
    ],
    [
      '25 deg kink 22',
      22,
      draw({ x: 0, z: 0, phi: 0.4 }, [{ line: 500 }, { kink: 0.44 }, { line: 300 }]),
    ],
  ]
  let ticks = 0,
    worstDown = 0,
    worstUp = 0
  for (const [, speed, pts] of geos) {
    const net = network([route('a', pts, speed)])
    const len = new Path(pts).length
    for (const serial of SERIALS)
      for (const [kind, factor] of DRIVERS) {
        const t = new Traffic(net, 0)
        const car = new Vehicle(serial, t.lanes.get('a')!, kind, 0, factor, () => 0.5)
        t.active.push(car)
        let prev = car.cmd
        for (let k = 0; k < 20 * 200 && car.d < len - 20; k++) {
          const was = car.bendOn
          t.tick(STEP, false)
          if (was || car.bendOn) {
            ticks++
            worstDown = Math.max(worstDown, (prev - car.cmd) / STEP)
            worstUp = Math.max(worstUp, (car.cmd - prev) / STEP)
          }
          prev = car.cmd
        }
      }
  }
  assert.ok(ticks > 5000, 'ticks of the term: ' + ticks)
  assert.ok(worstDown <= J_BEND + 1e-6, 'steepest fall ' + worstDown.toFixed(3) + ' m/s³')
  assert.ok(worstUp <= J_BEND + 1e-6, 'steepest rise ' + worstUp.toFixed(3) + ' m/s³')
})

test('horizon: a lane looks ahead at least the braking distance (b / 2) from its top speed to the lowest limit it can reach, and never under 125 m', () => {
  const pts = draw({ x: 0, z: 0, phi: -0.3 }, [
    { line: 450 },
    { arc: Math.PI / 3, R: 30 },
    { line: 200 },
  ])
  const net = network([route('a', pts, 22)])
  const t = new Traffic(net, 0)
  const lane = t.lanes.get('a')!
  const low = Math.sqrt(2 / Math.max(...[...lane.runs].filter((_, i) => i % 3 === 2)))
  const top = 22 * 1.07
  assert.ok(
    lane.horizon >= (top * top - low * low) / 2 + 25 - 1e-6,
    'horizon ' + lane.horizon.toFixed(0),
  )
  assert.ok(lane.horizon > 125 + 20)
  // A lane with nothing to brake for keeps 125 m, a slow lane too.
  const flat = new Traffic(network([route('f', draw({ x: 0, z: 0, phi: 0 }, [{ line: 300 }]), 22)]), 0)
  assert.equal(flat.lanes.get('f')!.horizon, 125)
  const city: Network = JSON.parse(readFileSync('public/scene/mobility.json', 'utf8'))
  const sim = new Traffic(city, 0)
  for (const l of sim.lanes.values()) assert.ok(l.horizon >= 125, l.id)
})

test('rescan: the cursor over the runs goes on from where it was; a jump of two lanes passes every run of the lanes it skipped, once', () => {
  const pen = { x: 0, z: 0, phi: 0.3 }
  const lanes = [0, 1, 2].map((i) =>
    draw(i ? { ...pen } : pen, [
      { line: 40 },
      { arc: ((i % 2 ? -1 : 1) * Math.PI) / 2, R: 15 },
      { line: 40 },
    ]),
  )
  const net = network(lanes.map((p, i) => route('l' + i, p, 13.9, i < 2 ? ['l' + (i + 1)] : [])))
  const t = new Traffic(net, 0)
  const car = new Vehicle(1, t.lanes.get('l0')!, 0, 0, 1, () => 0.5)
  t.active.push(car)
  const count = (i: number) => t.lanes.get('l' + i)!.runs.length / 3
  assert.ok(count(0) > 3 && count(1) > 3 && count(2) > 3, 'runs ' + [count(0), count(1), count(2)])
  t.tick(STEP, false)
  assert.equal(t.bendVisits, 0)
  // The car is put 2 m into lane 2 (two lanes on): every run of lanes 0 and 1 is passed, and the runs of lane 2 that end before it.
  car.index = 2
  car.d = car.previous = car.starts[2] + 2
  t.tick(STEP, false)
  const behind =
    (t.lanes.get('l2')!.runs.length / 3 &&
      [...Array(count(2)).keys()].filter(
        (j) => car.starts[2] + t.lanes.get('l2')!.runs[3 * j + 1] <= car.d,
      ).length) ||
    0
  assert.equal(t.bendVisits, count(0) + count(1) + behind)
  // Ticks that pass nothing visit nothing; a later tick does not start over.
  const before = t.bendVisits
  for (let k = 0; k < 10; k++) t.tick(STEP, false)
  assert.ok(t.bendVisits - before <= count(2), 'later visits ' + (t.bendVisits - before))
})
