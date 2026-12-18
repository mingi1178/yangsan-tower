import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Traffic, Vehicle } from '../src/sim/traffic'
import { HOLD, HOLD_MAJOR, mergePoint, PRIORITY_GAP, REVOKE, STARVE } from '../src/sim/merges'
import { STEP } from '../src/sim/path'
import type { Network } from '../src/model'
import { apart, body } from './realism'

const data: Network = JSON.parse(readFileSync('public/scene/mobility.json', 'utf8'))

// A car `back` metres before the end of `laneId` (the merge point of the gate on that lane), at `speed`.
function place(sim: Traffic, serial: number, laneId: string, back: number, speed: number) {
  const lane = sim.lanes.get(laneId)!
  const v = new Vehicle(serial, lane, 0, 0, 1, () => 0.5)
  // The positions of these tests were written for gates 20 m before the end of the into-n lanes. The gates now stand
  // where the two approaches first come within a body width (the ramp joins the main line tangentially), so the
  // positions move up the approach by the same amount.
  const gate = sim.gates.get('into-n-' + laneId)
  v.d = lane.length - back - (gate ? lane.length - gate.sM - 20 : 0)
  v.speed = speed
  v.previous = v.d
  v.index = v.segment(v.d)
  v.nextGate = v.turns.filter((t) => t.line < v.d).length
  v.markD = v.d
  v.markT = sim.time
  sim.active.push(v)
  return v
}

test('priority: data first, else the faster approach is major from a speed gap of 1.5 m/s, else equal', () => {
  const sim = new Traffic(data, 0)
  const table: string[] = []
  assert.equal(sim.mz.length, data.junctions.filter((j) => j.kind === 'merge').length)
  for (const z of sim.mz) {
    assert.equal(z.gates.length, 2, z.id)
    const [a, b] = z.gates
    const va = sim.lanes.get(a.enter)!.source.speedMps,
      vb = sim.lanes.get(b.enter)!.source.speedMps
    table.push(`${z.id}: ${a.enter} ${va} (${a.rank}) / ${b.enter} ${vb} (${b.rank})`)
    if (Math.abs(va - vb) >= PRIORITY_GAP) {
      assert.equal(a.rank, va > vb ? 'major' : 'minor', z.id)
      assert.equal(b.rank, va > vb ? 'minor' : 'major', z.id)
    } else assert.deepEqual([a.rank, b.rank], ['equal', 'equal'], z.id)
    for (const g of z.gates) {
      // The order replaces the conflict list: nobody waits for an occupant, and the feed starts at the entering lane.
      assert.deepEqual(g.blockers, [], g.id)
      assert.equal(g.feed[0].id, g.enter)
      assert.ok(g.feed.length >= 1)
    }
  }
  console.log('merge priority\n  ' + table.join('\n  '))
  // Data priority overrides the speeds.
  const net: Network = structuredClone(data)
  const zone = net.junctions.find((j) => j.id === 'into-n')!
  const slow = zone.movements.find((m) => m.id === 'into-n-join-n')!
  const fast = zone.movements.find((m) => m.id === 'into-n-north2')!
  slow.priority = 'major'
  fast.priority = 'minor'
  const set = new Traffic(net, 0)
  assert.equal(set.gates.get(slow.id)!.rank, 'major')
  assert.equal(set.gates.get(fast.id)!.rank, 'minor')
})

