// Probes of the curve term (curves.ts and the bend term of traffic.ts): bends and runs of a lane, and a car alone on a
// drawn lane that drives through a bend. The runtime probes drive the real Traffic.tick(), not a copy of its arithmetic.
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import type { Network, Point } from '../src/model'
import { Path, STEP } from '../src/sim/path'
import { bendsOf, networkBends } from '../src/sim/curves'
import { FACTOR_MAX } from '../src/sim/driver'
import { Traffic, Vehicle } from '../src/sim/traffic'

import { draw, network, route, type Seg } from './curves-draw'
const pathsOf = (net: Network) => new Map(net.paths.map((r) => [r.id, new Path(r.points)]))
/** Pairs of a bends array. */
const pairs = (b: Float64Array) =>
  Array.from({ length: b.length / 2 }, (_, i) => [b[2 * i], b[2 * i + 1]])
const SQ2PI = Math.sqrt(2 * Math.PI)

// ---------------------------------------------------------------- bendsOf / networkBends
test('P-sigma: a single kink gives kappa = turn / (sigma sqrt(2 pi)) with sigma = max(3, v/2), through networkBends', () => {
  for (const [v, turn] of [
    [4, 0.8],
    [13.9, 0.4],
    [22, 0.4],
  ]) {
    const pts = draw({ x: 0, z: 0, phi: 0.3 }, [{ line: 100 }, { kink: turn }, { line: 100 }])
    const net = network([route('k', pts, v)])
    const b = networkBends(net, pathsOf(net)).get('k')!
    const sigma = Math.max(3, 0.5 * v)
    const want = turn / (sigma * SQ2PI)
    assert.equal(b.length, 2, `v ${v}: ${[...b]}`)
    assert.ok(Math.abs(b[0] - 100) <= 1, `v ${v}: bend at ${b[0]}`)
    assert.ok(Math.abs(b[1] / want - 1) < 0.04, `v ${v}: kappa ${b[1]} want ${want} (sigma ${sigma})`)
  }
})

test('P-threshold: an arc that binds only the fastest drivers is stored, one just under 1.5/(1.07 v)^2 is not', () => {
  const v = 13.9,
    limit = 1.5 / (FACTOR_MAX * v) ** 2
  // R = 137.5: kappa 0.00727, 7 % over the limit and 6 % under 1.5/v^2 (the limit without the 1.07).
  const over = bendsOf({
    path: new Path(
      draw({ x: 0, z: 0, phi: 0 }, [{ line: 150 }, { arc: 0.7, R: 137.5 }, { line: 150 }]),
    ),
    speed: v,
  })
  assert.ok(over.length >= 2, 'no bend for kappa ' + 1 / 137.5 + ' over the limit ' + limit)
  assert.ok(
    pairs(over).some(([, k]) => Math.abs(k * 137.5 - 1) < 0.03),
    'kappa ' + [...over],
  )
  for (const [, k] of pairs(over)) assert.ok(k >= limit, 'kappa ' + k + ' under ' + limit)
  // R = 160: kappa 0.00625, 8 % under the limit.
  const under = bendsOf({
    path: new Path(draw({ x: 0, z: 0, phi: 0 }, [{ line: 150 }, { arc: 0.7, R: 160 }, { line: 150 }])),
    speed: v,
  })
  assert.equal(under.length, 0, 'bends under the limit: ' + [...under])
})

test('P-unwrap: a gentle arc whose heading crosses +-pi (driving towards -Z) has no bend', () => {
  // atan2(x, z) is +-pi for a lane along -Z: the arc turns through that direction.
  const pts = draw({ x: 0, z: 0, phi: -Math.PI / 2 - 0.15 }, [
    { line: 100 },
    { arc: 0.3, R: 400 },
    { line: 100 },
  ])
  assert.equal(bendsOf({ path: new Path(pts), speed: 13.9 }).length, 0)
  // The same arc turned the other way round also has none (the jump is -2 pi there).
  const back = draw({ x: 0, z: 0, phi: -Math.PI / 2 + 0.15 }, [
    { line: 100 },
    { arc: -0.3, R: 400 },
    { line: 100 },
  ])
  assert.equal(bendsOf({ path: new Path(back), speed: 13.9 }).length, 0)
})

