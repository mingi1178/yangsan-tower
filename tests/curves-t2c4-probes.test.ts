// Review probes for T2c round 4 (copy into tests/ to run). Each one kills a mutant that test:sim lets live.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { STEP } from '../src/sim/path'
import { Traffic, Vehicle } from '../src/sim/traffic'
import { draw, network, route } from './curves-draw'

const f64 = new Float64Array(1),
  u32 = new Uint32Array(f64.buffer)
const hasher = () => {
  let h = 0x811c9dc5
  return {
    mix(x: number) {
      f64[0] = x
      for (const w of [u32[0], u32[1]])
        for (let s = 0; s < 32; s += 8) h = Math.imul(h ^ ((w >>> s) & 255), 0x01000193) >>> 0
    },
    get value() {
      return h
    },
  }
}

// P1. The quiet window (bendAcc is not asked again for up to 12 m after it returned Infinity) must be a true bound:
// a car that is made to scan on every tick (its window cleared before each tick) drives exactly the same. The cases
// are sporty drivers that accelerate hard from 0 to 12 m/s on a 16.7 to 22 m/s lane towards an R 12 to 20 arc: with
// vmax2 = x² + 60 (C1 loosened) or 2·sqrt(vmax2) halved (C3), the onset of the bend term comes up to 2 ticks late.
test('P1 the quiet window of the bend term is a true bound: a car that scans on every tick drives the same', () => {
  let cases = 0,
    onsets = 0
  const bad: string[] = []
  for (const v0 of [16.7, 20, 22.2])
    for (const R of [12, 15, 20]) {
      const pts = draw({ x: 0, z: 0, phi: 0.2 }, [
        { line: 250 },
        { arc: Math.PI / 2, R },
        { line: 150 },
      ])
      const net = network([route('a', pts, v0)])
      for (const serial of [1, 8, 89])
        for (const f of [0.9, 1.07])
          for (const d0 of [0, 100])
            for (const x0 of [0, 4, 8, 12]) {
              const run = (scanEveryTick: boolean) => {
                const t = new Traffic(net, 0)
                const lane = t.lanes.get('a')!
                const car = new Vehicle(serial, lane, 0, 0, f, () => 0.5)
                car.bendFloor = Math.sqrt(car.drv.aLat / t.kTop) + 0.15
                car.d = car.previous = d0
                car.speed = Math.min(x0, car.freeSpeed(lane))
                car.cmd = 0
                t.active.push(car)
                const h = hasher()
                let on = -1
                for (let k = 0; k < 20 * 120 && car.d < 250 + (R * Math.PI) / 2 + 20; k++) {
                  if (scanEveryTick) car.quiet = 0
                  t.tick(STEP, false)
                  h.mix(car.speed)
                  h.mix(car.cmd)
                  if (on < 0 && car.bendOn) on = k
                }
                return { h: h.value, on }
              }
              const a = run(false),
                b = run(true)
              cases++
              if (b.on >= 0) onsets++
              if (a.h !== b.h)
                bad.push(
                  `v0 ${v0} R ${R} serial ${serial} f ${f} d0 ${d0} x0 ${x0}: on ${a.on} vs ${b.on}`,
                )
            }
    }
  assert.ok(onsets > cases / 2, 'the bend term switches on in most cases: ' + onsets + ' of ' + cases)
  assert.deepEqual(bad, [], 'cases where the window changes the drive')
})