// Two platoons of six cars at 12 m/s meet at into-n (north2 and join-n): the same distance to the merge point.
test('two platoons of six merge without a gap under 1 m, a contact or a hard brake, and the order changes stream both ways', () => {
  const sim = new Traffic(data, 0)
  const cars: Vehicle[] = []
  for (let k = 0; k < 6; k++) {
    cars.push(place(sim, 100 + k, 'north2', 60 + 30 * k, 12))
    cars.push(place(sim, 200 + k, 'join-n', 75 + 30 * k, 12))
  }
  const cross = new Map<Vehicle, { t: number; gate: string }>()
  let touched = 0
  for (let tick = 0; tick < 60 / STEP; tick++) {
    sim.tick(STEP, false)
    for (const v of cars) {
      const turn = v.turns[0]
      if (!cross.has(v) && v.d >= mergePoint(turn)) cross.set(v, { t: sim.time, gate: turn.gate.id })
    }
    if (tick % 4) continue
    const live = cars.filter((v) => v.alive)
    for (let i = 0; i < live.length; i++)
      for (let j = i + 1; j < live.length; j++) {
        const a = body(live[i]),
          b = body(live[j])
        if (!(apart(a, b) || apart(b, a))) touched++
      }
  }
  assert.equal(cross.size, 12, 'every car crosses the merge point within 60 s')
  assert.equal(sim.audit.mergeViolations, 0)
  assert.ok(sim.audit.mergeGapMin >= 1.0, 'gapMin ' + sim.audit.mergeGapMin)
  assert.equal(touched, 0, 'bodies touched')
  assert.equal(sim.audit.hardBrakes, 0)
  assert.equal(sim.audit.clamps, 0)
  assert.ok(sim.audit.maxDec <= 4.6 + 1e-6)
  const seq = [...cross.values()].sort((a, b) => a.t - b.t).map((c) => c.gate)
  let ab = 0,
    ba = 0
  for (let i = 1; i < seq.length; i++) {
    if (seq[i - 1].endsWith('north2') && seq[i].endsWith('join-n')) ab++
    if (seq[i - 1].endsWith('join-n') && seq[i].endsWith('north2')) ba++
  }
  console.log(
    'platoons: order',
    seq.map((s) => (s.endsWith('north2') ? 'A' : 'B')).join(''),
    'gapMin',
    sim.audit.mergeGapMin.toFixed(2),
  )
  assert.ok(ab >= 1 && ba >= 1, `the order switches stream both ways: ${ab} / ${ba}`)
  // Each car crossed in the order it was admitted; the zone's list drains and no car keeps a leader that is gone.
  for (let i = 0; i < 400; i++) sim.tick(STEP, false)
  assert.equal(sim.mz.find((z) => z.id === 'into-n')!.order.length, 0)
  for (const v of cars) if (v.alive) assert.ok(v.mpred === undefined)
})

test('a minor car that has stood for STARVE seconds is let in before a major car that is nearer', () => {
  const run = (waiting: number) => {
    const sim = new Traffic(data, 0)
    // north2 is major (15 m/s), join-n minor (12 m/s). The major car is nearer to the merge point and can stop.
    const major = place(sim, 1, 'north2', 50, 10)
    const minor = place(sim, 2, 'join-n', 25, 0)
    minor.waiting = waiting
    sim.tick(STEP, false)
    return { major, minor }
  }
  const fresh = run(0)
  assert.ok(fresh.major.adm === fresh.major.turns[0], 'the nearer major car goes first')
  assert.ok(fresh.minor.adm === undefined)
  const starved = run(STARVE + 1)
  assert.ok(starved.minor.adm === starved.minor.turns[0], 'the minor car that waited goes first')
  assert.ok(starved.major.adm === undefined)
})

test('only one car per zone is admitted in a tick, and a car from the other stream needs room of its standstill gap + 0.5 m', () => {
  const sim = new Traffic(data, 0)
  const a = place(sim, 1, 'north2', 55, 10)
  const b = place(sim, 2, 'join-n', 55, 10)
  sim.tick(STEP, false)
  assert.equal([a, b].filter((v) => v.adm).length, 1)
  // The other one keeps off the first: it is admitted only when its distance to the merge point exceeds the first's by the gap.
  const second = a.adm ? b : a,
    first = a.adm ? a : b
  let tickAdmitted = -1
  for (let tick = 1; tick < 20 / STEP && tickAdmitted < 0; tick++) {
    const gap =
      mergePoint(second.turns[0]) -
      second.d -
      (mergePoint(first.turns[0]) - first.d) -
      second.half -
      first.half
    sim.tick(STEP, false)
    if (second.adm) {
      tickAdmitted = tick
      assert.ok(gap >= second.drv.s0 + 0.5 - 0.7, `admitted with gap ${gap}`)
    }
  }
  assert.ok(tickAdmitted > 0, 'the second car was admitted')
  // The follower is held to the first one's distance: its virtual leader is the car admitted before it.
  assert.ok(second.mpred?.v === first)
})