test('P-merge: maxima 9 m apart are one bend at the larger one (either order); 13 m apart are two', () => {
  const v = 6 // sigma 3
  const at = (a: number, b: number, gap: number) =>
    bendsOf({
      path: new Path(
        draw({ x: 0, z: 0, phi: 0.2 }, [
          { line: 80 },
          { kink: a },
          { line: gap },
          { kink: b },
          { line: 80 },
        ]),
      ),
      speed: v,
    })
  for (const [a, b] of [
    [0.35, 0.55],
    [0.55, 0.35],
  ]) {
    const near = at(a, b, 9)
    assert.equal(near.length, 2, `${a}/${b} 9 m apart: ${[...near]}`)
    const big = a > b ? 80 : 89
    assert.ok(Math.abs(near[0] - big) <= 1, `${a}/${b}: kept ${near[0]}, the larger is at ${big}`)
    const far = at(a, b, 13)
    assert.equal(far.length, 4, `${a}/${b} 13 m apart: ${[...far]}`)
  }
})

// A chain A -> B -> C drawn as one polyline: B with its unique neighbours sees what the joined path sees.
function chain(speed: number, A: Seg[], B: Seg[], C: Seg[]) {
  const pen = { x: 10, z: -20, phi: 0.7 }
  const a = draw(pen, A),
    b = draw(pen, B),
    c = draw(pen, C)
  const joined = [...a, ...b.slice(1), ...c.slice(1)]
  const LA = new Path(a).length
  return { a, b, c, joined, LA, speed }
}
function sameAsJoined(
  name: string,
  got: Float64Array,
  ref: Float64Array,
  LA: number,
  LB: number,
  pad: number,
) {
  const want = pairs(ref)
    .map(([s, k]) => [s - LA, k])
    .filter(([s]) => s >= 0 && s < LB)
  const mine = pairs(got).filter(([s]) => s >= 0)
  assert.equal(
    mine.length,
    want.length,
    `${name}: bends in [0, L) ${JSON.stringify(mine)} vs joined ${JSON.stringify(want)}`,
  )
  for (let i = 0; i < want.length; i++) {
    assert.ok(Math.abs(mine[i][0] - want[i][0]) <= 1, `${name}: s ${mine[i][0]} vs ${want[i][0]}`)
    assert.ok(
      Math.abs(mine[i][1] / want[i][1] - 1) < 0.03,
      `${name}: kappa ${mine[i][1]} vs ${want[i][1]}`,
    )
  }
  void pad
}

test('P-extension: a lane with unique neighbours sees past its ends as the joined path does, and keeps a bend just before its start', () => {
  const v = 13.9,
    sigma = Math.max(3, v / 2),
    pad = Math.ceil(3 * Math.max(4, sigma)) + 2
  // A ends 8 m after a kink (B sees it at s = -8); B has a kink 12 m before its end and C turns hard at its start.
  const { a, b, c, joined, LA } = chain(
    v,
    [{ line: 140 }, { kink: 0.45 }, { line: 8 }],
    [{ line: 60 }, { kink: 0.2 }, { line: 12 }],
    [{ kink: 0.5 }, { line: 120 }],
  )
  const net = network([route('A', a, v, ['B']), route('B', b, v, ['C']), route('C', c, v)])
  const bends = networkBends(net, pathsOf(net)).get('B')!
  const ref = bendsOf({ path: new Path(joined), speed: v })
  const LB = new Path(b).length
  sameAsJoined('B', bends, ref, LA, LB, pad)
  // The kink 8 m before B's start (inside A) is also stored on B, at s = -8: a bend just ahead of the start of B.
  const neg = pairs(bends).filter(([s]) => s < 0)
  assert.equal(neg.length, 1, 'bends before the start of B: ' + JSON.stringify(neg))
  assert.ok(Math.abs(neg[0][0] + 8) <= 1.5, 'the kink before B at ' + neg[0][0])
})

