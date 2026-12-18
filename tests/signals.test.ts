import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Traffic, Vehicle, type Gate } from '../src/sim/traffic'
import { CMAX, GX, HZ, Signals } from '../src/sim/signals'
import { STEP } from '../src/sim/path'
import type { Network } from '../src/model'
const data: Network = JSON.parse(readFileSync('public/scene/mobility.json', 'utf8'))

const cycle = (id: string) =>
  data.signals.find((s) => s.id === id)!.phases.reduce((d, p) => d + p.seconds, 0)

// A stand-in car five metres short of a gate's stop line, creeping: it only has to be seen by the detector.
const caller = (t: Traffic, gate: string) => {
  const g = t.gates.get(gate)!
  return {
    turns: [{ gate: g, line: 100, exit: 130 }],
    nextGate: 0,
    d: 90,
    half: 2.3,
    speed: 3,
  } as unknown as Vehicle
}
const callers = (t: Traffic, id: string) =>
  t.signals.plans.find((p) => p.id === id)!.gates.map((g) => caller(t, g.id))

interface Segment {
  i: number
  mode: string
  ticks: number
}
// Run one signal and list the (phase, mode) segments it passes through, from the first full one on.
function trace(t: Traffic, id: string, active: (n: number) => Vehicle[], seconds: number) {
  const plan = t.signals.plans.find((p) => p.id === id)!
  const out: Segment[] = []
  const lefts: { left: number; segment: number }[] = []
  for (let n = 0; n < Math.round(seconds / STEP); n++) {
    t.signals.tick(STEP, active(n))
    const last = out.at(-1)
    if (last && last.i === plan.i && last.mode === plan.mode) last.ticks++
    else out.push({ i: plan.i, mode: plan.mode, ticks: 1 })
    lefts.push({ left: plan.gates[0].left, segment: out.length })
  }
  // The first and the last segment are cut off by the window.
  return { segments: out.slice(1, -1), lefts, plan }
}

test('(a) for every signal the fixed seconds plus every green and amber add up to the data cycle', () => {
  const t = new Traffic(data, 0)
  assert.equal(t.signals.plans.length, data.signals.length)
  for (const pl of t.signals.plans) {
    const sum = pl.ph.reduce((s, p) => s + (p.kind === 'veh' ? p.green + p.Y : p.dur), 0)
    assert.ok(Math.abs(sum - cycle(pl.id)) < 1e-9, pl.id + ' ' + sum)
    for (const p of pl.ph) {
      if (p.kind !== 'veh') continue
      assert.ok(p.Y >= 3 && p.green >= 7 - 1e-9 && p.gmin <= 6 && p.gmax >= p.green, pl.id)
    }
  }
})

test('(b) with no calls every vehicle phase lasts its minimum green plus its amber', () => {
  const t = new Traffic(data, 0)
  for (const pl of t.signals.plans) {
    const { segments } = trace(t, pl.id, () => [], 2 * cycle(pl.id))
    let veh = 0
    for (const s of segments) {
      const p = pl.ph[s.i]
      if (s.mode === 'green') {
        assert.ok(Math.abs(s.ticks * STEP - p.gmin) < 1e-6, `${pl.id} ${s.i} green ${s.ticks}`)
        veh++
      }
      if (s.mode === 'amber') assert.ok(Math.abs(s.ticks * STEP - p.Y) < 1e-6, `${pl.id} ${s.i} amber`)
    }
    assert.ok(veh >= 1, pl.id)
  }
})

test('(c) a permanent call holds green exactly to its maximum, then amber, then the next phase; none is skipped', () => {
  const t = new Traffic(data, 0)
  for (const pl of t.signals.plans) {
    // Every gate of every signal is called, so the other signals are also held at their maximum.
    const all = data.signals.flatMap((s) => callers(t, s.id))
    const { segments } = trace(t, pl.id, () => all, 2.2 * t.signals.cycleMax(pl.id))
    const n = pl.ph.length
    segments.forEach((s, k) => {
      const p = pl.ph[s.i]
      if (k) {
        const before = segments[k - 1]
        // After a fixed phase or an amber comes the next phase; green is followed by its own amber.
        const same = before.mode === 'green' && s.mode === 'amber' && before.i === s.i
        assert.ok(same || s.i === (before.i + 1) % n, `${pl.id} skipped ${before.i} -> ${s.i}`)
      }
      const length = s.ticks * STEP
      if (s.mode === 'green') {
        assert.ok(
          length >= p.gmax - 1e-6 && length < p.gmax + STEP + 1e-6,
          `${pl.id} ${s.i} green ${length} ${p.gmax}`,
        )
      } else if (s.mode === 'amber') assert.ok(Math.abs(length - p.Y) < 1e-6, `${pl.id} amber`)
    })
    assert.ok(segments.length >= 2 * n, pl.id)
  }
})

test('(d) the time left never increases in the last amber-plus-extension seconds of a green', () => {
  const t = new Traffic(data, 0)
  for (const pl of t.signals.plans) {
    const veh = pl.ph.find((p) => p.kind === 'veh')!
    // Calls come and go on a fixed pattern, so green is extended in bursts.
    const cars = callers(t, pl.id)
    const { lefts } = trace(
      t,
      pl.id,
      (n) => (Math.floor(n / 90) % 3 === 2 ? [] : cars),
      3 * cycle(pl.id),
    )
    let checked = 0
    for (let k = 1; k < lefts.length; k++) {
      if (lefts[k].segment !== lefts[k - 1].segment) continue
      if (lefts[k - 1].left < veh.Y + HZ - 1e-9) {
        assert.ok(lefts[k].left <= lefts[k - 1].left + 1e-9, `${pl.id} tick ${k}`)
        checked++
      }
    }
    assert.ok(checked > 0, pl.id)
  }
})