test('a car that is not admitted stops at the line; one on the major approach with nobody else about does not slow', () => {
  const lone = new Traffic(data, 0)
  const m = place(lone, 1, 'north2', 150, 14)
  let minSpeed = Infinity
  for (let tick = 0; tick < 12 / STEP; tick++) {
    lone.tick(STEP, false)
    if (m.d < mergePoint(m.turns[0])) minSpeed = Math.min(minSpeed, m.speed)
  }
  assert.ok(minSpeed > 10, 'a lone car on the major approach slowed to ' + minSpeed)
  // The zone's last admitted car stands 30 m before the merge point; a car 40 m before it, at 8 m/s, cannot follow it.
  const z = new Traffic(data, 0)
  const pred = place(z, 1, 'north2', 30, 0)
  const zone = z.mz.find((q) => q.id === 'into-n')!
  pred.adm = pred.turns[0]
  zone.order.push({ v: pred, turn: pred.turns[0] })
  const stuck = place(z, 2, 'join-n', 40, 8)
  const hold = pred.d
  for (let tick = 0; tick < 15 / STEP; tick++) {
    z.tick(STEP, false)
    pred.d = hold
    pred.speed = 0
  }
  assert.ok(stuck.adm === undefined, 'a car that cannot follow the parked one is not admitted')
  assert.ok(stuck.speed < 0.5, 'it stands at the line: ' + stuck.speed)
  assert.ok(stuck.d + stuck.half < stuck.turns[0].line + 0.01, 'and does not pass it')
})

// A deadlock of the 8 h run at seed 5: a car admitted behind a standing car that is nearer the merge point cannot move
// (a car it must wait for waits for the standing one), and the standing one is not admitted behind it.
test('an admitted car that stands before its line gives its place back to a standing car that is nearer the merge point', () => {
  const run = (nearWaiting: number, farWaiting: number, farDist = 40) => {
    const sim = new Traffic(data, 0)
    const far = place(sim, 1, 'north2', farDist, 0)
    const near = place(sim, 2, 'join-n', 25, 0)
    far.waiting = farWaiting
    near.waiting = nearWaiting
    far.adm = far.turns[0]
    sim.mz.find((q) => q.id === 'into-n')!.order.push({ v: far, turn: far.turns[0] })
    sim.tick(STEP, false)
    return { far, near, sim }
  }
  const yes = run(REVOKE + 1, REVOKE + 1)
  assert.ok(yes.far.adm === undefined, 'the far car gave its place back')
  assert.ok(yes.near.adm === yes.near.turns[0], 'the standing car is admitted')
  assert.equal(yes.sim.mz.find((q) => q.id === 'into-n')!.order.length, 1)
  assert.equal(yes.sim.audit.mergeRevokes, 1)
  // Nobody has stood long enough: nothing changes.
  const young = run(1, REVOKE + 1)
  assert.ok(young.far.adm === young.far.turns[0] && young.near.adm === undefined)
  assert.equal(young.sim.audit.mergeRevokes, 0)
  const fresh = run(REVOKE + 1, 1)
  assert.ok(fresh.far.adm === fresh.far.turns[0] && fresh.near.adm === undefined)
  // The admitted car is already past its line (its front is beyond it): it keeps its place.
  const past = run(REVOKE + 1, REVOKE + 1, 18)
  assert.ok(past.far.adm === past.far.turns[0] && past.near.adm === undefined)
})

test('the starving minor car goes before a nearer-in-time major car, and a car does not go first when the one behind it cannot make room', () => {
  const run = (waiting: number) => {
    const sim = new Traffic(data, 0)
    const major = place(sim, 1, 'north2', 38, 6)
    const minor = place(sim, 2, 'join-n', 48, 0)
    minor.waiting = waiting
    sim.tick(STEP, false)
    return { major, minor }
  }
  // The minor car's time to the merge point is longer than the major car's either way; only STARVE changes the order.
  const slow = run(STARVE - 1)
  assert.ok(slow.major.adm === slow.major.turns[0] && slow.minor.adm === undefined)
  const starved = run(STARVE + 0.5)
  assert.ok(starved.minor.adm === starved.minor.turns[0] && starved.major.adm === undefined)
  // A stopped car close to the merge point is ranked first by time, but the car behind it, moving at 5 m/s, would
  // have to brake harder than 3 m/s² for the room: it is not admitted first, because the car behind can still stop.
  const sim = new Traffic(data, 0)
  const ahead = place(sim, 3, 'north2', 26, 0)
  // (A major head that has stood HOLD_MAJOR s holds the reservation and goes first; this one has not yet.)
  ahead.waiting = HOLD_MAJOR - 1
  const behind = place(sim, 4, 'join-n', 36, 5)
  sim.tick(STEP, false)
  assert.ok(ahead.adm === undefined, 'the car ahead waits for the one behind that cannot make room')
  assert.ok(behind.adm === behind.turns[0])
})

