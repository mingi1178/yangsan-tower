// Tests of the zipper's reservation (src/sim/merges.ts), one rule each: when a standing head holds it, who is kept out,
// and when it is let go. A letter and number in a title (S1, P7, T9, ...) names the mutation of the rule that the test kills.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Traffic, Vehicle } from '../src/sim/traffic'
import { HOLD, HOLD_MAJOR, LAST_STUCK, mergePoint, REVOKE, STARVE } from '../src/sim/merges'
import { STEP } from '../src/sim/path'
import type { Network } from '../src/model'

const data: Network = JSON.parse(readFileSync('public/scene/mobility.json', 'utf8'))
type Q = { v: Vehicle; turn: Vehicle['turns'][number] }

function car(sim: Traffic, serial: number, laneId: string, zone: string, kind: number) {
  const lane = sim.lanes.get(laneId)!
  const v = new Vehicle(serial, lane, kind, 0, 1, () => 0.5)
  const turn = v.turns.find((t) => t.gate.enter === laneId && t.gate.zone === zone)!
  return { v, turn }
}
function put(sim: Traffic, q: Q, d: number, speed: number) {
  const v = q.v
  v.d = d
  v.speed = speed
  v.previous = v.d
  v.index = v.segment(v.d)
  v.nextGate = v.turns.indexOf(q.turn)
  v.markD = v.d
  v.markT = sim.time
  sim.active.push(v)
  return q
}
// A car whose centre is D metres before the merge point of its gate in `zone`.
const atD = (
  sim: Traffic,
  serial: number,
  laneId: string,
  zone: string,
  D: number,
  speed = 0,
  kind = 1,
) => {
  const q = car(sim, serial, laneId, zone, kind)
  return put(sim, q, mergePoint(q.turn) - D, speed)
}
// A car whose front stands `toLine` metres before its line, at rest.
const atLine = (
  sim: Traffic,
  serial: number,
  laneId: string,
  zone: string,
  toLine: number,
  kind = 1,
) => {
  const q = car(sim, serial, laneId, zone, kind)
  return put(sim, q, q.turn.line - toLine - q.v.half, 0)
}
const D = (q: Q) => mergePoint(q.turn) - q.v.d
// A car `gap` metres (bumper to bumper, by distance to the merge point) ahead of (gap < 0: behind) the car o.
function by(
  sim: Traffic,
  serial: number,
  laneId: string,
  zone: string,
  o: Q,
  gap: number,
  speed = 0,
  kind = 1,
) {
  const q = car(sim, serial, laneId, zone, kind)
  const Dq = gap >= 0 ? D(o) - o.v.half - gap - q.v.half : D(o) + o.v.half - gap + q.v.half
  return put(sim, q, mergePoint(q.turn) - Dq, speed)
}
const zoneOf = (sim: Traffic, id: string) => sim.mz.find((z) => z.id === id)!
// at: the zone's tick of the admission (a car admitted before the test started has none).
function admitted(sim: Traffic, zone: string, q: Q, at?: number) {
  q.v.adm = q.turn
  zoneOf(sim, zone).order.push({ v: q.v, turn: q.turn, at })
}
// Puts a and b at exactly the same distance to their merge points, near a's distance now. The two routes measure the merge
// point from different starts (38 m and 1039 m at into-school), so the distance is rounded to the coarser grid of the two;
// then mp - d and mp - (mp - d) are exact for both cars.
const ulp = (x: number) => 2 ** (Math.floor(Math.log2(Math.abs(x))) - 52)
function samePlace(a: Q, b: Q) {
  const g = Math.max(ulp(mergePoint(a.turn)), ulp(mergePoint(b.turn)))
  const target = Math.round(D(a) / g) * g
  for (const q of [a, b]) {
    q.v.d = mergePoint(q.turn) - target
    q.v.previous = q.v.d
    q.v.markD = q.v.d
    q.v.index = q.v.segment(q.v.d)
  }
  assert.ok(D(a) === target && D(b) === target, 'exactly equal distances')
}

// into-school: bank-school major (11 m/s), yangju-w minor (8.1 m/s), lines about 22 m before the merge point.
const Z = 'into-school'