test('(e) side, walk and clear phases last exactly their data seconds every cycle', () => {
  const t = new Traffic(data, 0)
  for (const pl of t.signals.plans) {
    const cars = callers(t, pl.id)
    for (const calls of [[], cars]) {
      const { segments } = trace(t, pl.id, () => calls, 3 * t.signals.cycleMax(pl.id))
      let seen = 0
      for (const s of segments) {
        const p = pl.ph[s.i]
        if (p.kind === 'veh') continue
        assert.equal(s.mode, 'fixed', pl.id)
        assert.ok(Math.abs(s.ticks * STEP - p.dur) < 1e-6, `${pl.id} ${p.kind} ${s.ticks * STEP}`)
        seen++
      }
      if (pl.ph.some((p) => p.kind !== 'veh')) assert.ok(seen >= 2, pl.id)
    }
  }
})

test('(f) the longest actuated cycle is at most the data cycle or 85 s, whichever is longer', () => {
  const t = new Traffic(data, 0)
  for (const pl of t.signals.plans) {
    const max = t.signals.cycleMax(pl.id)
    assert.ok(max <= Math.max(cycle(pl.id), CMAX) + 1e-9, `${pl.id} ${max}`)
    assert.ok(max >= cycle(pl.id) - 1e-9, pl.id)
  }
})

test('force puts a signal in the asked phase and mode with the asked time left', () => {
  const t = new Traffic(data, 0)
  const pl = t.signals.plans.find((p) => p.id === 'sinju')!
  const gate = pl.ph[2].gates[0]
  const other = pl.ph[0].gates[0]
  for (const [mode, left] of [
    ['green', 12],
    ['amber', 1.18],
  ] as const) {
    t.signals.force('sinju', 2, mode, left)
    assert.equal(gate.state, mode)
    assert.equal(other.state, 'red')
    assert.ok(Math.abs(gate.left - left) < 1e-9)
  }
  assert.throws(() => t.signals.force('sinju', 2, 'fixed', 5))
  t.signals.force('sinju', 1, 'fixed', 2)
  assert.equal(gate.state, 'red')
  assert.ok(Math.abs(gate.left - 2) < 1e-9)
  assert.throws(() => t.signals.force('no-such', 0, 'green', 5))
})

// Gap-out tests: calls are made by stand-in cars at every gate of one phase.
const callerOf = (g: Gate) =>
  ({
    turns: [{ gate: g, line: 100, exit: 130 }],
    nextGate: 0,
    d: 90,
    half: 2.3,
    speed: 3,
  }) as unknown as Vehicle
type Plan = Traffic['signals']['plans'][number]
const vehPhases = (pl: Plan) => pl.ph.map((p, i) => [p, i] as const).filter(([p]) => p.kind === 'veh')

// Start phase k's green, tick with the given callers per tick, and return the green length in seconds.
function greenFor(t: Traffic, pl: Plan, k: number, active: (n: number) => Vehicle[]) {
  const p = pl.ph[k]
  t.signals.force(pl.id, k, 'green', p.gmin + p.Y)
  let states = 1
  for (let n = 1; n < 4000; n++) {
    t.signals.tick(STEP, active(n))
    if (pl.i !== k || pl.mode !== 'green') break
    states++
  }
  return states * STEP
}

test('E1 gap-out: green ends HZ after the last call, not at its maximum', () => {
  const t = new Traffic(data, 0)
  let checked = 0
  for (const pl of t.signals.plans)
    for (const [p, k] of vehPhases(pl)) {
      const on = Math.min(8, p.gmax - HZ - 1)
      assert.ok(on > p.gmin, pl.id)
      const cars = p.gates.map(callerOf)
      const length = greenFor(t, pl, k, (n) => (n * STEP <= on + 1e-9 ? cars : []))
      assert.ok(Math.abs(length - (on + HZ + STEP)) < 1e-6, `${pl.id} ${k} green ${length}`)
      checked++
    }
  assert.ok(checked > 20)
})

test('E3 a short call early in green does not cut the minimum green', () => {
  const t = new Traffic(data, 0)
  for (const pl of t.signals.plans)
    for (const [p, k] of vehPhases(pl)) {
      const cars = p.gates.map(callerOf)
      const length = greenFor(t, pl, k, (n) => (n * STEP <= 2 + 1e-9 ? cars : []))
      assert.ok(Math.abs(length - p.gmin) < 1e-6, `${pl.id} ${k} green ${length} gmin ${p.gmin}`)
    }
})

