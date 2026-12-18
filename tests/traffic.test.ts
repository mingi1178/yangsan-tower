import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { MAX_LANES, Traffic, Vehicle } from '../src/sim/traffic'
import { insertCapIIDM } from '../src/sim/driver'
import { STEP } from '../src/sim/path'
import type { Network } from '../src/model'
import { apart, body, cell, touching, type Car } from './realism'
const data: Network = JSON.parse(readFileSync('public/scene/mobility.json', 'utf8'))

test('seed 42 · 600 seconds of signals, merges, lanes and body clearance at 20 Hz', () => {
  const t = new Traffic(data)
  const ledger = new Set<string>(),
    crash = new Map<string, string>(),
    off = new Set<string>()
  const heavyBraking: Record<string, number> = {}
  let peak = 0,
    checks = 0,
    pedestrians = 0,
    kerb = Infinity,
    frame = 0,
    top = 0
  const previous = new Map<Vehicle, number>()
  for (let tick = 0; tick < 12000; tick++) {
    t.tick(STEP)
    const grid = new Map<number, Car[]>()
    peak = Math.max(t.active.length, peak)
    for (const v of t.active) {
      const l = v.lane
      const decel = ((previous.get(v) ?? v.speed) - v.speed) / STEP
      previous.set(v, v.speed)
      if (decel > top) top = decel
      if (decel > 8) heavyBraking[l.id] = (heavyBraking[l.id] || 0) + 1
      if (v.s < -0.001 || v.s > l.length + 0.001 || !Number.isFinite(v.d) || v.previous > v.d)
        off.add(v.id + '@' + l.id)
      if (v.held && !v.held.gate.occupants.has(v)) ledger.add(v.id)
    }
    checks += touching(
      t.active,
      (a, b) => {
        const k = a.car.lane.id + ' ' + b.car.lane.id
        if (!crash.has(k))
          crash.set(
            k,
            [
              a.car.id,
              b.car.id,
              tick,
              a.x.toFixed(1),
              a.z.toFixed(1),
              a.car.s.toFixed(1),
              b.car.s.toFixed(1),
            ].join(' '),
          )
      },
      grid,
    )
    for (const walk of t.crossings) {
      for (const j of [0, 1]) {
        const person = walk.pose(j, 0)
        if (person.stride > 0) {
          assert.ok(walk.walking && walk.gate.state === 'red')
          pedestrians++
        }
        const i = cell(person.x, person.z)
        for (let x = -512; x <= 512; x += 512)
          for (let z = -1; z <= 1; z++) {
            for (const a of grid.get(i + x + z) ?? []) {
              if (a.y > person.y + 1.88 || a.y + a.h < person.y) continue
              const dx = a.x - person.x,
                dz = a.z - person.z
              const clear = Math.hypot(
                Math.max(0, Math.abs(a.tx * dx + a.tz * dz) - a.r),
                Math.max(0, Math.abs(a.tx * dz - a.tz * dx) - a.w),
              )
              kerb = Math.min(kerb, clear)
              assert.ok(clear > 0.31, walk.gate.id + ' ' + a.car.id + ' ' + tick)
            }
          }
      }
    }
    for (const g of t.gates.values()) {
      for (const v of g.occupants) {
        if (v.held?.gate !== g || v.d - v.half > v.held.exit + 0.001) ledger.add(g.id + '@' + v.id)
        if (g.blockers.some((k) => k.occupants.size)) ledger.add(g.id + '@' + tick)
      }
    }
    frame++
  }
  const snapshot = structuredClone(t.audit)
  // A vehicle can still have over four kilometres and multiple signals
  // ahead when inflow stops. Allow its own free-flow time, a full cycle
  // at each remaining signal (its longest actuated cycle) and scheduled dwell. Retain the per-vehicle
  // 90 s standstill check through the last tick, even on the longest run.
  const deadline = new Map(
    t.active.map((v) => {
      const running = v.itinerary
        .slice(v.index)
        .reduce((d, l, i) => d + (l.length - (i ? 0 : v.s)) / v.freeSpeed(l), 0)
      const turns = v.turns
        .slice(v.nextGate)
        .reduce((s, p) => s + (p.gate.signal ? t.signals.cycleMax(p.gate.zone) : 30), 0)
      const dwell = v.bus ? (v.bus.service.calls.length - v.bus.index) * 18 : 0
      return [v, running + turns + dwell + 90]
    }),
  )
  for (const [v, d] of deadline) assert.ok(Number.isFinite(d), v.id + ' deadline ' + d)
  let drain = 0
  while (t.active.length) {
    t.tick(STEP, false)
    drain++
    for (const v of t.active) {
      if (drain * STEP > deadline.get(v)!) assert.fail(`${v.id} stuck on ${v.lane.id}`)
    }
  }
  assert.equal(
    t.audit.longWait.length +
      t.audit.lost.length +
      t.audit.red.length +
      t.audit.hardBrakes +
      t.audit.conflicts.length +
      t.audit.stalled.length,
    0,
  )
  for (const g of t.gates.values()) if (g.occupants.size) ledger.add(g.id)
  const report = {
    seed: 42,
    seconds: 600,
    stepSeconds: STEP,
    frames: frame,
    peak,
    bodyChecks: checks,
    pedestrianSteps: pedestrians,
    pedestrianClearance: +kerb.toFixed(3),
    ...snapshot,
    maxWait: +snapshot.maxWait.toFixed(3),
    offLane: [...off],
    ledgerErrors: [...ledger],
    contacts: Object.fromEntries(crash),
    hardBrakeLanes: heavyBraking,
    drainSeconds: +(drain * STEP).toFixed(2),
    remainingAfterDrain: t.active.length,
  }
  console.log(JSON.stringify(report).slice(0, 1500))
  if (process.env.REPORT) writeFileSync(process.env.REPORT, JSON.stringify(report, null, 2) + '\n')
  assert.ok(pedestrians > 5000)
  assert.equal(crash.size, 0)
  assert.equal(snapshot.hardBrakes, 0)
  assert.ok(top <= 4.6 + 1e-6, 'per-tick deceleration ' + top)
  assert.ok(snapshot.maxDec <= 4.6 + 1e-6, 'maxDec ' + snapshot.maxDec)
  for (const key of [
    'clamps',
    'busClamps',
    'amberStrand',
    'lateBar',
    'boxBreaks',
    'latePinch',
    'mergeViolations',
    'mergeInversions',
    'pinchForced',
  ] as const)
    assert.equal(snapshot[key], 0, key)
  // holdMax (the longest wait at a line for room beyond the junction) is reported, not asserted: a stage reads it from the kit.
  assert.deepEqual(heavyBraking, {})
  assert.equal(snapshot.dropped, 0)
  for (const e of t.entries) {
    assert.equal(e.arrivals, e.admitted + e.pending + e.dropped, e.lane.id)
    assert.equal(e.dropped, 0, e.lane.id)
  }
  assert.equal(t.active.length, 0)
  // Every claim on a pinch was given back.
  for (const P of t.pinches) for (const side of P.claims) assert.equal(side.size, 0, P.lanes.join('|'))
  // And every merge zone's order lists no car once the next tick has pruned the cars that left.
  t.tick(STEP, false)
  for (const z of t.mz) assert.equal(z.order.length, 0, z.id)
  // The gap to the car followed at the merge point never fell under 1 m.
  assert.equal(snapshot.mergeViolations, 0)
  assert.ok(snapshot.mergeGapMin >= 1.0, 'mergeGapMin ' + snapshot.mergeGapMin)
  assert.equal(
    off.size +
      ledger.size +
      snapshot.red.length +
      snapshot.conflicts.length +
      snapshot.lost.length +
      snapshot.longWait.length +
      snapshot.stalled.length,
    0,
  )
  for (const j of data.junctions) assert.ok(snapshot.perZone[j.id] > 10)
})