// P2. The skip of the bend term at 6b is exact: a car whose floor is -Infinity (it is asked whenever it does not brake
// at b or harder) drives exactly like one with the floor that spawn() gives it, behind a leader that stops and goes
// inside the sharpest arc of the network (where the floor is the arc's own limit plus the slack).
test('P2 the skip of the bend term changes nothing: stop and go inside the sharpest arc, with and without the floor', () => {
  const pts = draw({ x: 0, z: 0, phi: 0.2 }, [{ line: 100 }, { arc: Math.PI, R: 12 }, { line: 150 }])
  const net = network([route('a', pts, 13.9)])
  // The leader's script: [seconds, speed]. It starts 4 m into the arc.
  const scripts: [number, number][][] = [
    [
      [3, 0],
      [2, 1.5],
      [3, 0],
      [3, 3],
      [2, 0],
      [4, 5],
      [3, 0],
      [20, 6],
    ],
    [
      [1, 0],
      [4, 4.5],
      [1, 0],
      [5, 5.2],
      [2, 2],
      [20, 5.8],
    ],
    [
      [6, 0],
      [3, 6],
      [1, 0],
      [2, 6.4],
      [20, 4],
    ],
  ]
  const bad: string[] = []
  let crawling = 0
  for (const script of scripts)
    for (const serial of [1, 2, 3, 5, 8, 13, 21, 34])
      for (const f of [0.9, 1, 1.07]) {
        const run = (floor: boolean) => {
          const t = new Traffic(net, 0)
          const lane = t.lanes.get('a')!
          const car = new Vehicle(serial, lane, 0, 0, f, () => 0.5)
          const lead = new Vehicle(999, lane, 0, 0, 1, () => 0.5)
          car.bendFloor = floor ? Math.sqrt(car.drv.aLat / t.kTop) + 0.15 : -Infinity
          lead.bendFloor = -Infinity
          car.d = car.previous = 70
          car.speed = 8
          car.cmd = 0
          let ld = 104
          lead.d = lead.previous = ld
          lead.speed = 0
          t.active.push(car, lead)
          const h = hasher()
          let slow = 0
          for (const [sec, u] of script)
            for (let k = 0; k < sec / STEP; k++) {
              t.tick(STEP, false)
              ld += u * STEP
              lead.previous = ld - u * STEP
              lead.d = ld
              lead.speed = u
              lead.cmd = 0
              h.mix(car.speed)
              h.mix(car.cmd)
              const floorV = Math.sqrt(car.drv.aLat / t.kTop) + 0.15
              if (car.speed > 0 && car.speed < floorV && car.cmd > 0) slow++
            }
          return { h: h.value, slow }
        }
        const a = run(true),
          b = run(false)
        crawling += a.slow
        if (a.h !== b.h) bad.push(`script ${scripts.indexOf(script)} serial ${serial} f ${f}`)
      }
  assert.ok(crawling > 1000, 'ticks accelerating below the floor: ' + crawling)
  assert.deepEqual(bad, [], 'cases where the floor changes the drive')
})

// P3. A bend term that is on lets go on the first tick another term brakes harder than b (it never lifts the
// acceleration above another term, and it comes back from the command it then finds). Kills dropping `v.bendOn ||`
// from the 6b condition, which leaves the term on and its command stale through the hard brake.
test('P3 the bend term lets go on the first tick a stopped car ahead makes the car brake harder than b', () => {
  const pts = draw({ x: 0, z: 0, phi: 0.2 }, [{ line: 200 }, { arc: Math.PI, R: 30 }, { line: 100 }])
  const t = new Traffic(network([route('a', pts, 15)]), 0)
  const lane = t.lanes.get('a')!
  const car = new Vehicle(1, lane, 0, 0, 1, () => 0.5)
  car.bendFloor = Math.sqrt(car.drv.aLat / t.kTop) + 0.15
  car.speed = 15
  car.d = car.previous = 120
  t.active.push(car)
  for (let k = 0; k < 400 && !car.bendOn; k++) t.tick(STEP, false)
  assert.ok(car.bendOn, 'the bend term is on before the arc')
  // A stopped car appears 14 m ahead.
  const lead = new Vehicle(2, lane, 0, 0, 1, () => 0.5)
  lead.bendFloor = -Infinity
  lead.d = lead.previous = car.d + 14
  lead.speed = 0
  t.active.push(lead)
  t.tick(STEP, false)
  assert.ok(car.cmd <= -car.drv.b, 'the leader brakes the car at b or harder: ' + car.cmd.toFixed(2))
  assert.equal(car.bendOn, false, 'the bend term let go')
})