test('E2 calls on one phase hold only that phase; the others show their minimum; none is skipped', () => {
  const t = new Traffic(data, 0)
  let tried = 0
  for (const pl of t.signals.plans) {
    const veh = vehPhases(pl)
    if (veh.length < 2) continue
    for (const [pj, j] of veh) {
      const own = pj.gates.filter((g) => veh.every(([q, i]) => i === j || !q.gates.includes(g)))
      if (!own.length) continue
      tried++
      const cars = own.map(callerOf)
      const n = pl.ph.length
      t.signals.force(
        pl.id,
        0,
        pl.ph[0].kind === 'veh' ? 'green' : 'fixed',
        pl.ph[0].kind === 'veh' ? pl.ph[0].gmin + pl.ph[0].Y : pl.ph[0].dur,
      )
      const segs: { i: number; mode: string; ticks: number }[] = []
      const total = Math.round((2.5 * t.signals.cycleMax(pl.id)) / STEP)
      for (let m = 0; m < total; m++) {
        t.signals.tick(STEP, cars)
        const last = segs.at(-1)
        if (last && last.i === pl.i && last.mode === pl.mode) last.ticks++
        else segs.push({ i: pl.i, mode: pl.mode, ticks: 1 })
      }
      const full = segs.slice(1, -1)
      full.forEach((s, x) => {
        if (x) {
          const b = full[x - 1]
          const same = b.mode === 'green' && s.mode === 'amber' && b.i === s.i
          assert.ok(same || s.i === (b.i + 1) % n, `${pl.id} called ${j}: skipped ${b.i} -> ${s.i}`)
        }
        const p = pl.ph[s.i]
        if (s.mode !== 'green') return
        const len = s.ticks * STEP
        if (s.i === j)
          assert.ok(len >= p.gmax - 1e-6 && len < p.gmax + STEP + 1e-6, `${pl.id} ${s.i} ${len}`)
        else assert.ok(Math.abs(len - p.gmin) < 1e-6, `${pl.id} called ${j}: phase ${s.i} green ${len}`)
      })
      assert.ok(full.length >= 2 * n, pl.id)
    }
  }
  assert.ok(tried > 10, 'tried ' + tried)
})

// The longest green time left that force() accepts for a phase (its maximum green plus its amber).
const longs = new Map<string, number>()
const long = (id: string, k: number) => {
  if (!longs.has(id + k)) {
    const p = new Traffic(data, 0).signals.plans.find((x) => x.id === id)!.ph[k]
    longs.set(id + k, p.gmax + p.Y)
  }
  return longs.get(id + k)!
}

test('E7 a car that can no longer stop at a green gate with a blocked exit enters without a hard brake', () => {
  const t = new Traffic(data, 0)
  const a = new Vehicle(1, t.lanes.get('sinju-se')!, 0, 0, 1, () => 0.5)
  const turn = a.turns[0]
  const signal = data.signals.find((s) => s.id === turn.gate.zone)!
  const k = signal.phases.findIndex((p) => p.allow.includes(turn.gate.id))
  a.d = a.previous = turn.line - 5 - a.half
  a.speed = 8
  a.index = a.segment(a.d)
  // A stopped car just past the exit of the junction leaves too little room beyond it.
  const b = new Vehicle(2, t.lanes.get('sinju-se')!, 0, 0, 1, () => 0.5)
  const pin = () => {
    b.d = b.previous = turn.exit + 1 + b.half
    b.speed = 0
    b.index = b.segment(b.d)
    b.nextGate = 1
  }
  pin()
  t.active.push(b, a)
  t.signals.force(signal.id, k, 'green', long(signal.id, k))
  for (let n = 0; n < 200 && a.nextGate === 0; n++) {
    t.tick(STEP, false)
    pin()
  }
  assert.equal(a.nextGate, 1)
  assert.equal(t.audit.hardBrakes, 0)
  assert.equal(t.audit.clamps, 0)
  assert.ok(t.audit.boxCommits > 0)
})

test('E7b a car boxed while it could stop, then freed, commits when the box closes again too late to stop', () => {
  const t = new Traffic(data, 0)
  const a = new Vehicle(1, t.lanes.get('sinju-se')!, 0, 0, 1, () => 0.5)
  const turn = a.turns[0]
  const signal = data.signals.find((s) => s.id === turn.gate.zone)!
  const k = signal.phases.findIndex((p) => p.allow.includes(turn.gate.id))
  a.d = a.previous = turn.line - 40 - a.half
  a.speed = 6
  a.index = a.segment(a.d)
  const b = new Vehicle(2, t.lanes.get('sinju-se')!, 0, 0, 1, () => 0.5)
  const place = (d: number) => {
    b.d = b.previous = d
    b.speed = 0
    b.index = b.segment(d)
    b.nextGate = 1
  }
  t.active.push(b, a)
  let stage = 0
  for (let n = 0; n < 600 && a.nextGate === 0; n++) {
    t.signals.force(signal.id, k, 'green', long(signal.id, k))
    const dist = turn.line - a.d - a.half
    if (stage === 0 && n > 20 && a.hold === turn) stage = 1
    place(stage === 1 ? turn.exit + 200 : turn.exit + 1 + b.half)
    // Close the box again from the next tick, once braking at 4.6 m/s² can no longer stop the car before the bar.
    if (stage === 1 && dist < (a.speed * a.speed) / 9.2 + 0.3 && a.speed > 4) stage = 2
    t.tick(STEP, false)
  }
  assert.equal(stage, 2)
  assert.equal(a.nextGate, 1)
  assert.equal(t.audit.hardBrakes, 0)
  assert.equal(t.audit.clamps, 0)
})

