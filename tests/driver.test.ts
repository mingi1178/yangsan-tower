import { test } from 'node:test'
import assert from 'node:assert/strict'
import { SLOT, driver, hash01, iidm, insertCapIIDM, type Driver } from '../src/sim/driver'

const DT = 0.05

test('hash01 repeats and stays in [0, 1)', () => {
  let lo = 1,
    hi = 0
  for (let n = 0; n < 3000; n++)
    for (let k = 0; k < 16; k++) {
      const h = hash01(n, k)
      assert.equal(h, hash01(n, k))
      assert.ok(h >= 0 && h < 1, n + ' ' + k + ' ' + h)
      lo = Math.min(lo, h)
      hi = Math.max(hi, h)
    }
  assert.ok(lo < 0.01 && hi > 0.99, `spread ${lo} ${hi}`)
  assert.notEqual(hash01(1, 1), hash01(1, 2))
  assert.notEqual(hash01(1, 1), hash01(2, 1))
})

test('the slots are the documented ones and are all different', () => {
  assert.deepEqual(SLOT, {
    unused: 0,
    T: 1,
    s0: 2,
    a: 3,
    b: 4,
    tau: 5,
    J: 6,
    tauHead: 7,
    aLat: 8,
    curve: 9,
    dwell: 10,
    merge: 11,
  })
  assert.equal(new Set(Object.values(SLOT)).size, Object.keys(SLOT).length)
})

test('every driver trait stays in its range for serials 1..5000 and kinds 0..3', () => {
  const inside = (name: string, x: number, lo: number, hi: number, ctx: string) =>
    assert.ok(x >= lo - 1e-12 && x <= hi + 1e-12, `${name} ${x} outside ${lo}..${hi} for ${ctx}`)
  for (let serial = 1; serial <= 5000; serial++)
    for (let kind = 0; kind < 4; kind++) {
      // The speed factor of a vehicle is 0.9..1.07, times 0.865 for a truck.
      for (const f of [0.9, 0.985, 1.07]) {
        const factor = f * (kind === 2 ? 0.865 : 1)
        const d = driver(serial, kind, factor)
        const ctx = `${serial}/${kind}/${f}`
        const heavy = kind >= 2
        inside('T', d.T, heavy ? 1.2 : 0.6, heavy ? 1.6 : 1.1, ctx)
        inside('s0', d.s0, 2.0, 2.6, ctx)
        if (kind === 3) inside('a', d.a, 1.0, 1.3, ctx)
        else inside('a', d.a, heavy ? 1.0 : 2.2, heavy ? 1.4 : 3.2, ctx)
        if (kind === 3) inside('b', d.b, 1.4, 1.8, ctx)
        else inside('b', d.b, heavy ? 1.6 : 2.0, heavy ? 2.2 : 3.0, ctx)
        inside('tau', d.tau, 0.3, 0.6, ctx)
        inside('J', d.J, 3, 5, ctx)
        inside('tauHead', d.tauHead, 0.7, 1.2, ctx)
        inside('aLat', d.aLat, heavy ? 1.5 : 2.0, heavy ? 2.0 : 3.0, ctx)
        assert.ok(Math.abs(d.sqrtAB - Math.sqrt(d.a * d.b)) < 1e-12)
      }
    }
})

test('a slot reorder changes the traits: driver(12345, 0, 1.0) is pinned', () => {
  const d = driver(12345, 0, 1.0)
  const pinned = {
    T: 0.8009243361775162,
    s0: 2.159761171601713,
    a: 2.956879824514994,
    b: 2.2900458422955126,
    tau: 0.3171352149685845,
    J: 3.924232237506658,
    tauHead: 1.1653315338073298,
    aLat: 2.602615692954072,
    sqrtAB: 2.6021895296649795,
  }
  for (const [k, v] of Object.entries(pinned))
    assert.ok(Math.abs(d[k as keyof Driver] - v) < 1e-9, `${k} ${d[k as keyof Driver]} vs ${v}`)
})