// P4. The counter counts scans, not calls: a car on a calm lane (no run on it or within the look-ahead after it) is
// turned away before the scan. Kills moving `this.bendScans++` above the calm return (or to the call in advance).
test('P4 a car on a calm lane makes no bend scan (the counter counts scans, not calls)', () => {
  const calm = draw({ x: 0, z: 0, phi: 0 }, [{ line: 400 }])
  const bent = draw({ x: 0, z: 500, phi: 0 }, [{ line: 300 }, { arc: Math.PI, R: 40 }, { line: 100 }])
  const t = new Traffic(network([route('calm', calm, 15), route('bent', bent, 15)]), 0)
  const car = new Vehicle(1, t.lanes.get('calm')!, 0, 0, 1, () => 0.5)
  car.bendFloor = Math.sqrt(car.drv.aLat / t.kTop) + 0.15
  car.speed = 15
  t.active.push(car)
  const before = t.bendScans
  for (let k = 0; k < 200; k++) t.tick(STEP, false)
  assert.ok(t.lanes.get('calm')!.calm && car.d > 100, 'the car drives on the calm lane')
  assert.equal(t.bendScans - before, 0, 'scans on a calm lane')
})

// P5. T8a with a car that drives in: a car that has scanned on its way (its cursor is set) and then stands behind a
// stopped leader inside a binding run makes no scan while it stands. Kills inverting `v.bendAt < 0` (T8a's car never
// scans at all under that mutant, so T8a cannot see it).
test('P5 a car that drives in and stops behind a stopped leader inside a binding run makes no scan while it stands', () => {
  const pts = draw({ x: 0, z: 0, phi: 0.2 }, [{ line: 100 }, { arc: Math.PI, R: 30 }, { line: 100 }])
  const t = new Traffic(network([route('a', pts, 15)]), 0)
  const lane = t.lanes.get('a')!
  const mid = 100 + 30 * (Math.PI / 2)
  const car = new Vehicle(1, lane, 0, 0, 1, () => 0.5)
  const lead = new Vehicle(2, lane, 0, 0, 1, () => 0.5)
  car.bendFloor = Math.sqrt(car.drv.aLat / t.kTop) + 0.15
  lead.bendFloor = Math.sqrt(lead.drv.aLat / t.kTop) + 0.15
  car.d = car.previous = mid - 40
  car.speed = 7
  lead.d = lead.previous = mid + 8
  lead.speed = 0
  t.active.push(car, lead)
  const hold = () => {
    lead.d = lead.previous = mid + 8
    lead.speed = 0
    lead.cmd = 0
  }
  let moving = 0
  for (let k = 0; k < 20 * 30 && !(car.speed === 0 && car.cmd <= 0); k++) {
    const before = t.bendScans
    t.tick(STEP, false)
    hold()
    moving += t.bendScans - before
  }
  assert.ok(moving > 0 && car.speed === 0, 'the car scanned on its way in (' + moving + ') and stopped')
  const first = t.bendScans
  for (let k = 0; k < 200; k++) {
    t.tick(STEP, false)
    hold()
  }
  assert.ok(car.speed < 0.01, 'the car stands')
  assert.equal(t.bendScans - first, 0, 'scans while standing')
})