test('S1 (reservation outlives its admitted holder): after the standing major head is admitted, the minor stream resumes within 6 s', () => {
  const sim = new Traffic(data, 0)
  const bank = atLine(sim, 1, 'bank-school', Z, 1.0)
  let serial = 100
  const minors = [atD(sim, serial++, 'yangju-w', Z, 55, 8)]
  admitted(sim, Z, minors[0])
  let tBank = Infinity,
    tNext = Infinity
  const born = new Map<Vehicle, number>()
  for (let tick = 0; tick < 40 / STEP; tick++) {
    // A minor car every 2 s, while the entry 70 m before the merge point is clear (the stream queues while it is held).
    if (tick % Math.round(2 / STEP) === 0 && !minors.some((m) => Math.abs(D(m) - 70) < 10)) {
      minors.push(atD(sim, serial++, 'yangju-w', Z, 70, 8))
      born.set(minors[minors.length - 1].v, sim.time)
    }
    sim.tick(STEP, false)
    if (bank.v.adm && tBank === Infinity) tBank = sim.time
    if (
      tBank < Infinity &&
      tNext === Infinity &&
      minors.some((m) => m.v.adm && m.v.mpred?.v === bank.v)
    )
      tNext = sim.time
  }
  assert.ok(tBank <= HOLD_MAJOR + 5, 'bank admitted at ' + tBank)
  assert.ok(
    tNext - tBank <= 6,
    `the next minor car was admitted ${tNext - tBank} s after the major head`,
  )
  // The minor stream flows on: every minor car that entered 15 s or more before the end has been admitted.
  const late = minors.filter((m) => (born.get(m.v) ?? 0) <= sim.time - 15 && !m.v.adm)
  assert.equal(late.length, 0, 'minor cars left out: ' + late.map((m) => m.v.id))
})

test('B1/P6 (holder not first): of two qualifying heads the longer wait goes first, though the other is nearer and starving', () => {
  const sim = new Traffic(data, 0)
  const bank = atLine(sim, 1, 'bank-school', Z, 1.0)
  const yangju = atLine(sim, 2, 'yangju-w', Z, 0.5)
  bank.v.waiting = 10
  yangju.v.waiting = 9
  assert.ok(
    bank.v.waiting >= HOLD_MAJOR && yangju.v.waiting >= HOLD && yangju.v.waiting >= STARVE,
    'both qualify; the minor one starves',
  )
  assert.ok(D(yangju) < D(bank), 'the minor head is nearer')
  sim.tick(STEP, false)
  assert.ok(bank.v.adm === bank.turn, 'the head that waited longer is admitted')
  assert.ok(yangju.v.adm === undefined)
})

test('B2/B3/B4 (tie-break): a tie in waiting goes to the head nearer by its front, on either approach', () => {
  for (const [bankLine, yangLine] of [
    [1.0, 0.5],
    [0.5, 1.0],
  ]) {
    const sim = new Traffic(data, 0)
    const bank = atLine(sim, 1, 'bank-school', Z, bankLine)
    const yangju = atLine(sim, 2, 'yangju-w', Z, yangLine)
    bank.v.waiting = yangju.v.waiting = HOLD + 2
    const nearer = D(bank) - bank.v.half < D(yangju) - yangju.v.half ? bank : yangju
    sim.tick(STEP, false)
    assert.ok(
      nearer.v.adm === nearer.turn,
      `lines ${bankLine}/${yangLine}: the head nearer by its front goes first`,
    )
    assert.ok((nearer === bank ? yangju : bank).v.adm === undefined)
  }
})

test('P8 (guard by >): a head at exactly the holder distance is kept out while the holder waits for the last car', () => {
  const sim = new Traffic(data, 0)
  const bank = atLine(sim, 1, 'bank-school', Z, 1.0)
  bank.v.drv = { ...bank.v.drv, s0: 3 }
  bank.v.waiting = HOLD_MAJOR + 2
  const head = atLine(sim, 2, 'yangju-w', Z, 1.0)
  head.v.drv = { ...head.v.drv, s0: 1 }
  samePlace(bank, head)
  head.v.waiting = 1
  // The last car admitted is a yangju-w car 2 m (bumper to bumper) ahead of the yangju-w head: the head may follow it, the
  // bank head (across the streams, s0 3) may not.
  const last = by(sim, 3, 'yangju-w', Z, head, 2, 4)
  admitted(sim, Z, last)
  const gap = D(bank) - D(last) - bank.v.half - last.v.half
  assert.ok(gap < 3.5, 'the bank head needs 3.5 m across the streams: ' + gap)
  sim.tick(STEP, false)
  assert.ok(head.v.adm === undefined, 'the head at the holder distance is kept out')
  assert.ok(bank.v.adm === undefined)
})