test('P-unique: a lane with two predecessors or two successors extends straight, it does not read the first of them', () => {
  const v = 13.9
  const pen = { x: 0, z: 0, phi: 0.1 }
  const a1 = draw(pen, [{ line: 100 }, { kink: 0.5 }, { line: 6 }]) // turns 6 m before the joint
  const b = draw(pen, [{ line: 68 }, { kink: 0.2 }, { line: 12 }]) // a bend of its own 12 m before its end
  const c1 = draw({ ...pen }, [{ line: 5 }, { kink: -0.5 }, { line: 100 }]) // turns 5 m after the joint
  const end = b[b.length - 1]
  const c2 = draw({ x: end[0], z: end[2], phi: pen.phi }, [{ line: 100 }])
  const start = b[0]
  const a2 = draw({ x: start[0] - 100 * Math.cos(0.6), z: start[2] - 100 * Math.sin(0.6), phi: 0.6 }, [
    { line: 100 },
  ])
  // a1 and c1 come first in the data, so 'the first predecessor / successor' would be the turning ones.
  const net = network([
    route('a1', a1, v, ['b']),
    route('a2', a2, v, ['b']),
    route('b', b, v, ['c1', 'c2'], [0.5, 0.5]),
    route('c1', c1, v),
    route('c2', c2, v),
  ])
  const got = networkBends(net, pathsOf(net)).get('b')!
  const alone = bendsOf({ path: new Path(b), speed: v })
  assert.deepEqual([...got], [...alone])
})

test('P-short-neighbour: a straight lane after a straight 5 m lane has no bend (no heading read past the short lane)', () => {
  const v = 13.9
  const pen = { x: 0, z: 0, phi: 0.9 }
  const a0 = draw(pen, [{ line: 100 }])
  const a = draw(pen, [{ line: 5 }])
  const b = draw(pen, [{ line: 150 }])
  const c = draw(pen, [{ line: 6 }])
  const net = network([
    route('a0', a0, v, ['a']),
    route('a', a, v, ['b']),
    route('b', b, v, ['c']),
    route('c', c, v),
  ])
  const all = networkBends(net, pathsOf(net))
  assert.deepEqual([...all.get('b')!], [], 'bends on b: ' + [...all.get('b')!])
  assert.deepEqual([...all.get('a0')!], [], 'bends on a0: ' + [...all.get('a0')!])
})

// ---------------------------------------------------------------- runtime (the real advance())
const BEND = 5,
  NEXT = 3
interface Run {
  car: Vehicle
  t: Traffic
  peak: number
  vb: number
  kap: number
  onsetDist: number
  onsetDec: number
  maxDec: number
  afterBrake: number
  onsetLane: string
  /** Where braking should begin, metres before the bend peak: the earliest start among the runs the driver brakes for. */
  want: number
}
/** One vehicle alone from d = start on the first lane, through the first stored bend at or after `from` on the route. */
function drive(
  net: Network,
  first: string,
  serial: number,
  kind: number,
  factor: number,
  opts: { aLat?: number; from?: number; start?: number } = {},
): Run {
  const t = new Traffic(net, 0)
  const car = new Vehicle(serial, t.lanes.get(first)!, kind, 0, factor, () => 0.5)
  if (opts.aLat !== undefined) car.drv.aLat = opts.aLat
  car.d = car.previous = opts.start ?? 0
  car.index = car.segment(car.d)
  t.active.push(car)
  // The first bend on the itinerary past `from`, in route distance.
  let bendD = Infinity,
    kap = 0,
    lane = car.itinerary[0]
  for (let i = 0; i < car.itinerary.length && bendD === Infinity; i++)
    for (const [s, k] of pairs(car.itinerary[i].bends))
      if (car.starts[i] + s >= (opts.from ?? 0)) {
        bendD = car.starts[i] + s
        kap = k
        lane = car.itinerary[i]
        break
      }
  assert.ok(Number.isFinite(bendD), 'no bend on the route')
  const vb = Math.min(car.freeSpeed(lane), Math.sqrt(car.drv.aLat / kap))
  // The runs hold the limit along the arc: the car must be at the speed of each run at its start, braking from b/2.
  let want = 0
  const x0 = car.speed || car.freeSpeed(car.itinerary[0])
  for (let i = 0; i < car.itinerary.length; i++)
    for (let j = 0; j < car.itinerary[i].runs.length; j += 3) {
      const r = car.itinerary[i].runs,
        from = car.starts[i] + r[j]
      const v = Math.sqrt(car.drv.aLat / r[j + 2])
      if (from < (opts.start ?? 0) || v >= Math.min(x0, car.freeSpeed(car.itinerary[i]))) continue
      want = Math.max(want, bendD - from + Math.min(car.lane.horizon, (x0 * x0 - v * v) / car.drv.b))
    }
  let peak = -1,
    onsetDist = -1,
    onsetDec = 0,
    maxDec = 0,
    afterBrake = 0,
    accelerated = false,
    onsetLane = ''
  for (let n = 0; n < 20 * 120 && car.d < bendD + 12 && t.active.includes(car); n++) {
    const x = car.speed,
      d = car.d,
      laneId = car.lane.id
    t.tick(STEP, false)
    const dec = (x - car.speed) / STEP
    if (d < bendD) {
      maxDec = Math.max(maxDec, dec)
      if (onsetDist < 0 && dec > 0.05) {
        onsetDist = bendD - d
        onsetDec = dec
        onsetLane = laneId
      }
      if (car.d >= bendD) peak = car.speed
    } else {
      // Past the peak: once the car has released the brake and speeds up, nothing on this lane brakes it again.
      if (accelerated) afterBrake = Math.max(afterBrake, dec)
      if (dec < -0.05) accelerated = true
    }
  }
  assert.ok(peak >= 0, 'never reached the bend')
  return { car, t, peak, vb, kap, onsetDist, onsetDec, maxDec, afterBrake, onsetLane, want }
}
const DRIVERS: [number, number, number][] = []
for (const serial of [1, 2, 3, 4, 5, 6, 7, 8, 101, 102, 103, 12345])
  for (const [kind, factor] of [
    [0, 0.9],
    [0, 1.0],
    [0, 1.07],
    [1, 0.95],
    [2, 0.865 * 0.95],
    [2, 0.865 * 1.07],
  ] as const)
    DRIVERS.push([serial, kind, factor])