test('fixed seed repeats IDs, route, body pose and signal state', () => {
  const replay = () => {
    const t = new Traffic(data, 32)
    for (let n = 0; n < 2332; n++) t.tick(STEP)
    return t.active.map((v) => [
      v.id,
      v.lane.id,
      v.d,
      ...v.follow(0.37).position,
      v.speed,
      v.nextGate,
      v.held?.gate.id,
    ])
  }
  assert.deepEqual(replay(), replay())
})

test('a lane with three successors and no split makes the network fail to start', () => {
  const clone: Network = structuredClone(data)
  const lane = clone.paths.find((p) => p.mode === 'car' && p.next.length === 2)!
  const extra = clone.paths.find(
    (p) => p.mode === 'car' && p.id !== lane.id && !lane.next.includes(p.id),
  )!
  lane.next.push(extra.id)
  delete lane.split
  assert.throws(() => new Traffic(clone, 0), /분기 비율 오류/)
  lane.split = [0.5, 0.4, 0.2]
  assert.throws(() => new Traffic(clone, 0), /분기 비율 오류/)
  lane.split = [0.4, 0.4, 0.2]
  assert.doesNotThrow(() => new Traffic(clone, 0))
  lane.split = [0.6, 0.4]
  assert.throws(() => new Traffic(clone, 0), /분기 비율 오류/)
})

test('a split with a negative, null or NaN share, or a sum off by more than 1e-6, fails to start', () => {
  const clone: Network = structuredClone(data)
  const lane = clone.paths.find((p) => p.mode === 'car' && p.next.length === 2)!
  for (const bad of [
    [1.5, -0.5],
    [null, 1],
    [Number.NaN, 1],
    [0.7, 0.4],
    [0.5, 0.5001],
  ]) {
    lane.split = bad as number[]
    assert.throws(
      () => new Traffic(clone, 0),
      (e: Error) => e.message.includes(lane.id) && e.message.includes(JSON.stringify(bad)),
      JSON.stringify(bad),
    )
  }
  lane.split = [0.5, 0.5]
  assert.doesNotThrow(() => new Traffic(clone, 0))
})

test('an entry interval that is zero, negative, missing or NaN makes the network fail to start', () => {
  for (const bad of [0, -3, undefined, Number.NaN]) {
    const clone: Network = structuredClone(data)
    const entry = clone.entries[0]
    ;(entry as { interval?: number }).interval = bad
    assert.throws(
      () => new Traffic(clone, 0),
      (e: Error) => e.message === '진입 간격 오류: ' + entry.id + ' = ' + bad,
      String(bad),
    )
  }
})

test('an entry that is not a car lane makes the network fail to start', () => {
  const clone: Network = structuredClone(data)
  clone.entries[0].id = 'no-such-lane'
  assert.throws(() => new Traffic(clone, 0), /진입 차로 오류: no-such-lane/)
  const other = structuredClone(data)
  const walk = other.paths.find((p) => p.mode !== 'car')
  if (walk) {
    other.entries[0].id = walk.id
    assert.throws(() => new Traffic(other, 0), new RegExp('진입 차로 오류: ' + walk.id))
  }
})

test('a signal phase with a bad kind, or a kind that does not match its allow list, fails to start', () => {
  const at = (edit: (p: Network['signals'][0]['phases'][0]) => void, signal = 0, phase = 0) => {
    const clone: Network = structuredClone(data)
    edit(clone.signals[signal].phases[phase])
    return [clone, clone.signals[signal].id + ' ' + phase] as const
  }
  const clearAt = data.signals[0].phases.findIndex((p) => p.kind === 'clear')
  const cases = [
    at((p) => ((p as { kind?: string }).kind = undefined)),
    at((p) => ((p as { kind: string }).kind = 'green')),
    at((p) => (p.kind = 'side')),
    // A bad kind on the empty clear phase: only the kind check itself can catch it.
    at((p) => ((p as { kind: string }).kind = 'green'), 0, clearAt),
    at((p) => (p.allow = []), 0, 0),
    at((p) => (p.allow = [data.signals[0].phases[0].allow[0]]), 0, clearAt),
  ]
  for (const [clone, where] of cases)
    assert.throws(() => new Traffic(clone, 0), new RegExp('신호 현시 오류: ' + where))
  assert.doesNotThrow(() => new Traffic(structuredClone(data), 0))
})

test('a burst of arrivals keeps four, drops the rest and counts them in the entry and the audit', () => {
  const t = new Traffic(data, 0)
  const e = t.entries.find((x) => x.lane.id === 'ne1')!
  e.countdown = -10 * e.gap
  t.tick(STEP)
  assert.ok(e.arrivals > 4)
  assert.equal(e.admitted, 1)
  assert.equal(e.pending + e.admitted, 4)
  assert.equal(e.dropped, e.arrivals - 4)
  assert.equal(t.audit.dropped, e.dropped)
})

test('a due bus enters ahead of the cars queued at the entry', () => {
  const t = new Traffic(data, 0)
  const e = t.entries.find((x) => x.lane.id === 'sap-in')!
  assert.ok(e.services.length > 0)
  e.countdown = -2.5 * e.gap
  e.due = 0
  const before = e.dispatch
  t.tick(STEP)
  const v = e.lane.cars[0]
  assert.ok(e.arrivals >= 3)
  assert.equal(e.admitted, 1)
  assert.equal(e.pending, e.arrivals - 1)
  assert.equal(v.kind, 3)
  assert.ok(v.bus)
  assert.equal(e.dispatch, before + 1)
})

// One tick admits one car at the entry. Its speed after the tick is the insertion cap, moved by at most
// one tick of braking (4.6 m/s²) or of acceleration (its jerk limit applies from rest: J dt²).
function admitted(lane: string, blocker?: { gapTail: number; speed: number }) {
  const t = new Traffic(data, 0)
  const e = t.entries.find((x) => x.lane.id === lane)!
  e.due = 1e9
  let lead: Vehicle | undefined
  if (blocker) {
    lead = new Vehicle(99999, e.lane, 0, 0, 1, () => 0.5)
    // The entry admits a car once the tail of the first car is 3.27 + 3.1 m from the start.
    lead.d = lead.previous = 3.27 + 3.1 + lead.half + blocker.gapTail
    lead.speed = blocker.speed
    t.active.push(lead)
  }
  // The leader as the entry sees it, before the tick moves it.
  const before = lead && { s: lead.s, speed: lead.speed }
  e.countdown = 0.01
  t.tick(STEP)
  const v = t.active.find((x) => x.lane === e.lane && x !== lead && x.serial > 0)!
  assert.ok(v && e.admitted === 1)
  const lo = (cap: number) => cap - 4.6 * STEP - 1e-9
  const hi = (cap: number) => cap + v.drv.J * STEP * STEP + 1e-9
  return { t, v, lead, before, lo, hi }
}
const stopLine = (v: Vehicle) => Math.sqrt(4 * Math.max(0, v.turns[0].line - v.half - 1.05))
const behind = (v: Vehicle, lead: Vehicle, before: { s: number; speed: number }) =>
  insertCapIIDM(v.freeSpeed(v.lane), before.s - lead.half - v.half, before.speed, v.drv)

