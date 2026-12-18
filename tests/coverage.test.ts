import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Traffic, Vehicle, vehicles, type Gate, type Lane } from '../src/sim/traffic'
import { bodyGap, coverage, FORK_MIN, poser, type Pose } from '../src/sim/coverage'
import { STEP } from '../src/sim/path'
import type { Network } from '../src/model'
import { loadFactor } from './load'
import { apart, body } from './realism'

const data: Network = JSON.parse(readFileSync('public/scene/mobility.json', 'utf8'))
const BUS = vehicles.length - 1

// A fresh clone has no cached coverage: the timing and the numbers come from one real run.
const fresh = () => {
  const net: Network = structuredClone(data)
  const sim = new Traffic(net, 0)
  const original = new Map(
    net.junctions.flatMap((j) => j.movements.map((m) => [m.id, m.clearM] as const)),
  )
  return { net, sim, cover: coverage(net, sim.lanes, sim.gates), original }
}

test('coverage: every overlap is closed, nothing shrinks, every window is in range, and it runs in time', () => {
  const before = loadFactor()
  const started = performance.now()
  const { net, sim, cover, original } = fresh()
  const { stats } = cover
  console.log(
    'coverage',
    JSON.stringify({ ms: stats.ms, samples: stats.samples, checks: stats.checks, first: stats.first }),
    '\n  extended',
    stats.extended,
    '\n  forks',
    stats.forks,
    '\n  pinches',
    stats.pinches,
  )
  assert.equal(stats.second.unresolved, 0, 'overlaps still open after the extensions')
  assert.ok(
    stats.first.unresolved > 0,
    'the first pass found nothing to extend: the test measures nothing',
  )
  // The budgets are for an idle machine; they stretch by how much slower a fixed yardstick runs now
  // (tests/load.ts), so another job on the cores does not fail them. A slower coverage() still does.
  const k = Math.max(before, loadFactor())
  assert.ok(stats.ms <= 1500 * k, `coverage took ${stats.ms} ms (machine load factor ${k.toFixed(2)})`)
  // The Traffic constructor ran it too, so the whole start-up is not much slower than that.
  assert.ok(performance.now() - started < 4000 * k, 'start-up with coverage took too long')
  for (const [id, c] of cover.clear) {
    const was = original.get(id)!
    assert.ok(c > was, `${id} clear distance ${c} did not grow from ${was}`)
    assert.ok(c - was <= 40, `${id} clear distance grew by ${c - was} m`)
    // The gate in the running Traffic carries it.
    assert.equal(sim.gates.get(id)!.clearM, c)
  }
  for (const g of sim.gates.values()) assert.ok(g.clearM >= original.get(g.id)!, g.id + ' shrank')
  assert.ok(cover.clear.size >= 1)
  for (const [id, w] of cover.forkW) {
    assert.ok(w >= FORK_MIN && w <= 40, `fork ${id} window ${w}`)
    assert.ok(sim.lanes.get(id)!.next.length > 1, id + ' is not a fork')
    assert.equal(sim.lanes.get(id)!.forkW, w)
  }
  assert.ok(stats.forks.length >= 5, 'forks longer than 16 m: ' + stats.forks.length)
  assert.equal(cover.pinches.length, sim.pinches.length)
  for (const P of cover.pinches) {
    assert.ok(
      P.K.some((x) => x),
      'pinch without a vehicle pair: ' + P.lanes,
    )
    for (const [a, b] of P.c) assert.ok(b - a <= 30 && b > a, `pinch ${P.lanes} window ${a}..${b}`)
  }
  // Every gate window and lane still belongs to the network that was measured.
  assert.ok(net.paths.length > 0)
})

