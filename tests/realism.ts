// Measurement kit for the traffic model. It only reads the simulation: the
// per-vehicle state lives in a Map, so running it never changes a result.
import type { Gate, Lane, Passage, Traffic, Vehicle } from '../src/sim/traffic'

export function body(v: Vehicle) {
  const [x, y, z] = v.at(v.d),
    [tx, , tz] = v.direction(v.d)
  return { x, y, z, tx, tz, r: v.half, w: v.model.width / 2, h: v.model.height, car: v }
}
export type Car = ReturnType<typeof body>
// Four separating axes on the actual rotated vehicle rectangles; elevations
// are compared first to avoid labelling a viaduct as an intersection.
export function apart(a: Car, b: Car) {
  const dx = b.x - a.x,
    dz = b.z - a.z
  const dot = Math.abs(a.tx * b.tx + a.tz * b.tz),
    sin = Math.abs(a.tx * b.tz - a.tz * b.tx)
  return (
    Math.abs(dx * a.tx + dz * a.tz) > a.r + dot * b.r + sin * b.w ||
    Math.abs(dz * a.tx - dx * a.tz) > a.w + dot * b.w + sin * b.r
  )
}

export const cell = (x: number, z: number) => Math.floor(x / 12) * 512 + Math.floor(z / 12)
// Bodies on a 12 m grid, heights compared first. Calls hit() once per
// overlapping pair and returns the number of SAT checks.
export function touching(
  cars: Vehicle[],
  hit: (a: Car, b: Car) => void,
  grid = new Map<number, Car[]>(),
) {
  let checks = 0
  for (const v of cars) {
    const a = body(v)
    const i = cell(a.x, a.z)
    for (let x = -512; x <= 512; x += 512)
      for (let z = -1; z <= 1; z++) {
        const near = grid.get(i + x + z)
        if (!near) continue
        for (const b of near) {
          if (a.y > b.y + b.h || b.y > a.y + a.h) continue
          checks++
          if (!apart(a, b) && !apart(b, a)) hit(a, b)
        }
      }
    const list = grid.get(i)
    if (list) list.push(a)
    else grid.set(i, [a])
  }
  return checks
}
// Safety audits that must stay at 0; measure-traffic.mjs fails the run on any of them.
export const SAFETY = [
  'red',
  'conflicts',
  'lost',
  'longWait',
  'hardBrakes',
  'stalled',
  'offLane',
  'ledger',
  'dropped',
  'clamps',
  'busClamps',
  'amberStrand',
  'lateBar',
  'boxBreaks',
  'latePinch',
  'pinchForced',
  'mergeViolations',
  'mergeInversions',
] as const

type Contact = { time: number; a: string; b: string }
const kindOf = (kind: number, type: string) => (kind === 3 ? 'bus' : type)

// Bins of width w from 0; the last bin also takes everything above it.
class Hist {
  bins: Float64Array
  n = 0
  constructor(
    private w: number,
    size: number,
  ) {
    this.bins = new Float64Array(size)
  }
  add(x: number) {
    this.bins[Math.min(this.bins.length - 1, Math.floor(x / this.w))]++
    this.n++
  }
  // Centre of the bin that holds quantile p; null without data.
  q(p: number) {
    if (!this.n) return null
    let c = 0
    for (let i = 0; i < this.bins.length; i++) {
      c += this.bins[i]
      if (c >= p * this.n) return +(i * this.w + this.w / 2).toFixed(2)
    }
    return null
  }
}

// No data reads as null, never as a value inside a band.
const r2 = (x: number) => (Number.isFinite(x) ? +x.toFixed(2) : null)
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : NaN)
const pct = (a: number[], q: number) => {
  const s = [...a].sort((x, y) => x - y)
  return a.length ? r2(s[Math.min(s.length - 1, Math.floor(q * s.length))]) : null
}