test('a car admitted behind a stopped car enters slowly enough to stop behind it', () => {
  const { v, lead, before, lo, hi } = admitted('yangsan-s', { gapTail: 0.3, speed: 0 })
  const cap = Math.min(v.freeSpeed(v.lane), stopLine(v), behind(v, lead!, before!))
  assert.ok(cap > 1 && cap < 5, 'cap ' + cap)
  assert.ok(v.freeSpeed(v.lane) > 5)
  assert.ok(v.speed >= lo(cap) && v.speed <= hi(cap), `speed ${v.speed} cap ${cap}`)
})

test('a car admitted behind a moving car is capped by that car speed and gap', () => {
  const { v, lead, before, lo, hi } = admitted('yangsan-s', { gapTail: 3, speed: 5 })
  const cap = Math.min(v.freeSpeed(v.lane), stopLine(v), behind(v, lead!, before!))
  assert.ok(cap > 3 && cap < 9, 'cap ' + cap)
  assert.ok(cap < stopLine(v) && cap < v.freeSpeed(v.lane))
  assert.ok(v.speed >= lo(cap) && v.speed <= hi(cap), `speed ${v.speed} cap ${cap}`)
})

test('a car admitted with no car ahead is capped by the first stop line', () => {
  const { v, lo, hi } = admitted('sap-in')
  const cap = stopLine(v)
  assert.ok(cap < v.freeSpeed(v.lane) - 3 && cap > 4, `cap ${cap} free ${v.freeSpeed(v.lane)}`)
  assert.ok(v.speed >= lo(cap) && v.speed <= hi(cap), `speed ${v.speed} cap ${cap}`)
})

test('a car follows the split shares of its lane when it picks the next branch', () => {
  const t = new Traffic(data, 0)
  const pick = (t: Traffic, id: string, r: number) =>
    new Vehicle(1, t.lanes.get(id)!, 0, 0, 1, () => r).itinerary[1].id
  assert.equal(pick(t, 'west-in', 0.66), 'west-mid')
  assert.equal(pick(t, 'west-in', 0.68), 'turn-n')
  assert.equal(pick(t, 'ne1', 0.59), 'ne2')
  assert.equal(pick(t, 'ne1', 0.61), 'exit-e')
  const clone: Network = structuredClone(data)
  const lane = clone.paths.find((p) => p.mode === 'car' && p.next.length === 2)!
  const extra = clone.paths.find(
    (p) => p.mode === 'car' && p.id !== lane.id && !lane.next.includes(p.id),
  )!
  lane.next.push(extra.id)
  lane.split = [0.4, 0.4, 0.2]
  const t3 = new Traffic(clone, 0)
  const [a, b, c] = lane.next
  assert.equal(pick(t3, lane.id, 0.39), a)
  assert.equal(pick(t3, lane.id, 0.41), b)
  assert.equal(pick(t3, lane.id, 0.79), b)
  assert.equal(pick(t3, lane.id, 0.81), c)
})

test('the contact check sees overlapping bodies and ignores a gap', () => {
  const t = new Traffic(data, 0)
  const lane = t.lanes.get('ne1')!
  const a = new Vehicle(1, lane, 0, 0, 1, () => 0.5)
  const b = new Vehicle(2, lane, 0, 0, 1, () => 0.5)
  a.d = 100
  const hits = (gap: number) => {
    b.d = a.d + a.half + b.half + gap
    let n = 0
    touching([a, b], () => n++)
    return n
  }
  assert.equal(hits(-0.5), 1)
  assert.equal(hits(0.3), 0)
})

test('the hard-brake audit counts a car that brakes hard on its first tick', () => {
  const t = new Traffic(data, 0)
  const lane = t.lanes.get('ne1')!
  const lead = new Vehicle(3, lane, 0, 0, 1, () => 0.5)
  const car = new Vehicle(4, lane, 0, 0, 1, () => 0.5)
  car.d = car.previous = 100
  car.speed = 15
  lead.d = lead.previous = 100 + car.half + lead.half + 1.9
  lead.speed = 0
  t.active.push(car, lead)
  t.tick(STEP, false)
  assert.equal(t.audit.hardBrakes, 1)
  assert.equal(t.audit.clamps, 1)
})

test('seed parameter defaults to 42, and another seed gives another run', () => {
  const replay = (seed?: number) => {
    const t = new Traffic(data, 32, seed)
    for (let n = 0; n < 600; n++) t.tick(STEP)
    return [
      t.audit.completed,
      t.active.map((v) => [v.id, v.lane.id, v.d, v.speed, v.kind, v.paint, v.factor, v.nextGate]),
    ]
  }
  const base = replay()
  assert.deepEqual(replay(42), base)
  assert.notDeepEqual(replay(3), base)
})

test('seed must be an integer in 0..2^32-1', () => {
  for (const bad of [-1, 1.5, NaN, 2 ** 32, Infinity])
    assert.throws(() => new Traffic(data, 0, bad), RangeError)
  assert.doesNotThrow(() => new Traffic(data, 0, 2 ** 32 - 1))
})

test('a car held from its spawn in warm-up is reported stalled by t = 60', () => {
  // The first holds from before t = -90; the second spawns after -90 so its stall spans t = 0.
  let early: Vehicle | undefined
  let late: Vehicle | undefined
  const proto = Traffic.prototype as any
  const advance = proto.advance
  proto.advance = function (this: Traffic, v: Vehicle, dt: number) {
    if (!early && v.d === 0) early = v
    else if (!late && v !== early && v.d === 0 && this.time > -90) late = v
    if ((v !== early && v !== late) || this.time >= 60) return advance.call(this, v, dt)
    const d = v.d
    v.speed = 0
    advance.call(this, v, dt)
    v.d = d
    v.speed = 0
  }
  let t: Traffic
  try {
    t = new Traffic(data, 160)
    for (let i = 0; i < Math.round(60 / STEP); i++) t.tick(STEP)
  } finally {
    proto.advance = advance
  }
  for (const target of [early, late]) {
    assert.ok(target && t.active.includes(target))
    assert.ok(t.audit.stalled.some((s) => s.startsWith(target.id + ':')))
  }
})

test('station crossing waits for both approaches and declines a late start', () => {
  const traffic = new Traffic(data, 0)
  assert.equal(traffic.crossings.length, 2)
  const [west, south] = traffic.crossings
  const car = new Traffic(data).active[0]
  for (const g of [west.gate, south.gate]) {
    g.state = 'red'
    g.left = 23
    g.occupants.clear()
  }
  south.gate.occupants.add(car)
  const start = west.pose(0, 0)
  west.tick(STEP)
  assert.equal(west.walking, false)
  south.gate.occupants.delete(car)
  west.gate.left = 8
  for (let i = 0; i < 150; i++) west.tick(STEP)
  assert.deepEqual(west.pose(0, 0), start)
  west.gate.state = 'green'
  west.tick(STEP)
  west.gate.state = 'red'
  west.gate.left = 26
  for (let i = 0; i < 330; i++) west.tick(STEP)
  const finish = west.pose(0, 0)
  // The walker crosses the kerb-to-kerb width and 1.39 m of pavement at each end. 범어로 is surveyed (c019), so the
  // width comes from the survey (decision 8: re-base on `walk.half`). The gate is station-square-beomeo-se with halfM 6.2 m
  // (the old fallback was 6.45 m): the walk is 15.18 m and the bound 14.98 m, no longer a fixed 15 m.
  assert.ok(Math.hypot(finish.x - start.x, finish.z - start.z) > 2 * (west.half + 1.39) - 0.2)
  assert.equal(west.walking, false)
  west.gate.state = 'green'
  west.tick(STEP)
  assert.equal(west.pose(0, 0).x, finish.x)
  assert.equal(west.pose(0, 0).z, finish.z)
})