test("coverage on today's data: one pinch, two buses on the opposing yangju lanes; the sap-ne passage grows", () => {
  const { cover, sim } = fresh()
  assert.deepEqual(
    cover.pinches.map((P) => P.lanes.join('|')),
    ['yangju-e|yangju-w'],
  )
  const [P] = cover.pinches
  // Only bus against bus.
  assert.deepEqual(
    [...P.K].map((x, i) => (x ? i : -1)).filter((i) => i >= 0),
    [BUS * 4 + BUS],
  )
  assert.ok(P.c[0][0] >= 17 && P.c[0][1] <= 28, 'window on yangju-e ' + P.c[0])
  assert.ok(P.c[1][0] >= 1011 && P.c[1][1] <= 1022, 'window on yangju-w ' + P.c[1])
  // A bus that can pass there has a pass for it, a car has none.
  const service = data.buses!.find((s) => s.path.includes('yangju-w'))!
  const bus = new Vehicle(1, sim.lanes.get(service.path[0])!, BUS, 0, 1, () => 0.5, service)
  assert.equal(bus.pins.length, 1)
  assert.equal(bus.pins[0].side, 1)
  const lane = sim.lanes.get('yangju-in')!
  const car = new Vehicle(2, lane, 0, 0, 1, () => 0.5)
  assert.equal(car.pins.length, 0)
  // The walk of sap-ne into yangju-w: the body of a car on sap-yangju touches the next lane's after the window.
  assert.ok(
    (cover.clear.get('yangju-sap-sap-ne') ?? 0) >
      data.junctions.flatMap((j) => j.movements).find((m) => m.id === 'yangju-sap-sap-ne')!.clearM,
  )
})

test('coverage is cached per network: the data is shared, the claims are not', () => {
  const net: Network = structuredClone(data)
  const a = new Traffic(net, 0),
    b = new Traffic(net, 0)
  assert.equal(coverage(net, a.lanes, a.gates), coverage(net, b.lanes, b.gates))
  assert.equal(a.pinches.length, b.pinches.length)
  assert.notEqual(a.pinches[0], b.pinches[0])
  assert.notEqual(a.pinches[0].claims[0], b.pinches[0].claims[0])
  for (const [id, g] of a.gates) assert.equal(g.clearM, b.gates.get(id)!.clearM)
})

test('coverage has nothing to say about a bus only pinch without buses; a smaller clear distance grows to the same need', () => {
  const none: Network = structuredClone(data)
  none.buses = []
  const sim = new Traffic(none, 0)
  assert.equal(sim.pinches.length, 0)
  const small: Network = structuredClone(data)
  const move = small.junctions.flatMap((j) => j.movements).find((m) => m.id === 'yangju-sap-sap-ne')!
  const want = fresh().cover.clear.get('yangju-sap-sap-ne')!
  move.clearM = 2
  const t = new Traffic(small, 0)
  assert.ok(
    Math.abs(t.gates.get('yangju-sap-sap-ne')!.clearM - want) < 1e-9,
    'need does not depend on the start',
  )
})

test("the pose and the gap are the simulation's own: the same as a Vehicle on the service path, and the plain geometry", () => {
  const sim = new Traffic(data, 0)
  for (const svc of data.buses!.slice(0, 6)) {
    const real = new Vehicle(0, sim.lanes.get(svc.path[0])!, BUS, 0, 1, () => 0.5, svc)
    const mine = poser(real.itinerary, BUS, svc.calls)
    for (let d = 0; d < real.total; d += 7.3) {
      const a = real.at(d),
        b = mine.at(d),
        u = real.direction(d),
        w = mine.direction(d)
      assert.ok(
        Math.hypot(a[0] - b[0], a[2] - b[2]) < 1e-9 && Math.hypot(u[0] - w[0], u[2] - w[2]) < 1e-9,
      )
    }
  }
  // Two bodies on one axis: gap = distance - half lengths. Side by side: distance - half widths. Turned by 90 degrees.
  const m = vehicles[0]
  const p = (x: number, z: number, ux: number, uz: number) => ({ x, z, ux, uz })
  assert.ok(Math.abs(bodyGap(p(0, 0, 1, 0), m, p(10, 0, 1, 0), m) - (10 - m.length)) < 1e-9)
  assert.ok(Math.abs(bodyGap(p(0, 0, 1, 0), m, p(0, 5, 1, 0), m) - (5 - m.width)) < 1e-9)
  assert.ok(
    Math.abs(bodyGap(p(0, 0, 1, 0), m, p(10, 0, 0, 1), m) - (10 - m.length / 2 - m.width / 2)) < 1e-9,
  )
  assert.ok(bodyGap(p(0, 0, 1, 0), m, p(1, 0.5, 0.6, 0.8), m) < 0)
})