test('a truck and a bus are pinned: driver(12345, 2, 0.865) and driver(12345, 3, 1.0)', () => {
  // The truck gets the speed factor of a truck (scaled by 0.865), which the driver divides out before it judges how sporty it is.
  const pinned: [number, number, Record<string, number>][] = [
    [
      2,
      0.865,
      {
        T: 1.360739468942013,
        s0: 2.159761171601713,
        a: 1.3702097419649362,
        b: 1.7740275053773076,
        tau: 0.3171352149685845,
        J: 3.924232237506658,
        tauHead: 1.1653315338073298,
        aLat: 1.8084980458952487,
        sqrtAB: 1.5590990252006895,
      },
    ],
    [
      3,
      1.0,
      {
        T: 1.360739468942013,
        s0: 2.159761171601713,
        a: 1.2776573064737022,
        b: 1.516018336918205,
        tau: 0.3171352149685845,
        J: 3.924232237506658,
        tauHead: 1.1653315338073298,
        aLat: 1.8084980458952487,
        sqrtAB: 1.391744195213925,
      },
    ],
  ]
  for (const [kind, factor, want] of pinned) {
    const d = driver(12345, kind, factor)
    for (const [k, v] of Object.entries(want))
      assert.ok(
        Math.abs(d[k as keyof Driver] - v) < 1e-9,
        `kind ${kind} ${k} ${d[k as keyof Driver]} vs ${v}`,
      )
  }
})

const car = (serial = 7, kind = 0, factor = 1) => driver(serial, kind, factor)

test('iidm: a at rest on a free road, 0 at the free speed, 0 at the equilibrium gap', () => {
  const d = car()
  const v0 = 12
  assert.ok(Math.abs(iidm(0, v0, Infinity, 0, d, 0, 0) - d.a) < 1e-12)
  assert.ok(Math.abs(iidm(v0, v0, Infinity, 0, d, 0, 0)) < 1e-12)
  // Above the free speed the car brakes towards it, and never harder than b.
  const over = iidm(1.3 * v0, v0, Infinity, 0, d, 0, 0)
  assert.ok(over < 0 && over > -d.b)
  // Equilibrium behind a leader at the same speed: gap s0 + xT gives exactly 0, from rest up to the free speed.
  for (const x of [0, 2, 5, 9, v0])
    assert.ok(Math.abs(iidm(x, v0, d.s0 + x * d.T, x, d, d.s0, d.T)) < 1e-9, 'x ' + x)
  // A larger gap accelerates and a smaller one brakes.
  assert.ok(iidm(5, v0, 1.5 * (d.s0 + 5 * d.T), 5, d, d.s0, d.T) > 0)
  assert.ok(iidm(5, v0, 0.8 * (d.s0 + 5 * d.T), 5, d, d.s0, d.T) < 0)
  // A gap that is too small brakes, and a gap of 0 gives a finite value.
  assert.ok(iidm(8, v0, 3, 0, d, d.s0, d.T) < -d.b)
  assert.ok(Number.isFinite(iidm(8, v0, 0, 0, d, d.s0, d.T)))
  // No leader at all (gap Infinity) ignores s0 and T.
  assert.equal(iidm(5, v0, Infinity, 0, d, 9, 9), iidm(5, v0, 1e12, 0, d, 9, 9))
})