test('a stationary queue at the bar does not restart on amber', () => {
  const t = new Traffic(data, 0)
  const car = new Vehicle(1, t.lanes.get('sinju-se')!, 0, 0, 1, () => 0.5)
  const first = car.turns[0]
  const signal = data.signals.find((s) => s.id === first.gate.zone)!
  const k = signal.phases.findIndex((p) => p.allow.includes(first.gate.id))
  t.active.push(car)
  const start = first.line - car.half - 0.84
  car.speed = 0
  car.d = car.previous = start
  t.signals.force(signal.id, k, 'amber', 1.18)
  t.tick(STEP, false)
  assert.equal(first.gate.state, 'amber')
  for (let n = 0; n < 40; n++) t.tick(STEP, false)
  assert.equal(first.gate.state, 'red')
  assert.equal(car.d, start)
  assert.equal(t.audit.hardBrakes, 0)
  for (let n = 0; n < 2000 && car.nextGate === 0; n++) t.tick(STEP, false)
  assert.equal(car.nextGate, 1)
  assert.equal(first.gate.state, 'green')
})

test('a Traffic warmed up in the constructor equals a cold one run on for the same time', () => {
  const snap = (t: Traffic) =>
    JSON.stringify([
      t.active.map((v) => [v.id, v.lane.id, v.d, v.speed, v.nextGate]),
      [...t.gates.values()].map((g) => [g.id, g.state, g.left.toFixed(9)]),
    ])
  const warm = new Traffic(data, 160)
  const cold = new Traffic(data, 0)
  for (let n = 0; n < 3200; n++) cold.tick(STEP)
  assert.equal(snap(warm), snap(cold))
  for (let n = 0; n < 2000; n++) {
    warm.tick(STEP)
    cold.tick(STEP)
  }
  assert.equal(snap(warm), snap(cold))
  assert.equal(warm.audit.hardBrakes, 0)
  assert.equal(cold.audit.hardBrakes, 0)
})

test('the first 100 ticks after the warm-up have no hard brake', () => {
  const t = new Traffic(data)
  for (let n = 0; n < 100; n++) t.tick(STEP)
  assert.equal(t.audit.hardBrakes, 0)
})

test('opposing bus bodies clear the bend east of the school at every relative position', () => {
  const sim = new Traffic(data, 0)
  const buses = ['yangju-w', 'yangju-e'].map((id) => {
    const service = data.buses!.find((b) => b.path.includes(id))!
    const bus = new Vehicle(0, sim.lanes.get(service.path[0])!, 3, 0, 1, () => 0.5, service)
    const i = service.path.indexOf(id)
    const centre = bus.starts[i] + bus.itinerary[i].project(620.4, -563.05)
    return Array.from({ length: 281 }, (_, j) => {
      bus.d = centre - 35 + 0.25 * j
      return body(bus)
    })
  })
  for (const a of buses[0])
    for (const b of buses[1]) {
      if (Math.hypot(a.x - b.x, a.z - b.z) < 11)
        assert.ok(apart(a, b) || apart(b, a), JSON.stringify([a.x, a.z, b.x, b.z]))
    }
})

test('a car lane whose speed is not a finite number above 0 makes the network fail to start', () => {
  for (const bad of [Number.NaN, 0, -4, Infinity, undefined]) {
    const clone: Network = structuredClone(data)
    const lane = clone.paths.find((p) => p.mode === 'car')!
    ;(lane as { speedMps?: number }).speedMps = bad
    assert.throws(
      () => new Traffic(clone, 0),
      (e: Error) => e.message === '차로 속도 오류: ' + lane.id + ' = ' + bad,
      String(bad),
    )
  }
})

test('a signal junction with no plan, two plans, or a plan on a merge zone fails to start', () => {
  const clone = () => structuredClone(data)
  const none = clone()
  const gone = none.signals.pop()!
  assert.throws(() => new Traffic(none, 0), new RegExp('신호 계획 없음 오류: ' + gone.id))
  const twice = clone()
  twice.signals.push(structuredClone(twice.signals[0]))
  assert.throws(() => new Traffic(twice, 0), new RegExp('신호 계획 중복 오류: ' + twice.signals[0].id))
  const merge = clone()
  const zone = merge.junctions.find((j) => j.kind === 'merge')!
  merge.signals.push({
    id: zone.id,
    phases: [{ seconds: 30, kind: 'veh', allow: [zone.movements[0].id] }],
  })
  assert.throws(() => new Traffic(merge, 0), new RegExp('합류 구역에 신호 계획 오류: ' + zone.id))
})

test('a phase that lets two conflicting movements through fails to start', () => {
  const clone: Network = structuredClone(data)
  const gates = clone.junctions.flatMap((j) => (j.kind === 'signal' ? j.movements : []))
  const a = gates.find((m) => m.conflicts.length)!
  const b = a.conflicts[0]
  const zone = clone.junctions.find((j) => j.movements.includes(a))!
  const plan = clone.signals.find((s) => s.id === zone.id)!
  plan.phases.find((p) => p.kind === 'veh' && p.allow.includes(a.id))!.allow.push(b)
  assert.throws(
    () => new Traffic(clone, 0),
    (e: Error) =>
      e.message.startsWith('신호 현시 오류: ' + zone.id) && e.message.includes('충돌하는 진입로'),
  )
})

test('a conflict inside a later phase is found and names that phase', () => {
  const clone: Network = structuredClone(data)
  const gates = clone.junctions.flatMap((j) => (j.kind === 'signal' ? j.movements : []))
  const a = gates.find((m) => m.conflicts.length)!
  const b = a.conflicts[0]
  const zone = clone.junctions.find((j) => j.movements.includes(a))!
  const plan = clone.signals.find((s) => s.id === zone.id)!
  // Put a into the phase of b, which is not the first phase of the plan.
  const i = plan.phases.findIndex((p) => p.kind === 'veh' && p.allow.includes(b))
  assert.ok(i > 0, 'b is served by phase ' + i)
  plan.phases[i].allow.push(a.id)
  assert.throws(
    () => new Traffic(clone, 0),
    new RegExp('신호 현시 오류: ' + zone.id + ' ' + i + ' 충돌하는 진입로 '),
  )
})

test('a conflict listed on one side only, or naming no movement, fails to start', () => {
  const clone: Network = structuredClone(data)
  const all = clone.junctions.flatMap((j) => j.movements)
  const a = all.find((m) => m.conflicts.length)!
  const b = all.find((m) => m.id === a.conflicts[0])!
  b.conflicts = b.conflicts.filter((id) => id !== a.id)
  assert.throws(() => new Traffic(clone, 0), new RegExp('충돌 목록 오류: ' + a.id + ' .*' + b.id))
  b.conflicts.push(a.id)
  assert.doesNotThrow(() => new Traffic(clone, 0))
  a.conflicts.push('no-such-move')
  assert.throws(() => new Traffic(clone, 0), /충돌 목록 오류: .*no-such-move/)
})

test('a movement listed twice fails to start', () => {
  const clone: Network = structuredClone(data)
  const j = clone.junctions[0]
  j.movements.push(structuredClone(j.movements[0]))
  assert.throws(() => new Traffic(clone, 0), new RegExp('이동 중복 오류: ' + j.movements[0].id))
  const other = structuredClone(data)
  other.junctions[1].movements.push(structuredClone(other.junctions[0].movements[0]))
  assert.throws(
    () => new Traffic(other, 0),
    new RegExp('이동 중복 오류: ' + other.junctions[0].movements[0].id),
  )
})

test('a junction kind other than signal or merge fails to start and names the junction', () => {
  const clone: Network = structuredClone(data)
  const j = clone.junctions.find((x) => x.kind === 'signal')!
  ;(j as { kind: string }).kind = 'Signal'
  assert.throws(() => new Traffic(clone, 0), new RegExp('교차로 종류 오류: ' + j.id + ' 종류 "Signal"'))
  ;(j as { kind: string }).kind = 'roundabout'
  assert.throws(() => new Traffic(clone, 0), new RegExp('교차로 종류 오류: ' + j.id))
})