// The other car's centre on a branch at which it still touches a bus that follows the other branch (the falsewait
// method: zero gap, 0.5 m grid, the bus on the whole chain), measured against the window with the bus half length:
// the follower looks at cars whose rear is inside the window.
test('every fork window covers the body-based bus to bus distance of the fork', () => {
  const sim = new Traffic(data, 0)
  const m = vehicles[BUS]
  let worst = Infinity,
    checked = 0
  for (const f of sim.lanes.values()) {
    if (f.next.length < 2) continue
    const W = f.forkW ?? FORK_MIN
    for (const bi of f.next)
      for (const bj of f.next) {
        if (bi === bj) continue
        const lanesOf = (b: typeof bi) => [f, b, ...(b.next[0] ? [b.next[0]] : [])]
        const F = poser(lanesOf(bi), BUS),
          O = poser(lanesOf(bj), BUS)
        let R = -Infinity
        for (let s2 = 0; s2 <= Math.min(bj.length, 120); s2 += 0.5) {
          const [ox, , oz] = O.at(f.length + s2),
            [oux, , ouz] = O.direction(f.length + s2)
          const other = { x: ox, z: oz, ux: oux, uz: ouz }
          for (let d = f.length - 60; d <= f.length + Math.min(bi.length, 120); d += 0.5) {
            const [fx, , fz] = F.at(d)
            if (Math.hypot(fx - ox, fz - oz) > 20) continue
            const [fux, , fuz] = F.direction(d)
            if (bodyGap({ x: fx, z: fz, ux: fux, uz: fuz }, m, other, m) < 0) {
              R = s2
              break
            }
          }
        }
        checked++
        if (R > -Infinity) worst = Math.min(worst, W + m.length / 2 - R)
        assert.ok(
          W + m.length / 2 >= R - 1e-9,
          `${f.id} -> ${bi.id} / ${bj.id}: window ${W} + half bus under ${R}`,
        )
      }
  }
  assert.ok(checked >= 30, 'forks checked ' + checked)
  console.log(
    'smallest slack of a fork window over the body-based bus to bus distance: ' +
      worst.toFixed(1) +
      ' m',
  )
})

// Two buses from the two sides of the pinch, timed so that without claims their bodies touch.
function bend(options: { claims: boolean; service: [number, number]; lead?: number }) {
  const sim = new Traffic(data, 0)
  const sides = ['yangju-w', 'yangju-e'].map((id, k) => {
    const services = data.buses!.filter((b) => b.path.includes(id))
    const service = services[options.service[k] % services.length]
    const bus = new Vehicle(k + 1, sim.lanes.get(service.path[0])!, BUS, 0, 1, () => 0.5, service)
    const i = service.path.indexOf(id)
    // Where the known touch is: yangju-e at 24.3 m, yangju-w at 1014.8 m. Start `lead` metres before it, at 8 m/s.
    const at = id === 'yangju-e' ? 24.3 : 1014.8
    bus.d = bus.starts[i] + at - (options.lead ?? 40)
    bus.speed = 8
    bus.previous = bus.d
    bus.index = bus.segment(bus.d)
    bus.nextGate = bus.turns.filter((t) => t.line < bus.d).length
    bus.pinIndex = bus.pins.filter((p) => p.exitC < bus.d).length
    // Every stop on the way is behind it.
    bus.bus!.index = service.calls.length
    bus.markD = bus.d
    bus.markT = sim.time
    sim.active.push(bus)
    if (!options.claims) bus.pins = []
    return bus
  })
  return { sim, sides }
}

function run(options: Parameters<typeof bend>[0]) {
  const { sim, sides } = bend(options)
  let touched = 0
  const done = [0, 0]
  for (let tick = 0; tick < 30 / STEP; tick++) {
    sim.tick(STEP, false)
    if (sides.every((b) => sim.active.includes(b))) {
      const [a, b] = sides.map(body)
      if (!(apart(a, b) || apart(b, a))) touched++
    }
    // Through: the pass is behind the bus (its claim is given back).
    sides.forEach((b, k) => {
      if (!done[k] && b.pinIndex >= 1) done[k] = (tick + 1) * STEP
    })
  }
  return { sim, sides, touched, done }
}