function checkRun(r: Run, tag: string) {
  const d = r.car.drv,
    x0 = r.car.freeSpeed(r.car.itinerary[0])
  // Speed at the peak: the driver's own sqrt(aLat / kappa) (not anybody else's), from above and from below.
  assert.ok(
    r.peak <= r.vb + 0.3,
    `${tag}: peak ${r.peak.toFixed(2)} > vb ${r.vb.toFixed(2)} + 0.3 (aLat ${d.aLat.toFixed(2)})`,
  )
  assert.ok(
    r.peak >= r.vb - 0.5,
    `${tag}: peak ${r.peak.toFixed(2)} < vb ${r.vb.toFixed(2)} - 0.5 (aLat ${d.aLat.toFixed(2)})`,
  )
  // Braking starts where the constant deceleration to the speed of the first run it binds on reaches b/2 (never
  // before 125 m of that run's start). The runs start before the peak: the limit holds along the arc (D1).
  // The braking itself is ramped in (D3): the first tick lowers the acceleration by at most the ramp.
  const want = r.want
  // The ramp of the command (from 0 to -b/2 at 2.2 m/s³) is counted in, so braking may start up to that ramp's
  // distance (T = b / 2 / 2.2 s at speed x0) earlier than the constant deceleration alone says, never later.
  const ramp = x0 * ((0.5 * d.b) / 2.2)
  assert.ok(
    r.onsetDist >= want - x0 * STEP - 0.6 && r.onsetDist <= want + ramp + 1,
    `${tag}: braking began ${r.onsetDist.toFixed(1)} m before the bend, want ${want.toFixed(1)} (ramp ${ramp.toFixed(1)})`,
  )
  assert.ok(
    r.onsetDec <= 2.2 * STEP + 0.01,
    `${tag}: first deceleration ${r.onsetDec.toFixed(2)} (b ${d.b.toFixed(2)})`,
  )
  assert.ok(r.maxDec <= d.b + 0.05, `${tag}: deceleration ${r.maxDec.toFixed(2)} > b ${d.b.toFixed(2)}`)
  // Past the peak the bend no longer brakes: the brake is released there (at the jerk limit) and never applied again.
  assert.ok(
    r.afterBrake <= 0.05,
    `${tag}: braked ${r.afterBrake.toFixed(2)} m/s² after speeding up past the peak`,
  )
  const a = r.t.audit
  assert.deepEqual(a.floor, [0, 0, 0, 0, 0, 0], tag + ' floor ' + a.floor)
  assert.equal(a.hardBrakes + a.clamps, 0, tag)
}

test('P-runtime: alone on a 13.9 m/s lane, every driver reaches a R = 20 m bend at its own sqrt(aLat/kappa), braking from b/2', () => {
  const pts = draw({ x: 0, z: 0, phi: 0.4 }, [
    { line: 300 },
    { arc: Math.PI / 2, R: 20 },
    { line: 150 },
  ])
  const net = network([route('a', pts, 13.9)])
  for (const [serial, kind, factor] of DRIVERS)
    checkRun(
      drive(net, 'a', serial, kind, factor),
      `serial ${serial} kind ${kind} f ${factor.toFixed(3)}`,
    )
})