test('a movement whose enter or exit is not a car lane fails to start and names the movement', () => {
  const walk = data.paths.find((p) => p.mode !== 'car')
  const mid = (n: Network) => n.junctions[0].movements[0]
  for (const enter of ['no-such-lane', ...(walk ? [walk.id] : [])]) {
    const clone: Network = structuredClone(data)
    mid(clone).enter = enter
    assert.throws(
      () => new Traffic(clone, 0),
      new RegExp('이동 진입 차로 오류: ' + mid(clone).id + ' 의 진입 ' + enter),
    )
  }
  for (const exit of ['no-such-lane', ...(walk ? [walk.id] : [])]) {
    const clone: Network = structuredClone(data)
    mid(clone).exit.push(exit)
    assert.throws(
      () => new Traffic(clone, 0),
      new RegExp('이동 나가는 차로 오류: ' + mid(clone).id + ' 의 나감 ' + exit),
    )
  }
})

test('a movement that lists itself as a conflict fails to start and names it', () => {
  const clone: Network = structuredClone(data)
  const m = clone.junctions[0].movements[0]
  m.conflicts.push(m.id)
  assert.throws(
    () => new Traffic(clone, 0),
    new RegExp('충돌 목록 오류: ' + m.id + ' 이\\(가\\) 자기 자신'),
  )
})

test('a bus line that does not start on an entry, or whose path breaks, fails to start and names the line', () => {
  const line = (n: Network) => n.buses![0]
  let clone: Network = structuredClone(data)
  const s = line(clone)
  // The first path is a lane that no entry feeds.
  s.path = s.path.slice(1)
  assert.throws(
    () => new Traffic(clone, 0),
    new RegExp('버스 노선 오류: ' + s.line + ' 첫 경로 ' + s.path[0] + ' 은\\(는\\) 진입 차로가 아님'),
  )
  // A lane in the middle that is not a successor of the one before it.
  clone = structuredClone(data)
  const p = line(clone).path
  assert.ok(p.length >= 3, 'the first line has a path of at least three lanes')
  p[1] = p[2]
  assert.throws(
    () => new Traffic(clone, 0),
    new RegExp(
      '버스 노선 오류: ' + line(clone).line + ' 경로가 ' + p[0] + ' -> ' + p[1] + ' 에서 끊김',
    ),
  )
  // A path lane that is not a lane at all is a break too.
  clone = structuredClone(data)
  line(clone).path[2] = 'no-such-lane'
  assert.throws(() => new Traffic(clone, 0), /버스 노선 오류: .* -> no-such-lane 에서 끊김/)
  clone = structuredClone(data)
  line(clone).path = []
  assert.throws(() => new Traffic(clone, 0), /버스 노선 오류: .* 경로가 비어 있음/)
})

test('a bus line break is found at construction, before any warm-up tick', () => {
  const clone: Network = structuredClone(data)
  const path = clone.buses![0].path
  path[1] = path[2]
  let ticks = 0
  const tick = Traffic.prototype['tick' as keyof Traffic] as unknown as (dt: number) => void
  Traffic.prototype['tick' as keyof Traffic] = function (this: Traffic, dt: number) {
    ticks++
    return tick.call(this, dt)
  } as never
  try {
    assert.throws(() => new Traffic(clone, 160), /버스 노선 오류/)
  } finally {
    Traffic.prototype['tick' as keyof Traffic] = tick as never
  }
  assert.equal(ticks, 0)
})

test('a car lane with fewer than two points fails to start', () => {
  const clone: Network = structuredClone(data)
  const lane = clone.paths.find((p) => p.mode === 'car')!
  lane.points = lane.points.slice(0, 1)
  assert.throws(
    () => new Traffic(clone, 0),
    new RegExp('차로 오류: ' + lane.id + ' 경로의 길이가 부족합니다\\.'),
  )
})

// ---- Start-up checks after T4r (stage F). Each bad datum fails the constructor, before any tick, and names its item.
const firstMove = (n: Network) => n.junctions.find((j) => j.kind === 'signal')!.movements[0]

test('a movement clearM that is not finite or not above 0 fails to start and names the movement', () => {
  for (const bad of [NaN, Infinity, 0, -3]) {
    const clone: Network = structuredClone(data)
    const m = firstMove(clone)
    m.clearM = bad
    assert.throws(
      () => new Traffic(clone, 0),
      new RegExp('이동 통과 길이 오류: ' + m.id + ' clearM ' + bad),
      'clearM ' + bad,
    )
  }
})

test('a movement sM outside its enter lane fails to start and names the movement and the lane', () => {
  const lane = (n: Network, m: { enter: string }) => n.paths.find((p) => p.id === m.enter)!
  for (const bad of [1e6, -1, NaN]) {
    const clone: Network = structuredClone(data)
    const m = firstMove(clone)
    m.sM = bad
    assert.throws(
      () => new Traffic(clone, 0),
      new RegExp('이동 정지선 위치 오류: ' + m.id + ' sM ' + bad + ' .*' + lane(clone, m).id),
      'sM ' + bad,
    )
  }
  // The end of the lane itself is still a place for a stop line.
  const clone: Network = structuredClone(data)
  const m = firstMove(clone)
  m.sM = new Traffic(structuredClone(data), 0).lanes.get(m.enter)!.length
  assert.doesNotThrow(() => new Traffic(clone, 0))
})

test('a conflict listed on both sides between two zones fails to start and names both zones', () => {
  const clone: Network = structuredClone(data)
  const [x, y] = clone.junctions.filter((j) => j.movements.length)
  const a = x.movements[0],
    b = y.movements[0]
  a.conflicts.push(b.id)
  b.conflicts.push(a.id)
  assert.throws(
    () => new Traffic(clone, 0),
    new RegExp('충돌 목록 오류: .* 서로 다른 구역\\(' + x.id + ', ' + y.id + '\\)'),
  )
})

test('a phase that allows the same movement twice fails to start and names the movement', () => {
  const clone: Network = structuredClone(data)
  const plan = clone.signals.find((s) => s.phases.some((p) => p.kind === 'veh'))!
  const i = plan.phases.findIndex((p) => p.kind === 'veh')
  const id = plan.phases[i].allow[0]
  plan.phases[i].allow.push(id)
  assert.throws(
    () => new Traffic(clone, 0),
    new RegExp('신호 현시 오류: ' + plan.id + ' ' + i + ' 같은 진입로 ' + id),
  )
})

test('two entries on one lane fail to start and name the lane', () => {
  const clone: Network = structuredClone(data)
  clone.entries.push({ ...clone.entries[0], interval: 30 })
  assert.throws(
    () => new Traffic(clone, 0),
    new RegExp('진입 중복 오류: ' + clone.entries[0].id + ' 차로에 진입이 둘'),
  )
})

// A chain of car lanes behind a lane of the data: the lane graph is fine, but the path is longer than a Vehicle follows.
const chain = (clone: Network, from: string, count: number) => {
  const model = clone.paths.find((p) => p.mode === 'car' && p.next.length === 0)!
  const ids: string[] = []
  for (let i = 0; i < count; i++) {
    const lane = structuredClone(model)
    lane.id = 'chain-' + i
    lane.next = i + 1 < count ? ['chain-' + (i + 1)] : []
    clone.paths.push(lane)
    ids.push(lane.id)
  }
  clone.paths.find((p) => p.id === from)!.next = [ids[0]]
  return ids
}