// Heading change per metre, smoothed. The lane is padded with its only
// neighbour (or a straight extension) so a joint is not read as a kink.
function headK(pts: number[][], sig: number) {
  const n = pts.length,
    th = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const a = pts[Math.max(0, i - 1)],
      b = pts[Math.min(n - 1, i + 1)]
    th[i] = Math.atan2(b[2] - a[2], b[0] - a[0])
  }
  for (let i = 1; i < n; i++) {
    while (th[i] - th[i - 1] > Math.PI) th[i] -= 2 * Math.PI
    while (th[i] - th[i - 1] < -Math.PI) th[i] += 2 * Math.PI
  }
  const K = Math.ceil(3 * sig),
    w: number[] = []
  for (let k = -K; k <= K; k++) w.push(Math.exp(-(k * k) / (2 * sig * sig)))
  const sm = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    let a = 0,
      ws = 0
    for (let k = -K; k <= K; k++) {
      const j = i + k
      if (j < 0 || j >= n) continue
      a += w[k + K] * th[j]
      ws += w[k + K]
    }
    sm[i] = a / ws
  }
  const kap = new Float64Array(n)
  for (let i = 0; i < n; i++) kap[i] = Math.abs(sm[Math.min(n - 1, i + 1)] - sm[Math.max(0, i - 1)]) / 2
  return kap
}
// Gaussian sigma (m) and padding (ceil(3 sigma) + 2 m, as planned for T2c).
const SIGMA = 4,
  PAD = Math.ceil(3 * SIGMA) + 2
const one = (q: Lane[]) => (q.length === 1 ? q[0] : null)
// Straight extension beyond p0, away from p1.
const ext = (p0: number[], p1: number[], over: number) => [
  p0[0] + (p0[0] - p1[0]) * over,
  0,
  p0[2] + (p0[2] - p1[2]) * over,
]
function curvature(t: Traffic) {
  const preds = new Map<Lane, Lane[]>([...t.lanes.values()].map((l) => [l, []]))
  for (const l of t.lanes.values()) for (const n of l.next) preds.get(n)!.push(l)
  const out = new Map<Lane, Float64Array>()
  for (const l of t.lanes.values()) {
    const L = l.length,
      pts: number[][] = []
    const pre = one(preds.get(l)!),
      nxt = one(l.next)
    for (let s = -PAD; s <= L + PAD + 1e-9; s += 1) {
      let p: number[]
      if (s < 0) {
        if (pre && pre.length + s >= 0) p = pre.at(pre.length + s)
        else if (pre) p = ext(pre.at(0), pre.at(1), -(pre.length + s))
        else p = ext(l.at(0), l.at(1), -s)
      } else if (s > L) {
        if (nxt && s - L <= nxt.length) p = nxt.at(s - L)
        else if (nxt) p = ext(nxt.at(nxt.length), nxt.at(nxt.length - 1), s - L - nxt.length)
        else p = ext(l.at(L), l.at(L - 1), s - L)
      } else p = l.at(s)
      pts.push(p)
    }
    const k = headK(pts, SIGMA),
      kap = new Float64Array(Math.floor(L) + 1)
    for (let s = 0; s <= Math.floor(L); s++) kap[s] = k[s + PAD]
    out.set(l, kap)
  }
  return out
}

interface Trip {
  t0: number
  free: number
  stops: number
  moving: boolean
}
interface Chain {
  g: Gate
  t0: number
  chain: { v: Vehicle; dist: number; k: number }[]
  cross: (number | null)[]
}
interface Per {
  sv?: number
  sa?: number
  trip?: Trip
  mstop?: Passage
}
interface Merge {
  stops: number
  stopSec: number
  maxWait: number
}

export interface RealismOptions {
  sat?: boolean
}