test('a car admitted behind another is held to the distance of that car: it does not move when the gap is under its bound', () => {
  const sim = new Traffic(data, 0)
  const pred = place(sim, 1, 'north2', 30, 0)
  const f = place(sim, 2, 'join-n', 35, 8)
  const zone = sim.mz.find((q) => q.id === 'into-n')!
  pred.adm = pred.turns[0]
  f.adm = f.turns[0]
  f.mpred = { v: pred, turn: pred.turns[0] }
  zone.order.push({ v: pred, turn: pred.turns[0] }, { v: f, turn: f.turns[0] })
  const hold = pred.d,
    d0 = f.d
  sim.tick(STEP, false)
  pred.d = hold
  assert.ok(f.d - d0 < 1e-9, 'the follower moved ' + (f.d - d0))
  assert.ok(f.mpred?.v === pred)
})

// A car of `kind` on `laneId` at `speed`, bound for the merge gate on that lane (the one in `zone`, if given). Its
// front stands `where.toLine` metres before the gate's line, or its centre `where.back` metres before the merge point.
function approach(
  sim: Traffic,
  serial: number,
  laneId: string,
  kind: number,
  speed: number,
  where: { toLine: number } | { back: number },
  zone?: string,
) {
  const lane = sim.lanes.get(laneId)!
  const v = new Vehicle(serial, lane, kind, 0, 1, () => 0.5)
  const turn = v.turns.find((t) => t.gate.enter === laneId && (!zone || t.gate.zone === zone))!
  v.d = 'toLine' in where ? turn.line - where.toLine - v.half : mergePoint(turn) - where.back
  v.speed = speed
  v.previous = v.d
  v.index = v.segment(v.d)
  v.nextGate = v.turns.indexOf(turn)
  v.markD = v.d
  v.markT = sim.time
  sim.active.push(v)
  return { v, turn }
}

// A car of `kind` whose front stands `toLine` metres before the line of the merge gate on `laneId`, at rest.
function stand(
  sim: Traffic,
  serial: number,
  laneId: string,
  kind: number,
  toLine: number,
  zone?: string,
) {
  return approach(sim, serial, laneId, kind, 0, { toLine }, zone)
}

// The T3b stop at seed 5: a truck admitted and standing 0.29 m before its line is nearer the merge point by its front than
// the SUV that stands 1.02 m before its own line, though its centre is 0.16 m farther. It keeps its place, and nothing
// that stands at its bar is counted late.
test('a revoke judges nearness by the fronts and never takes the place of a car at its bar', () => {
  const sim = new Traffic(data, 0)
  const zone = sim.mz.find((z) => z.id === 'into-s')!
  const truck = stand(sim, 1, 'join-s', 2, 0.29)
  const suv = stand(sim, 2, 'south2', 1, 1.02)
  truck.v.adm = truck.turn
  zone.order.push({ v: truck.v, turn: truck.turn })
  truck.v.waiting = REVOKE + 0.6
  suv.v.waiting = REVOKE + 1.8
  const dc = (q: { v: Vehicle; turn: (typeof truck)['turn'] }) => mergePoint(q.turn) - q.v.d
  assert.ok(dc(truck) > dc(suv), 'the truck centre is farther from the merge point')
  assert.ok(dc(truck) - truck.v.half < dc(suv) - suv.v.half, 'and its front nearer')
  const at = truck.v.d
  for (let tick = 0; tick < 6; tick++) {
    sim.tick(STEP, false)
    truck.v.d = at
    truck.v.speed = 0
  }
  assert.ok(truck.v.adm === truck.turn, 'the truck keeps its place')
  assert.equal(sim.audit.mergeRevokes, 0)
  assert.equal(sim.audit.lateBar, 0)
  // Even when the standing car is nearer by its front, a car at its bar (under 0.83 m before its line) is not taken back.
  const bar = new Traffic(data, 0)
  const z2 = bar.mz.find((z) => z.id === 'into-n')!
  const near = stand(bar, 1, 'join-n', 0, 0.3)
  const far = stand(bar, 2, 'north2', 2, 0.7)
  far.v.adm = far.turn
  z2.order.push({ v: far.v, turn: far.turn })
  far.v.waiting = REVOKE + 1
  near.v.waiting = REVOKE + 3
  assert.ok(
    mergePoint(near.turn) - near.v.d - near.v.half < mergePoint(far.turn) - far.v.d - far.v.half,
  )
  const hold = far.v.d
  for (let tick = 0; tick < 6; tick++) {
    bar.tick(STEP, false)
    far.v.d = hold
    far.v.speed = 0
  }
  assert.ok(far.v.adm === far.turn)
  assert.equal(bar.audit.mergeRevokes, 0)
  assert.equal(bar.audit.lateBar, 0)
})