test('two buses that meet at the pinch: one waits, they never touch, both pass within 30 s', () => {
  let touchedWithout = 0
  const services = (id: string) => data.buses!.filter((b) => b.path.includes(id)).length
  for (let w = 0; w < services('yangju-w'); w++)
    for (let e = 0; e < services('yangju-e'); e++)
      for (const lead of [30, 40, 55]) {
        const before = run({ claims: false, service: [w, e], lead })
        touchedWithout += before.touched
        const r = run({ claims: true, service: [w, e], lead })
        const label = `w${w} e${e} lead ${lead}`
        assert.equal(r.touched, 0, label + ' bodies touched')
        assert.equal(r.sim.audit.latePinch, 0, label)
        assert.equal(r.sim.audit.pinchForced, 0, label)
        assert.equal(r.sim.audit.hardBrakes, 0, label)
        assert.ok(
          r.done.every((t) => t > 0),
          label + ' not through: ' + r.done,
        )
        for (const P of r.sim.pinches)
          for (const side of P.claims) assert.equal(side.size, 0, label + ' claim left')
        if (lead === 40) assert.ok(r.sim.audit.pinchRefusals >= 1, label + ' no refusal')
      }
  // The set-up is real: without the claims the same meeting touches.
  assert.ok(touchedWithout > 0, 'no touch without claims: the set-up does not meet at the pinch')
})

test('a bus refused at the pinch brakes for the bar and goes on once the other bus has left', () => {
  const { sim, sides } = bend({ claims: true, service: [0, 0], lead: 24 })
  let refused = -1,
    through = -1
  for (let tick = 0; tick < 40 / STEP; tick++) {
    sim.tick(STEP, false)
    const waiting = sides.findIndex((b) => b.pwait > 0)
    if (waiting >= 0 && refused < 0) {
      refused = tick
      // sides[0] drives on yangju-w (side 1 of the pinch), sides[1] on yangju-e (side 0). The other bus holds its claim.
      const P = sim.pinches[0]
      const own = waiting === 0 ? 1 : 0
      assert.equal(P.claims[1 - own].size, 1)
      assert.equal(P.claims[own].size, 0)
    }
    if (refused >= 0 && through < 0 && sides.every((b) => b.pinIndex >= 1)) through = tick
  }
  assert.ok(refused >= 0, 'no bus was refused')
  assert.ok(through > refused, 'the waiting bus did not go on')
  assert.ok(sim.audit.pinchWaitMax > 0 && sim.audit.pinchWaitMax < 20, 'wait ' + sim.audit.pinchWaitMax)
})

test('a car after a fork watches a stopped car on the other branch for the fork window, not for 16 m only', () => {
  const accel = (window: number | undefined) => {
    const sim = new Traffic(data, 0)
    const fork = sim.lanes.get('rivera')!
    assert.ok(fork.next.length > 1 && (fork.forkW ?? 0) > FORK_MIN)
    fork.forkW = window
    // First branch for the follower (random 0), the last for the other car (random 0.99).
    const follower = new Vehicle(1, fork, 0, 0, 1, () => 0)
    const other = new Vehicle(2, fork, 0, 0, 1, () => 0.99)
    assert.notEqual(follower.itinerary[1], other.itinerary[1])
    // The other car's rear is 18 m past the fork: inside a 20 m window, outside 16 m. It stands; the follower comes on at 8 m/s.
    other.d = fork.length + 18 + other.half
    other.speed = 0
    follower.d = fork.length + 2
    follower.speed = 8
    for (const v of [follower, other]) {
      v.previous = v.d
      v.index = v.segment(v.d)
      v.nextGate = v.turns.filter((t) => t.line < v.d).length
      v.markD = v.d
      v.markT = sim.time
      sim.active.push(v)
    }
    sim.tick(STEP, false)
    return follower.cmd
  }
  const wide = accel(undefined) // the default 16 m
  const narrow = accel(20)
  assert.ok(wide >= 0, 'free road with a 16 m window: ' + wide)
  assert.ok(narrow < -1, 'braking for the car on the other branch with a 20 m window: ' + narrow)
})