// ---- Plan values on a small network built here, so that the numbers can be worked out by hand ----
//
//  entry P (900 veh/h, interval 4 s) splits 70/30 into approach A and approach B. Both are 8 m/s lanes that end
//  at the stop lines of one signal. A continues into D (4 m/s), B into E (6 m/s).
//  Saturation headway  h = 0.85 + 6.9 / clamp(min(own speed, successor speed), 4, 8):
//      A: 0.85 + 6.9 / 4 = 2.575 s     B: 0.85 + 6.9 / 6 = 2.000 s
//  Flow ratio  y = flow * h / 3600:
//      A: 630 * 2.575 / 3600 = 0.450625     B: 270 * 2 / 3600 = 0.15
//  Amber  Y = max(3, ceil(2 * (1 + 1.07 * 8 / 6.1)) / 2) = max(3, ceil(4.8066) / 2 = 2.5) = 3 s for both.
//  Phases: veh A 36 s, veh B 30 s, clear 4 s: the data cycle is 70 s, fixed = 3 + 3 + 4 = 10, rest = 60 s.
//  Green  A = 60 * 0.450625 / 0.600625 = 45.0156 s     B = 60 * 0.15 / 0.600625 = 14.9844 s
//  Longest-green factor  k = min(1.5, max(1, (85 - 10) / 60 = 1.25)) = 1.25, so
//      gmax A = 56.2695 s     gmax B = 18.7305 s     gmin = min(6, green) = 6 s for both.
//  Cycle at most: 56.2695 + 3 + 18.7305 + 3 + 4 = 85 s.
//  With flows 50/50 instead of 70/30 the greens would be 33.77 / 26.23, with the successor speed left out of the
//  headway they would be 42 / 18: both differ by far more than the tolerance.
const mini = (
  opts: {
    split?: number[]
    interval?: number
    seconds?: number[]
    aNext?: number
    bNext?: number
    entries?: boolean
  } = {},
): Network => {
  const [sa, sb] = opts.split ?? [0.7, 0.3]
  const [ta, tb, tc] = opts.seconds ?? [36, 30, 4]
  const lane = (
    id: string,
    points: [number, number, number][],
    speed: number,
    next: string[],
    split?: number[],
  ) => ({
    id,
    mode: 'car' as const,
    points,
    stops: [],
    name: id,
    speedMps: speed,
    next,
    split,
    sM: [],
    sourceWayIds: [],
  })
  const move = (id: string, enter: string, exit: string, conflict: string) => ({
    id,
    enter,
    exit: [exit],
    sM: 90,
    clearM: 20,
    group: id,
    conflicts: [conflict],
  })
  return {
    paths: [
      lane(
        'P',
        [
          [-300, 0, -300],
          [-300, 0, -200],
        ],
        8,
        ['A', 'B'],
        [sa, sb],
      ),
      lane(
        'A',
        [
          [-100, 0, 0],
          [100, 0, 0],
        ],
        8,
        ['D'],
      ),
      lane(
        'B',
        [
          [0, 0, -100],
          [0, 0, 100],
        ],
        8,
        ['E'],
      ),
      lane(
        'D',
        [
          [100, 0, 0],
          [300, 0, 0],
        ],
        4,
        [],
      ),
      lane(
        'E',
        [
          [0, 0, 100],
          [0, 0, 300],
        ],
        6,
        [],
      ),
    ],
    junctions: [
      { id: 'x', kind: 'signal', movements: [move('a', 'A', 'D', 'b'), move('b', 'B', 'E', 'a')] },
    ],
    signals: [
      {
        id: 'x',
        phases: [
          { seconds: ta, kind: 'veh', allow: ['a'] },
          { seconds: tb, kind: 'veh', allow: ['b'] },
          { seconds: tc, kind: 'clear', allow: [] },
        ],
      },
    ],
    entries: opts.entries === false ? [] : [{ id: 'P', interval: opts.interval ?? 4 }],
  }
}
const planOf = (net: Network) => new Traffic(net, 0).signals.plans[0]
const near = (a: number, b: number, msg: string, eps = 1e-3) =>
  assert.ok(Math.abs(a - b) < eps, `${msg}: ${a} expected ${b}`)

test('E9 the plan of a small network matches the hand-worked numbers (flow split, headway, amber, maximum)', () => {
  const pl = planOf(mini())
  const [a, b] = [pl.ph[0], pl.ph[1]]
  const msg = JSON.stringify(pl.ph.map((p) => [p.green, p.gmax, p.gmin, p.Y]))
  near(a.y, 0.450625, 'y A ' + msg, 1e-9)
  near(b.y, 0.15, 'y B ' + msg, 1e-9)
  near(a.green, 45.0156, 'green A ' + msg)
  near(b.green, 14.9844, 'green B ' + msg)
  near(a.gmax, 56.2695, 'gmax A ' + msg)
  near(b.gmax, 18.7305, 'gmax B ' + msg)
  assert.equal(a.Y, 3)
  assert.equal(b.Y, 3)
  assert.equal(a.gmin, 6)
  assert.equal(b.gmin, 6)
  near(planOf(mini()).ph[2].dur, 4, 'clear')
  near(new Traffic(mini(), 0).signals.cycleMax('x'), 85, 'cycleMax')
})

test('E6b a split change moves the greens the right way', () => {
  const lo = planOf(mini({ split: [0.1, 0.9] })),
    hi = planOf(mini({ split: [0.9, 0.1] }))
  assert.ok(hi.ph[0].green > lo.ph[0].green + 1, `A ${hi.ph[0].green} ${lo.ph[0].green}`)
  assert.ok(hi.ph[1].green < lo.ph[1].green - 1, `B ${hi.ph[1].green} ${lo.ph[1].green}`)
})

test('E10 a phase whose share falls below the 7 s floor gets 7 s and the cycle stays exact', () => {
  // Split 99/1: B would get about 0.4 s. Floor: B = 7, A = 60 - 7 = 53; k = 1.25, so gmax B 8.75, gmax A 66.25.
  const pl = planOf(mini({ split: [0.99, 0.01] }))
  near(pl.ph[1].green, 7, 'B floor', 1e-9)
  near(pl.ph[0].green, 53, 'A takes the rest', 1e-9)
  near(pl.ph[1].gmax, 8.75, 'gmax B', 1e-9)
  near(pl.ph[0].gmax, 66.25, 'gmax A', 1e-9)
  assert.equal(pl.ph[1].gmin, 6)
  const sum = pl.ph.reduce((s, p) => s + (p.kind === 'veh' ? p.green + p.Y : p.dur), 0)
  near(sum, 70, 'cycle', 1e-9)
})

