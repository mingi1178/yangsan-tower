import { stationCrossings, type Crossing } from './crossing'
import { BusTrip, Queue } from './bus'
import type { BusService, Network, Movement, Point, Route } from '../model'
import { Plaza } from './toll'
import { Path, STEP, type Follow } from './path'
import { HZ, Signals } from './signals'
import { driver, FACTOR_MIN, FACTOR_SPAN, iidm, insertCapIIDM, type Driver } from './driver'
import { coverage, FORK_MIN } from './coverage'
import { HORIZON_MIN, networkCurves, RUN, windowOf } from './curves'
import { admit, mergePoint, setupMerges, type MergeZone, type Rank } from './merges'

export const vehicles = [
  { type: '승용차', length: 4.58, width: 1.83, height: 1.46 },
  { type: 'SUV', length: 4.76, width: 1.92, height: 1.77 },
  { type: '화물차', length: 6.54, width: 2.19, height: 3.05 },
  { type: '시내버스', length: 9.74, width: 2.47, height: 3.11 },
] as const
export const paints = [0xf4f6f4, 0xe4e8ea, 0x8d979c, 0x343e4a, 0x426581, 0xc3c4bd, 0xa83830, 0xeeb33c]

type State = 'red' | 'green' | 'amber'
export interface Gate extends Movement {
  zone: string
  signal: boolean
  state: State
  left: number
  /** Vehicles detected on the approach this tick (signal gates). */
  calls: number
  /** Detector length ahead of the stop line, m. */
  reach: number
  occupants: Set<Vehicle>
  blockers: Gate[]
  /** Every gate of the same zone, this one included. */
  zoneGates: Gate[]
  // Merge gates (src/sim/merges.ts): the right of way, the zone, the length of the entering lane, and the lanes
  // whose cars may be admitted here (the entering lane and its predecessors).
  rank: Rank
  mz?: MergeZone
  enterLen: number
  feed: Lane[]
}

/** Longest lane path a Vehicle follows; a longer one is a cycle or a bus line too long for it. */
export const MAX_LANES = 25
export class Lane extends Path {
  id: string
  gates: Gate[] = []
  next: Lane[] = []
  cars: Vehicle[] = []
  plaza?: Plaza
  /** Window (m) after a fork in which a follower also watches the other branch; default FORK_MIN. */
  forkW?: number
  /** Bends of the centre line as [s, kappa] pairs by rising s (src/sim/curves.ts). */
  bends: Float64Array = new Float64Array(0)
  /** Where the curvature binds, as [from, to, kappa] triples by rising from (src/sim/curves.ts): the speed limit along s. */
  runs: Float64Array = new Float64Array(0)
  /** The largest kappa of the runs (0: none): a driver for whom even that does not bind skips the lane. */
  kMax = 0
  /** No run on this lane or on any lane within its look-ahead after it: a car on it has no bend term to compute. */
  calm = false
  /** How far ahead (m) a car on this lane looks for runs (curves.ts horizonOf), at least HORIZON_MIN. */
  horizon = HORIZON_MIN
  pins: { P: Pinch; side: 0 | 1 }[] = []
  constructor(public source: Route) {
    super(source.points)
    this.id = source.id
    if (source.plaza) this.plaza = new Plaza(source.plaza)
  }
}
/**
 * Fastest speed at which a car may appear before its first gate when that gate is a signal that is not green: it is a
 * standing obstacle at the line, judged with the driver's own model (the entry cap for a leader of speed 0).
 */
function signalLineCap(p: Passage, half: number, free: number, d: Driver) {
  if (!p.gate.signal || p.gate.state === 'green') return Infinity
  return insertCapIIDM(free, Math.max(1e-3, p.line - half), 0, d)
}
/** mp: merge point along the route, set on first use (merge gates only). */
export type Passage = { gate: Gate; line: number; exit: number; mp?: number }
/** Two lanes whose bodies touch in a stretch no gate guards (see coverage.ts), with the cars that hold each side. */
export interface Pinch {
  lanes: [string, string]
  /** Centre positions along each side's lane that a car claims. */
  c: [[number, number], [number, number]]
  /** K[ka * 4 + kb]: a kind ka on side 0 can touch a kind kb on side 1. */
  K: Uint8Array
  claims: [Set<Vehicle>, Set<Vehicle>]
  refused: number
  maxWait: number
}
/** One car's pass through a pinch: the claim is asked for at enterC and given back at exitC (distances along its route). */
export interface PinchPass {
  P: Pinch
  side: 0 | 1
  enterC: number
  exitC: number
}
export class Vehicle {
  bus?: BusTrip
  /** False once the vehicle has left the simulation. */
  alive = true
  // Merge zipper: the passage this car was admitted for, the car admitted just before it (which it follows to the merge
  // point), and the passage for which a gap under 1 m was already counted.
  adm?: Passage
  mpred?: { v: Vehicle; turn: Passage }
  viol?: Passage
  previous = 0
  d = 0
  speed = 0
  brake = false
  waiting = 0
  itinerary: Lane[] = []
  starts: number[] = []
  turns: Passage[] = []
  // The pinches on the route for this car's kind, by distance; how many are behind it; how long it has waited for a claim.
  pins: PinchPass[] = []
  pinIndex = 0
  pwait = 0
  index = 0
  nextGate = 0
  held?: Passage
  leader?: Vehicle
  drv: Driver
  // Acceleration commanded in the last tick, and the start delay that has run (go) since the car could first move.
  cmd = 0
  // Curve runs (curves.ts). The cursor (bendAt, bendJ) is the first run, over the lanes from the one last entered, that
  // the car has not passed. bendV and bendEnd are the lowest limit and the end (distance along the itinerary) of the
  // arc passed last. holdFrom and holdOn remember, for the run the car is in, whether its arc is held. bendA is the
  // command of the bend term while it is on (bendOn): it moves at most BEND_JERK per second, down and up.
  bendAt = -1
  bendJ = 0
  bendEnd = 0
  bendV = 0
  holdFrom = NaN
  holdV = Infinity
  gapFrom = NaN
  gapV = Infinity
  bendA = 0
  bendOn = false
  // The lowest limit any run of the network sets for this driver, plus BEND_SLACK: sqrt(aLat / kTop) + BEND_SLACK. A
  // car that will still be below it when its command has fallen to 0 is asked by the bend term for at least BEND_GAIN
  // times the difference, so advance (6b) need not ask the term while its acceleration is no more than that. Set in
  // spawn; a vehicle built directly keeps 0, so for it the room test spares only a car that is not about to move.
  bendFloor = 0
  // The distance along the itinerary up to which the bend term cannot change (it returned Infinity and no run can reach
  // the car's reach before then): bendAcc is not asked again until the car is there.
  quiet = 0
  go = 0
  goHead = false
  prevWhy = 0
  // Amber decision at the turn amberTurn: go or stop. strand marks the turn that was already counted as stranded.
  amberTurn?: Passage
  amberGo = false
  strand?: Passage
  // The turn at which this car waits for room beyond the junction (hold), for how long it has waited at the line
  // (holdT: first car before the line, inside the judging window, outside red; time queued behind another held car does not count),
  // the turn at which it gave up (holdBroken), the turn at which it was let through because it could no longer
  // stop (commitTurn), and the turn it was last free to enter (freeTurn).
  hold?: Passage
  holdT = 0
  holdBroken?: Passage
  commitTurn?: Passage
  freeTurn?: Passage
  total = 0
  // Progress mark for the stalled audit: last distance and time at which 2 m were gained.
  markD = 0
  markT = 0
  stalled = false
  model: (typeof vehicles)[number]
  constructor(
    public serial: number,
    first: Lane,
    public kind: number,
    public paint: number,
    public factor: number,
    rand: () => number,
    service?: BusService,
  ) {
    if (service) this.bus = new BusTrip(service, serial)
    this.model = vehicles[kind]
    this.drv = driver(serial, kind, factor)
    let lane: Lane | undefined = first
    while (lane) {
      this.itinerary.push(lane)
      this.starts.push(this.total)
      for (const g of lane.gates) {
        const line = this.total + g.sM
        this.turns.push({ gate: g, line, exit: line + g.clearM })
      }
      for (const { P, side } of lane.pins) {
        let hits = false
        for (let o = 0; o < 4; o++) if (side === 0 ? P.K[kind * 4 + o] : P.K[o * 4 + kind]) hits = true
        if (hits)
          this.pins.push({
            P,
            side,
            enterC: this.total + P.c[side][0],
            exitC: this.total + P.c[side][1],
          })
      }
      this.total += lane.length
      if (this.itinerary.length > MAX_LANES)
        throw new Error('경로 순환: ' + first.id + ' 에서 출발한 경로가 ' + MAX_LANES + ' 차로를 넘음')
      if (service) {
        const desired = service.path[this.itinerary.length]
        lane = lane.next.find((v) => v.id === desired)
        if (desired && !lane) throw new Error('버스 노선의 연결이 끊겼습니다.')
        continue
      }
      const n = lane.next.length
      if (n < 2) lane = lane.next[0]
      else {
        const r = rand(),
          w = lane.source.split!
        let i = 0,
          c = w[0]
        while (i < n - 1 && r > c) c += w[++i]
        lane = lane.next[i]
      }
    }
    this.pins.sort((a, b) => a.enterC - b.enterC)
    this.speed = this.freeSpeed(first)
    // The first stop line may lie just inside the map. Arrive slowly enough to brake for it.
    const gate = this.turns[0]
    if (gate) {
      this.speed = Math.min(this.speed, Math.sqrt(4 * Math.max(0, gate.line - this.half - 1.05)))
      this.speed = Math.min(this.speed, signalLineCap(gate, this.half, this.freeSpeed(first), this.drv))
    }
  }
  get id() {
    return 'car-' + this.serial
  }
  get lane() {
    return this.itinerary[this.index]
  }
  get s() {
    return this.d - this.starts[this.index]
  }
  get half() {
    return this.model.length * 0.5
  }
  freeSpeed(lane: Lane) {
    return lane.source.speedMps * this.factor
  }
  sample(alpha: number) {
    return this.previous + (this.d - this.previous) * alpha
  }
  segment(d: number) {
    let i = this.index
    while (i > 0 && d < this.starts[i]) i--
    while (i < this.starts.length - 1 && d >= this.starts[i + 1]) i++
    return i
  }
  at(d: number) {
    const i = this.segment(d)
    const lane = this.itinerary[i]
    const point = lane.at(d - this.starts[i])
    const lateral = this.bus?.shift(d)
    if (lateral) {
      const [x, , z] = lane.tangent(d - this.starts[i], 3.56)
      point[0] -= lateral * z
      point[2] += lateral * x
    }
    const { plaza } = lane
    if (!plaza) return point
    return plaza.place(point, plaza.channel(lane.id === 'toll-in', this.serial, this.kind))
  }
  direction(d: number): Point {
    const range = this.model.length * 0.43
    const a = this.at(d - range),
      b = this.at(d + range)
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1
    return [(b[0] - a[0]) / len, (b[1] - a[1]) / len, (b[2] - a[2]) / len]
  }
  follow(alpha: number): Follow {
    const d = this.sample(alpha),
      i = this.segment(d),
      lane = this.itinerary[i]
    return {
      runId: this.id,
      pathId: lane.id,
      surfaceId: lane.id,
      sM: d - this.starts[i],
      speedMps: this.speed,
      position: this.at(d),
      tangent: this.direction(d),
      ahead: (delta) => this.at(d + delta),
    }
  }
  get canFollow() {
    // City Hall is already a full bus length inside the model at the
    // first stop. Keep the approach selectable through the right turn.
    const shortEntry = this.bus && this.bus.service.calls[0].sM < 27 && this.d < 75
    if (this.d < (shortEntry ? 15 : 27) || this.d > this.total - 30) return false
    const [x, , z] = this.at(this.d)
    return Math.max(Math.abs(x), Math.abs(z)) < (shortEntry ? 990.5 : 982)
  }
}