// The matrix K reads K[kind on side 0 * 4 + kind on side 1]; side 0 is yangju-e, side 1 yangju-w.
test('the pinch matrix is read in the right direction: a bus on yangju-e against a car on yangju-w', () => {
  const refusals = (cell: number) => {
    const sim = new Traffic(data, 0)
    sim.pinches[0].K.fill(0)
    sim.pinches[0].K[cell] = 1
    const east = data.buses!.find((b) => b.path.includes('yangju-e'))!
    const west = data.buses!.find((b) => b.path.includes('yangju-w'))!
    const bus = new Vehicle(1, sim.lanes.get(east.path[0])!, BUS, 0, 1, () => 0.5, east)
    const car = new Vehicle(2, sim.lanes.get('yangju-in')!, 0, 0, 1, () => 0.5)
    void west
    // The car follows the west service lanes: yangju-in, yangju-w.
    assert.deepEqual(
      car.itinerary.slice(0, 2).map((l) => l.id),
      ['yangju-in', 'yangju-w'],
    )
    const pass = (v: Vehicle, id: string, at: number, lead: number) => {
      const i = v.itinerary.findIndex((l) => l.id === id)
      v.d = v.starts[i] + at - lead
      v.speed = 8
      v.previous = v.d
      v.index = v.segment(v.d)
      v.nextGate = v.turns.filter((t) => t.line < v.d).length
      v.pinIndex = v.pins.filter((p) => p.exitC < v.d).length
      v.markD = v.d
      v.markT = sim.time
      if (v.bus) v.bus.index = v.bus.service.calls.length
      sim.active.push(v)
    }
    pass(car, 'yangju-w', 1014.8, 40)
    pass(bus, 'yangju-e', 24.3, 40)
    for (let n = 0; n < 20 / STEP; n++) sim.tick(STEP, false)
    return sim.audit.pinchRefusals
  }
  assert.ok(refusals(BUS * 4 + 0) >= 1, 'bus on side 0, car on side 1')
  assert.equal(refusals(0 * 4 + BUS), 0, 'car on side 0, bus on side 1: neither has a pass')
})

test('a bus refused too late is counted by latePinch and stopped before the pinch by the bound', () => {
  const sim = new Traffic(data, 0)
  const P = sim.pinches[0]
  const build = (id: string, at: number, lead: number, serial: number) => {
    const service = data.buses!.find((b) => b.path.includes(id))!
    const bus = new Vehicle(serial, sim.lanes.get(service.path[0])!, BUS, 0, 1, () => 0.5, service)
    const i = service.path.indexOf(id)
    bus.d = bus.starts[i] + at - lead
    bus.speed = 8
    bus.previous = bus.d
    bus.index = bus.segment(bus.d)
    bus.nextGate = bus.turns.filter((t) => t.line < bus.d).length
    bus.bus!.index = service.calls.length
    bus.markD = bus.d
    bus.markT = sim.time
    sim.active.push(bus)
    return bus
  }
  // The west bus is first in the tick order and 6 m from its pass: it takes the claim. The east bus, 8 m from its own,
  // cannot stop before it at 4.6 m/s^2 any more.
  const west = build('yangju-w', 1014.8, 6, 1),
    east = build('yangju-e', 24.3, 8, 2)
  const enter = east.pins[0].enterC
  let past = -Infinity
  for (let n = 0; n < 3 / STEP; n++) {
    sim.tick(STEP, false)
    if (P.claims[1].has(west)) past = Math.max(past, east.d - enter)
  }
  assert.ok(sim.audit.latePinch > 0, 'latePinch ' + sim.audit.latePinch)
  assert.equal(sim.audit.pinchForced, 0)
  // While the west bus holds its claim, the east bus centre does not come within 0.5 m of its pass.
  assert.ok(past <= -0.5 + 1e-6, 'the east bus came ' + past + ' m into the pass')
})