test('E10b a signal with no flow at all shares its green equally', () => {
  const pl = planOf(mini({ entries: false }))
  near(pl.ph[0].green, 30, 'A', 1e-9)
  near(pl.ph[1].green, 30, 'B', 1e-9)
  near(pl.ph[0].gmax, 37.5, 'gmax A', 1e-9)
})

test('E10c on the real data a flow-starved phase keeps the floor and every cycle adds up', () => {
  const clone: Network = structuredClone(data)
  clone.entries.find((e) => e.id === 'daero-n')!.interval = 1e6
  const t = new Traffic(clone, 0)
  let floored = 0
  for (const pl of t.signals.plans) {
    const sum = pl.ph.reduce((s, p) => s + (p.kind === 'veh' ? p.green + p.Y : p.dur), 0)
    near(sum, cycle(pl.id), pl.id + ' cycle', 1e-9)
    for (const p of pl.ph)
      if (p.kind === 'veh') {
        assert.ok(p.green >= 7 - 1e-9, `${pl.id} ${p.green}`)
        if (Math.abs(p.green - 7) < 1e-9) floored++
      }
  }
  // The clone must really reach the floor, or the loop above checks nothing about it.
  assert.ok(floored >= 1, 'no phase sits at exactly 7 s')
})

test('E4 the amber time follows the speed of the fastest approach, in half seconds, never under 3 s', () => {
  const t = new Traffic(data, 0)
  let above = 0
  for (const pl of t.signals.plans)
    for (const [p] of vehPhases(pl)) {
      const v = Math.max(...p.gates.map((g) => t.lanes.get(g.enter)!.source.speedMps))
      const need = Math.max(3, 1 + (1.07 * v) / 6.1)
      assert.ok(p.Y >= need - 1e-9 && p.Y < need + 0.5 + 1e-9, `${pl.id} Y ${p.Y} v ${v} need ${need}`)
      assert.ok(Math.abs(p.Y * 2 - Math.round(p.Y * 2)) < 1e-9, `${pl.id} Y ${p.Y}`)
      if (need > 3) above++
    }
  assert.ok(above > 0, 'no approach is fast enough to lift the amber above 3 s')
})

test('E6a unfloored vehicle phases get green in proportion to their flow ratio', () => {
  const t = new Traffic(data, 0)
  let checked = 0
  for (const pl of t.signals.plans) {
    const free = vehPhases(pl)
      .map(([p]) => p)
      .filter((p) => p.green > 7 + 1e-9 && p.y > 0)
    for (const p of free) {
      assert.ok(
        Math.abs(p.green / p.y - free[0].green / free[0].y) < 1e-6,
        `${pl.id} ${p.green} ${p.y}`,
      )
      checked++
    }
  }
  assert.ok(checked > 20)
})

test('E5 under permanent calls the cycle equals cycleMax within one step per vehicle phase', () => {
  const t = new Traffic(data, 0)
  const all = data.signals.flatMap((s) => callers(t, s.id))
  const starts = new Map<string, number[]>(t.signals.plans.map((p) => [p.id, []]))
  const was = new Map(t.signals.plans.map((p) => [p.id, p.i]))
  const longest = Math.max(...t.signals.plans.map((p) => t.signals.cycleMax(p.id)))
  for (let n = 1; n <= Math.round((3.2 * longest) / STEP); n++) {
    t.signals.tick(STEP, all)
    for (const pl of t.signals.plans) {
      if (pl.i === 0 && was.get(pl.id) !== 0) starts.get(pl.id)!.push(n * STEP)
      was.set(pl.id, pl.i)
    }
  }
  for (const pl of t.signals.plans) {
    const s = starts.get(pl.id)!
    assert.ok(s.length >= 3, pl.id)
    const max = t.signals.cycleMax(pl.id),
      nveh = vehPhases(pl).length
    for (let k = 1; k < s.length; k++) {
      const c = s[k] - s[k - 1]
      assert.ok(c >= max - 1e-6 && c < max + nveh * STEP + 1e-6, `${pl.id} cycle ${c} cycleMax ${max}`)
    }
  }
})

test('E8 the detector sees a moving car out to its reach and a stopped car out to 60 m', () => {
  const t = new Traffic(data, 0)
  const at = (g: Gate, dist: number, speed: number) =>
    ({
      turns: [{ gate: g, line: 100, exit: 130 }],
      nextGate: 0,
      d: 100 - 2.3 - dist,
      half: 2.3,
      speed,
    }) as unknown as Vehicle
  const calls = (g: Gate, dist: number, speed: number) => {
    t.signals.tick(STEP, [at(g, dist, speed)])
    return g.calls > 0
  }
  let slow = 0
  for (const g of t.gates.values()) {
    if (!g.signal) continue
    const reach = t.lanes.get(g.enter)!.source.speedMps * (HZ + 1.5) + 5
    assert.ok(Math.abs(g.reach - reach) < 1e-9, `${g.id} reach ${g.reach} expected ${reach}`)
    assert.ok(calls(g, reach - 0.1, 8), g.id + ' moving car inside reach')
    assert.ok(!calls(g, reach + 0.1, 8), g.id + ' moving car beyond reach')
    assert.ok(!calls(g, -0.1, 8), g.id + ' moving car past the line')
    assert.ok(calls(g, 0, 8), g.id + ' moving car at the line')
    if (reach < 59.9) {
      assert.ok(calls(g, 59.9, 0.2), g.id + ' stopped car inside 60 m')
      assert.ok(!calls(g, 60.1, 0.2), g.id + ' stopped car beyond 60 m')
      slow++
    }
  }
  assert.ok(slow > 20, 'stopped-car edge tested at ' + slow + ' gates')
})