test('a bus path longer than the Vehicle limit fails to start, not when the bus is dispatched', () => {
  const clone: Network = structuredClone(data)
  const s = clone.buses![0]
  const last = s.path[s.path.length - 1]
  // Park the old last lane's successors on the new chain so the whole path is lanes that follow one another.
  const ids = chain(clone, last, 26)
  s.path = [...s.path, ...ids]
  assert.throws(
    () => new Traffic(clone, 0),
    new RegExp('버스 노선 오류: ' + s.line + ' 경로 ' + s.path.length + ' 차로가 한도 25'),
  )
  // The same path cut at the limit is long enough to pass this check (and ends on a lane with no successor).
  const ok: Network = structuredClone(data)
  const t = ok.buses![0]
  const ids2 = chain(ok, t.path[t.path.length - 1], 25 - t.path.length)
  t.path = [...t.path, ...ids2]
  assert.equal(t.path.length, 25)
  assert.doesNotThrow(() => new Traffic(ok, 0))
  // The Vehicle side of the same limit: a bus of exactly MAX_LANES lanes is dispatched and follows the whole path.
  assert.equal(t.path.length, MAX_LANES)
  const traffic = new Traffic(ok, 0)
  const bus = new Vehicle(1, traffic.lanes.get(t.path[0])!, 3, 0, 1, () => 0.5, t)
  assert.equal(bus.itinerary.length, MAX_LANES)
  assert.deepEqual(
    bus.itinerary.map((l) => l.id),
    t.path,
  )
})

test('a car path of more than 25 lanes throws a cycle error that names the first lane', () => {
  const clone: Network = structuredClone(data)
  const model = clone.paths.find((p) => p.mode === 'car' && p.next.length === 0)!
  clone.paths.push({ ...structuredClone(model), id: 'chain-head', next: [] })
  const ids = chain(clone, 'chain-head', 26)
  const t = new Traffic(clone, 0)
  assert.ok(ids.length > 25)
  assert.throws(
    () => new Vehicle(1, t.lanes.get('chain-head')!, 0, 0, 1, () => 0.5),
    /경로 순환: chain-head 에서 출발한 경로가 25 차로를 넘음/,
  )
})

test('a bus path whose last lane has successors fails to start and names the lane', () => {
  const clone: Network = structuredClone(data)
  const s = clone.buses![0]
  const last = s.path[s.path.length - 1]
  const extra = structuredClone(clone.paths.find((p) => p.id === last)!)
  extra.id = 'beyond'
  extra.next = []
  clone.paths.push(extra)
  clone.paths.find((p) => p.id === last)!.next = ['beyond']
  assert.throws(
    () => new Traffic(clone, 0),
    new RegExp('버스 노선 오류: ' + s.line + ' 마지막 차로 ' + last + ' 에 다음 차로가 있음'),
  )
})

test('a bus service with no stops fails to start and names the line', () => {
  const clone: Network = structuredClone(data)
  const s = clone.buses![0]
  s.calls = []
  assert.throws(() => new Traffic(clone, 0), new RegExp('버스 노선 오류: ' + s.line + ' 정류장이 없음'))
})

test('a bus stop past the end of the path, out of order or not finite fails to start and names the stop', () => {
  const edits: [
    string,
    (calls: Network['buses'] extends (infer B)[] | undefined ? B['calls'] : never) => void,
  ][] = [
    ['past the end', (c) => (c[c.length - 1].sM = 1e6)],
    ['before the start', (c) => (c[0].sM = -1)],
    ['not a number', (c) => (c[0].sM = NaN)],
    ['out of order', (c) => ([c[0].sM, c[1].sM] = [c[1].sM, c[0].sM])],
    ['twice at one place', (c) => (c[1].sM = c[0].sM)],
  ]
  for (const [name, edit] of edits) {
    const clone: Network = structuredClone(data)
    const s = clone.buses!.find((b) => b.calls.length >= 2)!
    edit(s.calls)
    assert.throws(
      () => new Traffic(clone, 0),
      new RegExp('버스 노선 오류: ' + s.line + ' 정류장 '),
      name,
    )
  }
})

test('the data passes every start-up check, warm-up included', () => {
  assert.doesNotThrow(() => new Traffic(structuredClone(data)))
})

// ---- T2: amber decisions and the wait for room beyond a junction ----
function approach(distance: number, speed: number) {
  const t = new Traffic(data, 0)
  const car = new Vehicle(1, t.lanes.get('sinju-se')!, 0, 0, 1, () => 0.5)
  const turn = car.turns[0]
  const signal = data.signals.find((s) => s.id === turn.gate.zone)!
  const k = signal.phases.findIndex((p) => p.allow.includes(turn.gate.id))
  const phase = t.signals.plans.find((p) => p.id === signal.id)!.ph[k]
  car.d = car.previous = turn.line - distance - car.half
  car.speed = speed
  car.index = car.segment(car.d)
  t.active.push(car)
  return { t, car, turn, signal, k, phase }
}

test('a car at 12 m/s, 40 m from the line at the start of amber stops before the line within 3.2 m/s²', () => {
  const { t, car, turn, signal, k, phase } = approach(40, 12)
  t.signals.force(signal.id, k, 'amber', phase.Y)
  let top = 0,
    last = car.speed
  for (let n = 0; n < 600 && car.speed > 0; n++) {
    t.tick(STEP, false)
    top = Math.max(top, (last - car.speed) / STEP)
    last = car.speed
    assert.equal(car.nextGate, 0)
  }
  assert.equal(car.speed, 0)
  assert.ok(car.d + car.half < turn.line, 'front ' + (car.d + car.half) + ' line ' + turn.line)
  assert.ok(turn.line - car.d - car.half < 3, 'stopped short by ' + (turn.line - car.d - car.half))
  assert.ok(top <= 3.2, 'deceleration ' + top)
  assert.equal(turn.gate.state, 'red')
  assert.equal(t.audit.red.length + t.audit.amberStrand + t.audit.lateBar + t.audit.clamps, 0)
  // The onset rule stops the car, not a later revocation.
  assert.equal(t.audit.amberRevoke, 0)
})

// The onset rule is a stop if 3 m/s² is enough: at 12 m/s that needs 24 m plus the bar's 1.05 m.
test('a car at 12 m/s, 20 m from the line at the start of amber cannot stop at 3 m/s², so it goes through before red', () => {
  const { t, car, turn, signal, k, phase } = approach(20, 12)
  t.signals.force(signal.id, k, 'amber', phase.Y)
  for (let n = 0; n < 200 && car.nextGate === 0; n++) t.tick(STEP, false)
  assert.equal(car.nextGate, 1, 'the car stopped although it could not stop at 3 m/s²')
  assert.equal(turn.gate.state, 'amber')
  assert.deepEqual(t.audit.red, [])
})

test('a car at 12 m/s, 30 m from the line at the start of amber can stop at 3 m/s², so it stops, within 4.6 m/s² and with nothing revoked', () => {
  const { t, car, turn, signal, k, phase } = approach(30, 12)
  t.signals.force(signal.id, k, 'amber', phase.Y)
  for (let n = 0; n < 600 && car.speed > 0; n++) t.tick(STEP, false)
  assert.equal(car.nextGate, 0, 'went through although a 3 m/s² stop was possible')
  assert.ok(car.d + car.half < turn.line)
  assert.equal(t.audit.amberRevoke, 0)
  assert.equal(t.audit.amberStrand + t.audit.lateBar + t.audit.clamps + t.audit.hardBrakes, 0)
})