// Probe: every body overlap between a car after a fork and a car ahead on the other branch is inside the fork window
// in the sense the runtime uses it (the follower's centre s < W, the other car's rear < W). All kinds, 0.25 m grid.
test('fork windows cover every overlap the runtime has to see (all kinds, 0.25 m)', () => {
  const sim = new Traffic(data, 0)
  const busUses = (f: Lane, b: Lane) =>
    (data.buses ?? []).some((svc) => {
      const i = svc.path.indexOf(f.id)
      return i >= 0 && svc.path[i + 1] === b.id
    })
  let worst = Infinity,
    worstAt = '',
    pairs = 0
  for (const f of sim.lanes.values()) {
    if (f.next.length < 2) continue
    const W = f.forkW ?? FORK_MIN
    for (const bi of f.next)
      for (const bj of f.next) {
        if (bi === bj) continue
        const chain = (b: Lane) => [f, b, ...(b.next[0] ? [b.next[0]] : [])]
        for (let ka = 0; ka < 4; ka++)
          for (let kb = 0; kb < 4; kb++) {
            if ((ka === BUS && !busUses(f, bi)) || (kb === BUS && !busUses(f, bj))) continue
            const F = poser(chain(bi), ka),
              O = poser(chain(bj), kb)
            const pose = (v: ReturnType<typeof poser>, d: number): Pose => {
              const a = v.at(d),
                u = v.direction(d)
              return { x: a[0], z: a[2], ux: u[0], uz: u[2] }
            }
            const hb = vehicles[kb].length / 2
            pairs++
            // Follower centre s on bi (from the branch start), the other car's centre s2 > s on bj.
            for (let s = 0; s <= Math.min(bi.length, 60); s += 0.25) {
              const p = pose(F, f.length + s)
              for (let s2 = s + 0.25; s2 <= Math.min(bj.length, 80); s2 += 0.25) {
                const q = pose(O, f.length + s2)
                if (Math.hypot(p.x - q.x, p.z - q.z) > 14) continue
                if (bodyGap(p, vehicles[ka], q, vehicles[kb]) >= 0) continue
                // Slack: how far inside the window both conditions hold.
                const slack = Math.min(W - s, W - (s2 - hb))
                if (slack < worst) {
                  worst = slack
                  worstAt = `${f.id}: ${bi.id} k${ka} at ${s} / ${bj.id} k${kb} at ${s2}, W ${W}`
                }
              }
            }
          }
      }
  }
  console.log('fork pairs', pairs, 'smallest slack', worst.toFixed(2), worstAt)
  assert.ok(worst > 0, 'overlap outside the window: ' + worstAt)
})

