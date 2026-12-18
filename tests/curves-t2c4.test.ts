// T2c round 4: the bend term is only scanned when it can matter (a CPU change that must not change a single decision),
// and a hash of the whole shipped city that pins every command and speed.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import type { Network } from '../src/model'
import { STEP } from '../src/sim/path'
import { Traffic, Vehicle } from '../src/sim/traffic'
import { driver } from '../src/sim/driver'
import { windowOf } from '../src/sim/curves'
import { draw, network, route } from './curves-draw'

/** What spawn() gives every car it makes: the speed under which no run of the network holds this driver. */
const floorOf = (t: Traffic, v: Vehicle) => Math.sqrt(v.drv.aLat / t.kTop) + 0.15

test('T8a a car standing inside a binding run behind a stopped leader makes no bend scan (the term cannot win at a standstill)', () => {
  const pts = draw({ x: 0, z: 0, phi: 0.2 }, [{ line: 100 }, { arc: Math.PI, R: 30 }, { line: 100 }])
  const t = new Traffic(network([route('a', pts, 15)]), 0)
  const mid = 100 + 30 * (Math.PI / 2)
  const car = new Vehicle(1, t.lanes.get('a')!, 0, 0, 1, () => 0.5)
  const lead = new Vehicle(2, t.lanes.get('a')!, 0, 0, 1, () => 0.5)
  car.bendFloor = floorOf(t, car)
  lead.bendFloor = floorOf(t, lead)
  car.d = car.previous = mid
  lead.d = lead.previous = mid + 8
  car.speed = lead.speed = 0
  t.active.push(car, lead)
  const hold = () => {
    lead.d = lead.previous = mid + 8
    lead.speed = 0
    lead.cmd = 0
  }
  // The cursor starts on the first tick.
  t.tick(STEP, false)
  hold()
  const first = t.bendScans
  for (let k = 0; k < 200; k++) {
    t.tick(STEP, false)
    hold()
  }
  assert.ok(
    car.speed < 0.01 && car.d < mid + 8,
    'the car stands behind the leader: d ' + car.d.toFixed(2),
  )
  assert.equal(t.bendScans - first, 0, 'scans while standing')
})

test('T8b a car braking harder than b for a stopped leader, with the bend term off, makes no bend scan on those ticks', () => {
  const pts = draw({ x: 0, z: 0, phi: 0.2 }, [{ line: 150 }, { arc: Math.PI, R: 30 }, { line: 300 }])
  const t = new Traffic(network([route('a', pts, 15)]), 0)
  const car = new Vehicle(1, t.lanes.get('a')!, 0, 0, 1, () => 0.5)
  const lead = new Vehicle(2, t.lanes.get('a')!, 0, 0, 1, () => 0.5)
  car.bendFloor = floorOf(t, car)
  lead.bendFloor = floorOf(t, lead)
  // The leader stands 40 m ahead of the car, 60 m before the arc; the car is at 14 m/s: a brake of about 2.5 m/s².
  car.d = car.previous = 50
  car.speed = 14
  car.index = 0
  lead.d = lead.previous = 90
  lead.speed = 0
  t.active.push(car, lead)
  let hard = 0,
    scanned = 0,
    seen = 0
  for (let k = 0; k < 20 * 6; k++) {
    const before = t.bendScans
    t.tick(STEP, false)
    lead.d = lead.previous = 90
    lead.speed = 0
    lead.cmd = 0
    // The first tick starts the cursors of both cars.
    if (k > 0 && car.cmd < -car.drv.b && !car.bendOn) {
      hard++
      scanned += t.bendScans - before
    }
    seen += t.bendScans - before
  }
  assert.ok(hard >= 10, 'ticks braking harder than b: ' + hard)
  assert.equal(scanned, 0, 'scans on the hard ticks (all scans ' + seen + ')')
})