test('P5 (o.holds): a standing head nearer than the holder that fits behind the last car goes first', () => {
  const sim = new Traffic(data, 0)
  const bank = atLine(sim, 1, 'bank-school', Z, 1.0)
  bank.v.drv = { ...bank.v.drv, s0: 3 }
  bank.v.waiting = HOLD_MAJOR + 2
  const head = atLine(sim, 2, 'yangju-w', Z, 0.6)
  head.v.drv = { ...head.v.drv, s0: 1 }
  head.v.waiting = 1
  const last = by(sim, 3, 'yangju-w', Z, head, 2.2, 5)
  admitted(sim, Z, last)
  assert.ok(D(head) < D(bank), 'the yangju-w head is nearer than the holder')
  assert.ok(
    D(bank) - D(last) - bank.v.half - last.v.half < 3.5,
    'the holder is refused by the last car',
  )
  sim.tick(STEP, false)
  assert.ok(head.v.adm === head.turn, 'the nearer head is admitted')
  assert.ok(bank.v.adm === undefined)
})

test('P7 (guard while the holder is refused by a head): a farther car that can no longer stop is admitted, not held', () => {
  const sim = new Traffic(data, 0)
  const bank = atLine(sim, 1, 'bank-school', Z, 1.0)
  bank.v.waiting = HOLD_MAJOR + 2
  const fast = atD(sim, 2, 'yangju-w', Z, 40, 10)
  const dist = fast.turn.line - fast.v.d - fast.v.half
  assert.ok(dist - 1.05 < (10 * 10) / 5, 'the yangju-w car cannot stop at 5 m/s²')
  sim.tick(STEP, false)
  assert.ok(fast.v.adm === fast.turn, 'the car that cannot stop is admitted')
  for (let tick = 0; tick < 8 / STEP; tick++) sim.tick(STEP, false)
  assert.equal(sim.audit.hardBrakes, 0)
  assert.equal(sim.audit.mergeViolations, 0)
})

test('T9/T10/T11 (LAST_STUCK): the reservation keeps a farther car out until the car admitted last has stood 2 s', () => {
  const run = (lastWait: number) => {
    const sim = new Traffic(data, 0)
    const last = atLine(sim, 3, 'yangju-w', Z, 3.0)
    admitted(sim, Z, last)
    last.v.waiting = lastWait
    const bank = atLine(sim, 1, 'bank-school', Z, 1.0)
    bank.v.waiting = HOLD_MAJOR + 2
    const behind = by(sim, 4, 'yangju-w', Z, last, -3.5, 0)
    behind.v.waiting = 1
    const gap = D(behind) - D(last) - behind.v.half - last.v.half
    assert.ok(gap > behind.v.drv.s0, 'room behind the last car: ' + gap)
    assert.ok(D(bank) < D(last), 'the bank head is refused by the last car')
    sim.tick(STEP, false)
    return behind.v.adm !== undefined
  }
  assert.equal(run(1.0), false, 'last stood 1 s: the reservation holds the farther car')
  assert.equal(
    run(2.5),
    true,
    'last stood 2.5 s: the reservation is off and the farther car follows the last one',
  )
})

test('T12/T13 (10 m): only a head standing within 10 m of its line holds the reservation', () => {
  const run = (toLine: number, lastD: number, farD: number) => {
    const sim = new Traffic(data, 0)
    const bank = atLine(sim, 1, 'bank-school', Z, toLine)
    bank.v.waiting = HOLD_MAJOR + 2
    const last = atD(sim, 3, 'yangju-w', Z, lastD, 4)
    admitted(sim, Z, last)
    const far = atD(sim, 4, 'yangju-w', Z, farD, 4)
    assert.ok(D(far) > D(bank), 'the yangju-w head is farther than the bank head')
    assert.ok(
      D(bank) - D(last) - bank.v.half - last.v.half < 2.5,
      'the bank head is refused by the last car',
    )
    sim.tick(STEP, false)
    return far.v.adm !== undefined
  }
  assert.equal(run(5, 26, 37), false, 'a head 5 m before its line holds: the farther car is kept out')
  assert.equal(
    run(20, 40, 50),
    true,
    'a head 20 m before its line does not: the farther car follows the last one',
  )
})

