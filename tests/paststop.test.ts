// Tests for what the merge of dev's pastStop fix (b9126f3) left out, and for the two entry/seam repairs of round 5.
//
// The branch has no pastStop guard: no stop verdict can appear inside the braking distance, because a box hold is set only
// while the car can stop at 3 m/s² and an amber go is taken back only while the car can still stop at 4.6 m/s² after one
// more tick of travel (distance - 0.83 - x·dt >= x²/9.2). The forced dilemma test, E7 and E7b pin that a take-back and a
// hold exist, not these two limits: with the take-back at 5.5 m/s² (9.2 -> 11) or the hold at 4.6 m/s² instead of
// 3 m/s², test:sim would still pass. R5-P1 and R5-P3 fail on each of them.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import type { Network } from '../src/model'
import { STEP } from '../src/sim/path'
import { Traffic, Vehicle } from '../src/sim/traffic'

const data: Network = JSON.parse(readFileSync('public/scene/mobility.json', 'utf8'))

/** A car of kind 1 on sinju-se, `distance` metres from the stop line of its first signal gate at `speed`. */
function approach(distance: number, speed: number) {
  const t = new Traffic(data, 0)
  const car = new Vehicle(1, t.lanes.get('sinju-se')!, 0, 0, 1, () => 0.5)
  const turn = car.turns[0]
  const signal = data.signals.find((s) => s.id === turn.gate.zone)!
  const k = signal.phases.findIndex((p) => p.allow.includes(turn.gate.id))
  car.d = car.previous = turn.line - distance - car.half
  car.speed = speed
  car.index = car.segment(car.d)
  t.active.push(car)
  return { t, car, turn, signal, k }
}

/**
 * Amber with `left` seconds to go, the car `distance` metres before the line at `speed`. Runs until the car enters or
 * stands. Returns the onset decision, the state before the tick that took the go back (if any), and the hardest
 * one-tick deceleration.
 */
function amberRun(distance: number, speed: number, left: number) {
  const { t, car, turn, signal, k } = approach(distance, speed)
  t.signals.force(signal.id, k, 'amber', left)
  let go = false,
    first: { distance: number; x: number } | undefined,
    taken: { distance: number; x: number; n: number } | undefined,
    top = 0
  for (let n = 0; n < 600 && car.nextGate === 0; n++) {
    const x = car.speed,
      dist = turn.line - car.d - car.half,
      before = t.audit.amberRevoke
    if (n === 1) first = { distance: dist, x }
    t.tick(STEP, false)
    if (n === 0) go = car.amberGo
    if (t.audit.amberRevoke > before) taken = { distance: dist, x, n }
    top = Math.max(top, (x - car.speed) / STEP)
    if (car.speed === 0 && n > 0) break
  }
  return { t, car, turn, go, first, taken, top }
}

// Speeds and distances that span the take-back limit: from where 4.6 m/s² is far too little (well inside the dilemma
// zone) to where 3 m/s² is just too little (the onset still chooses a go). 0.05 m steps.
function* sweep() {
  for (const x of [9, 12, 14])
    for (let dist = (x * x) / 12 + 0.5; dist < (x * x) / 6 + 1.0; dist += 0.05) yield { x, dist }
}

test('R5-P1 every amber go that is taken back stops the car before its line within 4.6 m/s², with no clamp, late bar or hard brake', () => {
  let taken = 0,
    kept = 0
  for (const { x, dist } of sweep()) {
    // 0.5 s of amber: the car would never reach the line before red, so every go is a candidate for the take-back.
    const r = amberRun(dist, x, 0.5)
    assert.ok(
      r.go,
      `onset at ${x} m/s, ${dist.toFixed(2)} m chose a stop: the sweep starts past the 3 m/s² limit`,
    )
    assert.deepEqual(r.t.audit.red, [], `${x} m/s, ${dist.toFixed(2)} m: entered on red`)
    if (!r.taken) {
      kept++
      continue
    }
    taken++
    const where = `${x} m/s from ${dist.toFixed(2)} m (taken back ${r.taken.distance.toFixed(2)} m before the line at ${r.taken.x.toFixed(2)} m/s)`
    assert.equal(r.car.nextGate, 0, where + ': went through after the take-back')
    assert.ok(r.car.d + r.car.half < r.turn.line, where + ': front past the line')
    assert.equal(r.t.audit.lateBar, 0, where + ': late bar')
    assert.equal(r.t.audit.clamps, 0, where + ': clamp')
    assert.equal(r.t.audit.hardBrakes, 0, where + ': hard brake')
    assert.equal(r.t.audit.amberStrand, 0, where + ': strand')
    assert.ok(r.top <= 4.6 + 1e-9, where + ': deceleration ' + r.top.toFixed(3))
  }
  // The sweep spans the limit: some goes are taken back, the rest stay (the forced dilemma, counted elsewhere).
  assert.ok(taken >= 30 && kept >= 30, `taken back ${taken}, kept ${kept}`)
})

