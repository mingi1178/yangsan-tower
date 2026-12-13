import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { Traffic, type Vehicle } from '../src/sim/traffic'
import { STEP } from '../src/sim/path'
import type { Network } from '../src/model'
const data: Network = JSON.parse(readFileSync('public/scene/mobility.json', 'utf8'))

function body(v: Vehicle) {
  const [x, y, z] = v.at(v.d),
    [tx, , tz] = v.direction(v.d)
  return { x, y, z, tx, tz, r: v.half, w: v.model.width / 2, h: v.model.height, car: v }
}
type Car = ReturnType<typeof body>
// Four separating axes on the actual rotated vehicle rectangles; elevations
// are compared first to avoid labelling a viaduct as an intersection.
function apart(a: Car, b: Car) {
  const dx = b.x - a.x,
    dz = b.z - a.z
  const dot = Math.abs(a.tx * b.tx + a.tz * b.tz),
    sin = Math.abs(a.tx * b.tz - a.tz * b.tx)
  return (
    Math.abs(dx * a.tx + dz * a.tz) > a.r + dot * b.r + sin * b.w ||
    Math.abs(dz * a.tx - dx * a.tz) > a.w + dot * b.w + sin * b.r
  )
}
test('seed 42 · 600 seconds of signals, merges, lanes and body clearance at 20 Hz', () => {
  const t = new Traffic(data)
  const ledger = new Set<string>(),
    crash = new Map<string, string>(),
    off = new Set<string>()
  const heavyBraking: Record<string, number> = {}
  let peak = 0,
    checks = 0,
    frame = 0
  const previous = new Map<Vehicle, number>()
  for (let tick = 0; tick < 12000; tick++) {
    t.tick(STEP)
    const grid = new Map<number, Car[]>()
    peak = Math.max(t.active.length, peak)
    for (const v of t.active) {
      const l = v.lane
      const decel = ((previous.get(v) ?? v.speed) - v.speed) / STEP
      previous.set(v, v.speed)
      if (decel > 8) heavyBraking[l.id] = (heavyBraking[l.id] || 0) + 1
      if (v.s < -0.001 || v.s > l.length + 0.001 || !Number.isFinite(v.d) || v.previous > v.d)
        off.add(v.id + '@' + l.id)
      if (v.held && !v.held.gate.occupants.has(v)) ledger.add(v.id)
      const a = body(v)
      const i = Math.floor(a.x / 12) * 512 + Math.floor(a.z / 12)
      for (let x = -512; x <= 512; x += 512)
        for (let z = -1; z <= 1; z++) {
          const cell = grid.get(i + x + z)
          if (!cell) continue
          for (const b of cell) {
            if (a.y > b.y + b.h || b.y > a.y + a.h) continue
            checks++
            if (apart(a, b) || apart(b, a)) continue
            const k = l.id + ' ' + b.car.lane.id
            if (!crash.has(k))
              crash.set(
                k,
                [
                  v.id,
                  b.car.id,
                  tick,
                  a.x.toFixed(1),
                  a.z.toFixed(1),
                  v.s.toFixed(1),
                  b.car.s.toFixed(1),
                ].join(' '),
              )
          }
        }
      const list = grid.get(i)
      if (list) list.push(a)
      else grid.set(i, [a])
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
  // The longest route is 3.72 km and now includes a 30 km/h school
  // stretch with three new lights. Measure the drain instead of assuming
  // all vehicles have gone after the old 450 s allowance.
  let drain = 0
  while (drain < 600 / STEP && t.active.length) {
    t.tick(STEP, false)
    drain++
  }
  for (const g of t.gates.values()) if (g.occupants.size) ledger.add(g.id)
  const report = {
    seed: 42,
    seconds: 600,
    stepSeconds: STEP,
    frames: frame,
    peak,
    bodyChecks: checks,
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
  assert.equal(crash.size, 0)
  assert.equal(snapshot.hardBrakes, 0)
  assert.equal(t.active.length, 0)
  assert.equal(
    off.size +
      ledger.size +
      snapshot.red.length +
      snapshot.conflicts.length +
      snapshot.lost.length +
      snapshot.longWait.length,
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