test('V3 (revoke pool): a take-back admits the standing car it was for, not the car it took back', () => {
  const sim = new Traffic(data, 0)
  const zone = 'into-n'
  const far = atLine(sim, 1, 'north2', zone, 6, 0)
  const near = atLine(sim, 2, 'join-n', zone, 3, 0)
  admitted(sim, zone, far)
  far.v.waiting = 30
  near.v.waiting = REVOKE + 1
  sim.tick(STEP, false)
  assert.ok(near.v.adm === near.turn, 'the standing car is admitted')
  assert.ok(far.v.adm === undefined, 'the car taken back is not admitted again')
  assert.equal(sim.audit.mergeRevokes, 1)
})

test('V4 (revoke restore): a take-back that cannot admit the standing car leaves the order as it was', () => {
  const sim = new Traffic(data, 0)
  const zone = 'into-n'
  const first = atLine(sim, 1, 'north2', zone, 0.5, 0)
  admitted(sim, zone, first)
  const second = by(sim, 2, 'north2', zone, first, -1.0, 0, 0)
  second.v.drv = { ...second.v.drv, s0: 2 }
  admitted(sim, zone, second)
  second.v.mpred = { v: first.v, turn: first.turn }
  second.v.waiting = REVOKE + 1
  const stander = atLine(sim, 3, 'join-n', zone, 1.0, 0)
  stander.v.waiting = REVOKE + 1
  assert.ok(
    D(stander) - stander.v.half < D(second) - second.v.half,
    'the join-n car is nearer by its front than the last car',
  )
  sim.tick(STEP, false)
  assert.ok(stander.v.adm === undefined, 'no room behind the first car for the join-n car')
  assert.ok(second.v.adm === second.turn, 'the last car keeps its place')
  assert.ok(second.v.mpred?.v === first.v, 'and its leader')
  assert.equal(sim.audit.mergeRevokes, 0)
  assert.deepEqual(
    zoneOf(sim, zone).order.map((r) => r.v),
    [first.v, second.v],
  )
})

test('X4 (c.starving): a starving minor head that does not hold the reservation goes before a farther major car that can stop', () => {
  const sim = new Traffic(data, 0)
  const zone = 'into-n'
  const minor = atLine(sim, 1, 'join-n', zone, 28, 0)
  minor.v.waiting = STARVE + 1
  const major = atD(sim, 2, 'north2', zone, D(minor) + 15, 12, 0)
  const dist = major.turn.line - major.v.d - major.v.half,
    dr = major.v.drv
  assert.ok(dist - 1.05 >= (12 * 12) / 5, 'the major car can stop')
  assert.ok(
    dist <= Math.max(30, 1 + 12 * dr.T + (12 * 12) / (2 * dr.sqrtAB) + 10),
    'and is near its line (a candidate)',
  )
  sim.tick(STEP, false)
  assert.ok(minor.v.adm === minor.turn, 'the starving minor head is admitted')
  assert.ok(major.v.adm === undefined)
})

// The equal zone ramp-out (exit-e 14 m/s, exit-w 15 m/s): a standing exit-e head against a stream on exit-w.
test('R3/R5/Z3/T7 (equal zone): a standing head against a continuous stream is admitted after HOLD s and within HOLD + 5 s', () => {
  const sim = new Traffic(data, 0)
  const zone = zoneOf(sim, 'ramp-out')
  assert.deepEqual(
    zone.gates.map((g) => g.rank),
    ['equal', 'equal'],
  )
  const head = atLine(sim, 1, 'exit-e', 'ramp-out', 1.0)
  let serial = 100
  const probe = car(sim, 0, 'exit-w', 'ramp-out', 1)
  const back = Math.min(70, mergePoint(probe.turn) - 1)
  const first = atD(sim, serial++, 'exit-w', 'ramp-out', back - 15, 8)
  admitted(sim, 'ramp-out', first)
  let t = Infinity
  for (let tick = 0; tick < 40 / STEP && t === Infinity; tick++) {
    if (tick % Math.round(2 / STEP) === 0) atD(sim, serial++, 'exit-w', 'ramp-out', back, 8)
    sim.tick(STEP, false)
    if (head.v.adm) t = sim.time
  }
  assert.ok(t > HOLD, 'the stream held the head for ' + t + ' s')
  assert.ok(t <= HOLD + 5, 'the equal head was admitted only after ' + t + ' s')
  assert.equal(sim.audit.mergeViolations, 0)
  assert.equal(sim.audit.hardBrakes, 0)
})