// The car behind a revoked car was admitted ahead of it, and the two swapped places every tick while the standing car that
// the revoke was for stayed out. After a revoke only that car is admitted, and the revoked car follows it.
test('after a revoke the standing car is admitted and the revoked car and the one behind it wait behind it', () => {
  const sim = new Traffic(data, 0)
  const zone = sim.mz.find((z) => z.id === 'into-n')!
  const far = stand(sim, 1, 'north2', 0, 6)
  const behind = stand(sim, 2, 'north2', 0, 6 + 4.58 + 3)
  const near = stand(sim, 3, 'join-n', 0, 1)
  far.v.adm = far.turn
  zone.order.push({ v: far.v, turn: far.turn })
  far.v.waiting = REVOKE + 1
  behind.v.waiting = 30
  near.v.waiting = REVOKE + 1
  assert.ok(mergePoint(near.turn) - near.v.d < mergePoint(far.turn) - far.v.d)
  const seen: string[] = []
  const holds = [far, behind, near].map((q) => q.v.d)
  for (let tick = 0; tick < 12; tick++) {
    sim.tick(STEP, false)
    ;[far, behind, near].forEach((q, i) => {
      if (tick < 4) {
        q.v.d = holds[i]
        q.v.speed = 0
      }
    })
    seen.push([far, behind, near].map((q) => (q.v.adm ? 'A' : '-')).join(''))
    // Nobody is admitted ahead of a car of the same approach that is not.
    assert.ok(
      !(behind.v.adm && !far.v.adm),
      'the car behind is admitted ahead of the revoked one: ' + seen.join(' '),
    )
  }
  assert.equal(sim.audit.mergeInversions, 0)
  assert.equal(sim.audit.mergeRevokes, 1, 'the one take-back is counted once: ' + seen.join(' '))
  assert.ok(near.v.adm === near.turn, 'the standing car is admitted: ' + seen.join(' '))
  assert.equal(seen[0], '--A', 'in the tick of the revoke only the standing car gets in')
  assert.ok(seen.every((s) => s[2] === 'A'))
})

// A car above 14 m/s admitted across the streams at the smallest gap (s0 + 0.5) was clamped by the bound on its virtual
// leader (gap - 1.8 per tick) in the same tick, though the car it follows is faster.
test('a car admitted across the streams has room for one tick of travel, so the bound does not clamp it', () => {
  const sim = new Traffic(data, 0)
  const zone = sim.mz.find((z) => z.id === 'into-ne')!
  const at = (serial: number, laneId: string, D: number, speed: number, s0: number) => {
    const q = approach(sim, serial, laneId, 1, speed, { back: D })
    q.v.drv = { ...q.v.drv, s0 }
    return q
  }
  // The follower runs first in the tick order, as in the run.
  const back = at(1, 'join-e', 98.887, 14.819, 2.005)
  const front = at(2, 'ne2', 91.609, 21.563, 2.583)
  front.v.adm = front.turn
  zone.order.push({ v: front.v, turn: front.turn })
  for (let tick = 0; tick < 4; tick++) sim.tick(STEP, false)
  assert.equal(sim.audit.clamps, 0)
  assert.equal(sim.audit.hardBrakes, 0)
  assert.ok(back.v.speed > 5)
})

// A nearer major car that cannot stop at 2.5 m/s² is not held up for a starving minor car: the minor car waits, and the
// major car goes through without braking.
test('a starving minor car is not let in ahead of a nearer major car that can no longer stop', () => {
  for (const [speed, back] of [
    [12, 40],
    [10, 30],
  ]) {
    const sim = new Traffic(data, 0)
    const major = place(sim, 1, 'north2', back, speed)
    const minor = place(sim, 2, 'join-n', 52, 0)
    minor.waiting = STARVE + 1
    sim.tick(STEP, false)
    assert.ok(
      minor.adm === undefined,
      `${speed} m/s: the starving car went ahead of a car that cannot stop`,
    )
    assert.ok(major.adm === major.turns[0], `${speed} m/s: the nearer car is admitted`)
    let prev = major.speed,
      worst = 0
    for (let tick = 0; tick < 12 / STEP && major.alive; tick++) {
      sim.tick(STEP, false)
      worst = Math.min(worst, (major.speed - prev) / STEP)
      prev = major.speed
    }
    assert.equal(sim.audit.clamps, 0, `${speed} m/s`)
    assert.equal(sim.audit.hardBrakes, 0, `${speed} m/s`)
    assert.ok(worst > -3, `${speed} m/s: the major car braked at ${worst}`)
  }
})