// E7 (signals.test.ts) puts the car 5 m before the line at 8 m/s: it cannot stop even at 4.6 m/s². Between the 3 m/s²
// and the 4.6 m/s² limits nothing pins the rule: a hold there would brake at up to 4.6 m/s² for a full exit.
test('R5-P3 a car that could stop at 4.6 m/s² but not at 3 m/s² when the exit fills commits and enters instead of holding', () => {
  const long = (signal: Network['signals'][number], k: number) => {
    const p = new Traffic(data, 0).signals.plans.find((q) => q.id === signal.id)!.ph[k]
    return p.gmax + p.Y
  }
  for (const [dist, x] of [
    [13, 10],
    [20, 12],
    [16.5, 10],
  ]) {
    const { t, car, turn, signal, k } = approach(dist, x)
    // Both limits as the sim states them (the bar margin 1.05 m).
    assert.ok(
      dist - 1.05 < (x * x) / 6 && dist - 1.05 >= (x * x) / 9.2,
      `${dist} m at ${x} m/s lies between the limits`,
    )
    const b = new Vehicle(2, t.lanes.get('sinju-se')!, 0, 0, 1, () => 0.5)
    const pin = () => {
      b.d = b.previous = turn.exit + 1 + b.half
      b.speed = 0
      b.index = b.segment(b.d)
      b.nextGate = 1
    }
    pin()
    t.active.push(b, car)
    t.signals.force(signal.id, k, 'green', long(signal, k))
    let held = false,
      top = 0
    for (let n = 0; n < 400 && car.nextGate === 0; n++) {
      const v = car.speed
      t.tick(STEP, false)
      pin()
      held ||= car.hold === turn
      top = Math.max(top, (v - car.speed) / STEP)
    }
    assert.equal(
      held,
      false,
      `${dist} m at ${x} m/s: held for the full exit although 3 m/s² could not stop it`,
    )
    assert.equal(car.nextGate, 1, `${dist} m at ${x} m/s: did not enter`)
    assert.equal(t.audit.boxCommits, 1)
    assert.ok(top < 3, `${dist} m at ${x} m/s: braked at ${top.toFixed(2)} m/s²`)
  }
})

// A signal line that is not green is a standing obstacle at the entry: the 2 m/s² kinematic cap alone let a car appear
// at 5.5 m/s some 9 m before it (beomeo-se, 11.4 m from the entry), and the driver's own model then braked at the 4.6
// clamp. insertSpeed also asks insertCapIIDM for a leader of speed 0 there.
test('R5-E1 a car put on a lane whose first gate is a red signal brakes for it within 4.4 m/s²', () => {
  const t = new Traffic(data, 0)
  const lane = t.lanes.get('beomeo-se')!
  let top = 0,
    cars = 0
  for (let serial = 0; serial < 60; serial++) {
    const car = new Vehicle(serial, lane, serial % 4 === 3 ? 2 : serial % 4, 0, 1, () => 0.5)
    const turn = car.turns[0]
    const signal = data.signals.find((s) => s.id === turn.gate.zone)!
    const k = signal.phases.findIndex((p) => p.kind === 'veh' && !p.allow.includes(turn.gate.id))
    const p = t.signals.plans.find((q) => q.id === signal.id)!.ph[k]
    t.signals.force(signal.id, k, 'green', p.gmax + p.Y)
    assert.equal(turn.gate.state, 'red')
    car.speed = (t as unknown as { insertSpeed(v: Vehicle): number }).insertSpeed(car)
    t.active.length = 0
    t.active.push(car)
    for (let n = 0; n < 800 && car.nextGate === 0; n++) {
      const x = car.speed
      t.tick(STEP, false)
      top = Math.max(top, (x - car.speed) / STEP)
      if (car.speed === 0 && n > 0) break
    }
    assert.equal(car.nextGate, 0, 'serial ' + serial + ' ran the red')
    cars++
  }
  assert.ok(cars === 60 && top <= 4.4, 'worst one-tick deceleration ' + top.toFixed(2))
})

// The next-lane term asks for (x² - vn²) / 2·remain once a car is above the next lane's limit, which is singular as the
// remain goes to 0. A car that was held below that limit by a bend run and is released in the last metres overshot it
// and was clamped (toll-in, seoksan-n). Within about 2 s of the seam a car below the limit may now speed up only so far
// that it reaches the seam at the limit.
test('R5-S1 a car released just below a slower next lane never brakes hard at the seam', () => {
  const pairs: [string, string][] = [
    ['exit-n', 'toll-in'],
    ['exit-s', 'toll-in'],
    ['geumo15-e', 'seoksan-n'],
  ]
  let top = 0
  for (const [a, b] of pairs)
    for (const [remain, gap] of [
      [12, 0.1],
      [6, 0.3],
      [3, 0.05],
      [1, 0.02],
    ]) {
      const t = new Traffic(data, 0)
      const lane = t.lanes.get(a)!
      const car = new Vehicle(1, lane, 0, 0, 1, () => 0.5)
      const vn = car.freeSpeed(t.lanes.get(b)!)
      car.d = car.previous = lane.length - remain - car.half
      car.speed = vn - gap
      car.index = 0
      car.nextGate = car.turns.filter((g) => g.exit < car.d + car.half).length
      t.active.push(car)
      lane.cars.unshift(car)
      for (let n = 0; n < 400 && car.index === 0; n++) {
        const x = car.speed
        t.tick(STEP, false)
        top = Math.max(top, (x - car.speed) / STEP)
      }
    }
  assert.ok(top <= 3, 'worst one-tick deceleration at a seam ' + top.toFixed(2))
})