test('a car at 12 m/s, 8 m from the line at the start of amber goes through before red', () => {
  const { t, car, turn, signal, k, phase } = approach(8, 12)
  t.signals.force(signal.id, k, 'amber', phase.Y)
  for (let n = 0; n < 200 && car.nextGate === 0; n++) t.tick(STEP, false)
  assert.equal(car.nextGate, 1)
  assert.equal(turn.gate.state, 'amber')
  for (let n = 0; n < 400; n++) t.tick(STEP, false)
  assert.deepEqual(t.audit.red, [])
  assert.equal(t.audit.amberStrand, 0)
  assert.equal(t.audit.hardBrakes, 0)
})

// Stopped cars past the exit of the first junction leave no room; the approach is forced green on every tick.
function boxed(kept: number, freeAfter: number) {
  const { t, car, turn, signal, k, phase } = approach(40, 6)
  const blockers = [0, 1, 2].map((i) => {
    const b = new Vehicle(10 + i, t.lanes.get('sinju-se')!, 0, 0, 1, () => 0.5)
    b.nextGate = 1
    return b
  })
  const pin = () =>
    blockers.forEach((b, i) => {
      b.d = b.previous = turn.exit + 1 + b.half + i * (2 * b.half + 1)
      b.speed = 0
      b.index = b.segment(b.d)
    })
  t.active.push(...blockers)
  pin()
  const green = () => t.signals.force(signal.id, k, 'green', phase.gmax + phase.Y)
  let held = -1,
    entered = -1,
    broke = -1,
    stopped = false,
    fastest = 0,
    n = 0
  for (; n < kept + freeAfter && entered < 0; n++) {
    green()
    if (n === kept) {
      for (const b of blockers) t.active.splice(t.active.indexOf(b), 1)
    }
    if (n < kept) pin()
    t.tick(STEP, false)
    if (held < 0 && car.hold === turn) held = n
    // Stable, not a single tick at exactly 0: over the last second before the exit clears the car holds and creeps no more than 5 cm/s.
    if (n >= kept - 20 && n < kept) fastest = Math.max(fastest, car.speed)
    if (n === kept - 1) stopped = fastest < 0.05 && car.hold === turn
    if (broke < 0 && t.audit.boxBreaks > 0) broke = n
    if (car.nextGate > 0) entered = n
  }
  return { t, car, turn, held, entered, broke, kept, stopped }
}

test('a car holds at the line while the exit is full, and enters within 5 s once it clears', () => {
  const { t, car, held, entered, kept, stopped } = boxed(30 / STEP, 10 / STEP)
  assert.ok(held >= 0 && held < kept, 'held at tick ' + held)
  assert.ok(stopped, 'the car stands at the line before the exit clears')
  assert.ok(entered >= kept, 'entered at tick ' + entered)
  assert.ok(
    (entered - kept) * STEP <= 5,
    'entered ' + (entered - kept) * STEP + ' s after the exit cleared',
  )
  assert.equal(t.audit.boxBreaks, 0)
  assert.equal(car.nextGate, 1)
  assert.deepEqual(t.audit.red, [])
})

test('a car held for over 60 s outside red gives up the wait once and is counted', () => {
  const { t, held, broke, entered } = boxed(70 / STEP, 10 / STEP)
  assert.ok(held >= 0)
  assert.ok(broke > held, 'broke at ' + broke)
  // holdT counts from the first tick the car holds; it is over 60 s a tick or two after that.
  assert.ok(Math.abs((broke - held) * STEP - 60) < 5, 'held for ' + (broke - held) * STEP + ' s')
  assert.ok(entered >= broke)
  assert.equal(t.audit.boxBreaks, 1)
  assert.ok(t.audit.holdMax > 60 && t.audit.holdMax < 61)
})

// A go chosen at the onset of amber is taken back when the car would not reach the line before red and can
// still stop at 4.6 m/s². Amber with 1 s left, 20 m from the line at 12 m/s: it cannot stop at 3 m/s², then
// the eta shows it will not make the line.
test('an amber go that cannot reach the line before red is taken back while 4.6 m/s² still stops the car', () => {
  const { t, car, turn, signal, k } = approach(20, 12)
  t.signals.force(signal.id, k, 'amber', 1.0)
  let top = 0,
    last = car.speed
  for (let n = 0; n < 600 && car.speed > 0 && car.nextGate === 0; n++) {
    t.tick(STEP, false)
    top = Math.max(top, (last - car.speed) / STEP)
    last = car.speed
  }
  assert.equal(car.nextGate, 0)
  assert.ok(car.d + car.half < turn.line)
  assert.equal(t.audit.amberRevoke, 1)
  assert.equal(t.audit.amberStrand + t.audit.lateBar + t.audit.clamps + t.audit.hardBrakes, 0)
  assert.deepEqual(t.audit.red, [])
  assert.ok(top <= 4.6 + 1e-9)
})

// Amber with 0.5 s left, 14 m from the line at 12 m/s: the car can neither stop at 4.6 m/s² nor reach the line.
// The dilemma is forced on purpose, so each safety counter must count it once and the car must still not
// pass the red line.
test('a forced dilemma at amber is counted as a strand, a late bar and a clamp, and never as a red entry', () => {
  const { t, car, turn, signal, k } = approach(14, 12)
  t.signals.force(signal.id, k, 'amber', 0.5)
  for (let n = 0; n < 200; n++) t.tick(STEP, false)
  assert.equal(t.audit.amberStrand, 1)
  assert.equal(t.audit.lateBar, 1)
  assert.ok(t.audit.clamps >= 1)
  assert.deepEqual(t.audit.red, [])
  assert.equal(car.nextGate, 0)
  assert.ok(
    car.d + car.half < turn.line,
    'front past the red line by ' + (car.d + car.half - turn.line),
  )
})

// The start delay in the real advance(): a car brakes to a red bar by itself, stands for 20 s and gets green.
// It must not creep while red, and must not move before its own head delay after green.
for (const serial of [1, 2, 3, 4, 5, 6, 7, 8]) {
  test(`serial ${serial}: a car stopped at a red bar stays still, then starts after its head delay at green`, () => {
    const t = new Traffic(data, 0)
    const car = new Vehicle(serial, t.lanes.get('sinju-se')!, 0, 0, 1, () => 0.5)
    const turn = car.turns[0]
    const signal = data.signals.find((s) => s.id === turn.gate.zone)!
    const k = signal.phases.findIndex((p) => p.allow.includes(turn.gate.id))
    const other = signal.phases.findIndex(
      (p, i) => i !== k && p.kind === 'veh' && !p.allow.includes(turn.gate.id),
    )
    const plan = t.signals.plans.find((p) => p.id === signal.id)!
    car.d = car.previous = turn.line - 30 - car.half
    car.speed = 8
    car.index = car.segment(car.d)
    t.active.push(car)
    const red = () => t.signals.force(signal.id, other, 'green', plan.ph[other].gmax + plan.ph[other].Y)
    for (let n = 0; n < 400; n++) {
      red()
      t.tick(STEP, false)
    }
    assert.equal(car.speed, 0)
    const at = car.d
    for (let n = 0; n < 400; n++) {
      red()
      t.tick(STEP, false)
      assert.equal(car.d, at, 'crept during red')
      assert.equal(car.speed, 0)
    }
    let moved = -1
    for (let n = 0; n < 200 && moved < 0; n++) {
      t.signals.force(signal.id, k, 'green', plan.ph[k].gmax + plan.ph[k].Y)
      t.tick(STEP, false)
      if (car.d > at) moved = (n + 1) * STEP
    }
    assert.ok(
      moved >= car.drv.tauHead - STEP - 1e-9,
      `moved ${moved} s after green, tauHead ${car.drv.tauHead}`,
    )
    assert.ok(
      moved <= car.drv.tauHead + 1.5,
      `moved ${moved} s after green, tauHead ${car.drv.tauHead}`,
    )
  })
}