// P6. The cursor over the runs starts on the first tick even when the car is below its floor (the `v.bendAt < 0`
// clause of 6b): a car that crawls behind a slow leader, below its floor, through the sharpest arc onto the next lane
// and speeds up there with a second arc close ahead drives exactly as a car that is asked on every tick. Without the
// clause its cursor starts on the second lane, the first arc is never passed, and the chain hold across the gap is lost.
test('P6 the cursor starts on the first tick: a car that crawls through an arc below its floor drives as one asked every tick', () => {
  const bad: string[] = []
  let below = 0
  for (const tail of [15, 20])
    for (const bArc of [12, 16])
      for (const serial of [1, 2, 3]) {
        const a = draw({ x: 0, z: 0, phi: 0 }, [
          { line: 60 },
          { arc: Math.PI / 2, R: 12 },
          { line: tail },
        ])
        const end = a[a.length - 1]
        const b = draw({ x: end[0], z: end[2], phi: Math.PI / 2 }, [
          { line: bArc },
          { arc: -Math.PI / 2, R: 30 },
          { line: 150 },
        ])
        const net = network([route('a', a, 8, ['b']), route('b', b, 13.9)])
        const run = (floor: boolean) => {
          const t = new Traffic(net, 0)
          const la = t.lanes.get('a')!
          const car = new Vehicle(serial, la, 0, 0, 1, () => 0.5)
          const lead = new Vehicle(99, la, 0, 0, 1, () => 0.5)
          car.bendFloor = floor ? Math.sqrt(car.drv.aLat / t.kTop) + 0.15 : -Infinity
          lead.bendFloor = -Infinity
          car.d = car.previous = 20
          car.speed = 3
          car.cmd = 0
          let ld = 31,
            u = 3,
            topA = 0
          lead.d = lead.previous = ld
          lead.speed = u
          t.active.push(car, lead)
          const h = hasher()
          for (let k = 0; k < 20 * 40 && car.d < la.length + 60; k++) {
            t.tick(STEP, false)
            // The leader crawls at 3 m/s until the car is on the second lane, then pulls away.
            if (car.d > la.length + 0.5) u = Math.min(12, u + 2.5 * STEP)
            ld += u * STEP
            lead.previous = ld - u * STEP
            lead.d = ld
            lead.speed = u
            lead.cmd = 0
            h.mix(car.speed)
            h.mix(car.cmd)
            if (car.index === 0) topA = Math.max(topA, car.speed)
          }
          return { h: h.value, belowFloor: topA < Math.sqrt(car.drv.aLat / t.kTop) }
        }
        const real = run(true),
          every = run(false)
        if (real.belowFloor) below++
        if (real.h !== every.h) bad.push(`tail ${tail} bArc ${bArc} serial ${serial}`)
      }
  assert.equal(below, 12, 'the car stays below its floor on the first lane in every case')
  assert.deepEqual(bad, [], 'cases where the floor changes the drive')
})

// P2b. The same for a car a little above its floor, braking for a slower leader just before the sharpest run: the
// run's braking need can be stronger than the leader's, so the bend term must be asked (room < 0). Kills dropping
// `room < 0 ||` from the 6b condition (that skips a car above its floor that brakes at 2·|room| or more).
test('P2b the skip of the bend term changes nothing for a car just above its floor, braking for a leader before the sharpest run', () => {
  const pts = draw({ x: 0, z: 0, phi: 0.2 }, [{ line: 100 }, { arc: Math.PI, R: 12 }, { line: 150 }])
  const net = network([route('a', pts, 13.9)])
  const lane0 = new Traffic(net, 0).lanes.get('a')!
  let sharp = NaN
  for (let j = 0; j < lane0.runs.length; j += 3)
    if (lane0.runs[j + 2] === lane0.kMax) {
      sharp = lane0.runs[j]
      break
    }
  const bad: string[] = []
  let won = 0
  for (const serial of [1, 2, 3, 4, 5, 6])
    for (const over of [0.3, 0.4, 0.5, 0.6, 0.7, 0.8])
      for (const before of [0.5, 1, 2])
        for (const gap of [9, 12])
          for (const u of [0.5, 2]) {
            const run = (floor: boolean) => {
              const t = new Traffic(net, 0)
              const lane = t.lanes.get('a')!
              const car = new Vehicle(serial, lane, 0, 0, 1, () => 0.5)
              const lead = new Vehicle(999, lane, 0, 0, 1, () => 0.5)
              const f = Math.sqrt(car.drv.aLat / t.kTop) + 0.15
              car.bendFloor = floor ? f : -Infinity
              lead.bendFloor = -Infinity
              car.d = car.previous = sharp - before
              car.speed = f + over
              car.cmd = -0.5
              let ld = car.d + gap + 4.5
              lead.d = lead.previous = ld
              lead.speed = u
              t.active.push(car, lead)
              const h = hasher()
              let bend = 0
              for (let k = 0; k < 20 * 4; k++) {
                t.tick(STEP, false)
                ld += u * STEP
                lead.previous = ld - u * STEP
                lead.d = ld
                lead.speed = u
                lead.cmd = 0
                h.mix(car.speed)
                h.mix(car.cmd)
                if (car.prevWhy === 5) bend++
              }
              return { h: h.value, bend }
            }
            const a = run(true),
              b = run(false)
            won += b.bend
            if (a.h !== b.h)
              bad.push(`serial ${serial} over ${over} before ${before} gap ${gap} u ${u}`)
          }
  assert.ok(won > 0, 'the bend term sets the acceleration on some ticks')
  assert.deepEqual(bad, [], 'cases where the floor changes the drive')
})