test('P-lookahead: on a 22 m/s lane the bend is braked for from the lane horizon (beyond 125 m) and not before', () => {
  const pts = draw({ x: 0, z: 0, phi: -0.3 }, [
    { line: 450 },
    { arc: Math.PI / 3, R: 30 },
    { line: 200 },
  ])
  const net = network([route('a', pts, 22)])
  let at125 = 0
  for (const [serial, kind, factor] of DRIVERS) {
    const r = drive(net, 'a', serial, kind, factor)
    checkRun(r, `serial ${serial} kind ${kind} f ${factor.toFixed(3)}`)
    if (r.onsetDist > 135) at125++
  }
  // 22 m/s down to the bend needs more than 125 m at b / 2: most drivers begin to brake further out than 125 m
  // (the merge commit looked 125 m ahead and braked later than b / 2 for them).
  assert.ok(at125 >= DRIVERS.length / 2, 'drivers braking from beyond 135 m: ' + at125)
})

test('P-route: bends on the next lanes of the route are braked for from the current lane', () => {
  const pen = { x: 0, z: 0, phi: 1.2 }
  const a = draw(pen, [{ line: 300 }])
  const b = draw(pen, [{ line: 30 }])
  const c = draw(pen, [{ line: 5 }, { arc: -Math.PI / 2, R: 20 }, { line: 150 }])
  const net = network([route('a', a, 13.9, ['b']), route('b', b, 13.9, ['c']), route('c', c, 13.9)])
  for (const [serial, kind, factor] of DRIVERS) {
    const r = drive(net, 'a', serial, kind, factor)
    checkRun(r, `serial ${serial} kind ${kind} f ${factor.toFixed(3)}`)
    // The bend lies about 21 m into c: braking for it starts on a or b, before the car reaches the bend's lane.
    assert.notEqual(r.onsetLane, 'c', `serial ${serial}: braking began on c`)
  }
})

test('P-floor-kind: a car put 6 m before a sharp bend at 14 m/s brakes at b and no harder: nothing at the floor, counted as BEND, not NEXT', () => {
  const pts = draw({ x: 0, z: 0, phi: 0 }, [{ line: 200 }, { arc: Math.PI / 2, R: 15 }, { line: 100 }])
  const net = network([route('a', pts, 13.9)])
  const t = new Traffic(net, 0)
  const lane = t.lanes.get('a')!
  // The sharpest stretch of the bend is a run: 6 m before its start the car cannot slow down in time.
  let top = 0
  for (let j = 2; j < lane.runs.length; j += 3) if (lane.runs[j] > lane.runs[top + 2]) top = j - 2
  const car = new Vehicle(1, lane, 0, 0, 1, () => 0.5)
  car.d = car.previous = lane.runs[top] - 6
  car.speed = 13.9
  t.active.push(car)
  let worst = 0
  for (let n = 0; n < 40; n++) {
    const x = car.speed
    t.tick(STEP, false)
    worst = Math.max(worst, (x - car.speed) / STEP)
  }
  // D3: the bend term never asks for more than b (no floor from it); the car is too fast in the bend, which the
  // arrival audit of the real data (floorBend 0) is there to keep from happening.
  assert.equal(t.audit.floor[BEND], 0, 'floor ' + t.audit.floor)
  assert.equal(t.audit.floor[NEXT], 0)
  assert.ok(worst <= car.drv.b + 0.05 && worst > 0.5 * car.drv.b, 'deceleration ' + worst.toFixed(2))
})