// ---- Bad plans and bad calls fail at construction or at the call, and name the signal ----
const bad = (edit: (n: Network) => void, pattern: RegExp, base: () => Network = mini) => {
  const n = base()
  edit(n)
  assert.throws(() => new Traffic(n, 0), pattern)
}
test('R1 a plan with a value that is not a number fails to start and names the signal', () => {
  // A lane speed that is not usable is caught on the lane, before any plan is made.
  bad((n) => (n.paths[1].speedMps = NaN), /차로 속도 오류: A = NaN/)
  bad((n) => (n.paths[3].speedMps = NaN), /차로 속도 오류: D = NaN/)
  bad((n) => delete (n.paths[3] as { speedMps?: number }).speedMps, /차로 속도 오류: D = undefined/)
  bad((n) => (n.entries[0].interval = 1e-320), /신호 계획 오류: x 0 .*유량비 Infinity/)
  bad((n) => (n.entries[0].interval = NaN), /진입 간격 오류: P/)
  bad((n) => (n.signals[0].phases[0].seconds = NaN), /신호 현시 오류: x 0 시간/)
  bad((n) => (n.signals[0].phases[1].seconds = 0), /신호 현시 오류: x 1 시간/)
  bad((n) => (n.signals[0].phases[2].seconds = Infinity), /신호 현시 오류: x 2 시간/)
  bad(
    (n) => ((n.signals[0].phases[0] as { allow?: string[] }).allow = undefined),
    /신호 현시 오류: x 0/,
  )
})

test('R2 a signal with no vehicle phase, a stray allow id, or a gate no phase lets through fails to start', () => {
  bad(
    (n) => (n.signals[0].phases = [{ seconds: 20, kind: 'clear', allow: [] }]),
    /신호 현시 오류: x 차량 현시 없음/,
  )
  bad((n) => n.signals[0].phases[0].allow.push('zz'), /신호 현시 오류: x 0 구역 밖 진입로 zz/)
  bad(
    (n) => (n.signals[0].phases[1].allow = ['a']),
    /신호 현시 오류: x 어느 현시도 허용하지 않는 진입로 b/,
  )
  for (const s of [data.signals[0]])
    bad(
      (n) => (n.signals[0].phases.find((p) => p.kind === 'veh')!.allow = ['no-such-gate']),
      new RegExp('신호 현시 오류: ' + s.id + ' '),
      () => structuredClone(data),
    )
})

test('R3 a successor that is not a car lane, or a cycle of lanes, fails to start and names the lanes', () => {
  bad((n) => n.paths[1].next.push('nowhere'), /다음 차로 오류: A -> nowhere/)
  bad((n) => (n.paths[3].next = ['A']), /경로 순환: .*A/)
})

test('R4 phases that cannot give every vehicle phase its 7 s floor fail to start', () => {
  // Cycle 4 + 4 + 4 = 12, fixed = 3 + 3 + 4 = 10, rest = 2 s for two phases that need 7 s each.
  bad(
    (n) => (n.signals[0].phases.forEach((p) => (p.seconds = 4)), undefined),
    /신호 계획 오류: x 남는 시간 2 s/,
  )
  // Exactly 14 s of rest is still fine: cycle 24, both greens 7 s.
  const ok = mini({ seconds: [10, 10, 4] })
  assert.doesNotThrow(() => new Traffic(ok, 0))
  near(planOf(ok).ph[0].green + planOf(ok).ph[1].green, 14, 'rest', 1e-9)
})

test('R5 cycleMax and force reject an unknown signal, mode, phase and time', () => {
  const t = new Traffic(mini(), 0)
  const s = t.signals
  assert.throws(() => s.cycleMax('no-such'), /신호 없음: no-such/)
  assert.throws(() => s.force('no-such', 0, 'green', 5), /신호 없음: no-such/)
  assert.throws(() => s.force('x', 0, 'yellow' as 'green', 10), /신호 현시 오류: x 0 yellow/)
  assert.throws(() => s.force('x', 7, 'green', 10), /신호 현시 오류: x 7/)
  assert.throws(() => s.force('x', 0, 'fixed', 3), /신호 현시 오류: x 0 fixed/)
  assert.throws(() => s.force('x', 2, 'green', 3), /신호 현시 오류: x 2 green/)
  for (const left of [NaN, Infinity, -1])
    for (const [phase, mode] of [
      [0, 'green'],
      [0, 'amber'],
      [2, 'fixed'],
    ] as const)
      assert.throws(() => s.force('x', phase, mode, left), /신호 시간 오류: x /)
  const pl = s.plans[0]
  // green: left counts the amber, so it runs from Y up to gmax + Y; amber 0..Y; fixed 0..dur.
  const [lo, hi] = [pl.ph[0].Y, pl.ph[0].gmax + pl.ph[0].Y]
  assert.throws(() => s.force('x', 0, 'green', lo - 0.01), /신호 시간 오류: x 0 green/)
  assert.throws(() => s.force('x', 0, 'green', hi + 0.01), /신호 시간 오류: x 0 green/)
  assert.throws(() => s.force('x', 0, 'amber', pl.ph[0].Y + 0.01), /신호 시간 오류: x 0 amber/)
  assert.throws(() => s.force('x', 2, 'fixed', 4.01), /신호 시간 오류: x 2 fixed/)
  for (const left of [lo, (lo + hi) / 2, hi]) assert.doesNotThrow(() => s.force('x', 0, 'green', left))
  assert.doesNotThrow(() => s.force('x', 0, 'amber', 0))
  assert.doesNotThrow(() => s.force('x', 2, 'fixed', 4))
  // After a rejected call the signal is where it was.
  s.force('x', 1, 'amber', 2)
  assert.throws(() => s.force('x', 0, 'green', NaN))
  assert.equal(pl.i, 1)
  assert.equal(pl.mode, 'amber')
})