// P7. The premise of the skip, as T8d is C1's: every car that spawn() makes has the floor of the sharpest run of the
// whole network (its lowest possible limit) plus the slack. A higher floor makes the skip inexact (kTop from one lane,
// a lower kTop, twice the slack); a lower or missing one only wastes scans. kTop is recomputed here from the runs.
test('P7 every spawned car has the floor sqrt(aLat / kTop) + 0.15 of the sharpest run of the whole network', () => {
  const data = JSON.parse(readFileSync('public/scene/mobility.json', 'utf8'))
  const t = new Traffic(data, 0, 42)
  let k = 0
  for (const lane of t.lanes.values())
    for (let j = 2; j < lane.runs.length; j += 3) k = Math.max(k, lane.runs[j])
  assert.ok(k > 0.05, 'the sharpest run: R ' + (1 / k).toFixed(1))
  let n = 0
  const bad: string[] = []
  for (let tick = 0; tick < 20 * 120; tick++) t.tick(STEP, true)
  for (const v of t.active) {
    n++
    const want = Math.sqrt(v.drv.aLat / k) + 0.15
    if (v.bendFloor !== want && bad.length < 5)
      bad.push(`${v.id} on ${v.lane.id}: ${v.bendFloor} (want ${want})`)
  }
  assert.ok(n > 100, 'cars on the road after 2 min: ' + n)
  assert.deepEqual(bad, [])
})

// P8. The whole skip against a car that is asked on every tick: on a lane with a single arc, clearing the cursor
// (bendAt = -1) before each tick makes 6b ask the bend term whatever the other clauses say, and restarting the cursor
// there is harmless (every run it walks again touches the last, so bendV and bendEnd come out the same). The cases
// brake for a slower leader before the sharpest run, so the acceleration at 6b is often just above -b while the
// jerk limit still holds the command lower. Kills a loosened `acc > -d.b` (for example `acc > -d.b + 0.3`).
test('P8 the skip of the bend term changes nothing against a car that is asked on every tick', () => {
  const pts = draw({ x: 0, z: 0, phi: 0.2 }, [{ line: 100 }, { arc: Math.PI, R: 12 }, { line: 150 }])
  const net = network([route('a', pts, 13.9)])
  const lane0 = new Traffic(net, 0).lanes.get('a')!
  let sharp = NaN
  for (let j = 0; j < lane0.runs.length; j += 3)
    if (lane0.runs[j + 2] === lane0.kMax) {
      sharp = lane0.runs[j]
      break
    }
  const bad: string[] = []
  for (const serial of [1, 2, 3])
    for (const x0 of [8, 10, 12])
      for (const before of [5, 8, 11])
        for (const gap of [8, 12, 16, 20])
          for (const u of [2, 5]) {
            const run = (always: boolean) => {
              const t = new Traffic(net, 0)
              const lane = t.lanes.get('a')!
              const car = new Vehicle(serial, lane, 0, 0, 1, () => 0.5)
              const lead = new Vehicle(999, lane, 0, 0, 1, () => 0.5)
              car.bendFloor = Math.sqrt(car.drv.aLat / t.kTop) + 0.15
              lead.bendFloor = -Infinity
              car.d = car.previous = sharp - before
              car.speed = x0
              car.cmd = -0.5
              let ld = car.d + gap + 4.5
              lead.d = lead.previous = ld
              lead.speed = u
              t.active.push(car, lead)
              const h = hasher()
              for (let k = 0; k < 20 * 8; k++) {
                if (always) car.bendAt = -1
                t.tick(STEP, false)
                ld += u * STEP
                lead.previous = ld - u * STEP
                lead.d = ld
                lead.speed = u
                lead.cmd = 0
                h.mix(car.speed)
                h.mix(car.cmd)
              }
              return h.value
            }
            if (run(false) !== run(true))
              bad.push(`serial ${serial} x0 ${x0} before ${before} gap ${gap} u ${u}`)
          }
  assert.deepEqual(bad, [], 'cases where the skip changes the drive')
})