const PENDING_MAX = 4
// What set the acceleration of a vehicle in the last tick.
const FREE = 0,
  LEADER = 1,
  BAR = 2,
  NEXT = 3,
  BUS = 4,
  BEND = 5
const ROOM_PAD = 2.6 + 0.5
// Curves: how fast the bend term may change the command (m/s³, below every driver's own rise J, on every tick of onset
// and release); how hard a car pulls back to the speed limit of an arc it is inside (1/s); how far above its limit a car
// inside an arc may still speed up (m/s). The look-ahead of a lane is Lane.horizon.
const BEND_JERK = 2.2,
  BEND_GAIN = 2,
  BEND_SLACK = 0.15,
  BEND_DEAD = 0.2,
  BEND_KEEP = 0.08
const newAudit = () => ({
  crossings: 0,
  red: [] as string[],
  conflicts: [] as string[],
  lost: [] as string[],
  longWait: [] as string[],
  maxWait: 0,
  completed: 0,
  hardBrakes: 0,
  stalled: [] as string[],
  clamps: 0,
  busClamps: 0,
  dropped: 0,
  // Turns: once per car per junction (not per tick). Report only.
  boxCommits: 0,
  // A car that chose to go on amber and was still short of the line at red.
  amberStrand: 0,
  // Report only: a go on amber taken back while the car can still stop at 4.6 m/s².
  amberRevoke: 0,
  // A car that was free to enter and then could not stop before the bar at 4.6 m/s².
  lateBar: 0,
  // Cars that gave up waiting for room beyond the junction, and the longest wait at the line (s). holdMax is
  // reported, not asserted by tests; a stage reads it from the kit as a stop condition.
  boxBreaks: 0,
  holdMax: 0,
  // Largest deceleration of any vehicle in one tick, m/s² (at most 4.6).
  maxDec: 0,
  // A car that was refused a pinch and could no longer stop before it at 4.6 m/s² (ticks), and a car that came in
  // although the other side held it (cars). Both must stay 0. The refusals and the longest wait for a claim are reported.
  latePinch: 0,
  pinchForced: 0,
  // Merge zipper: a car within 40 m of its merge point closer than 1 m (by its distance to the point) to the car it follows (cars, once per turn). Must stay 0.
  mergeViolations: 0,
  // Report only: the smallest such gap (m).
  mergeGapMin: Infinity,
  // Report only: admissions given back to a standing car nearer the merge point (every take-back counts).
  mergeRevokes: 0,
  // A car admitted while a car of the same gate ahead of it on the feed lanes was not (cars). Must stay 0.
  mergeInversions: 0,
  pinchRefusals: 0,
  pinchWaitMax: 0,
  // Report only: vehicle-ticks with a wanted deceleration of 4.5 m/s² or more, by what set it (FREE, LEADER, BAR, NEXT, BUS, BEND).
  floor: [0, 0, 0, 0, 0, 0],
  perZone: {} as Record<string, number>,
})
export class Traffic {
  crossings: Crossing[]
  queues = new Map<number, Queue>()
  lanes = new Map<string, Lane>()
  gates = new Map<string, Gate>()
  pinches: Pinch[] = []
  /** How far before its start a lane can hold a curve run (m): the look-ahead for runs is BEND_LOOK plus this. */
  bendLead = 0
  /** Runs the cursors have passed (counter, for tests: a lane change must not rescan). */
  bendVisits = 0
  /** Calls of the bend term that got past both early returns and scanned (counter, for tests and the CPU measure). */
  bendScans = 0
  /** The sharpest curvature of any lane's runs (the lowest limit of any driver is sqrt(aLat / kTop)). */
  kTop = 0
  /** Merge zones with their right of way (see merges.ts). */
  mz: MergeZone[] = []
  entries: {
    lane: Lane
    gap: number
    countdown: number
    services: BusService[]
    due: number
    dispatch: number
    // Arrivals waiting for room at the start of the lane, and counters for the audit.
    pending: number
    dropped: number
    arrivals: number
    admitted: number
  }[] = []
  active: Vehicle[] = []
  time = 0
  serial = 0
  audit = newAudit()
  signals: Signals
  private seed = 42
  private rand = () => {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return this.seed / 4294967296
  }
  constructor(
    public net: Network,
    warmup = 160,
    seed = 42,
  ) {
    if (!Number.isInteger(seed) || seed < 0 || seed >= 2 ** 32)
      throw new RangeError('seed must be an integer in 0..2^32-1, got ' + seed)
    this.seed = seed
    for (const service of net.buses ?? []) {
      for (const call of service.calls) {
        if (!this.queues.has(call.id)) this.queues.set(call.id, new Queue(call.id))
      }
    }
    for (const p of net.paths)
      if (p.mode === 'car') {
        if (!Number.isFinite(p.speedMps) || !(p.speedMps > 0))
          throw new Error('차로 속도 오류: ' + p.id + ' = ' + p.speedMps)
        try {
          this.lanes.set(p.id, new Lane(p))
        } catch (e) {
          throw new Error('차로 오류: ' + p.id + ' ' + (e as Error).message)
        }
      }
    const curves = networkCurves(net, new Map([...this.lanes].map(([id, l]) => [id, l as Path])))
    this.bendLead = curves.lead
    for (const lane of this.lanes.values()) {
      lane.horizon = curves.horizon.get(lane.id)!
      lane.bends = curves.bends.get(lane.id)!
      lane.runs = curves.runs.get(lane.id)!
      for (let j = 2; j < lane.runs.length; j += RUN) lane.kMax = Math.max(lane.kMax, lane.runs[j])
      this.kTop = Math.max(this.kTop, lane.kMax)
      lane.next = lane.source.next.map((k) => {
        const n = this.lanes.get(k)
        if (!n) throw new Error('다음 차로 오류: ' + lane.id + ' -> ' + k)
        return n
      })
      const w = lane.source.split
      if (
        lane.next.length >= 2 &&
        (!w ||
          w.length !== lane.next.length ||
          !w.every((x) => typeof x === 'number' && x >= 0) ||
          !(Math.abs(w.reduce((a, b) => a + b, 0) - 1) <= 1e-6))
      )
        throw new Error('분기 비율 오류: ' + lane.id + ' ' + JSON.stringify(w))
    }
    // The bend skip (advance, 6b) rests on kTop and bendFloor, both fixed here: lane.runs must not change after this.
    if (!Number.isFinite(this.kTop)) throw new Error('곡률 오류: kTop ' + this.kTop)
    for (const j of net.junctions) {
      if (j.kind !== 'signal' && j.kind !== 'merge')
        throw new Error('교차로 종류 오류: ' + j.id + ' 종류 ' + JSON.stringify(j.kind))
      for (const m of j.movements) {
        const lane = this.lanes.get(m.enter)
        if (!lane)
          throw new Error(
            '이동 진입 차로 오류: ' + m.id + ' 의 진입 ' + m.enter + ' 은(는) 차로가 아님',
          )
        for (const x of m.exit)
          if (!this.lanes.has(x))
            throw new Error('이동 나가는 차로 오류: ' + m.id + ' 의 나감 ' + x + ' 은(는) 차로가 아님')
        if (!Number.isFinite(m.clearM) || !(m.clearM > 0))
          throw new Error('이동 통과 길이 오류: ' + m.id + ' clearM ' + m.clearM)
        if (!Number.isFinite(m.sM) || m.sM < 0 || m.sM > lane.length)
          throw new Error(
            '이동 정지선 위치 오류: ' +
              m.id +
              ' sM ' +
              m.sM +
              ' 이(가) 진입 차로 ' +
              m.enter +
              ' 길이 ' +
              lane.length +
              ' 밖',
          )
        const g: Gate = {
          ...m,
          zone: j.id,
          signal: j.kind === 'signal',
          state: 'green',
          left: Infinity,
          calls: 0,
          reach: 0,
          occupants: new Set(),
          blockers: [],
          zoneGates: [],
          rank: 'equal',
          enterLen: lane.length,
          feed: [],
        }
        if (this.gates.has(m.id)) throw new Error('이동 중복 오류: ' + m.id)
        this.gates.set(m.id, g)
        g.reach = lane.source.speedMps * (HZ + 1.5) + 5
        lane.gates.push(g)
      }
    }
    // Conflicts are symmetric: a lists b only if b lists a.
    for (const g of this.gates.values())
      for (const id of g.conflicts) {
        if (id === g.id) throw new Error('충돌 목록 오류: ' + g.id + ' 이(가) 자기 자신을 충돌로 적음')
        const other = this.gates.get(id)
        if (!other) throw new Error('충돌 목록 오류: ' + g.id + ' 의 충돌 대상 ' + id + ' 이동 없음')
        if (other.zone !== g.zone)
          throw new Error(
            '충돌 목록 오류: ' +
              g.id +
              ' 와 ' +
              id +
              ' 은(는) 서로 다른 구역(' +
              g.zone +
              ', ' +
              other.zone +
              ')',
          )
        if (!other.conflicts.includes(g.id))
          throw new Error(
            '충돌 목록 오류: ' + g.id + ' 은(는) ' + id + ' 와 충돌인데 반대쪽 목록에 없음',
          )
      }
    for (const g of this.gates.values()) g.blockers = g.conflicts.map((id) => this.gates.get(id)!)
    for (const g of this.gates.values())
      g.zoneGates = [...this.gates.values()].filter((o) => o.zone === g.zone)
    for (const l of this.lanes.values()) l.gates.sort((a, b) => a.sM - b.sM)
    for (const lane of this.lanes.values()) {
      // Calm: no runs here or on the lanes within the look-ahead (plus the lead of a lane) beyond its end.
      let calm = !lane.runs.length
      const seen = new Map<Lane, number>([[lane, -lane.length]])
      const todo = [lane]
      while (calm && todo.length) {
        const l = todo.pop()!,
          end = seen.get(l)! + l.length
        if (end > lane.horizon + this.bendLead) continue
        for (const n of l.next) {
          if (n.runs.length) calm = false
          if (!((seen.get(n) ?? Infinity) <= end)) {
            seen.set(n, end)
            todo.push(n)
          }
        }
      }
      lane.calm = calm
    }
    this.mz = setupMerges(this.gates, this.lanes)
    // Body-overlap coverage: longer clear distances and fork windows, and the pinches. Before any Vehicle exists,
    // because a Vehicle copies clearM into its passages.
    const cover = coverage(net, this.lanes, this.gates)
    for (const [id, c] of cover.clear) this.gates.get(id)!.clearM = c
    for (const [id, w] of cover.forkW) this.lanes.get(id)!.forkW = w
    for (const data of cover.pinches) {
      const P: Pinch = {
        ...data,
        K: data.K.slice(),
        claims: [new Set(), new Set()],
        refused: 0,
        maxWait: 0,
      }
      this.pinches.push(P)
      this.lanes.get(data.lanes[0])!.pins.push({ P, side: 0 })
      this.lanes.get(data.lanes[1])!.pins.push({ P, side: 1 })
    }
    this.crossings = stationCrossings(
      [...this.gates.values()].filter((g) => g.zone === 'station-square'),
      this.lanes,
    )
    const fed = new Set<string>()
    for (const e of net.entries) {
      if (!this.lanes.has(e.id)) throw new Error('진입 차로 오류: ' + e.id)
      if (fed.has(e.id)) throw new Error('진입 중복 오류: ' + e.id + ' 차로에 진입이 둘')
      fed.add(e.id)
      if (!(e.interval > 0)) throw new Error('진입 간격 오류: ' + e.id + ' = ' + e.interval)
    }
    // A bus line starts on an entry lane and follows the lanes' successors; a break stops the start-up, not a later bus.
    for (const s of net.buses ?? []) {
      if (!s.path.length) throw new Error('버스 노선 오류: ' + s.line + ' 경로가 비어 있음')
      if (!net.entries.some((e) => e.id === s.path[0]))
        throw new Error(
          '버스 노선 오류: ' + s.line + ' 첫 경로 ' + s.path[0] + ' 은(는) 진입 차로가 아님',
        )
      s.path.forEach((id, i) => {
        // The first lane is an entry (checked above) and every later one a successor, so all are lanes.
        const lane = this.lanes.get(id)!
        const to = s.path[i + 1]
        if (to !== undefined && !lane.next.some((n) => n.id === to))
          throw new Error('버스 노선 오류: ' + s.line + ' 경로가 ' + id + ' -> ' + to + ' 에서 끊김')
      })
      // A Vehicle stops following the path at its end and refuses more than MAX_LANES lanes; both are met on the first dispatch otherwise.
      if (s.path.length > MAX_LANES)
        throw new Error(
          '버스 노선 오류: ' +
            s.line +
            ' 경로 ' +
            s.path.length +
            ' 차로가 한도 ' +
            MAX_LANES +
            ' 를 넘음',
        )
      const end = s.path[s.path.length - 1]
      if (this.lanes.get(end)!.next.length)
        throw new Error('버스 노선 오류: ' + s.line + ' 마지막 차로 ' + end + ' 에 다음 차로가 있음')
      if (!s.calls.length) throw new Error('버스 노선 오류: ' + s.line + ' 정류장이 없음')
      // A stop must lie on the path and come after the one before it, or the bus never serves it.
      const total = s.path.reduce((t, id) => t + this.lanes.get(id)!.length, 0)
      let before = -Infinity
      for (const c of s.calls) {
        if (!Number.isFinite(c.sM) || c.sM < 0 || c.sM >= total || c.sM <= before)
          throw new Error(
            '버스 노선 오류: ' +
              s.line +
              ' 정류장 ' +
              c.id +
              ' sM ' +
              c.sM +
              ' 이(가) 경로(길이 ' +
              total.toFixed(1) +
              ') 밖이거나 앞 정류장보다 앞섬',
          )
        before = c.sM
      }
    }
    for (const signal of net.signals)
      signal.phases.forEach((p, i) => {
        const valid = p.kind === 'veh' || p.kind === 'clear' || p.kind === 'side' || p.kind === 'walk'
        if (!valid || !Array.isArray(p.allow) || (p.kind === 'veh') !== p.allow.length > 0)
          throw new Error('신호 현시 오류: ' + signal.id + ' ' + i + ' ' + p.kind)
      })
    for (const signal of net.signals)
      signal.phases.forEach((p, i) => {
        if (!(Number.isFinite(p.seconds) && p.seconds > 0))
          throw new Error('신호 현시 오류: ' + signal.id + ' ' + i + ' 시간 ' + p.seconds)
      })
    // Every signal junction has exactly one plan, and no merge zone has one.
    const kinds = new Map(net.junctions.map((j) => [j.id, j.kind]))
    const planned = new Set<string>()
    for (const signal of net.signals) {
      if (planned.has(signal.id)) throw new Error('신호 계획 중복 오류: ' + signal.id)
      planned.add(signal.id)
      if (kinds.get(signal.id) === 'merge') throw new Error('합류 구역에 신호 계획 오류: ' + signal.id)
    }
    for (const j of net.junctions)
      if (j.kind === 'signal' && !planned.has(j.id)) throw new Error('신호 계획 없음 오류: ' + j.id)
    // A phase never lets two conflicting movements through together.
    for (const signal of net.signals)
      signal.phases.forEach((p, i) => {
        const twice = p.allow.find((a, k) => p.allow.indexOf(a) !== k)
        if (twice !== undefined)
          throw new Error(
            '신호 현시 오류: ' + signal.id + ' ' + i + ' 같은 진입로 ' + twice + ' 를 두 번 허용',
          )
        for (const a of p.allow)
          for (const b of p.allow)
            if (a < b && this.gates.get(a)?.conflicts.includes(b))
              throw new Error(
                '신호 현시 오류: ' + signal.id + ' ' + i + ' 충돌하는 진입로 ' + a + ' ' + b,
              )
      })
    this.signals = new Signals(net, this.gates, this.lanes)
    this.entries = net.entries.map((e, i) => ({
      services: (net.buses ?? []).filter((s) => s.path[0] === e.id),
      due: (i * 23 + 8) % 63,
      dispatch: 0,
      lane: this.lanes.get(e.id)!,
      gap: e.interval,
      countdown: this.rand() * e.interval,
      pending: 0,
      dropped: 0,
      arrivals: 0,
      admitted: 0,
    }))
    this.time = -warmup
    for (let i = 0; i < Math.round(warmup / STEP); i++) this.tick(STEP)
    this.audit = newAudit()
    this.time = 0
    // Only the flag restarts with the audit; markT and markD keep a warm-up stall's clock running.
    for (const v of this.active) v.stalled = false
  }
  // Enter no faster than the first stop line and the car ahead allow. The kinematic cap is a 2 m/s2 stop; the driver's
  // own model asks for more near a line it must stop at, and the command clamp would then be what brakes the car.
  private insertSpeed(v: Vehicle, first?: Vehicle) {
    const free = v.freeSpeed(v.lane)
    let cap = Math.min(free, Math.sqrt(4 * Math.max(0, (v.turns[0]?.line ?? Infinity) - v.half - 1.05)))
    const p0 = v.turns[0]
    if (p0) cap = Math.min(cap, signalLineCap(p0, v.half, free, v.drv))
    const enter = Math.min(cap, this.bendCap(v))
    if (!first) return enter
    return Math.max(
      0,
      Math.min(enter, insertCapIIDM(free, first.s - first.half - v.half, first.speed, v.drv)),
    )
  }
  // The fastest speed at which a car put on the road may meet the curve runs ahead: the one from which the constant
  // deceleration to each run's speed at its start is b / 2 (the comfortable rate the bend term starts at), over the
  // look-ahead of its lane.
  private bendCap(v: Vehicle) {
    const d = v.drv,
      at = v.d,
      reach = v.lane.horizon
    let cap = Infinity
    for (let i = v.index; i < v.itinerary.length; i++) {
      const base = v.starts[i]
      if (base - at > reach + this.bendLead) break
      const lane = v.itinerary[i],
        runs = lane.runs
      if (!runs.length) continue
      const free2 = v.freeSpeed(lane) ** 2
      for (let j = 0; j < runs.length; j += RUN) {
        const from = base + runs[j]
        if (from - at > reach) break
        if (base + runs[j + 1] <= at) continue
        const lim = d.aLat / runs[j + 2]
        if (lim >= free2) continue
        const c = lim + d.b * Math.max(0, from - at)
        if (c < cap * cap) cap = Math.sqrt(c)
      }
    }
    return cap
  }
  private spawn(lane: Lane, service?: BusService) {
    // Small mixed fleet. Colours and branch choice stay stable at all frame rates.
    const r = this.rand()
    const kind = service ? 3 : r < 0.59 ? 0 : r < 0.88 ? 1 : 2
    const paint = Math.floor(this.rand() ** 1.43 * paints.length)
    const v = new Vehicle(
      ++this.serial,
      lane,
      kind,
      paint,
      (FACTOR_MIN + FACTOR_SPAN * this.rand()) * (kind === 2 ? 0.865 : 1),
      this.rand,
      service,
    )
    v.bendFloor = Math.sqrt(v.drv.aLat / this.kTop) + BEND_SLACK
    v.markD = v.d
    v.markT = this.time
    this.active.push(v)
    return v
  }
  private release(v: Vehicle) {
    const p = v.held
    if (!p) return
    if (!p.gate.occupants.delete(v)) this.audit.lost.push(v.id + ':' + p.gate.id)
    v.held = undefined
  }
  private enter(v: Vehicle, p: Passage) {
    const g = p.gate
    if (g.state === 'red') this.audit.red.push(v.id + ':' + g.id)
    if (this.occupied(g)) this.audit.conflicts.push(v.id + ':' + g.id)
    g.occupants.add(v)
    this.audit.crossings++
    this.audit.perZone[g.zone] = (this.audit.perZone[g.zone] || 0) + 1
    v.held = p
    v.nextGate++
  }
  // Does any movement that conflicts with this gate hold a car now? A plain loop: this runs for every car near a line.
  private occupied(g: Gate) {
    const list = g.blockers
    for (let i = 0; i < list.length; i++) if (list[i].occupants.size > 0) return true
    return false
  }
  // Is there too little room beyond the junction for this car, with the cars already queued there?
  // Looks at the car's own itinerary up to 150 m past the exit, and at the occupants of the zone's other gates.
  private lacksSpace(v: Vehicle, turn: Passage) {
    const exitD = turn.exit,
      ei = v.segment(exitD),
      exitLane = v.itinerary[ei]
    let need = v.model.length + v.drv.s0 + 0.5,
      space = Infinity
    for (let i = v.index; i < v.itinerary.length; i++) {
      const base = v.starts[i]
      if (base > exitD + 150) break
      const cars = v.itinerary[i].cars
      let done = false
      for (let k = 0; k < cars.length; k++) {
        const c = cars[k]
        if (c === v || base + c.s <= v.d) continue
        const rear = base + c.s - c.half
        if (rear > exitD) {
          space = rear - exitD + (c.speed * c.speed) / 6
          done = true
          break
        }
        if (i >= ei || c.itinerary.indexOf(exitLane, c.index) >= 0) need += c.model.length + c.drv.s0
      }
      if (done) break
    }
    const zone = turn.gate.zoneGates
    for (let i = 0; i < zone.length; i++) {
      const g = zone[i]
      if (g === turn.gate || !g.occupants.size) continue
      for (const o of g.occupants)
        if (o.itinerary.indexOf(exitLane, o.index + 1) >= 0) need += o.model.length + o.drv.s0
    }
    return space < need
  }
  /**
   * The bend term: an acceleration limit (Infinity: none) from the curve runs (curves.ts) of the route. A run is a
   * stretch where sqrt(aLat / kappa) is below this driver's free speed; its limit is vb. The car
   *  - brakes for the run's speed at its start with the constant deceleration that gets it there, once that is at
   *    least half the comfortable b (a quarter while the term is on). The ramp of the command from its value now
   *    down to the deceleration is counted in (rampNeed), so it never asks for more than b;
   *  - inside a run is pulled to its limit (BEND_GAIN per second, at most b) and does not speed up above it by more
   *    than BEND_SLACK, also when it enters the run still accelerating (the command's own fall is counted in);
   *  - holds the lowest limit of an arc through the arc's exit pieces and through the gap that follows, when the next
   *    binding run starts closer than the window of the lower limit (windowOf), at joints, forks and merges alike
   *    (the route is the car's own itinerary); a single bend lets it speed up after the arc ends;
   *  - does not speed up above the limit of a run that lies ahead within the window of that limit (a lower limit
   *    close ahead is taken early: no speeding up to brake again).
   * The term then moves its command at most BEND_JERK per second, down and up (advance, 6b), until it has let go.
   * The cursor over the runs (passRuns) starts at the lane last entered, and no scan goes past the lane's horizon.
   */
  private bendAcc(v: Vehicle, x: number) {
    const lanes = v.itinerary,
      n = lanes.length,
      at = v.d,
      d = v.drv,
      reach = v.lane.horizon
    if (v.bendAt < 0) {
      v.bendAt = v.index
      v.bendJ = 0
    }
    if (at < v.quiet && !v.bendOn) return Infinity
    if (v.bendAt === v.index && v.lane.calm) return Infinity
    this.bendScans++
    // Only when the car has left a run (or the cursor's lane has none left and the car is on a later lane).
    {
      const r = lanes[v.bendAt].runs
      if (v.bendJ < r.length ? v.starts[v.bendAt] + r[v.bendJ + 1] <= at : v.bendAt < v.index) {
        v.holdFrom = NaN
        v.gapFrom = NaN
        this.passRuns(v)
      }
    }
    let ci = v.bendAt,
      cj = v.bendJ,
      lane = lanes[ci],
      runs = lane.runs,
      free2 = -1,
      freeAt = -1
    const c = v.cmd
    if (cj >= runs.length) {
      // Nothing left on the cursor lane: the first lane ahead with runs (none past the horizon).
      do {
        if (++ci >= n || v.starts[ci] - at > reach + this.bendLead) return Infinity
      } while (!lanes[ci].runs.length)
      cj = 0
      lane = lanes[ci]
      runs = lane.runs
    }
    let vHold = Infinity,
      vSoon = Infinity,
      need = Infinity,
      seen = false,
      quiet = Infinity
    // The fastest the car can be within the next 12 m (a = 3.3 m/s² at most).
    const vmax2 = Math.max((x + 6) * (x + 6), x * x + 80),
      vmax = Math.sqrt(vmax2)
    for (;;) {
      const base = v.starts[ci],
        from = base + runs[cj]
      if (from - at > reach) {
        quiet = Math.min(quiet, from - at - reach)
        break
      }
      if (freeAt !== ci) {
        freeAt = ci
        const f = v.freeSpeed(lane)
        free2 = f * f
        // Not even the sharpest run of the lane binds this driver: skip the lane.
        if (d.aLat >= free2 * lane.kMax) cj = runs.length - RUN
      }
      const lim = d.aLat / runs[cj + 2]
      if (lim < free2) {
        const vb = Math.sqrt(lim)
        if (from <= at) {
          // Inside a run.
          seen = true
          let low = vb
          if (v.bendV > 0 && from - v.bendEnd < 1 && v.bendV < low) low = v.bendV
          if (v.holdFrom !== from) {
            v.holdFrom = from
            v.holdV = this.arcHold(v, ci, cj, low)
          }
          const l = v.holdV < vb ? v.holdV : vb
          if (l < vHold) vHold = l
        } else {
          if (!seen) {
            seen = true
            // The arc passed last is held across a close gap to the arcs ahead (and its limit lowered to theirs).
            if (v.bendV > 0) {
              if (v.gapFrom !== from) {
                v.gapFrom = from
                v.gapV = this.chainHold(v, ci, cj, v.bendV, v.bendEnd)
              }
              if (v.gapV < vHold) vHold = v.gapV
            }
          }
          if (from - at < windowOf(vb) && vb < vSoon) vSoon = vb
          const fire = Math.max(windowOf(vb), (vmax2 - vb * vb) / d.b + 2 * vmax)
          if (from - at - fire < quiet) quiet = from - at - fire
          const a = this.rampNeed(x, c, vb + BEND_SLACK, from - at)
          if (a >= (v.bendOn ? BEND_KEEP : 0.5 * d.b) && -a < need) need = -a
        }
      }
      cj += RUN
      if (cj >= runs.length) {
        do {
          if (++ci >= n || v.starts[ci] - at > reach + this.bendLead)
            return this.bendDone(v, at, this.bendTarget(x, c, d, vHold, vSoon, need), quiet)
        } while (!lanes[ci].runs.length)
        cj = 0
        lane = lanes[ci]
        runs = lane.runs
      }
    }
    return this.bendDone(v, at, this.bendTarget(x, c, d, vHold, vSoon, need), quiet)
  }
  private bendDone(v: Vehicle, at: number, t: number, quiet: number) {
    v.quiet = t === Infinity && !v.bendOn && quiet > 1.5 ? at + Math.min(quiet, 12) : 0
    return t
  }
  /**
   * The bend term from the speed caps and the braking need. vHold (inside a run, or held): the car is pulled to it, at
   * most b; vSoon (a lower limit close ahead): the car only does not speed up above it, the braking for it is the need's.
   */
  private bendTarget(x: number, c: number, d: Driver, vHold: number, vSoon: number, need: number) {
    let t = need
    if (vHold < Infinity || vSoon < Infinity) {
      // The speed the car will have when its own acceleration has fallen to 0 at the ramp rate.
      const xp = c > 0 ? x + (c * c) / (2 * BEND_JERK) : x
      if (vHold < Infinity) {
        // A limit that is only just exceeded is not braked for (0.15 m/s over: no brake light for it).
        let a = BEND_GAIN * (vHold + BEND_SLACK - xp)
        if (a < 0) a = Math.max(-d.b, Math.min(0, a + BEND_DEAD))
        if (a < t) t = a
      }
      if (vSoon < Infinity) {
        const a = Math.max(0, BEND_GAIN * (vSoon + BEND_SLACK - xp))
        if (a < t) t = a
      }
    }
    return t < -d.b ? -d.b : t
  }
  /**
   * The constant deceleration (m/s², positive; 0 if none) that brings a car of speed x and command c to the speed vb
   * dist metres on, after the command has fallen from c to minus that deceleration at BEND_JERK. The ramp loses speed
   * (a² - c²) / 2J over x T + c T²/2 - J T³/6 metres (T = (c + a) / J), so the deceleration is found by fixed point.
   */
  private rampNeed(x: number, c: number, vb: number, dist: number) {
    if (x <= vb) return 0
    const D = Math.max(dist, 1)
    let a = (x * x - vb * vb) / (2 * D)
    if (a < 0.5 * BEND_KEEP) return 0
    for (let k = 0; k < 4; k++) {
      const T = Math.max(0, (c + a) / BEND_JERK),
        x1 = x + c * T - 0.5 * BEND_JERK * T * T,
        dr = x * T + 0.5 * c * T * T - (BEND_JERK * T * T * T) / 6
      if (x1 <= vb) return 0
      a = (x1 * x1 - vb * vb) / (2 * Math.max(D - dr, 1))
    }
    return a
  }
  /**
   * The limit the arc the car is in is held at (Infinity: not held). The arc's touching pieces (within 1 m) are followed
   * over the lanes of the itinerary to its end; then the chain of arcs that follow it (chainHold). `low` is the lowest
   * limit of the arc so far.
   */
  private arcHold(v: Vehicle, ci: number, cj: number, low: number) {
    const lanes = v.itinerary,
      n = lanes.length,
      d = v.drv
    let lane = lanes[ci],
      runs = lane.runs,
      end = v.starts[ci] + runs[cj + 1],
      lo = low
    for (cj += RUN; ; cj += RUN) {
      while (cj >= runs.length) {
        if (++ci >= n || v.starts[ci] - end > 400) return Infinity
        lane = lanes[ci]
        runs = lane.runs
        cj = 0
      }
      const f = v.freeSpeed(lane),
        lim = d.aLat / runs[cj + 2]
      if (lim >= f * f) continue
      if (v.starts[ci] + runs[cj] - end > 1) break
      end = v.starts[ci] + runs[cj + 1]
      if (Math.sqrt(lim) < lo) lo = Math.sqrt(lim)
    }
    return this.chainHold(v, ci, cj, lo, end)
  }
  /**
   * After an arc that ended at `end` with the lowest limit `lo`: the arcs that follow, each starting closer than the
   * window of the lower of its own lowest limit and the limit held so far (windowOf), are one chain, and the whole chain
   * is held at its lowest limit (a lower limit ahead is taken early; a higher one is not driven up to). (ci, cj) is the
   * first run to look at. Infinity when the next arc is not that close, or there is none within 400 m.
   */
  private chainHold(v: Vehicle, ci: number, cj: number, lo: number, end: number) {
    const lanes = v.itinerary,
      n = lanes.length,
      d = v.drv
    let lane = lanes[ci],
      runs = lane.runs,
      held = Infinity
    for (;;) {
      // The next binding run, and the arc it starts: its lowest limit and its end.
      let first = true,
        from = 0,
        aLo = Infinity,
        aEnd = 0
      scan: for (; ; cj += RUN) {
        while (cj >= runs.length) {
          if (++ci >= n || v.starts[ci] - end > 400) {
            if (first) return held
            break scan
          }
          lane = lanes[ci]
          runs = lane.runs
          cj = 0
        }
        const f = v.freeSpeed(lane),
          lim = d.aLat / runs[cj + 2]
        if (lim >= f * f) continue
        const a = v.starts[ci] + runs[cj]
        if (first) {
          first = false
          from = a
        } else if (a - aEnd > 1) break scan
        aEnd = v.starts[ci] + runs[cj + 1]
        if (Math.sqrt(lim) < aLo) aLo = Math.sqrt(lim)
      }
      if (from - end >= windowOf(Math.min(lo, aLo))) return held
      held = lo = Math.min(lo, aLo)
      end = aEnd
    }
  }
  /**
   * Moves the cursor over the runs past the ones the car has left (over every lane from the one last entered), noting
   * the lowest limit and the end of the arc passed last (pieces within 1 m of each other are one arc).
   */
  private passRuns(v: Vehicle) {
    const lanes = v.itinerary,
      at = v.d,
      d = v.drv
    let ci = v.bendAt,
      cj = v.bendJ
    for (;;) {
      const lane = lanes[ci],
        runs = lane.runs,
        base = v.starts[ci]
      let free2 = -1
      while (cj < runs.length && base + runs[cj + 1] <= at) {
        this.bendVisits++
        if (free2 < 0) free2 = v.freeSpeed(lane) ** 2
        const lim = d.aLat / runs[cj + 2]
        if (lim < free2) {
          const vb = Math.sqrt(lim)
          v.bendV = v.bendV > 0 && base + runs[cj] - v.bendEnd < 1 ? Math.min(v.bendV, vb) : vb
          v.bendEnd = base + runs[cj + 1]
        }
        cj += RUN
      }
      if (cj < runs.length || ci >= v.index) break
      ci++
      cj = 0
    }
    v.bendAt = ci
    v.bendJ = cj
  }
  private advance(v: Vehicle, dt: number) {
    const lane = v.lane,
      s = v.s,
      remain = lane.length - s,
      next = v.itinerary[v.index + 1],
      d = v.drv,
      x = v.speed,
      v0 = v.freeSpeed(lane)
    // 1. Free road. Every later term can only lower the acceleration.
    let acc = iidm(x, v0, Infinity, 0, d, 0, 0),
      why = FREE
    let a = 0
    // 2. A slower next lane.
    if (next && remain < 125) {
      const vn = v.freeSpeed(next)
      // Within about 2 s of a slower next lane, a car less than 1 m/s below that limit (released from a bend run, say)
      // may speed up only so far that it reaches the lane end at the limit, never above it. The term below is singular
      // as the remain goes to 0: a speed left over the limit in the last metre would otherwise spike it to the clamp.
      // A car far below the limit, pulling away from a stop line, is not held: it cannot overshoot in the room left.
      if (vn < v0 && vn >= x && x >= vn - 1 && remain < 2 * x + 10) {
        a = (vn * vn - x * x) / (2 * Math.max(remain, 1e-3))
        if (a < acc) {
          acc = a
          why = NEXT
        }
      }
      if (vn < x) {
        // The lane end is fixed, so the gap closes at x, not x - vn. Brake at the constant deceleration that
        // reaches vn there, once it is at least half of the comfortable b; before that, coast.
        const need = (x * x - vn * vn) / (2 * Math.max(remain, 1e-3))
        a = need >= 0.5 * d.b ? -need : Infinity
        if (a < acc) {
          acc = a
          why = NEXT
        }
      }
    }
    // 3. The leader.
    let leader = v.leader
    let gap = leader ? leader.s - s - v.half - leader.half : Infinity
    // Where a link branches, remain behind the leading vehicle until lanes
    // have physically separated. The next link of a planned route is known.
    if (!leader && next && remain < 180) {
      for (const branch of lane.next) {
        const other = branch.cars[0]
        if (!other || (branch !== next && other.s > 38)) continue
        const space = remain + other.s - v.half - other.half
        if (space < gap) {
          leader = other
          gap = space
        }
      }
      if (!leader && next.length < 95) {
        const after = v.itinerary[v.index + 2]?.cars[0]
        if (after) {
          leader = after
          gap = remain + next.length + after.s - v.half - after.half
        }
      }
    }
    // A turn and a through lane still share pavement for the first metres
    // after a fork. Retain the leader on the other branch until the rear of
    // a stopped bus has cleared the arc, including in a backed-up merge.
    const fork = v.itinerary[v.index - 1]
    const window = fork?.forkW ?? FORK_MIN
    if (s < window && fork?.next.length > 1) {
      for (const branch of fork.next) {
        if (branch === lane) continue
        for (const other of branch.cars) {
          if (other.s - other.half >= window) break
          if (other.s <= s) continue
          const space = other.s - s - v.half - other.half
          if (space < gap) {
            leader = other
            gap = space
          }
          break
        }
      }
    }
    let bound = gap - 1.8
    if (leader) {
      a = iidm(x, v0, gap, leader.speed, d, d.s0, d.T)
      if (a < acc) {
        acc = a
        why = LEADER
      }
    }
    // 3b. A merge: follow the car admitted before this one, by the distance of each to the merge point.
    if (v.mpred) {
      const pr = v.mpred,
        pt = v.adm
      if (!pr.v.alive || !pt || pr.v.d - pr.v.half > mergePoint(pr.turn) + 5) v.mpred = undefined
      else {
        const mp = mergePoint(pt),
          gv = mp - v.d - (mergePoint(pr.turn) - pr.v.d) - v.half - pr.v.half
        a = iidm(x, v0, gv, pr.v.speed, d, d.s0, d.T)
        if (a < acc) {
          acc = a
          why = LEADER
        }
        bound = Math.min(bound, gv - 1.8)
        if (v.d + v.half > mp - 40) {
          if (gv < this.audit.mergeGapMin) this.audit.mergeGapMin = gv
          if (gv < 1.0 && v.viol !== pt) {
            v.viol = pt
            this.audit.mergeViolations++
          }
        }
      }
    }
    // 4. The next stop line: signal state, a busy conflict, room beyond the junction.
    const turn = v.turns[v.nextGate],
      front = v.d + v.half
    let mayEnter = false
    if (turn && turn.line - front < 190) {
      const g = turn.gate,
        distance = turn.line - front
      // Can the car stop before the bar at 3 m/s² (the margin is the bar's 1.05 m)?
      const can3 = distance - 1.05 >= (x * x) / 6
      // Allow occupied departures to clear after the lights have changed.
      // New entrants must have space beyond the entire conflict polygon.
      // A merge gate is open for the car that was admitted to it (merges.ts); the box hold below is for signals.
      const blocked = g.signal ? this.occupied(g) : v.adm !== turn
      let stop = false
      if (g.signal) {
        if (g.state === 'red') {
          stop = true
          if (v.amberTurn === turn && v.amberGo && v.strand !== turn) {
            v.strand = turn
            this.audit.amberStrand++
          }
        } else if (g.state === 'amber') {
          // Decide once, when the amber first shows for this car: stop if it can stop at 3 m/s², stands, or the box is shut.
          if (v.amberTurn !== turn) {
            v.amberTurn = turn
            v.amberGo = !(x < 0.15 || blocked || v.hold === turn || can3)
          } else if (v.amberGo) {
            // Take a go back only if the car would not reach the line before red and can still stop at 4.6 m/s².
            if (x < 0.15) v.amberGo = false
            else {
              const ac = Math.min(0, v.cmd),
                disc = x * x + 2 * ac * distance
              const eta = ac > -1e-6 ? distance / x : disc < 0 ? Infinity : (x - Math.sqrt(disc)) / -ac
              if (eta > g.left - 1e-9 && distance - 0.83 - x * dt >= (x * x) / 9.2) {
                v.amberGo = false
                this.audit.amberRevoke++
              }
            }
          }
          stop = !v.amberGo
        } else v.amberTurn = undefined
      }
      // Do not enter without room beyond the junction, unless the car can no longer stop.
      if (g.signal && !stop && !blocked && v.holdBroken !== turn && distance <= (x * x) / 4 + 12) {
        if (this.lacksSpace(v, turn)) {
          if (v.hold === turn || can3) v.hold = turn
          else if (v.commitTurn !== turn) {
            v.commitTurn = turn
            this.audit.boxCommits++
          }
        } else if (v.hold === turn) v.hold = undefined
      }
      if (v.hold === turn) {
        // The wait at the line: only while this is the first car before its line (no leader's rear short of it),
        // inside the window where the room is judged, and outside red. Time queued behind another held car does not count.
        const first = !leader || gap >= distance
        if (g.state !== 'red' && first && distance <= (x * x) / 4 + 12) {
          v.holdT += dt
          if (v.holdT > this.audit.holdMax) this.audit.holdMax = v.holdT
        }
        // A wait of over a minute outside red is given up and counted: the box is not going to clear.
        if (v.holdT > 60) {
          v.hold = undefined
          v.holdBroken = turn
          this.audit.boxBreaks++
        }
      } else v.holdT = 0
      mayEnter = !blocked && !stop && v.hold !== turn && g.state !== 'red'
      if (mayEnter) v.freeTurn = turn
      else {
        if (v.freeTurn === turn) {
          v.freeTurn = undefined
          if (distance - 0.83 < (x * x) / 9.2) this.audit.lateBar++
        }
        a = iidm(x, v0, Math.max(1e-3, distance), 0, d, 1.0, d.T)
        if (a < acc) {
          acc = a
          why = BAR
        }
        bound = Math.min(bound, distance - 0.83)
      }
    }
    // 5. A pinch: a stretch of two lanes that no gate guards and where bodies can touch. Claim it before coming in.
    if (v.pins.length) {
      const pins = v.pins
      let k = v.pinIndex
      while (k < pins.length && v.d > pins[k].exitC) {
        pins[k].P.claims[pins[k].side].delete(v)
        k++
      }
      v.pinIndex = k
      const near = (x * x) / 5 + 1.05 + 2 * x * dt + 4
      for (let j = k; j < pins.length; j++) {
        const q = pins[j],
          dist = q.enterC - v.d
        // Sorted by enterC: nothing further on is near.
        if (dist > near) break
        const mine = q.P.claims[q.side]
        if (mine.has(v)) {
          if (v.d > q.exitC) mine.delete(v)
          continue
        }
        let free = true
        for (const o of q.P.claims[q.side ? 0 : 1]) {
          if (q.side === 0 ? q.P.K[v.kind * 4 + o.kind] : q.P.K[o.kind * 4 + v.kind]) {
            free = false
            break
          }
        }
        if (free || dist < 0) {
          mine.add(v)
          if (!free) this.audit.pinchForced++
          if (v.pwait) {
            if (v.pwait > q.P.maxWait) q.P.maxWait = v.pwait
            if (v.pwait > this.audit.pinchWaitMax) this.audit.pinchWaitMax = v.pwait
            v.pwait = 0
          }
        } else {
          if (!v.pwait) {
            q.P.refused++
            this.audit.pinchRefusals++
          }
          v.pwait += dt
          a = iidm(x, v0, Math.max(1e-3, dist), 0, d, 1.0, d.T)
          if (a < acc) {
            acc = a
            why = BAR
          }
          bound = Math.min(bound, dist - 0.5)
          if (dist - 0.5 < (x * x) / 9.2) this.audit.latePinch++
        }
      }
    }
    // 6. A bus stop: brake for the marker, and land on it.
    let stopAt = Infinity
    if (v.bus) {
      const bus = v.bus
      const call = bus.next
      bus.tick(v.d, v.speed, dt)
      if (call && (bus.boarding || call !== bus.next)) this.queues.get(call.id)!.visit(bus)
      if (bus.next) {
        const left = Math.max(0, bus.next.sM - v.d),
          need = (x * x) / (2 * Math.max(left, 1e-4))
        if (left < 1e-4) acc = Math.min(acc, 0)
        else if (need >= 0.8 * d.b && -need < acc) {
          acc = -need
          why = BUS
        }
        bound = Math.min(bound, left)
        stopAt = left
      }
    }
    // 6b. Curves: see bendAcc. The term moves its command at most BEND_JERK per second, down (onset) and up (release),
    // until it has let go; it never lifts the acceleration above another term. While it is off it is asked only when it
    // could win, to save CPU. It cannot win when the car already brakes at b or harder (it never asks for less than
    // -b), nor when the car, once its command has fallen to 0, is room below bendFloor and acc is at most
    // BEND_GAIN * room: no limit is below bendFloor - BEND_SLACK, so the term asks for at least that and brakes for
    // nothing. The first call (bendAt < 0) always runs: it starts the cursor. A skipped call changes nothing later:
    // passRuns drops the hold caches, so what a scan finds does not depend on when the last one ran.
    const c = v.cmd,
      xp = c > 0 ? x + (c * c) / (2 * BEND_JERK) : x,
      room = v.bendFloor - xp
    if (v.bendOn || v.bendAt < 0 || (acc > -d.b && (room < 0 || acc > BEND_GAIN * room))) {
      const aBend = this.bendAcc(v, x)
      if (v.bendOn || aBend < acc) {
        if (!v.bendOn) {
          v.bendOn = true
          v.bendA = Math.max(-d.b, v.cmd)
        }
        const step = BEND_JERK * dt
        v.bendA = aBend < v.bendA ? Math.max(aBend, v.bendA - step) : Math.min(aBend, v.bendA + step)
        if (v.bendA < acc) {
          acc = v.bendA
          why = BEND
        } else if (aBend >= acc) v.bendOn = false
      }
    }
    // 7. A car at rest reacts after a delay, and the acceleration rises at a limited rate (braking is never delayed).
    if (x === 0) {
      // A car held at a bar or behind a stopped leader stands a few micrometres off its equilibrium gap and gets a
      // tiny positive acceleration. That is not a reason to go: only a real push (over 0.1 m/s²) runs the timer.
      if (acc > 0.1) {
        if (!v.go) v.goHead = v.prevWhy === BAR
        v.go += dt
        if (v.go < (v.goHead ? d.tauHead : d.tau)) acc = 0
      } else {
        v.go = 0
        if (acc > 0) acc = 0
      }
    } else v.go = 0
    if (acc > v.cmd && acc > v.cmd + d.J * dt) {
      acc = v.cmd + d.J * dt
      // The command is the tail of an earlier brake of another term that lets go: it is not the bend term's.
      if (why === BEND && v.prevWhy !== BEND) why = v.prevWhy
    }
    if (acc <= -4.5) this.audit.floor[why]++
    if (acc < -4.6) acc = -4.6
    v.cmd = acc
    v.prevWhy = why
    // 8. Integrate.
    let speed = Math.max(0, x + acc * dt)
    if (speed < 0.05 && acc < 0 && x <= 4.6 * dt) speed = 0
    const want = dt * (x + speed) * 0.5
    const advance = Math.max(0, Math.min(bound, want))
    v.previous = v.d
    if (advance < want - 0.00001) {
      if (v.bus && Math.abs(advance - stopAt) < 1e-9 && x <= 4.6 * dt + 1e-9) v.speed = 0
      else {
        v.speed = advance / dt
        this.audit[v.bus ? 'busClamps' : 'clamps']++
      }
    } else v.speed = speed
    if (x - v.speed > this.audit.maxDec * dt) this.audit.maxDec = (x - v.speed) / dt
    if (x - v.speed > 8 * dt) this.audit.hardBrakes++
    // The light comes on at 0.4 m/s² and goes off at 0.12: a deceleration that hovers at the threshold is one foot on
    // the pedal, not a flicker, and a car that lifts off the pedal in gear slows by 0.3 to 0.5 m/s² without braking.
    v.brake = x > v.speed + dt * (v.brake ? 0.12 : 0.4) || v.speed < 0.42
    v.d += advance
    v.waiting = v.speed < 0.1 ? v.waiting + dt : 0
    this.audit.maxWait = Math.max(this.audit.maxWait, v.waiting)
    if (v.waiting >= 90 && v.waiting - dt < 90) this.audit.longWait.push(v.id + ':' + lane.id)
    if (turn && mayEnter && v.d + v.half >= turn.line) this.enter(v, turn)
    if (v.held && v.d - v.half >= v.held.exit) this.release(v)
    if (v.d - v.markD >= 2) {
      v.markD = v.d
      v.markT = this.time
    } else if (!v.stalled && this.time - v.markT >= 90) {
      v.stalled = true
      this.audit.stalled.push(v.id + ':' + lane.id)
    }
  }
  // Advance in stable run order. Never switch to a nearby road.
  tick(dt: number, emit = true) {
    for (const lane of this.lanes.values()) lane.cars.length = 0
    for (const v of this.active) v.lane.cars.push(v)
    for (const lane of this.lanes.values()) lane.cars.sort((a, b) => a.s - b.s || a.serial - b.serial)
    if (emit) {
      for (const e of this.entries) {
        e.countdown -= dt
        e.due -= dt
        while (e.countdown <= 0) {
          e.arrivals++
          if (e.pending < PENDING_MAX) e.pending++
          else {
            e.dropped++
            this.audit.dropped++
          }
          e.countdown += e.gap * (0.71 + this.rand() * 0.58)
        }
        if (!e.pending) continue
        const first = e.lane.cars[0],
          busDue = e.services.length > 0 && e.due <= 0
        if ((first ? first.s - first.half : Infinity) < (busDue ? 4.87 : 3.27) + ROOM_PAD) continue
        let run: BusService | undefined
        if (busDue) {
          run = e.services[e.dispatch % e.services.length]
          e.dispatch++
          // Compressed illustrative schedule, delayed if the entry is occupied.
          e.due = (e.services.length > 1 ? 68 : 108) + ((e.dispatch * 11) % 19)
        }
        const v = this.spawn(e.lane, run)
        v.speed = this.insertSpeed(v, first)
        e.lane.cars.unshift(v)
        e.pending--
        e.admitted++
      }
    }
    for (const lane of this.lanes.values()) {
      for (let i = 0; i < lane.cars.length; i++) lane.cars[i].leader = lane.cars[i + 1]
    }
    const am = admit(this.mz)
    this.audit.mergeRevokes += am.revokes
    this.audit.mergeInversions += am.inversions
    this.signals.tick(dt, this.active)
    for (const v of this.active) this.advance(v, dt)
    let count = 0
    for (const v of this.active) {
      if (v.d >= v.total) {
        for (let k = v.pinIndex; k < v.pins.length; k++) v.pins[k].P.claims[v.pins[k].side].delete(v)
        if (v.held) {
          this.audit.lost.push(v.id + ':' + v.held.gate.id)
          this.release(v)
        }
        v.alive = false
        this.audit.completed++
      } else {
        v.index = v.segment(v.d)
        this.active[count++] = v
      }
    }
    this.active.length = count
    for (const walk of this.crossings) walk.tick(dt)
    this.time += dt
  }
  find(id: string) {
    return this.active.find((v) => v.id === id)
  }
  choices() {
    const available = this.active.filter((v) => v.canFollow && v.total - v.d > 215)
    const pick = (name: string, re: RegExp, distance: number) => {
      let best: Vehicle | undefined,
        score = Infinity
      for (const v of available) {
        const k = v.lane.id
        if (v.bus || !re.test(k)) continue
        const cost = Math.abs(v.s - distance) + (v.kind > 1 ? 90 : 0)
        if (cost < score) {
          best = v
          score = cost
        }
      }
      return { name, car: best }
    }
    // Prefer an approaching bus at the tower. Keep the option usable
    // between services by falling back to another upcoming stop.
    let bus: Vehicle | undefined,
      score = Infinity
    for (const v of this.active) {
      const next = v.bus?.next
      if (!next || !v.canFollow || v.total - v.d < 90) continue
      const cost = (next.name === '양산타워' ? 0 : 255) + Math.abs(next.sM - v.d - 82)
      if (cost < score) {
        bus = v
        score = cost
      }
    }
    return [
      pick('남양산IC', /^(exit-w|join-w)$/, 191),
      pick('강변로', /^rivera$/, 443),
      pick('교량', /^ne1$/, 482),
      pick('시가지', /^sapa$/, 878.3),
      { name: bus?.bus?.label + ' 버스', car: bus },
    ].filter((e) => e.car)
  }
}