export class Realism {
  private per = new Map<Vehicle, Per>()
  private tick = 0
  private startSerial: number
  private maxDec = 0
  private dec465 = 0
  private jerk = new Hist(0.05, 4001)
  private boxStop = 0
  private peds = 0
  private ped600: number | null = null
  private peak = 0
  private series: number[] = []
  private prevState = new Map<Gate, string>()
  private sig: Gate[]
  private near = new Set<Gate>()
  // Signal gate -> distance before its line within which a car counts as using the green.
  private nearReach = new Map<Gate, number>()
  private open: Chain[] = []
  private queues: Chain[] = []
  private wasted = new Map<string, number>()
  private greenT = new Map<string, number>()
  // Report only: car-seconds at under 0.1 m/s, all cars and per signal zone (next gate line within 150 m).
  private stoppedAll = 0
  private stoppedZone = new Map<string, number>()
  // Per vehicle phase: zone, gate ids, green ticks and green ticks in which none of its gates had a car near
  // (the kit's near window, see near below; not the controller's detector reach).
  private phaseGreen = new Map<
    string,
    { zone: string; gates: string[]; green: number; wasted: number }
  >()
  private tripsDone: { ratio: number; stops: number }[] = []
  private spawnedBy = new Map<string, number>()
  private cyc = new Map<string, { n: number; sum: number; max: number; last: number }>()
  private qmax = new Map<string, number>()
  private merges = new Map<string, Merge>()
  private kap: Map<Lane, Float64Array>
  private lat = new Hist(0.01, 2001)
  private latLane = new Map<Lane, { n: number; over: number }>()
  private offLane = new Set<string>()
  private ledger = new Set<string>()
  private contacts = new Map<string, { n: number; last: number; events: Contact[] }>()
  private checks = 0
  // Drops during the warm-up, before the audit restarts; the report counts only what comes after.
  private droppedAtStart = new Map<string, number>()
  private sat: boolean
  private dt = 0
  constructor(
    public t: Traffic,
    options: RealismOptions = {},
  ) {
    this.sat = !!options.sat
    this.startSerial = t.serial
    for (const e of t.entries) this.droppedAtStart.set(e.lane.id, e.dropped)
    this.sig = [...t.gates.values()].filter((g) => g.signal)
    for (const g of this.sig) {
      this.prevState.set(g, g.state)
      this.nearReach.set(g, Math.max(30, 2.5 * t.lanes.get(g.enter)!.source.speedMps))
    }
    this.kap = curvature(t)
  }
  // One tick with the measurements around it. Returns the tick's own wall time in ms.
  step(dt: number) {
    this.dt = dt
    this.before(dt)
    const t0 = performance.now()
    this.t.tick(dt)
    const ms = performance.now() - t0
    this.sample(dt)
    return ms
  }
  // State at the end of the previous tick is what advance() sees: merge waits are read here.
  private before(dt: number) {
    for (const v of this.t.active) {
      const turn = v.turns[v.nextGate]
      if (!turn || turn.gate.signal || turn.line - (v.d + v.half) >= 60) continue
      const z = turn.gate.zone
      let m = this.merges.get(z)
      if (!m) this.merges.set(z, (m = { stops: 0, stopSec: 0, maxWait: 0 }))
      const p = this.state(v)
      if (v.speed < 0.1) {
        m.stopSec += dt
        if (p.mstop !== turn) {
          p.mstop = turn
          m.stops++
        }
      }
      m.maxWait = Math.max(m.maxWait, v.waiting)
    }
  }
  private state(v: Vehicle) {
    let p = this.per.get(v)
    if (!p) this.per.set(v, (p = {}))
    return p
  }
  private sample(dt: number) {
    const t = this.t,
      now = t.time,
      i = ++this.tick
    this.peak = Math.max(this.peak, t.active.length)
    for (const w of t.crossings) for (let j = 0; j < 2; j++) if (w.pose(j, 0).stride > 0) this.peds++
    if (i === Math.round(600 / dt)) this.ped600 = this.peds
    const near = this.near
    near.clear()
    for (const v of t.active) {
      const p = this.state(v)
      if (p.sv !== undefined) {
        const a = (v.speed - p.sv) / dt
        if (-a > this.maxDec) this.maxDec = -a
        if (-a > 4.65) this.dec465++
        if (p.sa !== undefined) this.jerk.add(Math.abs(a - p.sa) / dt)
        p.sa = a
      }
      p.sv = v.speed
      if (v.speed < 0.1) {
        this.stoppedAll += dt
        const stop = v.turns[v.nextGate]
        if (stop && stop.gate.signal && stop.line - v.d < 150)
          this.stoppedZone.set(stop.gate.zone, (this.stoppedZone.get(stop.gate.zone) ?? 0) + dt)
      }
      const lane = v.lane
      if (v.s < -0.001 || v.s > lane.length + 0.001 || !Number.isFinite(v.d) || v.previous > v.d)
        this.offLane.add(v.id + '@' + lane.id)
      if (v.held && !v.held.gate.occupants.has(v)) this.ledger.add(v.id)
      const k = this.kap.get(lane)!
      const al = v.speed * v.speed * k[Math.min(k.length - 1, Math.max(0, Math.round(v.s)))]
      this.lat.add(al)
      let lr = this.latLane.get(lane)
      if (!lr) this.latLane.set(lane, (lr = { n: 0, over: 0 }))
      lr.n++
      if (al > 3) lr.over++
      if (v.serial > this.startSerial && !p.trip) {
        let free = 0
        for (const l of v.itinerary) free += l.length / v.freeSpeed(l)
        p.trip = { t0: now, free, stops: 0, moving: true }
        const e = v.itinerary[0].id
        this.spawnedBy.set(e, (this.spawnedBy.get(e) || 0) + 1)
      }
      const r = p.trip
      if (r) {
        if (r.moving && v.speed < 0.1) {
          r.moving = false
          r.stops++
        } else if (!r.moving && v.speed > 1) r.moving = true
      }
      if (v.held && v.held.gate.signal && v.speed < 0.1) this.boxStop += dt
      const turn = v.turns[v.nextGate]
      if (turn && turn.gate.signal) {
        const dist = turn.line - (v.d + v.half)
        if (dist >= -1 && dist <= this.nearReach.get(turn.gate)!) near.add(turn.gate)
      }
      if (v.held && v.held.gate.signal && v.d + v.half - v.held.line < 1) near.add(v.held.gate)
    }
    if (i % 20 === 0) {
      const alive = new Set(t.active)
      for (const [v, p] of this.per) {
        if (alive.has(v)) continue
        if (p.trip && !v.bus)
          this.tripsDone.push({ ratio: (now - p.trip.t0) / p.trip.free, stops: p.trip.stops })
        this.per.delete(v)
      }
    }
    for (const pl of t.signals.plans) {
      const ph = pl.ph[pl.i]
      if (ph.kind !== 'veh' || pl.mode !== 'green') continue
      const key = pl.id + '|' + pl.i
      let e = this.phaseGreen.get(key)
      if (!e)
        this.phaseGreen.set(
          key,
          (e = { zone: pl.id, gates: ph.gates.map((g) => g.id), green: 0, wasted: 0 }),
        )
      e.green++
      if (!ph.gates.some((g) => near.has(g))) e.wasted++
    }
    for (const g of this.sig) {
      if (g.state === 'green') {
        this.greenT.set(g.zone, (this.greenT.get(g.zone) || 0) + 1)
        if (!near.has(g)) this.wasted.set(g.zone, (this.wasted.get(g.zone) || 0) + 1)
      }
      const ps = this.prevState.get(g)
      if (ps === 'red' && g.state !== 'red') {
        const c: Chain['chain'] = []
        for (const v of t.active) {
          const turn = v.turns[v.nextGate]
          if (turn && turn.gate === g && v.speed < 0.5)
            c.push({ v, dist: turn.line - (v.d + v.half), k: v.nextGate })
        }
        c.sort((a, b) => a.dist - b.dist)
        const chain: Chain['chain'] = []
        let rear = 0
        for (const q of c) {
          if (!chain.length ? q.dist > 9 : q.dist - rear > 9) break
          chain.push(q)
          rear = q.dist + q.v.model.length
        }
        if (chain.length) this.open.push({ g, t0: now, chain, cross: chain.map(() => null) })
        this.qmax.set(g.id, Math.max(this.qmax.get(g.id) || 0, chain.length))
        const c0 = this.cyc.get(g.id)
        if (c0) {
          c0.n++
          c0.sum += now - c0.last
          c0.max = Math.max(c0.max, now - c0.last)
          c0.last = now
        } else this.cyc.set(g.id, { n: 0, sum: 0, max: 0, last: now })
      }
      if (ps !== 'red' && g.state === 'red')
        for (let k = this.open.length - 1; k >= 0; k--)
          if (this.open[k].g === g) {
            this.queues.push(this.open[k])
            this.open.splice(k, 1)
          }
      this.prevState.set(g, g.state)
    }
    for (const o of this.open)
      o.chain.forEach((q, j) => {
        if (o.cross[j] === null && q.v.nextGate > q.k) o.cross[j] = now - o.t0
      })
    if (i % Math.round(1800 / dt) === 0) this.series.push(t.active.length)
    if (this.sat && i % 2 === 0) this.contactCheck(now)
  }
  private contactCheck(now: number) {
    this.checks += touching(this.t.active, (a, b) => {
      const la = a.car.lane.id,
        lb = b.car.lane.id
      const ka = kindOf(a.car.kind, a.car.model.type),
        kb = kindOf(b.car.kind, b.car.model.type)
      const key =
        (la < lb ? la + '|' + lb : lb + '|' + la) + '#' + (ka < kb ? ka + '|' + kb : kb + '|' + ka)
      let c = this.contacts.get(key)
      if (!c) this.contacts.set(key, (c = { n: 0, last: -Infinity, events: [] }))
      c.n++
      // A new event starts when more than 1 s has passed since the last sample.
      if (now - c.last > 1 && c.events.length < 50)
        c.events.push({
          time: +now.toFixed(2),
          a: `${a.car.id} ${la}@${a.car.s.toFixed(1)} ${a.car.model.type}`,
          b: `${b.car.id} ${lb}@${b.car.s.toFixed(1)} ${b.car.model.type}`,
        })
      c.last = now
    })
  }
  report(hours: number) {
    const t = this.t
    const hs: number[] = [],
      hsCar: number[] = [],
      firsts: number[] = [],
      t3: number[] = []
    for (const o of this.queues) {
      if (o.cross[0] !== null) firsts.push(o.cross[0])
      if (o.chain.length >= 5 && o.cross.slice(0, 5).every((x) => x !== null)) {
        t3.push(o.cross[2]!)
        for (let j = 3; j < o.chain.length && o.cross[j] !== null; j++) {
          const h = o.cross[j]! - o.cross[j - 1]!
          hs.push(h)
          if (o.chain[j].v.kind < 2 && o.chain[j - 1].v.kind < 2) hsCar.push(h)
        }
      }
    }
    const hsat = mean(hs)
    const W: Record<string, number> = {}
    for (const [z, n] of this.greenT) W[z] = +((this.wasted.get(z) || 0) / n).toFixed(2)
    const Wv = Object.values(W)
    let mStops = 0,
      mSec = 0
    const zones: Record<string, [number, number, number]> = {}
    for (const [z, m] of this.merges) {
      zones[z] = [m.stops, Math.round(m.stopSec), +m.maxWait.toFixed(1)]
      mStops += m.stops
      mSec += m.stopSec
    }
    const entries: Record<string, { achieved: number; dropped: number }> = {}
    for (const e of t.entries) {
      const id = e.lane.id,
        nominal = (hours * 3600) / e.gap
      entries[id] = {
        achieved: +((this.spawnedBy.get(id) || 0) / nominal).toFixed(3),
        dropped: e.dropped - (this.droppedAtStart.get(id) ?? 0),
      }
    }
    const lanesOver3 = [...this.latLane.values()].filter((r) => r.over / r.n > 0.01).length
    const cycleMax = [...this.cyc]
      .map(
        ([k, c]) =>
          [k, c.n ? Math.round(c.sum / c.n) : 0, Math.round(c.max)] as [string, number, number],
      )
      .sort((a, b) => b[2] - a[2])
      .slice(0, 4)
    const contacts: Record<string, { n: number; events: Contact[] }> = {}
    for (const [k, c] of this.contacts) contacts[k] = { n: c.n, events: c.events }
    const a = t.audit as unknown as Record<string, unknown>
    // A missing audit field is a bug in the kit or the sim, never a zero.
    const field = (k: string) => {
      if (a[k] === undefined) throw new Error('audit field missing: ' + k)
      return a[k]
    }
    const list = (k: string) => (field(k) as string[]).length
    const num = (k: string) => field(k) as number
    const mergeWaitMax = this.merges.size
      ? Math.max(...[...this.merges.values()].map((m) => m.maxWait))
      : null
    return {
      safety: {
        red: list('red'),
        conflicts: list('conflicts'),
        lost: list('lost'),
        longWait: list('longWait'),
        hardBrakes: num('hardBrakes'),
        stalled: list('stalled'),
        offLane: this.offLane.size,
        ledger: this.ledger.size,
        // After the warm-up, like the audit and the per-entry counts in detail.entries.
        dropped: num('dropped'),
        contacts,
        contactChecks: this.checks,
        maxWait: +num('maxWait').toFixed(1),
        completed: num('completed'),
        clamps: num('clamps'),
        busClamps: num('busClamps'),
        // Report only, never asserted. Counts turns (once per car per junction), not ticks.
        boxCommits: num('boxCommits'),
        amberStrand: num('amberStrand'),
        lateBar: num('lateBar'),
        boxBreaks: num('boxBreaks'),
        latePinch: num('latePinch'),
        pinchForced: num('pinchForced'),
        mergeViolations: num('mergeViolations'),
        mergeRevokes: num('mergeRevokes'),
        mergeInversions: num('mergeInversions'),
        // Report only: the smallest gap (m) to the car in front at the merge point, within 40 m of it (null when no car followed).
        mergeGapMin: Number.isFinite(num('mergeGapMin')) ? +num('mergeGapMin').toFixed(2) : null,
        // Report only: cars refused a pinch (once per car per pinch) and the longest wait for a claim (s).
        pinchRefusals: num('pinchRefusals'),
        pinchWaitMax: +num('pinchWaitMax').toFixed(1),
        // Report only: a go on amber taken back, and the longest wait for room beyond a junction outside red (s).
        amberRevoke: num('amberRevoke'),
        holdMax: +num('holdMax').toFixed(1),
        // Report only: vehicle-ticks wanting 4.5 m/s² or more, by what set the acceleration.
        floorLeader: (field('floor') as number[])[1],
        floorBar: (field('floor') as number[])[2],
        floorNext: (field('floor') as number[])[3],
        floorBus: (field('floor') as number[])[4],
        floorBend: (field('floor') as number[])[5],
      },
      tags: { boxCommits: 'turns (once per car per junction), report only' },
      realism: {
        peak: this.peak,
        ped600: this.ped600,
        maxDec: r2(this.maxDec),
        dec465: this.dec465,
        jerkP99: this.jerk.q(0.99),
        jerkP999: this.jerk.q(0.999),
        queues5: t3.length,
        hsat: r2(hsat),
        hsatCar: r2(mean(hsCar)),
        startLost: r2(mean(t3) - 3 * hsat),
        first50: pct(firsts, 0.5),
        first90: pct(firsts, 0.9),
        wastedMean: r2(mean(Wv)),
        wastedMax: Wv.length ? Math.max(...Wv) : null,
        boxStop: Math.round(this.boxStop),
        // Report only: stopped car-seconds per hour of all cars.
        stopped: Math.round(this.stoppedAll / hours),
        tripsN: this.tripsDone.length,
        tripRatio: r2(mean(this.tripsDone.map((r) => r.ratio))),
        tripStops: r2(mean(this.tripsDone.map((r) => r.stops))),
        mergeStops: mStops,
        mergeStopSec: Math.round(mSec),
        mergeWaitMax: mergeWaitMax === null ? null : +mergeWaitMax.toFixed(1),
        latP99: this.lat.q(0.99),
        latP999: this.lat.q(0.999),
        latLanesOver3: lanesOver3,
        entriesMin: Math.min(...Object.values(entries).map((e) => e.achieved)),
        entriesMax: Math.max(...Object.values(entries).map((e) => e.achieved)),
      },
      detail: {
        cycleMax,
        mergeZones: zones,
        entries,
        // Report only. Lanes where more than 1 % of the vehicle-ticks exceed 3 m/s² of lateral acceleration: [id, share].
        latLanes: [...this.latLane]
          .filter(([, r]) => r.over / r.n > 0.01)
          .map(([l, r]) => [l.id, +(r.over / r.n).toFixed(3)])
          .sort(),
        // Report only. Stopped car-s/h of cars whose next signal gate is in this zone and within 150 m.
        stoppedZone: Object.fromEntries(
          [...this.stoppedZone].map(([z, s]) => [z, Math.round(s / hours)]).sort(),
        ),
        // Report only. Per vehicle phase (key zone|index): its gates, green seconds per hour (amber and fixed
        // phases are not counted) and the share of that green in which none of its gates had a car near. Near is
        // the kit's own window, not the controller's detector reach: a car whose next gate it is, from
        // max(30 m, 2.5 x the lane speed) before the stop line to 1 m past it, or a car held in the junction
        // behind it and less than 1 m past the line.
        phaseWasted: Object.fromEntries(
          [...this.phaseGreen]
            .sort((a, b) => (a[0] < b[0] ? -1 : 1))
            .map(([k, e]) => [
              k,
              {
                gates: e.gates,
                greenS: Math.round(((e.green * this.dt) / hours) * 10) / 10,
                wasted: +(e.wasted / e.green).toFixed(3),
              },
            ]),
        ),
        qmax: [...this.qmax].sort((x, y) => y[1] - x[1]).slice(0, 6),
      },
      series: this.series,
    }
  }
}