test('R6 the interval and kind checks still come before the plan checks', () => {
  bad((n) => {
    n.entries[0].interval = 0
    n.signals[0].phases = []
  }, /진입 간격 오류: P = 0/)
  bad((n) => {
    ;(n.signals[0].phases[0] as { kind: string }).kind = 'green'
    n.signals[0].phases[1].allow = ['a']
  }, /신호 현시 오류: x 0 green/)
})

// ---- T4r pre-work: caps and weights pinned on small networks, and the amber check ----
// Layout of mini(), with an optional second approach in the first phase (a2) and a second successor of A (F).
const wide = (o: { seconds?: number[]; twoA?: boolean; aSplit?: number[] } = {}): Network => {
  const [ta, tb, tc] = o.seconds ?? [36, 30, 4]
  const lane = (
    id: string,
    points: [number, number, number][],
    speed: number,
    next: string[],
    split?: number[],
  ) => ({
    id,
    mode: 'car' as const,
    points,
    stops: [],
    name: id,
    speedMps: speed,
    next,
    split,
    sM: [],
    sourceWayIds: [],
  })
  const move = (id: string, enter: string, exit: string, conflicts: string[], group: string) => ({
    id,
    enter,
    exit: [exit],
    sM: 90,
    clearM: 20,
    group,
    conflicts,
  })
  const paths = [
    lane(
      'P',
      [
        [-300, 0, -300],
        [-300, 0, -200],
      ],
      8,
      o.twoA ? ['A', 'A2', 'B'] : ['A', 'B'],
      o.twoA ? [0.5, 0.2, 0.3] : [0.7, 0.3],
    ),
    lane(
      'A',
      [
        [-100, 0, 0],
        [100, 0, 0],
      ],
      8,
      o.aSplit ? ['D', 'F'] : ['D'],
      o.aSplit,
    ),
    lane(
      'B',
      [
        [0, 0, -100],
        [0, 0, 100],
      ],
      8,
      ['E'],
    ),
    lane(
      'D',
      [
        [100, 0, 0],
        [300, 0, 0],
      ],
      4,
      [],
    ),
    lane(
      'E',
      [
        [0, 0, 100],
        [0, 0, 300],
      ],
      6,
      [],
    ),
    lane(
      'F',
      [
        [100, 0, 0],
        [300, 0, 50],
      ],
      8,
      [],
    ),
  ]
  const moves = [
    move('a', 'A', 'D', ['b'], 'ga'),
    move('b', 'B', 'E', o.twoA ? ['a', 'a2'] : ['a'], 'b'),
  ]
  if (o.twoA) {
    paths.push(
      lane(
        'A2',
        [
          [-100, 0, 10],
          [100, 0, 10],
        ],
        8,
        ['D2'],
      ),
      lane(
        'D2',
        [
          [100, 0, 10],
          [300, 0, 10],
        ],
        4,
        [],
      ),
    )
    moves.push(move('a2', 'A2', 'D2', ['b'], 'ga'))
  }
  return {
    paths,
    junctions: [{ id: 'x', kind: 'signal', movements: moves }],
    signals: [
      {
        id: 'x',
        phases: [
          { seconds: ta, kind: 'veh', allow: o.twoA ? ['a', 'a2'] : ['a'] },
          { seconds: tb, kind: 'veh', allow: ['b'] },
          { seconds: tc, kind: 'clear', allow: [] },
        ],
      },
    ],
    entries: [{ id: 'P', interval: 4 }],
  }
}

test('GX a short data cycle caps the maximum green at GX times the planned green', () => {
  // Cycle 20 + 20 + 4 = 44, fixed = 10, rest = 34: (85 - 10) / 34 = 2.2 is above the cap, so k = GX.
  assert.equal(GX, 1.5)
  const t = new Traffic(wide({ seconds: [20, 20, 4] }), 0)
  for (const p of t.signals.plans[0].ph.slice(0, 2)) near(p.gmax, GX * p.green, 'gmax', 1e-9)
  near(t.signals.cycleMax('x'), 10 + GX * 34, 'cycleMax', 1e-9)
})

test('X3 two approaches in one phase: the phase follows the busier one, not the sum', () => {
  // a: 450 veh/h x 2.575 / 3600 = 0.321875, a2: 180 x 2.575 / 3600 = 0.12875, b: 270 x 2 / 3600 = 0.15.
  const pl = planOf(wide({ twoA: true }))
  near(pl.ph[0].y, 0.321875, 'y of the two-approach phase', 1e-9)
  near(pl.ph[1].y, 0.15, 'y of b', 1e-9)
  near(pl.ph[0].green, (60 * 0.321875) / 0.471875, 'green of the two-approach phase')
})

test('X4 one approach with two successors at 0.7 / 0.3: the headway is weighted by the split', () => {
  // D at 4 m/s: 0.85 + 6.9 / 4 = 2.575 s. F at 8 m/s: 0.85 + 6.9 / 8 = 1.7125 s. h = 0.7 x 2.575 + 0.3 x 1.7125 = 2.31625 s.
  const pl = planOf(wide({ aSplit: [0.7, 0.3] }))
  near(pl.ph[0].y, (630 * 2.31625) / 3600, 'y A', 1e-9)
})

test('X3b the busier approach listed second still sets the phase (both orders)', () => {
  // Same flows as X3 with the two first-phase approaches swapped: a gets 180 veh/h, a2 gets 450 veh/h.
  for (const split of [
    [0.5, 0.2, 0.3],
    [0.2, 0.5, 0.3],
  ]) {
    const n = wide({ twoA: true })
    n.paths[0].split = split
    near(planOf(n).ph[0].y, 0.321875, 'y of the two-approach phase, split ' + split, 1e-9)
  }
})