test('in an equal zone the car that has waited longer goes first, though it is farther', () => {
  const sim = new Traffic(data, 0)
  const zone = sim.mz.find((z) => z.id === 'ramp-out')!
  assert.deepEqual(
    zone.gates.map((g) => g.rank),
    ['equal', 'equal'],
  )
  const near = place(sim, 1, 'exit-e', 30, 0)
  near.waiting = 2
  const far = place(sim, 2, 'exit-w', 45, 0)
  far.waiting = 12
  sim.tick(STEP, false)
  assert.ok(far.adm === far.turns[0], 'the car that waited 12 s is admitted')
  assert.ok(near.adm === undefined)
})

test('a car just past the merge point still bounds the next admission', () => {
  const sim = new Traffic(data, 0)
  const zone = sim.mz.find((z) => z.id === 'into-n')!
  const lead = place(sim, 1, 'north2', 0, 0)
  const turn = lead.turns[0]
  // Front 1 m past the merge point, standing.
  lead.d = mergePoint(turn) + 1 - lead.half
  lead.previous = lead.d
  lead.index = lead.segment(lead.d)
  lead.nextGate = lead.turns.indexOf(turn) + 1
  lead.adm = turn
  zone.order.push({ v: lead, turn })
  const fast = place(sim, 2, 'join-n', 50, 15)
  sim.tick(STEP, false)
  const gap = mergePoint(fast.turns[0]) - fast.d - (mergePoint(turn) - lead.d) - fast.half - lead.half
  assert.ok(
    !fast.adm || (fast.mpred?.v === lead && gap > 0),
    'admitted without following the car at the merge point: gap ' + gap,
  )
})

// The limit of "can still stop" for a nearer car is 5 m/s²: a car that needs 4.8 m/s² is stopped for a starving minor car.
test('a nearer major car that can stop at 4.8 m/s² gives way to a starving minor car, one that needs more does not', () => {
  const run = (rate: number) => {
    const sim = new Traffic(data, 0)
    const major = place(sim, 1, 'north2', 100, 10)
    major.d = major.turns[0].line - (100 / rate + 1.05) - major.half
    major.previous = major.d
    major.index = major.segment(major.d)
    major.nextGate = 0
    major.markD = major.d
    const minor = place(sim, 2, 'join-n', 52, 0)
    minor.waiting = STARVE + 1
    sim.tick(STEP, false)
    return { major, minor }
  }
  const can = run(4.8)
  assert.ok(can.minor.adm === can.minor.turns[0] && can.major.adm === undefined)
  const cannot = run(5.3)
  assert.ok(cannot.major.adm === cannot.major.turns[0] && cannot.minor.adm === undefined)
})

// Where two approaches of a merge come within a body width of each other, no car may be without a gate: the gate has to
// stand before the approaches close up. The closest the two centre lines come over the 60 m before a gate is 3.41 m at
// into-ne, where the gate stands at merge_reach's 45 m cap (the design value is 3.6 m). Any change to the taper or to the
// cap that brings the lines nearer than 2.6 m (the widest body) + 0.5 m fails here.
test('merge approaches stay a body width and a half metre apart over the 60 m before their gates', () => {
  const zones: [string, string, string][] = [
    ['into-school', 'bank-school', 'yangju-w'],
    ['ramp-out', 'exit-e', 'exit-w'],
    ['ramp-in', 'exit-n', 'exit-s'],
    ['into-sw', 'sw2', 'join-w'],
    ['into-ne', 'ne2', 'join-e'],
    ['into-n', 'north2', 'join-n'],
    ['into-s', 'south2', 'join-s'],
  ]
  const sim = new Traffic(data, 0)
  const sample = (id: string, from: number, to: number) => {
    const lane = sim.lanes.get(id)!
    const out: [number, number][] = []
    for (let s = Math.max(0, from); s <= Math.min(lane.length, to); s += 0.25) {
      const p = lane.at(s)
      out.push([p[0], p[2]])
    }
    return out
  }
  for (const [zone, a, b] of zones) {
    for (const [own, other] of [
      [a, b],
      [b, a],
    ]) {
      const gate = sim.gates.get(zone + '-' + own)
      assert.ok(gate, zone + '-' + own)
      const near = sample(own, gate.sM - 60, gate.sM)
      const far = sample(other, 0, Infinity)
      let best = Infinity
      for (const p of near)
        for (const q of far) best = Math.min(best, Math.hypot(p[0] - q[0], p[1] - q[1]))
      assert.ok(
        best >= 3.1,
        `${zone}: the ${own} approach comes within ${best.toFixed(2)} m of the ${other} approach in the 60 m before its gate (3.1 m = widest body 2.6 + 0.5; into-ne stands at merge_reach's 45 m cap)`,
      )
    }
  }
})