// Probe: a gate whose clear distance grew keeps its car an occupant until the car's body can no longer touch a car
// inside the window of a conflicting gate (0.25 m, cars, SUVs and trucks; buses on their service paths).
test('an extended clear distance covers the last body overlap with a conflicting gate (0.25 m)', () => {
  const net: Network = structuredClone(data)
  const sim = new Traffic(net, 0)
  const cover = coverage(net, sim.lanes, sim.gates)
  const chains = (g: Gate) => {
    const out: Lane[][] = []
    const grow = (path: Lane[], k: number) => {
      const last = path[path.length - 1]
      if (k === 0 || !last.next.length) return void out.push(path)
      for (const n of last.next) grow([...path, n], k - 1)
    }
    grow([sim.lanes.get(g.enter)!], 3)
    return out
  }
  const onService = (lanes: Lane[]) =>
    (net.buses ?? []).some((svc) => {
      const i = svc.path.indexOf(lanes[0].id)
      return i >= 0 && lanes.slice(0, 2).every((l, k) => svc.path[i + k] === l.id)
    })
  const pose = (v: ReturnType<typeof poser>, d: number): Pose => {
    const a = v.at(d),
      u = v.direction(d)
    return { x: a[0], z: a[2], ux: u[0], uz: u[2] }
  }
  let worst = Infinity,
    at = '',
    checked = 0
  for (const id of cover.clear.keys()) {
    const g = sim.gates.get(id)!
    const others = [...sim.gates.values()].filter(
      (b) =>
        b !== g &&
        (g.blockers.includes(b) ||
          b.blockers.includes(g) ||
          (!g.signal && !b.signal && g.zone === b.zone)),
    )
    for (const b of others)
      for (const ca of chains(g))
        for (const cb of chains(b))
          for (let ka = 0; ka < 4; ka++)
            for (let kb = 0; kb < 4; kb++) {
              if ((ka === BUS && !onService(ca)) || (kb === BUS && !onService(cb))) continue
              const A = poser(ca, ka),
                B = poser(cb, kb)
              const ha = vehicles[ka].length / 2,
                hb = vehicles[kb].length / 2
              checked++
              for (let ub = -hb; ub <= b.clearM + hb; ub += 0.25) {
                const q = pose(B, b.sM + ub)
                const LB = cb[B.segment(b.sM + ub)]
                for (let ua = -ha; ua <= g.clearM + ha + 15; ua += 0.25) {
                  if (g.sM + ua > A.starts.at(-1)! + ca.at(-1)!.length) break
                  // Same lane, or lanes joined through next: the leader rule keeps those apart (as in coverage.ts).
                  const LA = ca[A.segment(g.sM + ua)]
                  if (LA === LB || LA.next.includes(LB) || LB.next.includes(LA)) continue
                  const p = pose(A, g.sM + ua)
                  if (Math.hypot(p.x - q.x, p.z - q.z) > 14) continue
                  if (bodyGap(p, vehicles[ka], q, vehicles[kb]) >= 0) continue
                  const slack = g.clearM + ha - ua
                  if (slack < worst) {
                    worst = slack
                    at = `${g.id} k${ka} at ${ua} / ${b.id} k${kb} at ${ub}, clear ${g.clearM.toFixed(2)}`
                  }
                }
              }
            }
  }
  console.log(
    'extended gates',
    cover.clear.size,
    'rows',
    checked,
    'smallest slack',
    worst.toFixed(2),
    at,
  )
  assert.ok(worst > 0, 'overlap after release: ' + at)
})

// Probe: every bus-bus body overlap of the yangju pinch, at 0.25 m with the sim's own bus pose, lies inside both claim
// windows (a bus holds its claim from enterC to exitC, so a touch outside the window is unguarded).
test('the pinch claim windows hold every bus-bus overlap (0.25 m, real bus pose)', () => {
  const sim = new Traffic(data, 0)
  const P = sim.pinches[0]
  const sides = P.lanes.map((id, k) =>
    data
      .buses!.filter((s) => s.path.includes(id))
      .map((svc) => {
        const v = new Vehicle(1 + k, sim.lanes.get(svc.path[0])!, BUS, 0, 1, () => 0.5, svc)
        const start = v.starts[svc.path.indexOf(id)]
        return { v, start }
      }),
  )
  const pose = (v: Vehicle, d: number): Pose => {
    const a = v.at(d),
      u = v.direction(d)
    return { x: a[0], z: a[2], ux: u[0], uz: u[2] }
  }
  let worst = Infinity,
    at = ''
  const m = vehicles[BUS]
  for (const A of sides[0])
    for (const B of sides[1])
      for (let s = P.c[0][0] - 15; s <= P.c[0][1] + 15; s += 0.25) {
        const p = pose(A.v, A.start + s)
        for (let t = P.c[1][0] - 15; t <= P.c[1][1] + 15; t += 0.25) {
          const q = pose(B.v, B.start + t)
          if (Math.hypot(p.x - q.x, p.z - q.z) > 14) continue
          if (bodyGap(p, m, q, m) >= 0) continue
          const slack = Math.min(s - P.c[0][0], P.c[0][1] - s, t - P.c[1][0], P.c[1][1] - t)
          if (slack < worst) {
            worst = slack
            at = `${P.lanes[0]} ${s} / ${P.lanes[1]} ${t} windows ${P.c[0]} x ${P.c[1]}`
          }
        }
      }
  console.log('pinch smallest slack', worst.toFixed(2), at)
  assert.ok(worst > 0, 'overlap outside a claim window: ' + at)
})
