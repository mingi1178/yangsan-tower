// Probes of the curve term that read the decisions literally (adopted from the T2c-2 test analysis): D1 against an
// independent smoothed curvature, D2 across lane joints (unique joint, fork, merge) and with the gap just inside and
// well outside the window, D3 onset, release and the deceleration limit, the spawn speed, and the cache keys.
// They drive the real Traffic.tick().
import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Network, Point, Route } from '../src/model'
import { Path, STEP } from '../src/sim/path'
import { networkBends, networkCurves } from '../src/sim/curves'
import { Traffic, Vehicle } from '../src/sim/traffic'
import { draw, network, route, type Seg } from './curves-draw'

const BEND = 5
const DRIVERS: [number, number][] = [
  [0, 0.9],
  [0, 1.0],
  [0, 1.07],
  [1, 0.95],
  [2, 0.865],
]
const SERIALS = [1, 2, 3, 4, 5, 6, 7, 8, 101, 102, 103, 12345]
const pathsOf = (net: Network) => new Map(net.paths.map((r) => [r.id, new Path(r.points)]))

/** The plan's smoothed curvature of one polyline (1 m samples, Gaussian sigma = max(3, v/2), cut at the ends). */
function smoothedKappa(points: Point[], speed: number) {
  const path = new Path(points),
    sigma = Math.max(3, 0.5 * speed),
    n = Math.floor(path.length) + 1
  const th = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const [x, , z] = path.tangent(Math.min(path.length, i), 0.5)
    th[i] = Math.atan2(x, z)
    if (i)
      th[i] =
        th[i - 1] + (th[i] - th[i - 1] - 2 * Math.PI * Math.round((th[i] - th[i - 1]) / (2 * Math.PI)))
  }
  const r = Math.ceil(3 * sigma),
    g = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    let s = 0,
      w = 0
    for (let k = Math.max(-r, -i); k <= Math.min(r, n - 1 - i); k++) {
      const e = Math.exp(-(k * k) / (2 * sigma * sigma))
      s += e * th[i + k]
      w += e
    }
    g[i] = s / w
  }
  const kap = new Float64Array(n)
  for (let i = 1; i < n - 1; i++) kap[i] = Math.abs(g[i + 1] - g[i - 1]) / 2
  return (s: number) => kap[Math.min(n - 1, Math.max(0, Math.round(s)))]
}