// ---- Round 5: a standing head of either rank is not starved by the cars of the other approach (the reservation) ----

// A car of kind 1 whose centre is `back` metres before the merge point of the gate on `laneId` in `zone`, at `speed`.
function drive(
  sim: Traffic,
  serial: number,
  laneId: string,
  back: number,
  speed: number,
  zone: string,
) {
  return approach(sim, serial, laneId, 1, speed, { back }, zone)
}

// Seconds from the start until `car` is admitted (Infinity if not within `limit`). `feed` adds cars before each tick.
function admittedAt(sim: Traffic, car: Vehicle, limit: number, feed: (tick: number) => void) {
  for (let tick = 0; tick < limit / STEP; tick++) {
    feed(tick)
    sim.tick(STEP, false)
    if (car.adm) return (tick + 1) * STEP
    if (!car.alive) break
  }
  return Infinity
}

// into-school: bank-school is the major approach (11 m/s), yangju-w the minor one (8.1 m/s), the gate lines 22 m before
// the merge point.
test('N3a: a standing major head is admitted within HOLD_MAJOR + 5 s while the minor stream never stops', () => {
  assert.ok(HOLD_MAJOR < HOLD, 'a major head holds the reservation sooner than the others')
  const sim = new Traffic(data, 0)
  const zone = sim.mz.find((z) => z.id === 'into-school')!
  assert.deepEqual(
    zone.gates.map((g) => g.rank),
    ['major', 'minor'],
  )
  const bank = stand(sim, 1, 'bank-school', 1, 1.0, 'into-school')
  let serial = 100
  // A minor car every 2 s, 70 m before the merge point at 8 m/s; one 55 m before it is already admitted.
  const first = drive(sim, serial++, 'yangju-w', 55, 8, 'into-school')
  first.v.adm = first.turn
  zone.order.push({ v: first.v, turn: first.turn })
  const t = admittedAt(sim, bank.v, 60, (tick) => {
    if (tick % Math.round(2 / STEP) === 0) drive(sim, serial++, 'yangju-w', 70, 8, 'into-school')
  })
  assert.ok(t > HOLD_MAJOR, 'the head stood for ' + t + ' s (the stream is meant to hold it)')
  assert.ok(t <= HOLD_MAJOR + 5, 'the major head was admitted only after ' + t + ' s')
  assert.equal(sim.audit.mergeViolations, 0)
  assert.equal(sim.audit.hardBrakes, 0)
})