test('T8c a car at 15 m/s with an R 60 arc 300 m ahead scans on every tick from no farther than the firing distance (or the horizon, if that is nearer) before its first binding run', () => {
  const pts = draw({ x: 0, z: 0, phi: 0.2 }, [{ line: 300 }, { arc: Math.PI, R: 60 }, { line: 300 }])
  const t = new Traffic(network([route('a', pts, 15)]), 0)
  const lane = t.lanes.get('a')!
  const car = new Vehicle(1, lane, 0, 0, 1, () => 0.5)
  car.speed = 15
  t.active.push(car)
  // Every tick scans from the firing distance of the run that fires first (the horizon, 125 m, caps it).
  const b = car.drv.b,
    v2 = Math.max(21 * 21, 15 * 15 + 80)
  let fireAt = Infinity,
    first = Infinity
  for (let q = 0; q < lane.runs.length; q += 3) {
    const vb = Math.sqrt(car.drv.aLat / lane.runs[q + 2])
    if (vb >= car.freeSpeed(lane)) continue
    first = Math.min(first, lane.runs[q])
    fireAt = Math.min(
      fireAt,
      lane.runs[q] - Math.max(windowOf(vb), (v2 - vb * vb) / b + 2 * Math.sqrt(v2)),
    )
  }
  fireAt = Math.max(fireAt, first - lane.horizon)
  const rec: { d: number; scan: number }[] = []
  while (car.d < first - 1) {
    const before = t.bendScans,
      d = car.d
    t.tick(STEP, false)
    rec.push({ d, scan: t.bendScans - before })
  }
  let i = rec.length
  while (i > 0 && rec[i - 1].scan === 1) i--
  assert.ok(i < rec.length, 'the car scans on its last ticks before the run')
  assert.ok(
    rec[i].d >= fireAt - 2,
    `scans every tick from ${(first - rec[i].d).toFixed(1)} m before the first run, the firing distance is ${(first - fireAt).toFixed(1)} m`,
  )
  assert.ok(
    rec[i].d < first - 20,
    'and the scan does start before the run: ' + (first - rec[i].d).toFixed(1),
  )
})

test("T8d every driver accelerates by 80 / 24 m/s² at most (the largest a: the bend term's quiet window is a bound only while a stays within what x² + 80 allows in 12 m)", () => {
  let top = 0
  for (let serial = 1; serial <= 5000; serial++)
    for (let kind = 0; kind < 4; kind++)
      for (const f of [0.9, 0.95, 1, 1.03, 1.07]) top = Math.max(top, driver(serial, kind, f).a)
  assert.ok(top <= 80 / 24, 'largest a ' + top)
})

test("T-hash the shipped city, seed 42: after a 160 s warm-up, 240 s of every car's speed, command, distance and next gate, every tick, hashed (a CPU change must leave it alone; re-pin it only together with a kit comparison)", () => {
  const data: Network = JSON.parse(readFileSync('public/scene/mobility.json', 'utf8'))
  const t = new Traffic(data, 0, 42)
  const f64 = new Float64Array(1),
    u32 = new Uint32Array(f64.buffer)
  let h = 0x811c9dc5
  const mix = (x: number) => {
    f64[0] = x
    for (const w of [u32[0], u32[1]])
      for (let s = 0; s < 32; s += 8) h = Math.imul(h ^ ((w >>> s) & 255), 0x01000193) >>> 0
  }
  // The warm-up is long enough for the merge zones to have admitted cars, so the hash pins the admission order too (the
  // reservation first changes a car at about 320 s).
  for (let k = 0; k < 20 * 160; k++) t.tick(STEP, true)
  for (let k = 0; k < 20 * 240; k++) {
    t.tick(STEP, true)
    mix(t.active.length)
    for (const v of t.active) {
      mix(v.speed)
      mix(v.cmd)
      mix(v.d)
      mix(v.nextGate)
    }
  }
  // Re-anchored when dev's four-lane lane group (a13fe30: the 범어로, 양산역2길, 금오15길, 남양산길 and 양주동 뒷길
  // gates and lanes) came into this branch: old d4ea2f35, new 5f9a327. The merged code gives
  // d4ea2f35 on the pre-merge mobility.json, so the hash moved with the data, not with the code.
  // Re-anchored again in the repair after the review of that merge (R5 repair): old 5f9a327, new ec0cef54. Two code
  // changes: a car put on a lane whose first gate is a signal that is not green enters no faster than the driver's own
  // model can stop it there (traffic.ts signalLineCap), and a car less than 1 m/s below the limit of a slower next lane,
  // within about 2 s of the seam, may speed up only so far that it reaches the seam at that limit. The kit comparison
  // is in the repair report.
  assert.equal(h.toString(16), 'ec0cef54')
})