interface Trace {
  d: number[]
  v: number[]
  cmd: number[]
  why: number[]
  brake: boolean[]
  lane: string[]
}
/** One car alone (rand picks the first branch at every fork) from d = 0 until it reaches `until` on its route. */
function trace(
  net: Network,
  first: string,
  serial: number,
  kind: number,
  factor: number,
  until: number,
) {
  const t = new Traffic(net, 0)
  const car = new Vehicle(serial, t.lanes.get(first)!, kind, 0, factor, () => 0.01)
  t.active.push(car)
  const r: Trace = { d: [], v: [], cmd: [], why: [], brake: [], lane: [] }
  for (let k = 0; k < 20 * 300 && car.d < until && t.active.includes(car); k++) {
    t.tick(STEP, false)
    r.d.push(car.d)
    r.v.push(car.speed)
    r.cmd.push(car.cmd)
    r.why.push(car.prevWhy)
    r.brake.push(car.brake)
    r.lane.push(car.lane.id)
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

// ---------------------------------------------------------------- D1 read literally
interface Geo {
  name: string
  net: Network
  first: string
  /** The route as one polyline (same speed on every lane), for the reference curvature. */
  joined: Point[]
  speed: number
  until: number
}
function geoSingle(name: string, speed: number, segs: Seg[], until: number): Geo {
  const pts = draw({ x: 0, z: 0, phi: 0.4 }, segs)
  return { name, net: network([route('a', pts, speed)]), first: 'a', joined: pts, speed, until }
}
const GEOS: Geo[] = [
  geoSingle('R20 90deg 13.9', 13.9, [{ line: 300 }, { arc: Math.PI / 2, R: 20 }, { line: 150 }], 340),
  geoSingle(
    'R60 180deg 16.7',
    16.7,
    [{ line: 300 }, { arc: Math.PI, R: 60 }, { line: 150 }],
    300 + 60 * Math.PI,
  ),
  geoSingle(
    'spiral 13.9',
    13.9,
    [
      { line: 300 },
      ...[150, 90, 60, 40, 28, 22, 28, 40, 60, 90, 150].map((R) => ({ arc: 12 / R, R })),
      { line: 150 },
    ],
    300 + 11 * 12,
  ),
  geoSingle(
    'R150 60deg 22',
    22,
    [{ line: 500 }, { arc: Math.PI / 3, R: 150 }, { line: 200 }],
    500 + 50 * Math.PI,
  ),
  geoSingle(
    '25deg kink 22 (the motorway corner)',
    22,
    [{ line: 500 }, { kink: 0.44 }, { line: 200 }],
    520,
  ),
]
// An arc across a joint: with a unique neighbour (one lane continues the other), at a fork (a has two successors)
// and at a merge (b has two predecessors).
for (const kind of ['unique', 'fork', 'merge'] as const) {
  const pen = { x: 0, z: 0, phi: -0.6 }
  const a = draw(pen, [{ line: 300 }, { arc: Math.PI / 4, R: 25 }])
  const at = { ...pen }
  const b = draw(pen, [{ arc: Math.PI / 4, R: 25 }, { line: 150 }])
  const c = draw({ ...at }, [{ line: 150 }])
  const a2 = draw(
    {
      x: at.x - 100 * Math.cos(at.phi + 0.5),
      z: at.z - 100 * Math.sin(at.phi + 0.5),
      phi: at.phi + 0.5,
    },
    [{ line: 100 }],
  )
  const routes: Route[] = [
    route('a', a, 13.9, kind === 'fork' ? ['b', 'c'] : ['b'], kind === 'fork' ? [0.5, 0.5] : undefined),
    route('b', b, 13.9),
  ]
  if (kind === 'fork') routes.push(route('c', c, 13.9))
  if (kind === 'merge') routes.push(route('a2', a2, 13.9, ['b']))
  GEOS.push({
    name: 'R25 across a ' + kind + ' joint',
    net: network(routes),
    first: 'a',
    joined: [...a, ...b.slice(1)],
    speed: 13.9,
    until: 300 + 25 * (Math.PI / 2) + 5,
  })
}

for (const g of GEOS)
  test(`D1 literal (${g.name}): inside a binding stretch no driver exceeds its own sqrt(aLat/kappa(s)) + 0.3 m/s (smoothed kappa at the car)`, () => {
    const kap = smoothedKappa(g.joined, g.speed)
    const bad: string[] = []
    let binding = 0,
      worst = -Infinity
    for (const serial of SERIALS)
      for (const [kind, factor] of DRIVERS) {
        const { car, r } = trace(g.net, g.first, serial, kind, factor, g.until)
        let accAbove = 0,
          over = -Infinity,
          where = 0
        for (let i = 1; i < r.v.length; i++) {
          const k = kap(r.d[i]),
            vlim = Math.sqrt(car.drv.aLat / k)
          if (!(vlim < g.speed * factor)) continue
          binding++
          if (r.v[i] - vlim > over) {
            over = r.v[i] - vlim
            where = r.d[i]
          }
          if (r.v[i] > vlim + 0.3 && r.v[i] > r.v[i - 1] + 1e-9) accAbove++
        }
        worst = Math.max(worst, over)
        if (over > 0.3 || accAbove)
          bad.push(
            `serial ${serial} kind ${kind} f ${factor}: ${over.toFixed(2)} m/s over at d ${where.toFixed(0)}, ${accAbove} ticks speeding up above`,
          )
      }
    assert.ok(binding > 100, 'binding ticks ' + binding)
    assert.deepEqual(bad, [], 'worst excess ' + worst.toFixed(2))
  })

// ---------------------------------------------------------------- D2 across lane joints
/** a ends `tailA` m after an arc and forks into b (which turns `lead` m after its start) and c; b may fork again. */
function forkChain(Rs: number[], gaps: number[], speed = 13.9) {
  const pen = { x: 0, z: 0, phi: 0.3 }
  const routes: Route[] = []
  const arcAt: number[] = []
  let d = 0,
    sign = 1
  for (let i = 0; i < Rs.length; i++) {
    const segs: Seg[] = []
    const lead = i === 0 ? 300 : gaps[i - 1] / 2
    segs.push({ line: lead })
    arcAt.push(d + lead)
    segs.push({ arc: (sign * Math.PI) / 2, R: Rs[i] })
    sign = -sign
    const tail = i === Rs.length - 1 ? 200 : gaps[i] / 2
    segs.push({ line: tail })
    const start = { ...pen }
    const pts = draw(pen, segs)
    const id = 'L' + i
    const last = i === Rs.length - 1
    routes.push(
      route(id, pts, speed, last ? [] : ['L' + (i + 1), 'S' + i], last ? undefined : [0.5, 0.5]),
    )
    if (!last) routes.push(route('S' + i, draw({ ...pen, phi: pen.phi + 0.9 }, [{ line: 120 }]), speed))
    d += new Path(pts).length
    void start
  }
  return { net: network(routes), arcAt, total: d }
}

test('D2 across a fork: two R = 15 m arcs on two lanes with a short gap; the car does not speed up and brake again', () => {
  // The straight gap is 52 m: the runs are about 30 m apart (b cannot see a's arc: it is beyond b's pad).
  const { net, arcAt } = forkChain([15, 15], [52])
  const c = networkCurves(net, pathsOf(net))
  const ra = c.runs.get('L0')!,
    rb = c.runs.get('L1')!
  const La = new Path(net.paths[0].points).length
  const gap = La + rb[0] - ra[ra.length - 2]
  assert.ok(
    gap > 20 && gap < 40,
    'gap between the runs ' + gap.toFixed(1) + ' (' + [...ra] + ' | ' + [...rb] + ')',
  )
  const bad: string[] = []
  for (const serial of SERIALS)
    for (const [kind, factor] of DRIVERS) {
      const { r } = trace(net, 'L0', serial, kind, factor, arcAt[1] + 30)
      const s = saw(r, arcAt[0] + 10, arcAt[1] + 10)
      if (s.worst > 0.5 || s.on > 0)
        bad.push(
          `serial ${serial} kind ${kind} f ${factor}: sawtooth ${s.worst.toFixed(2)}, switch-ons ${s.on}`,
        )
    }
  assert.deepEqual(bad, [])
})

test('D2 a chain of three arcs on three lanes (R 15, 30, 15) with short gaps: no speed-up and brake again, as on one lane', () => {
  const { net, arcAt } = forkChain([15, 30, 15], [40, 40])
  // The same geometry as one lane.
  const one = network([
    route(
      'one',
      [net.paths[0], net.paths[2], net.paths[4]].flatMap((r, i) => (i ? r.points.slice(1) : r.points)),
      13.9,
    ),
  ])
  const bad: string[] = [],
    badOne: string[] = []
  for (const serial of SERIALS)
    for (const [kind, factor] of DRIVERS) {
      const s = saw(
        trace(net, 'L0', serial, kind, factor, arcAt[2] + 30).r,
        arcAt[0] + 15,
        arcAt[2] + 10,
      )
      if (s.worst > 0.5 || s.on > 0)
        bad.push(
          `serial ${serial} kind ${kind} f ${factor}: sawtooth ${s.worst.toFixed(2)}, switch-ons ${s.on}`,
        )
      const o = saw(
        trace(one, 'one', serial, kind, factor, arcAt[2] + 30).r,
        arcAt[0] + 15,
        arcAt[2] + 10,
      )
      if (o.worst > 0.5 || o.on > 0)
        badOne.push(
          `serial ${serial} kind ${kind} f ${factor}: sawtooth ${o.worst.toFixed(2)}, switch-ons ${o.on}`,
        )
    }
  assert.deepEqual(badOne, [], 'one lane')
  assert.deepEqual(bad, [], 'three lanes')
})

test('D2 far bends: arcs 300 m apart (one lane, and across a fork) do not hold the lower speed between them', () => {
  const pts = draw({ x: 0, z: 0, phi: 0.2 }, [
    { line: 250 },
    { arc: Math.PI / 2, R: 15 },
    { line: 300 },
    { arc: -Math.PI / 2, R: 15 },
    { line: 150 },
  ])
  const one = network([route('a', pts, 13.9)])
  const arc1 = 250 + 15 * (Math.PI / 2)
  const { net, arcAt } = forkChain([15, 15], [300])
  const bad: string[] = []
  for (const serial of SERIALS)
    for (const [kind, factor] of DRIVERS) {
      const free = 13.9 * factor
      const a = trace(one, 'a', serial, kind, factor, arc1 + 200).r
      const b = trace(net, 'L0', serial, kind, factor, arcAt[1]).r
      const top = (r: Trace, d0: number, d1: number) =>
        Math.max(...r.v.filter((_, i) => r.d[i] > d0 && r.d[i] < d1))
      const ta = top(a, arc1 + 30, arc1 + 200),
        tb = top(b, arcAt[0] + 60, arcAt[1] - 60)
      if (ta < 0.9 * free || tb < 0.9 * free)
        bad.push(
          `serial ${serial} kind ${kind} f ${factor}: top speed between the arcs ${ta.toFixed(1)} / ${tb.toFixed(1)} of ${free.toFixed(1)}`,
        )
    }
  assert.deepEqual(bad, [])
})

// ---------------------------------------------------------------- D3
test('D3 release: when the bend term lets go, the acceleration rises at most 2.2 m/s³ (docs: released at the same rate)', () => {
  const pts = draw({ x: 0, z: 0, phi: 0.4 }, [
    { line: 300 },
    { arc: Math.PI / 2, R: 20 },
    { line: 200 },
  ])
  const net = network([route('a', pts, 13.9)])
  let worst = 0,
    who = ''
  for (const serial of SERIALS)
    for (const [kind, factor] of DRIVERS) {
      const { r } = trace(net, 'a', serial, kind, factor, 300 + 31.4 + 150)
      // From the last tick the bend term set the acceleration, for 1 s.
      let last = -1
      for (let i = 0; i < r.why.length; i++) if (r.why[i] === BEND) last = i
      for (let i = last + 1; i <= last + 20 && i < r.cmd.length; i++) {
        const rise = (r.cmd[i] - r.cmd[i - 1]) / STEP
        if (rise > worst) {
          worst = rise
          who = `serial ${serial} kind ${kind} f ${factor}, tick ${i - last} after the bend`
        }
      }
    }
  assert.ok(worst <= 2.2 + 1e-6, `rise ${worst.toFixed(2)} m/s³ (${who})`)
})

test('D3 single bend: one brake-light switch-on per driver from 150 m before the arc to its end (no flicker)', () => {
  const bad: string[] = []
  for (const g of GEOS.slice(0, 3)) {
    for (const serial of SERIALS)
      for (const [kind, factor] of DRIVERS) {
        const { r } = trace(g.net, g.first, serial, kind, factor, g.until)
        const s = saw(r, 150, g.until)
        if (s.on > 1)
          bad.push(`${g.name} serial ${serial} kind ${kind} f ${factor}: ${s.on} switch-ons`)
      }
  }
  assert.deepEqual(bad, [])
})

test('spawn: a car put on an entry lane 25 m before an R = 15 m arc enters slowly enough to brake at most b, never at the floor', () => {
  const pts = draw({ x: 0, z: 0, phi: 0.1 }, [{ line: 25 }, { arc: Math.PI / 2, R: 15 }, { line: 300 }])
  const net: Network = { ...network([route('e', pts, 13.9)]), entries: [{ id: 'e', interval: 6 }] }
  const t = new Traffic(net, 0, 7)
  let maxDec = 0,
    n = 0
  const seen = new Set<Vehicle>()
  for (let k = 0; k < 20 * 40; k++) {
    const before = new Map(t.active.map((v) => [v, v.speed]))
    t.tick(STEP, true)
    for (const v of t.active) {
      if (!seen.has(v)) {
        seen.add(v)
        n++
      }
      const x = before.get(v)
      if (x !== undefined && v.leader === undefined)
        maxDec = Math.max(maxDec, (x - v.speed) / STEP / v.drv.b)
    }
  }
  assert.ok(n >= 3, 'cars ' + n)
  assert.equal(t.audit.floor[BEND], 0, 'floor ' + t.audit.floor)
  assert.ok(maxDec <= 1.1, 'deceleration ' + maxDec.toFixed(2) + ' x b')
})

// ---------------------------------------------------------------- D5
test('cache: the curves follow a change of links on the same Network (a second lane joins the successor: a merge)', () => {
  const pen = { x: 0, z: 0, phi: 0.2 }
  const a = draw(pen, [{ line: 120 }])
  const at = { ...pen }
  const m = draw(pen, [{ kink: 0.5 }, { line: 120 }])
  const a2 = draw(
    { x: at.x - 60 * Math.cos(at.phi + 0.9), z: at.z - 60 * Math.sin(at.phi + 0.9), phi: at.phi + 0.9 },
    [{ line: 60 }],
  )
  const net = network([route('a', a, 12, ['m']), route('m', m, 12), route('a2', a2, 12, [])])
  const alone = [...networkCurves(net, pathsOf(net)).runs.get('a')!]
  net.paths[2].next = ['m']
  const merged = [...networkCurves(net, pathsOf(net)).runs.get('a')!]
  // a feeds a merge now: it stores the runs of the joint kink past its end (s > 120).
  assert.ok(
    alone.every((x, i) => i % 3 === 2 || x <= 120 + 1e-9),
    'alone ' + alone,
  )
  assert.ok(
    merged.some((x, i) => i % 3 === 1 && x > 121),
    'merged ' + merged,
  )
})

test('D3 decel <= b from the bend term: in every normal approach (D1 geometries) no tick set by the bend brakes harder than b', () => {
  const bad: string[] = []
  let worst = 0
  for (const g of GEOS)
    for (const serial of SERIALS)
      for (const [kind, factor] of DRIVERS) {
        const { car, r } = trace(g.net, g.first, serial, kind, factor, g.until)
        let over = 0
        for (let i = 1; i < r.v.length; i++)
          if (r.why[i] === BEND) over = Math.max(over, (r.v[i - 1] - r.v[i]) / STEP / car.drv.b)
        worst = Math.max(worst, over)
        if (over > 1 + 1e-6)
          bad.push(`${g.name} serial ${serial} kind ${kind} f ${factor}: ${over.toFixed(3)} x b`)
      }
  assert.deepEqual(bad, [], 'worst ' + worst.toFixed(3) + ' x b')
})

test('D2 window: two R = 15 m arcs on one lane with a 100 m straight between them (1.5 x the window at the arc speed and more) let the car speed up', () => {
  // At 6.1 m/s the window is 4.8 v + 14.4 = 43.5 m; the runs of the two arcs are about 78 m apart here.
  const R = 15,
    gap = 100
  const pts = draw({ x: 0, z: 0, phi: 0.2 }, [
    { line: 250 },
    { arc: Math.PI / 2, R },
    { line: gap },
    { arc: -Math.PI / 2, R },
    { line: 150 },
  ])
  const net = network([route('a', pts, 13.9)])
  const a1 = 250 + (R * Math.PI) / 2
  const bad: string[] = []
  for (const serial of SERIALS)
    for (const [kind, factor] of DRIVERS) {
      const { car, r } = trace(net, 'a', serial, kind, factor, a1 + gap)
      const vlim = Math.sqrt(car.drv.aLat * R)
      const top = Math.max(...r.v.filter((_, i) => r.d[i] > a1 && r.d[i] < a1 + gap))
      if (top < vlim + 1.0)
        bad.push(
          `serial ${serial} kind ${kind} f ${factor}: top ${top.toFixed(2)} for vlim ${vlim.toFixed(2)}`,
        )
    }
  assert.deepEqual(bad, [])
})

test('D2 stairs: a mild arc (R 60) 15 m before a sharp one (R 15) on one lane is taken with one brake-light switch-on', () => {
  const pts = draw({ x: 0, z: 0, phi: 0.2 }, [
    { line: 300 },
    { arc: 0.6, R: 60 },
    { line: 15 },
    { arc: Math.PI / 2, R: 15 },
    { line: 150 },
  ])
  const net = network([route('a', pts, 13.9)])
  const end = 300 + 36 + 15 + 15 * (Math.PI / 2)
  const bad: string[] = []
  for (const serial of SERIALS)
    for (const [kind, factor] of DRIVERS) {
      const { r } = trace(net, 'a', serial, kind, factor, end)
      const s = saw(r, 150, end)
      if (s.on > 1 || s.worst > 0.5)
        bad.push(
          `serial ${serial} kind ${kind} f ${factor}: switch-ons ${s.on}, sawtooth ${s.worst.toFixed(2)}`,
        )
    }
  assert.deepEqual(bad, [])
})

test('D3 release (as built): on the first tick after the bend term sets the acceleration, it rises at most 2.2 m/s³', () => {
  const pts = draw({ x: 0, z: 0, phi: 0.4 }, [
    { line: 300 },
    { arc: Math.PI / 2, R: 20 },
    { line: 200 },
  ])
  const net = network([route('a', pts, 13.9)])
  let worst = 0,
    n = 0
  for (const serial of SERIALS)
    for (const [kind, factor] of DRIVERS) {
      const { r } = trace(net, 'a', serial, kind, factor, 300 + 31.4 + 150)
      for (let i = 1; i < r.why.length; i++)
        if (r.why[i - 1] === BEND && r.why[i] !== BEND) {
          n++
          worst = Math.max(worst, (r.cmd[i] - r.cmd[i - 1]) / STEP)
        }
    }
  assert.ok(n >= 60, 'releases ' + n)
  assert.ok(worst <= 2.2 + 1e-6, 'first-tick rise ' + worst.toFixed(2))
})

test('D3 inside a run: a car 1 m/s over the run speed is pulled back no harder than b', () => {
  const pts = draw({ x: 0, z: 0, phi: 0.4 }, [{ line: 300 }, { arc: Math.PI, R: 40 }, { line: 150 }])
  const net = network([route('a', pts, 13.9)])
  const bad: string[] = []
  for (const serial of SERIALS)
    for (const [kind, factor] of DRIVERS) {
      const t = new Traffic(net, 0)
      const lane = t.lanes.get('a')!
      // The longest run (the arc's plateau), 10 m into it.
      let top = 0
      for (let j = 0; j < lane.runs.length; j += 3)
        if (lane.runs[j + 1] - lane.runs[j] > lane.runs[top + 1] - lane.runs[top]) top = j
      const car = new Vehicle(serial, lane, kind, 0, factor, () => 0.5)
      const vb = Math.sqrt(car.drv.aLat / lane.runs[top + 2])
      if (!(vb < car.freeSpeed(lane))) continue
      car.d = car.previous = lane.runs[top] + 10
      car.speed = vb + 1
      car.cmd = 0
      t.active.push(car)
      let worst = 0
      for (let k = 0; k < 60; k++) {
        const x = car.speed
        t.tick(STEP, false)
        worst = Math.max(worst, (x - car.speed) / STEP / car.drv.b)
      }
      if (worst > 1 + 1e-6)
        bad.push(`serial ${serial} kind ${kind} f ${factor}: ${worst.toFixed(2)} x b`)
    }
  assert.deepEqual(bad, [])
})

test('cache: moving one point by 0.4 m (same whole metre) on the same Network changes the curves', () => {
  const pts = draw({ x: 0.2, z: 0.2, phi: 0.3 }, [
    { line: 100 },
    { arc: Math.PI / 3, R: 30 },
    { line: 100 },
  ])
  const net = network([route('a', pts, 14)])
  const before = [...networkCurves(net, pathsOf(net)).runs.get('a')!]
  // Shift the arc's vertices sideways by 0.4 m in x (their whole-metre parts do not change for most of them).
  net.paths[0].points = pts.map((p, i) =>
    i > 20 && i < 220
      ? ([Math.trunc(p[0]) + ((p[0] - Math.trunc(p[0]) + 0.4) % 1), p[1], p[2]] as Point)
      : p,
  )
  const after = [...networkCurves(net, pathsOf(net)).runs.get('a')!]
  const fresh = [...networkCurves(network([{ ...net.paths[0] }]), pathsOf(net)).runs.get('a')!]
  assert.deepEqual(after, fresh, 'the cached curves are those of the moved points')
  assert.notDeepEqual(after, before)
})

test('D2 across a merge: two R = 15 m arcs on two lanes, the second also fed by a side lane; the car does not speed up and brake again', () => {
  const pen = { x: 0, z: 0, phi: 0.3 }
  const a = draw(pen, [{ line: 300 }, { arc: Math.PI / 2, R: 15 }, { line: 26 }])
  const side = draw(
    {
      x: pen.x - 100 * Math.cos(pen.phi + 0.5),
      z: pen.z - 100 * Math.sin(pen.phi + 0.5),
      phi: pen.phi + 0.5,
    },
    [{ line: 100 }],
  )
  const b = draw({ ...pen }, [{ line: 26 }, { arc: -Math.PI / 2, R: 15 }, { line: 200 }])
  const net = network([route('a', a, 13.9, ['b']), route('m', side, 13.9, ['b']), route('b', b, 13.9)])
  const arc2 = new Path(a).length + 26
  const bad: string[] = []
  for (const serial of SERIALS)
    for (const [kind, factor] of DRIVERS) {
      const { r } = trace(net, 'a', serial, kind, factor, arc2 + 40)
      const s = saw(r, 310, arc2 + 15)
      if (s.worst > 0.5 || s.on > 0)
        bad.push(
          `serial ${serial} kind ${kind} f ${factor}: sawtooth ${s.worst.toFixed(2)}, switch-ons ${s.on}`,
        )
    }
  assert.deepEqual(bad, [])
})

// ---------------------------------------------------------------- rules that mutants of the new term showed untested
const RUN_AT = (net: Network, id: string) => new Traffic(net, 0).lanes.get(id)!

test('hold: a car a little over the limit inside a run (0.32 m/s) is not braked for hard enough to switch the brake light on', () => {
  const pts = draw({ x: 0, z: 0, phi: 0.2 }, [{ line: 200 }, { arc: Math.PI, R: 40 }, { line: 100 }])
  const net = network([route('a', pts, 13.9)])
  for (const serial of SERIALS.slice(0, 6)) {
    const t = new Traffic(net, 0)
    const lane = t.lanes.get('a')!
    const car = new Vehicle(serial, lane, 0, 0, 1, () => 0.5)
    // The middle of the arc: the run that holds the car there, and its limit.
    const mid = 200 + (40 * Math.PI) / 2
    let j = 0
    for (let q = 0; q < lane.runs.length; q += 3)
      if (lane.runs[q] <= mid && lane.runs[q + 1] > mid) j = q
    const vb = Math.sqrt(car.drv.aLat / lane.runs[j + 2])
    assert.ok(vb < 13.9 * 0.9)
    car.d = car.previous = mid
    car.speed = vb + 0.32
    t.active.push(car)
    t.tick(STEP, false)
    assert.ok(!car.brake, `serial ${serial}: brake light on at ${car.cmd.toFixed(2)} m/s²`)
  }
})

test('chain: three arcs of falling limits (R 40, 25, 12) with close gaps are one chain: the car brakes once, to the lowest limit', () => {
  const pts = draw({ x: 0, z: 0, phi: 0.2 }, [
    { line: 250 },
    { arc: Math.PI / 2, R: 40 },
    { line: 25 },
    { arc: -Math.PI / 2, R: 25 },
    { line: 20 },
    { arc: Math.PI / 2, R: 12 },
    { line: 150 },
  ])
  const net = network([route('a', pts, 13.9)])
  const end = 250 + 40 * (Math.PI / 2) + 25 + 25 * (Math.PI / 2) + 20 + 12 * (Math.PI / 2)
  const bad: string[] = []
  for (const serial of SERIALS)
    for (const [kind, factor] of DRIVERS) {
      const { r } = trace(net, 'a', serial, kind, factor, end + 20)
      const s = saw(r, 150, end)
      if (s.on > 1 || s.worst > 0.5)
        bad.push(
          `serial ${serial} kind ${kind} f ${factor}: ${s.on} switch-ons, sawtooth ${s.worst.toFixed(2)}`,
        )
    }
  assert.deepEqual(bad, [])
})

test('step down: after a tight arc a gentler one 40 m on does not draw the car up to its limit in the gap (R 15, 40 m, R 30)', () => {
  const R = 15
  const pts = draw({ x: 0, z: 0, phi: 0.2 }, [
    { line: 250 },
    { arc: Math.PI / 2, R },
    { line: 40 },
    { arc: -Math.PI / 2, R: 30 },
    { line: 150 },
  ])
  const net = network([route('a', pts, 13.9)])
  const a1 = 250 + (R * Math.PI) / 2
  const bad: string[] = []
  for (const serial of SERIALS)
    for (const [kind, factor] of DRIVERS) {
      const { car, r } = trace(net, 'a', serial, kind, factor, a1 + 40)
      const vlim = Math.sqrt(car.drv.aLat * R)
      const top = Math.max(...r.v.filter((_, i) => r.d[i] > a1 + 3 && r.d[i] < a1 + 36))
      if (top > vlim + 0.8)
        bad.push(
          `serial ${serial} kind ${kind} f ${factor}: top ${top.toFixed(2)} for the tight arc's ${vlim.toFixed(2)}`,
        )
    }
  assert.deepEqual(bad, [])
})

test('soon: a slow car 35 m before a sharp arc does not speed up above its limit on the way in (a lower limit close ahead is taken early)', () => {
  const R = 12
  const pts = draw({ x: 0, z: 0, phi: 0.2 }, [{ line: 60 }, { arc: Math.PI / 2, R }, { line: 100 }])
  const net = network([route('a', pts, 13.9)])
  const bad: string[] = []
  for (const serial of SERIALS)
    for (const [kind, factor] of DRIVERS) {
      const t = new Traffic(net, 0)
      const lane = t.lanes.get('a')!
      const car = new Vehicle(serial, lane, kind, 0, factor, () => 0.5)
      t.active.push(car)
      const from = lane.runs[0]
      let q = 0
      for (let j = 0; j < lane.runs.length; j += 3) if (lane.runs[j + 2] > lane.runs[q + 2]) q = j
      const vb = Math.sqrt(car.drv.aLat / lane.runs[q + 2])
      car.d = car.previous = from - 30
      car.speed = 2
      let top = 0
      for (let k = 0; k < 200 && car.d < lane.runs[q]; k++) {
        t.tick(STEP, false)
        top = Math.max(top, car.speed)
      }
      if (top > vb + 0.5)
        bad.push(
          `serial ${serial} kind ${kind} f ${factor}: top ${top.toFixed(2)} for ${vb.toFixed(2)}`,
        )
    }
  assert.deepEqual(bad, [])
})

test('ramp-in: a car that is still accelerating (+2 m/s², 1.5 m/s under the limit) 30 m before a run does not run on above the limit + 0.35 m/s', () => {
  const pts = draw({ x: 0, z: 0, phi: 0.2 }, [
    { line: 100 },
    { arc: Math.PI / 2, R: 20 },
    { line: 100 },
  ])
  const net = network([route('a', pts, 13.9)])
  const bad: string[] = []
  for (const serial of SERIALS.slice(0, 8))
    for (const [kind, factor] of DRIVERS) {
      const t = new Traffic(net, 0)
      const lane = t.lanes.get('a')!
      const car = new Vehicle(serial, lane, kind, 0, factor, () => 0.5)
      t.active.push(car)
      let q = 0
      for (let j = 0; j < lane.runs.length; j += 3) if (lane.runs[j + 2] > lane.runs[q + 2]) q = j
      const vb = Math.sqrt(car.drv.aLat / lane.runs[q + 2])
      car.d = car.previous = lane.runs[q] - 30
      car.speed = vb - 1.5
      car.cmd = 2
      let top = 0
      for (let k = 0; k < 120 && car.d < lane.runs[q] + 10; k++) {
        t.tick(STEP, false)
        top = Math.max(top, car.speed)
      }
      if (top > vb + 0.35)
        bad.push(
          `serial ${serial} kind ${kind} f ${factor}: top ${top.toFixed(2)} over ${vb.toFixed(2)}`,
        )
    }
  assert.deepEqual(bad, [])
})

test('spawn: a car put on a 22 m/s entry lane 200 m before an R = 30 m arc is capped for the whole braking distance, not only 125 m', () => {
  const pts = draw({ x: 0, z: 0, phi: 0.1 }, [
    { line: 200 },
    { arc: Math.PI / 3, R: 30 },
    { line: 300 },
  ])
  const net: Network = { ...network([route('e', pts, 22)]), entries: [{ id: 'e', interval: 6 }] }
  const t = new Traffic(net, 0, 7)
  let first = Infinity,
    n = 0
  for (let k = 0; k < 20 * 30 && n < 3; k++) {
    const known = new Set(t.active)
    t.tick(STEP, true)
    for (const v of t.active)
      if (!known.has(v)) {
        n++
        first = Math.min(first, v.speed)
      }
  }
  assert.ok(n >= 1)
  // The arc's limit is about 7.8 m/s; a car that may brake at b / 2 over the distance from 200 m enters at under 22.
  assert.ok(first < 21, 'entering speed ' + first.toFixed(1))
  void RUN_AT
})

test('cut: the stored kappa of a run is within the cut factor (1.6) of the true smoothed curvature everywhere inside it', () => {
  const pts = draw({ x: 0, z: 0, phi: 0.2 }, [
    { line: 300 },
    ...[150, 90, 60, 40, 28, 22, 28, 40, 60, 90, 150].map((R) => ({ arc: 12 / R, R })),
    { line: 150 },
  ])
  const net = network([route('a', pts, 13.9)])
  const runs = networkCurves(net, pathsOf(net)).runs.get('a')!
  const kap = smoothedKappa(pts, 13.9)
  let worst = 0
  for (let j = 0; j < runs.length; j += 3)
    for (let s = Math.ceil(runs[j] + 3); s < runs[j + 1] - 3; s++)
      worst = Math.max(worst, runs[j + 2] / kap(s), kap(s) / runs[j + 2])
  assert.ok(worst > 1.2, 'the pieces do cut: ' + worst.toFixed(2))
  assert.ok(
    worst <= 1.6 * 1.1,
    'the largest ratio between a stored kappa and the true one is ' + worst.toFixed(2),
  )
})