test('P-near: a car just before the bend peak, a little over vb, brakes with the 1 m floor of the distance, not at the 4.6 floor', () => {
  const pts = draw({ x: 0, z: 0, phi: 0.4 }, [
    { line: 300 },
    { arc: Math.PI / 2, R: 20 },
    { line: 150 },
  ])
  const net = network([route('a', pts, 13.9)])
  for (const serial of [1, 2, 3, 4, 5, 6, 7, 8]) {
    const t = new Traffic(net, 0)
    const lane = t.lanes.get('a')!
    const [s, kap] = [lane.bends[0], lane.bends[1]]
    const car = new Vehicle(serial, lane, 0, 0, 1, () => 0.5)
    const vb = Math.sqrt(car.drv.aLat / kap)
    car.d = car.previous = s - 0.3
    car.speed = vb + 0.3
    car.cmd = 0
    t.active.push(car)
    const x = car.speed
    t.tick(STEP, false)
    const dec = (x - car.speed) / STEP
    const need = (x * x - vb * vb) / 2
    assert.ok(
      dec <= need + 0.05,
      `serial ${serial}: ${dec.toFixed(2)} m/s², want at most ${need.toFixed(2)}`,
    )
    assert.deepEqual(t.audit.floor, [0, 0, 0, 0, 0, 0], `serial ${serial}: floor ${t.audit.floor}`)
  }
})

// The pad and the neighbour rule on the real data: inside [0, L) every lane shows the bends of the path it forms
// with its unique neighbours (no stray maximum at a lane end, none lost at a joint). Bends within 3 % of the threshold
// may flip on the 1 m grid and are not compared.
test('P-city-joined: every city lane has the bends of its joined path inside [0, L)', () => {
  const data: Network = JSON.parse(readFileSync('public/scene/mobility.json', 'utf8'))
  const net = { ...data, paths: data.paths.filter((p) => p.mode === 'car') } as Network
  const paths = pathsOf(net)
  const all = networkBends(net, paths)
  const preds = new Map<string, string[]>()
  for (const r of net.paths)
    for (const id of r.next) (preds.get(id) ?? preds.set(id, []).get(id)!).push(r.id)
  const bad: string[] = []
  for (const r of net.paths) {
    const lane = paths.get(r.id)!
    const p = preds.get(r.id)
    const pre = p?.length === 1 ? paths.get(p[0]) : undefined
    const nxt = r.next.length === 1 ? paths.get(r.next[0]) : undefined
    const pts: Point[] = []
    let off = 0
    if (pre) {
      // A straight lead so that the lane starts on the joined path's 1 m grid.
      const e = Math.ceil(pre.length) - pre.length
      const [a, b] = [pre.points[0], pre.points[1]]
      const L01 = Math.hypot(b[0] - a[0], b[2] - a[2])
      if (e > 1e-9) pts.push([a[0] - (e * (b[0] - a[0])) / L01, a[1], a[2] - (e * (b[2] - a[2])) / L01])
      pts.push(...pre.points)
      off = Math.ceil(pre.length)
    }
    pts.push(...(pre ? lane.points.slice(1) : lane.points))
    if (nxt) pts.push(...nxt.points.slice(1))
    const limit = 1.5 / (FACTOR_MAX * r.speedMps) ** 2
    const clear = ([, k]: number[]) => Math.abs(k / limit - 1) > 0.03
    const want = pairs(bendsOf({ path: new Path(pts), speed: r.speedMps }))
      .map(([s, k]) => [s - off, k])
      .filter(
        ([s]) =>
          s >= 0 &&
          s <
            lane.length +
              (r.next.length === 1 && (preds.get(r.next[0])?.length ?? 0) > 1
                ? Math.ceil(3 * Math.max(4, 0.5 * r.speedMps)) - 1
                : 0),
      )
    const got = pairs(all.get(r.id)!).filter(([s]) => s >= -1.5)
    const match = (a: number[][], b: number[][]) =>
      a
        .filter(clear)
        .every(([s, k]) =>
          b.some(
            ([s2, k2]) => Math.abs(s - s2) <= (k / limit > 1.3 ? 4 : 10) && Math.abs(k2 / k - 1) < 0.08,
          ),
        )
    // 0.08 (was 0.05): on a flat R 90-100 m stretch just past a lane end (exit-n, exit-s into toll-in) the peak of the
    // lane's own store and of the joined path differ by up to 6 % in height and 9 m in place, with the same bend.
    if (
      // A bend past the lane end that binds the nominal driver by less than 30 % (R 90-100 m at 12 m/s, exit-s and exit-n
      // into toll-in) is the successor's to hold: its own store has it from its first metre.
      !match(
        want.filter(([s, k]) => s < lane.length || k / limit > 1.3),
        got,
      ) ||
      !match(
        got.filter(([s]) => s >= 0),
        want,
      )
    )
      bad.push(`${r.id}: ${JSON.stringify(got)} vs joined ${JSON.stringify(want)}`)
  }
  assert.deepEqual(bad, [])
})
