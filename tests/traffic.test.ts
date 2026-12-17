import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { Traffic, Vehicle } from '../src/sim/traffic'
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
    pedestrians = 0,
    kerb = Infinity,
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
    for (const walk of t.crossings) {
      for (const j of [0, 1]) {
        const person = walk.pose(j, 0)
        if (person.stride > 0) {
          assert.ok(walk.walking && walk.gate.state === 'red')
          pedestrians++
        }
        const i = Math.floor(person.x / 12) * 512 + Math.floor(person.z / 12)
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
  // at each remaining signal and scheduled dwell. Retain the per-vehicle
  // 90 s standstill check through the last tick, even on the longest run.
  const cycles = new Map(data.signals.map((s) => [s.id, s.phases.reduce((d, p) => d + p.seconds, 0)]))
  const deadline = new Map(
    t.active.map((v) => {
      const running = v.itinerary
        .slice(v.index)
        .reduce((d, l, i) => d + (l.length - (i ? 0 : v.s)) / v.freeSpeed(l), 0)
      const turns = v.turns.slice(v.nextGate).reduce((s, p) => s + (cycles.get(p.gate.zone) ?? 30), 0)
      const dwell = v.bus ? (v.bus.service.calls.length - v.bus.index) * 18 : 0
      return [v, running + turns + dwell + 90]
    }),
  )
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
      t.audit.conflicts.length,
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
  for (const phase of signal.phases) {
    t.time += phase.seconds
    if (phase.allow.includes(first.gate.id)) break
  }
  t.time -= 1.18
  t.active.push(car)
  const start = first.line - car.half - 0.84
  car.speed = 0
  car.d = car.previous = start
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