test('R7 a NaN approach speed blames the amber and names the phase before the rest check', () => {
  const t = new Traffic(mini(), 0)
  t.lanes.get('A')!.source.speedMps = NaN
  assert.throws(() => new Signals(mini(), t.gates, t.lanes), /신호 계획 오류: x 0 황색 NaN/)
  t.lanes.get('A')!.source.speedMps = 8
  t.lanes.get('B')!.source.speedMps = NaN
  assert.throws(() => new Signals(mini(), t.gates, t.lanes), /신호 계획 오류: x 1 황색 NaN/)
  t.lanes.get('B')!.source.speedMps = 8
  assert.doesNotThrow(() => new Signals(mini(), t.gates, t.lanes))
  // A clear phase in front moves both vehicle phases by one place: the message names the place in the plan.
  const late = () => {
    const n = mini()
    n.signals[0].phases = [n.signals[0].phases[2], n.signals[0].phases[0], n.signals[0].phases[1]]
    return n
  }
  const t2 = new Traffic(late(), 0)
  t2.lanes.get('A')!.source.speedMps = NaN
  assert.throws(() => new Signals(late(), t2.gates, t2.lanes), /신호 계획 오류: x 1 황색 NaN/)
  t2.lanes.get('A')!.source.speedMps = 8
  t2.lanes.get('B')!.source.speedMps = NaN
  assert.throws(() => new Signals(late(), t2.gates, t2.lanes), /신호 계획 오류: x 2 황색 NaN/)
})

// Three vehicle phases with flow ratios 4 : 1 : 0.5 (entries every 4, 16 and 32 s), cycle 49 s, fixed 9 s, rest 40 s.
// Shares of the rest: 29.09, 7.27, 3.64. The third sits under the floor; with its 7 s taken out the second
// would get 6.6 s, so it falls too, and only the first is left to take the rest: 26, 7, 7.
const cascade = (): Network => {
  const lane = (id: string, points: number[][], next: string[]) => ({
    id,
    mode: 'car' as const,
    points,
    stops: [],
    name: id,
    speedMps: 8,
    next,
    sM: [],
    sourceWayIds: [],
  })
  const move = (id: string, enter: string, exit: string, conflicts: string[]) => ({
    id,
    enter,
    exit: [exit],
    sM: 90,
    clearM: 20,
    group: id,
    conflicts,
  })
  const row = (z: number) => [
    [-100, 0, z],
    [100, 0, z],
  ]
  const out = (z: number) => [
    [100, 0, z],
    [300, 0, z],
  ]
  return {
    paths: [
      lane('A', row(0), ['D']),
      lane('B', row(20), ['E']),
      lane('C', row(40), ['F']),
      lane('D', out(0), []),
      lane('E', out(20), []),
      lane('F', out(40), []),
    ],
    junctions: [
      {
        id: 'x',
        kind: 'signal',
        movements: [move('a', 'A', 'D', ['b']), move('b', 'B', 'E', ['a']), move('c', 'C', 'F', [])],
      },
    ],
    signals: [
      {
        id: 'x',
        phases: [
          { seconds: 17, kind: 'veh', allow: ['a'] },
          { seconds: 16, kind: 'veh', allow: ['b'] },
          { seconds: 16, kind: 'veh', allow: ['c'] },
        ],
      },
    ],
    entries: [
      { id: 'A', interval: 4 },
      { id: 'B', interval: 16 },
      { id: 'C', interval: 32 },
    ],
  }
}
test('E10d a floor that pushes a second phase under 7 s floors that one too (two passes, no reshare needed)', () => {
  const pl = planOf(cascade())
  const g = pl.ph.map((p) => p.green)
  near(g[0], 26, 'A takes what is left ' + g, 1e-9)
  near(g[1], 7, 'B is floored by the second pass ' + g, 1e-9)
  near(g[2], 7, 'C is floored by the first pass ' + g, 1e-9)
  near(
    pl.ph.reduce((s, p) => s + p.green + p.Y, 0),
    49,
    'cycle',
    1e-9,
  )
})

// The six-pass loop in Signals.allocate floors at least one more phase per pass and ends on a pass that floors none,
// unless it runs out of passes. With six vehicle phases or fewer the last pass has a single free phase, which takes
// everything left (it is never under the floor), so the branch that hands back what the last floors took stays
// unreached: it needs seven or more vehicle phases. This plan is a phase plan of twelve, and it reaches it.
test('E10e a plan that still floors a phase on the sixth pass hands the excess back and the cycle stays exact', () => {
  const y = [0.57, 0.66, 0.665, 0.003, 0.763, 0.116, 0.003, 0.003, 0.003, 0.365, 0.393, 0.645]
  const Y = 3,
    rest = 85
  const ph = y.map((flow) => ({ kind: 'veh' as const, dur: 0, Y, y: flow, green: 0, gmin: 0, gmax: 0 }))
  const allocate = (Signals.prototype as unknown as { allocate: (...a: unknown[]) => void }).allocate
  allocate.call({}, 'twelve', ph, rest + Y * y.length)
  const total = ph.reduce((s, p) => s + p.green, 0)
  near(total, rest, 'the greens fill the data cycle', 1e-9)
  const floored = ph.filter((p) => p.green === 7)
  assert.equal(floored.length, 11, 'eleven phases sit on the floor, one takes the rest')
  const [big] = ph.filter((p) => p.green !== 7)
  near(big.green, rest - 7 * 11, 'the free phase gets what the floors leave', 1e-9)
})