test('N3b: two heads that both qualify for the reservation at equal distance do not block each other', () => {
  for (const wait of [
    [HOLD + 4, HOLD + 4],
    [HOLD + 6, HOLD + 3],
    [HOLD + 3, HOLD + 6],
  ]) {
    const sim = new Traffic(data, 0)
    const bank = stand(sim, 1, 'bank-school', 1, 1.0, 'into-school')
    const yangju = stand(sim, 2, 'yangju-w', 1, 1.0, 'into-school')
    bank.v.waiting = wait[0]
    yangju.v.waiting = wait[1]
    const d = (h: typeof bank) => mergePoint(h.turn) - h.v.d
    // The two lines differ by 0.2 mm in the data, and the two routes measure the merge point from 38 m and 1039 m: a shift
    // of one car leaves the distances 1.8e-14 m apart, and the guard (c.D >= holder.D) and the tie-break never see a tie.
    // Round the distance to the coarser grid of the two routes and put both cars there: then mp - d is exact for both.
    const ulp = (x: number) => 2 ** (Math.floor(Math.log2(Math.abs(x))) - 52)
    const grid = Math.max(ulp(mergePoint(bank.turn)), ulp(mergePoint(yangju.turn)))
    const at = Math.round(d(bank) / grid) * grid
    for (const h of [bank, yangju]) {
      h.v.d = mergePoint(h.turn) - at
      h.v.previous = h.v.d
      h.v.markD = h.v.d
      h.v.index = h.v.segment(h.v.d)
    }
    assert.ok(d(bank) === at && d(yangju) === at, 'exactly equal distance to the merge point')
    const both = new Map<Vehicle, number>()
    for (let tick = 0; tick < 30 / STEP; tick++) {
      sim.tick(STEP, false)
      for (const h of [bank, yangju]) if (h.v.adm && !both.has(h.v)) both.set(h.v, sim.time)
    }
    assert.equal(both.size, 2, 'both admitted: ' + wait)
    assert.ok(Math.max(...both.values()) <= 10, 'within 10 s: ' + [...both.values()])
    // The longer wait goes first; at equal waits and equal fronts the smaller id (car-1, the bank-school car).
    const first = wait[1] > wait[0] ? yangju : bank
    assert.ok(both.get(first.v)! < both.get((first === bank ? yangju : bank).v)!, 'order: ' + wait)
    assert.equal(sim.audit.mergeViolations, 0)
    assert.equal(sim.audit.mergeInversions, 0)
  }
})

test('N3c: a minor head that has stood for STARVE seconds is let in within 5 s against a continuous major stream', () => {
  // into-n: north2 is the major approach (15 m/s), join-n the minor one. A major car every 1.6 s, 80 m before the merge
  // point at 10 m/s: each fits behind the car admitted last, and the standing minor head is refused by the gap to that
  // car alone.
  const sim = new Traffic(data, 0)
  const zone = sim.mz.find((z) => z.id === 'into-n')!
  assert.deepEqual(
    zone.gates.map((g) => g.rank),
    ['major', 'minor'],
  )
  const minor = stand(sim, 1, 'join-n', 1, 1.0, 'into-n')
  minor.v.waiting = STARVE + 1
  let serial = 100
  const first = drive(sim, serial++, 'north2', 40, 10, 'into-n')
  first.v.adm = first.turn
  zone.order.push({ v: first.v, turn: first.turn })
  const t = admittedAt(sim, minor.v, 40, (tick) => {
    if (tick % Math.round(1.6 / STEP) === 0) drive(sim, serial++, 'north2', 80, 10, 'into-n')
  })
  assert.ok(t <= 5, 'the minor head was admitted only after ' + t + ' s')
  assert.equal(sim.audit.mergeViolations, 0)
  assert.equal(sim.audit.hardBrakes, 0)
})

test('N3d: the revoke path admits the standing truck though the car it takes back qualifies for the reservation', () => {
  // The car taken back is the bank-school car (major, admitted, standing 2 m before its line for REVOKE + 3 s): back among
  // the heads it is the longest-waiting one that stands near its line, so it would hold the reservation. The standing truck
  // on yangju-w is nearer the merge point by its front (the revoke is for it) but 0.09 m farther by its centre, so a
  // reservation in the revoke path would keep it out (c.D >= holder.D) and undo the revoke.
  const sim = new Traffic(data, 0)
  const zone = sim.mz.find((z) => z.id === 'into-school')!
  const taken = stand(sim, 1, 'bank-school', 1, 2.0, 'into-school')
  taken.v.adm = taken.turn
  zone.order.push({ v: taken.v, turn: taken.turn })
  taken.v.waiting = REVOKE + 3
  const truck = stand(sim, 2, 'yangju-w', 2, 1.2, 'into-school')
  truck.v.waiting = REVOKE + 1
  const d = (h: typeof truck) => mergePoint(h.turn) - h.v.d
  assert.ok(
    taken.v.waiting >= HOLD_MAJOR && truck.v.waiting < HOLD,
    'only the car taken back qualifies to hold',
  )
  assert.ok(d(truck) - truck.v.half < d(taken) - taken.v.half, 'the truck is nearer by its front')
  assert.ok(d(truck) > d(taken), 'and farther by its centre')
  sim.tick(STEP, false)
  assert.ok(taken.v.adm === undefined, 'the bank-school car gave its place back')
  assert.ok(truck.v.adm === truck.turn, 'the standing truck is admitted')
  assert.equal(sim.audit.mergeRevokes, 1)
})