test('T7 (minor threshold): a minor head from rest against a continuous major stream is admitted after HOLD s and within HOLD + 5 s', () => {
  const sim = new Traffic(data, 0)
  const zone = 'into-n'
  const minor = atLine(sim, 1, 'join-n', zone, 1.0)
  let serial = 100
  const first = atD(sim, serial++, 'north2', zone, 40, 10)
  admitted(sim, zone, first)
  let t = Infinity
  for (let tick = 0; tick < 40 / STEP && t === Infinity; tick++) {
    if (tick % Math.round(1.6 / STEP) === 0) atD(sim, serial++, 'north2', zone, 80, 10)
    sim.tick(STEP, false)
    if (minor.v.adm) t = sim.time
  }
  assert.ok(t > HOLD, 'the stream held the minor head for ' + t + ' s')
  assert.ok(t <= HOLD + 5, 'the minor head was admitted only after ' + t + ' s')
})

test('S2 (reservation outlives a holder that leaves): when the holder is gone, the farther car follows the last one at once', () => {
  const sim = new Traffic(data, 0)
  const bank = atLine(sim, 1, 'bank-school', Z, 1.0)
  bank.v.waiting = HOLD_MAJOR + 2
  const last = atD(sim, 3, 'yangju-w', Z, 26, 4)
  admitted(sim, Z, last)
  const far = atD(sim, 4, 'yangju-w', Z, 40, 4)
  sim.tick(STEP, false)
  assert.ok(far.v.adm === undefined, 'held by the reservation')
  sim.active.splice(sim.active.indexOf(bank.v), 1)
  bank.v.alive = false
  sim.tick(STEP, false)
  assert.ok(far.v.adm === far.turn, 'the holder is gone: the farther car is admitted')
})

test('Z4 (zipper): a car of the same approach follows the car admitted last at its standstill gap, without the 0.5 m margin across the streams, in an equal zone too', () => {
  for (const [zone, laneId] of [
    ['ramp-out', 'exit-w'],
    ['ramp-in', 'exit-n'],
    ['into-n', 'north2'],
  ]) {
    const sim = new Traffic(data, 0)
    const first = atLine(sim, 1, laneId, zone, 1.0)
    admitted(sim, zone, first)
    const second = by(sim, 2, laneId, zone, first, -(first.v.drv.s0 + 0.2), 0)
    sim.tick(STEP, false)
    assert.ok(
      second.v.adm === second.turn,
      zone + ': the follower is admitted behind the first car of its own approach',
    )
    assert.ok(second.v.mpred?.v === first.v)
  }
})

test('T1-T8 (thresholds): a standing major head holds the reservation from HOLD_MAJOR s, a minor one from HOLD s, not a tick before (the decision values 4 s and 8 s)', () => {
  assert.equal(HOLD_MAJOR, 4)
  assert.equal(HOLD, 8)
  // The head stands at its line, the car admitted last refuses it, and a farther car of the other approach fits behind that
  // car: the farther car is kept out exactly when the head holds the reservation.
  const run = (zone: string, headLane: string, otherLane: string, lastD: number, wait: number) => {
    const sim = new Traffic(data, 0)
    const head = atLine(sim, 1, headLane, zone, 1.0)
    head.v.waiting = wait
    const last = atD(sim, 3, otherLane, zone, lastD, 4)
    admitted(sim, zone, last)
    const far = by(sim, 4, otherLane, zone, last, -6, 4)
    assert.ok(
      D(far) > D(head) && D(head) - D(last) - head.v.half - last.v.half < 2.5,
      zone + ': set-up',
    )
    sim.tick(STEP, false)
    return far.v.adm === undefined
  }
  assert.equal(
    run(Z, 'bank-school', 'yangju-w', 26, HOLD_MAJOR - 0.1),
    false,
    'major head before HOLD_MAJOR',
  )
  assert.equal(
    run(Z, 'bank-school', 'yangju-w', 26, HOLD_MAJOR + 0.1),
    true,
    'major head after HOLD_MAJOR',
  )
  assert.equal(run('into-n', 'join-n', 'north2', 37, HOLD - 0.1), false, 'minor head before HOLD')
  assert.equal(run('into-n', 'join-n', 'north2', 37, HOLD + 0.1), true, 'minor head after HOLD')
})