test('iidm terms beyond sign: the guard, the z < 1 branch, the exponent above the free speed, and a leader above it', () => {
  const d = car()
  const v0 = 12
  // A much faster leader at the standstill gap neither pulls the car on nor gives NaN (z is 1 there, the (x - u) term is clipped at 0).
  const clipped = iidm(5, v0, d.s0, 15, d, d.s0, d.T)
  assert.ok(Number.isFinite(clipped), 'acceleration ' + clipped)
  assert.ok(Math.abs(clipped) < 1e-9, 'acceleration ' + clipped)
  // z < 1: the free term is kept, scaled by 1 - z^(2a/af), not replaced by the IDM value a (1 - z^2).
  const x = 11
  const af = iidm(x, v0, Infinity, 0, d, 0, 0)
  const far = 2 * (d.s0 + x * d.T)
  const z = 0.5
  assert.ok(
    Math.abs(iidm(x, v0, far, x, d, d.s0, d.T) - af * (1 - Math.pow(z, (2 * d.a) / af))) < 1e-12,
  )
  assert.ok(iidm(x, v0, far, x, d, d.s0, d.T) > 0.95 * af)
  // Above the free speed the free term is -b (1 - (v0/x)^(4a/b)); a far leader leaves it alone, a close one adds a (1 - z^2).
  const fast = 1.3 * v0
  const free = iidm(fast, v0, Infinity, 0, d, 0, 0)
  assert.ok(Math.abs(free - -d.b * (1 - Math.pow(v0 / fast, (4 * d.a) / d.b))) < 1e-12)
  assert.equal(iidm(fast, v0, 1e4, fast, d, d.s0, d.T), free)
  const near = 0.5 * (d.s0 + fast * d.T)
  assert.ok(Math.abs(iidm(fast, v0, near, fast, d, d.s0, d.T) - (free + d.a * (1 - 4))) < 1e-9)
  // A free speed of 0 at rest gives 0, not NaN; moving it brakes at b.
  assert.equal(iidm(0, 0, Infinity, 0, d, 0, 0), 0)
  assert.equal(iidm(0, 0, 5, 0, d, d.s0, d.T), 0)
  assert.equal(iidm(2, 0, Infinity, 0, d, 0, 0), -d.b)
})

test('insertCapIIDM: free road gives the free speed, a close leader a lower one that brakes no harder than 2', () => {
  const d = car()
  assert.equal(insertCapIIDM(12, Infinity, 0, d), 12)
  assert.equal(insertCapIIDM(12, 500, 12, d), 12)
  const cap = insertCapIIDM(12, 4, 0, d)
  assert.ok(cap > 0 && cap < 12)
  assert.ok(iidm(cap, 12, 4, 0, d, d.s0, d.T) >= -Math.min(d.b, 2) - 1e-6)
  // Close to the cap the next speed up would brake harder.
  assert.ok(iidm(cap + 0.05, 12, 4, 0, d, d.s0, d.T) < -Math.min(d.b, 2) + 1e-3)
  assert.ok(insertCapIIDM(12, 8, 0, d) > cap)
})

// One car, as advance() computes it: IIDM against a bar (and a leader), start delay, jerk limit, 4.6 floor, snap to rest.
interface Sim {
  d: Driver
  pos: number
  speed: number
  cmd: number
  go: number
  goHead: boolean
  prevWhy: number
}
const mk = (d: Driver, pos: number): Sim => ({
  d,
  pos,
  speed: 0,
  cmd: 0,
  go: 0,
  goHead: false,
  prevWhy: 0,
})
const BAR = 2,
  LEADER = 1
function step(c: Sim, v0: number, bar: number | undefined, lead?: { rear: number; speed: number }) {
  const d = c.d,
    x = c.speed
  let acc = iidm(x, v0, Infinity, 0, d, 0, 0),
    why = 0
  if (lead) {
    const a = iidm(x, v0, lead.rear - c.pos, lead.speed, d, d.s0, d.T)
    if (a < acc) {
      acc = a
      why = LEADER
    }
  }
  if (bar !== undefined) {
    const a = iidm(x, v0, Math.max(1e-3, bar - c.pos), 0, d, 1.0, d.T)
    if (a < acc) {
      acc = a
      why = BAR
    }
  }
  if (x === 0) {
    if (acc > 0.1) {
      if (!c.go) c.goHead = c.prevWhy === BAR
      c.go += DT
      if (c.go < (c.goHead ? d.tauHead : d.tau)) acc = 0
    } else {
      c.go = 0
      if (acc > 0) acc = 0
    }
  } else c.go = 0
  if (acc > c.cmd) acc = Math.min(acc, c.cmd + d.J * DT)
  if (acc < -4.6) acc = -4.6
  c.cmd = acc
  c.prevWhy = why
  let speed = Math.max(0, x + acc * DT)
  if (speed < 0.05 && acc < 0 && x <= 4.6 * DT) speed = 0
  const adv = DT * (x + speed) * 0.5
  c.speed = speed
  c.pos += adv
  return { adv, dec: (x - speed) / DT }
}