// A car turning into a slower lane brakes smoothly for it from far away, not at the 4.6 m/s² floor at the end.
test('a car approaching a slower next lane brakes gently and arrives near that lane speed', () => {
  for (const [distance, speed] of [
    [80, 10.5],
    [125, 10.5],
  ]) {
    const { t, car, signal, k, phase } = approach(distance, speed)
    const left = t.lanes.get('sinju-left')!
    let at = -1,
      top = 0,
      last = car.speed
    for (let n = 0; n < 600 && at < 0; n++) {
      t.signals.force(signal.id, k, 'green', phase.gmax + phase.Y)
      t.tick(STEP, false)
      top = Math.max(top, (last - car.speed) / STEP)
      last = car.speed
      if (car.lane === left) at = car.speed
    }
    assert.ok(at >= 0, 'never reached sinju-left')
    assert.ok(at <= car.freeSpeed(left) + 1.5, `entered at ${at} for ${car.freeSpeed(left)}`)
    assert.ok(top < 0.8 * car.drv.b + 0.5, `braked at ${top} m/s² from ${distance} m`)
  }
})

test('a bus stop exactly at the end of the path fails to start and names the stop', () => {
  const lanes = new Traffic(data, 0).lanes
  const clone: Network = structuredClone(data)
  const s = clone.buses![0]
  const total = s.path.reduce((t, id) => t + lanes.get(id)!.length, 0)
  s.calls[s.calls.length - 1].sM = total
  assert.throws(
    () => new Traffic(clone, 0),
    new RegExp('버스 노선 오류: ' + s.line + ' 정류장 ' + s.calls[s.calls.length - 1].id),
  )
})

// ---- The wait at the line (holdT) counts only the first car, inside its window, outside red ----
test('a car queued behind a held car does not run the hold timer; only the car at the line does', () => {
  const { t, car, turn, signal, k, phase } = approach(40, 6)
  const second = new Vehicle(30, t.lanes.get('sinju-se')!, 0, 0, 1, () => 0.5)
  second.d = second.previous = car.d - 25
  second.speed = 6
  second.index = second.segment(second.d)
  const blockers = [0, 1, 2].map((i) => {
    const b = new Vehicle(10 + i, t.lanes.get('sinju-se')!, 0, 0, 1, () => 0.5)
    b.nextGate = 1
    return b
  })
  t.active.push(second, ...blockers)
  const pin = () =>
    blockers.forEach((b, i) => {
      b.d = b.previous = turn.exit + 1 + b.half + i * (2 * b.half + 1)
      b.speed = 0
      b.index = b.segment(b.d)
    })
  let stoodFrom = -1
  const seconds = 40
  for (let n = 0; n < seconds / STEP; n++) {
    t.signals.force(signal.id, k, 'green', phase.gmax + phase.Y)
    pin()
    t.tick(STEP, false)
    if (stoodFrom < 0 && car.speed === 0) stoodFrom = n
  }
  assert.ok(
    stoodFrom >= 0 && car.hold === turn && second.hold?.gate === turn.gate,
    'both cars hold at the line',
  )
  // The first car has waited since it came into the window (at most the whole run, at least as long as it stood);
  // the car behind it queued for as long, but it was not the first car before the line, so its timer never ran.
  const stood = seconds - stoodFrom * STEP
  assert.ok(car.holdT >= stood - 0.5 && car.holdT <= seconds, `first ${car.holdT} stood ${stood}`)
  assert.equal(second.holdT, 0)
  assert.equal(t.audit.holdMax, car.holdT)
})

// ---- lacksSpace: which cars take room beyond the exit ----
// A car on daero-n 40 m before the line of into-daero-daero-n, exit lane north1 (the exit lies 6 m into it); cars are placed by hand.
function room() {
  const t = new Traffic(data, 0)
  const car = new Vehicle(1, t.lanes.get('daero-n')!, 0, 0, 1, () => 0.1)
  const turn = car.turns.find((p) => p.gate.id === 'into-daero-daero-n')!
  car.d = car.previous = turn.line - 40 - car.half
  car.index = car.segment(car.d)
  const exitLane = car.itinerary[car.segment(turn.exit)]
  assert.equal(exitLane.id, 'north1')
  const need = car.model.length + car.drv.s0 + 0.5
  // A stopped (or moving) car on a lane of the car's own path, whose rear is `rear` m past the exit.
  const place = (lane: string, serial: number, rear: number, speed = 0) => {
    const o = new Vehicle(serial, t.lanes.get(lane)!, 0, 0, 1, () => 0.1)
    const at = lane === 'north1' ? turn.exit - car.starts[1] + rear + o.half : rear + o.half
    o.d = o.previous = at
    o.speed = speed
    o.index = 0
    o.leader = undefined
    o.lane.cars.push(o)
    o.lane.cars.sort((a, b) => a.s - b.s)
    return o
  }
  const lacks = () =>
    (t as unknown as { lacksSpace(v: Vehicle, p: typeof turn): boolean }).lacksSpace(car, turn)
  return { t, car, turn, need, place, lacks }
}

test('lacksSpace: no car beyond the exit means room; one just inside the needed room is a lack, just outside is not', () => {
  const { place, lacks, need } = room()
  assert.equal(lacks(), false)
  const a = place('north1', 2, need - 0.4)
  assert.equal(lacks(), true)
  a.lane.cars.length = 0
  place('north1', 3, need + 0.4)
  assert.equal(lacks(), false)
})

test('lacksSpace: a moving car beyond the exit gives v²/6 more room', () => {
  for (const [speed, lack] of [
    [0, true],
    [6, false],
  ] as const) {
    const { place, lacks, need } = room()
    place('north1', 2, need - 3, speed)
    assert.equal(lacks(), lack, 'speed ' + speed)
  }
})

test('lacksSpace: a car queued ahead on the car path takes room, a car behind the car does not', () => {
  const { t, car, place, lacks, need } = room()
  place('north1', 2, need + 1)
  assert.equal(lacks(), false)
  // A car between this car and the line, on the path through north1, needs room of its own.
  const ahead = new Vehicle(3, t.lanes.get('daero-n')!, 0, 0, 1, () => 0.1)
  ahead.d = ahead.previous = car.d + 10
  ahead.index = 0
  ahead.lane.cars.push(ahead)
  ahead.lane.cars.sort((a, b) => a.s - b.s)
  assert.equal(lacks(), true)
  // The same car behind this car is ignored.
  ahead.d = ahead.previous = car.d - 10
  ahead.lane.cars.sort((a, b) => a.s - b.s)
  assert.equal(lacks(), false)
  assert.ok(need > 0)
})

test('lacksSpace: a car in another gate of the zone that will use the exit lane takes room, one already on it does not', () => {
  const { t, car, turn, place, lacks, need } = room()
  place('north1', 2, need + 1)
  assert.equal(lacks(), false)
  const other = turn.gate.zoneGates.find((g) => g !== turn.gate && g.enter === 'gok-link')!
  assert.ok(other, 'a second gate in the zone')
  const o = new Vehicle(4, t.lanes.get('village-n')!, 0, 0, 1, () => 0.1)
  const at = o.itinerary.findIndex((l) => l.id === 'north1')
  assert.ok(at > 0)
  o.index = 0
  other.occupants.add(o)
  assert.equal(lacks(), true, 'the car still to come on north1 takes room')
  o.index = at
  assert.equal(lacks(), false, 'a car already on north1 is counted by its lane, not here')
  other.occupants.delete(o)
  assert.ok(car.drv.s0 > 0)
})