test('V5 (revoke rebuild): after a take-back the heads are built again, so the car behind the car taken back does not refuse the standing car', () => {
  // The bank-school car is admitted and has stood 2 m before its line for REVOKE + 3 s, a second bank-school car stands
  // 2.2 m behind it, and a truck on yangju-w (minor, not starving) stands 1.2 m before its line, nearer by its front. Before
  // the take-back the second car is the bank-school head, too close behind the truck to be clear of it; after it the car
  // taken back is the head again (and is passed over as taken), so the truck fits.
  const sim = new Traffic(data, 0)
  const taken = atLine(sim, 1, 'bank-school', Z, 2.0, 1)
  admitted(sim, Z, taken)
  taken.v.waiting = REVOKE + 3
  const behind = by(sim, 3, 'bank-school', Z, taken, -2.2, 0, 1)
  const truck = atLine(sim, 2, 'yangju-w', Z, 1.2, 2)
  truck.v.waiting = REVOKE + 1
  assert.ok(truck.v.waiting < STARVE, 'the truck is not starving')
  assert.ok(D(truck) - truck.v.half < D(taken) - taken.v.half, 'the truck is nearer by its front')
  assert.ok(
    D(behind) - D(truck) - behind.v.half - truck.v.half < behind.v.drv.s0 + 0.5,
    'the car behind is within its standstill gap + 0.5 m of the truck',
  )
  sim.tick(STEP, false)
  assert.ok(truck.v.adm === truck.turn, 'the truck is admitted')
  assert.ok(taken.v.adm === undefined, 'the car gave its place back')
  assert.ok(behind.v.adm === undefined, 'the car behind is not admitted')
  assert.equal(sim.audit.mergeRevokes, 1)
})

test('V6 (revoke trigger): a take-back stops at the first admitted car that no standing car is nearer than', () => {
  // Order [first, last]: the bank-school car `first` stands 2 m before its line, the yangju-w car `last` was admitted behind
  // it and stands 10 m before its line, both for REVOKE + 1 s; the bank-school head `queued` stands 2.2 m behind `first`.
  // `queued` is nearer by its front than `last` but not than `first`: only `last` is taken back, and `queued` follows `first`.
  const sim = new Traffic(data, 0)
  const first = atLine(sim, 1, 'bank-school', Z, 2.0, 1)
  admitted(sim, Z, first)
  first.v.waiting = REVOKE + 1
  const last = atLine(sim, 2, 'yangju-w', Z, 10.0, 1)
  admitted(sim, Z, last)
  last.v.mpred = { v: first.v, turn: first.turn }
  last.v.waiting = REVOKE + 1
  const queued = by(sim, 3, 'bank-school', Z, first, -2.2, 0, 1)
  queued.v.waiting = REVOKE + 1
  const front = (q: Q) => D(q) - q.v.half
  assert.ok(
    front(first) < front(queued) && front(queued) < front(last),
    'queued is between the two admitted cars by its front',
  )
  sim.tick(STEP, false)
  assert.ok(last.v.adm === undefined, 'the newest admitted car gave its place back')
  assert.ok(first.v.adm === first.turn, 'the car nearer than every standing car keeps its place')
  assert.ok(queued.v.adm === queued.turn, 'the standing car is admitted behind it')
  assert.equal(sim.audit.mergeRevokes, 1)
  assert.equal(sim.audit.mergeInversions, 0)
  assert.deepEqual(
    zoneOf(sim, Z).order.map((r) => r.v),
    [first.v, queued.v],
  )
})

test('T9 (LAST_STUCK counts from the admission): a car admitted from a standstill does not turn the reservation off at once', () => {
  const run = (sinceAdmission: number) => {
    const sim = new Traffic(data, 0)
    const zone = zoneOf(sim, Z)
    const last = atLine(sim, 3, 'yangju-w', Z, 3.0)
    last.v.waiting = LAST_STUCK + 1.5
    admitted(sim, Z, last, zone.ticks - Math.round(sinceAdmission / STEP))
    const bank = atLine(sim, 1, 'bank-school', Z, 1.0)
    bank.v.waiting = HOLD_MAJOR + 2
    const behind = by(sim, 4, 'yangju-w', Z, last, -3.5, 0)
    behind.v.waiting = 1
    assert.ok(D(bank) < D(last), 'the bank head is refused by the last car')
    sim.tick(STEP, false)
    return behind.v.adm !== undefined
  }
  assert.equal(
    run(0.5),
    false,
    'last stood long before its admission, 0.5 s after it: the reservation holds',
  )
  assert.equal(
    run(LAST_STUCK + 0.5),
    true,
    'last has stood since its admission for more than LAST_STUCK: the reservation is off',
  )
})

test('LAST_STUCK is shorter than REVOKE: the reservation is off before a car is taken back', () => {
  assert.ok(LAST_STUCK < REVOKE)
})