test('closed loop: from 13.9 m/s towards a bar 80 m away the car stops 0.83..1.5 m short, braking at most 4.6', () => {
  for (const serial of [1, 2, 3, 12345, 999]) {
    for (const kind of [0, 2, 3]) {
      const d = driver(serial, kind, kind === 2 ? 0.865 : 1)
      const c = mk(d, 0)
      c.speed = 13.9
      const bar = 80
      let top = 0
      for (let n = 0; n < 4000; n++) {
        const room = bar - c.pos - 0.83
        const { adv, dec } = step(c, 13.9, bar)
        top = Math.max(top, dec)
        // The bound of advance() (distance - 0.83) never binds on this approach.
        assert.ok(adv <= room + 1e-9, `${serial}/${kind} bound binds: adv ${adv} room ${room} at ${n}`)
      }
      assert.ok(c.speed < 0.01, `${serial}/${kind} still moving at ${c.speed}`)
      const gap = bar - c.pos
      assert.ok(top <= 4.6 + 1e-9, `${serial}/${kind} deceleration ${top}`)
      assert.ok(gap >= 0.83 && gap <= 1.5, `${serial}/${kind} final gap ${gap}`)
    }
  }
})

test('a queue of 10 cars released from rest: every start waits, and from the 4th car on no car crosses closer than its own desired headway', () => {
  const v0 = 11
  const L = 4.58
  for (const base of [100, 2000, 31000]) {
    // pos is the front of the car. The bar is at 0: the first car stands 1 m short of it, the others one standstill gap behind.
    const cars: Sim[] = []
    for (let i = 0; i < 10; i++) {
      const d = driver(base + i, 0, 1 + 0.02 * (i % 3))
      cars.push(mk(d, i === 0 ? -1 : cars[i - 1].pos - L - d.s0))
    }
    const lead = (i: number, at: number[]) =>
      i ? { rear: at[i - 1] - L, speed: cars[i - 1].speed } : undefined
    // Settle at the closed bar.
    for (let n = 0; n < 200; n++) {
      const at = cars.map((c) => c.pos)
      cars.forEach((c, i) => step(c, v0, i === 0 ? 0 : undefined, lead(i, at)))
    }
    const cross: number[] = [],
      atSpeed: number[] = []
    let moved = -1
    for (let n = 0; n < 1600 && cross.filter((x) => x !== undefined).length < 10; n++) {
      const at = cars.map((c) => c.pos)
      const spd = cars.map((c) => c.speed)
      cars.forEach((c, i) => {
        step(c, v0, undefined, i ? { rear: at[i - 1] - L, speed: spd[i - 1] } : undefined)
        if (i === 0 && moved < 0 && c.speed > 0) moved = (n + 1) * DT
        if (at[i] < 0 && c.pos >= 0) {
          cross[i] = (n + 1) * DT
          atSpeed[i] = c.speed
        }
      })
    }
    assert.equal(cross.filter((x) => x !== undefined).length, 10)
    // The first car waits at least its head delay before it moves.
    assert.ok(
      moved >= cars[0].d.tauHead - 1e-9,
      `first car moved after ${moved} s, tauHead ${cars[0].d.tauHead}`,
    )
    // The model property, not a band that one hash change breaks: a follower in the discharge is never closer to
    // its leader at the bar than its own equilibrium (body length and standstill gap over its speed, plus its
    // desired time headway), and the discharge stays orderly (not more than 1.6 times that, no stop and go).
    for (let i = 4; i < 10; i++) {
      const h = cross[i] - cross[i - 1]
      const equilibrium = (L + cars[i].d.s0) / atSpeed[i] + cars[i].d.T
      // A crossing is timed to a tick, so a headway is known to within one tick.
      assert.ok(
        h >= equilibrium - DT && h <= 1.6 * equilibrium,
        `base ${base} car ${i}: headway ${h} against equilibrium ${equilibrium} (${cross.join(' ')})`,
      )
    }
  }
})
