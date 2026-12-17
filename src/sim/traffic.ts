import { stationCrossings, type Crossing } from './crossing'
import { BusTrip, Queue } from './bus'
import type { BusService, Network, Movement, Point, Route } from '../model'
import { Plaza } from './toll'
import { Path, STEP, type Follow } from './path'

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
  occupants: Set<Vehicle>
  blockers: Gate[]
}

export class Lane extends Path {
  id: string
  gates: Gate[] = []
  next: Lane[] = []
  cars: Vehicle[] = []
  plaza?: Plaza
  constructor(public source: Route) {
    super(source.points)
    this.id = source.id
    if (source.plaza) this.plaza = new Plaza(source.plaza)
  }
}
export type Passage = { gate: Gate; line: number; exit: number }
export class Vehicle {
  bus?: BusTrip
  previous = 0
  d = 0
  speed = 0
  brake = false
  waiting = 0
  itinerary: Lane[] = []
  starts: number[] = []
  turns: Passage[] = []
  index = 0
  nextGate = 0
  yielding?: Passage
  held?: Passage
  leader?: Vehicle
  total = 0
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
    let lane: Lane | undefined = first
    while (lane) {
      this.itinerary.push(lane)
      this.starts.push(this.total)
      for (const g of lane.gates) {
        const line = this.total + g.sM
        this.turns.push({ gate: g, line, exit: line + g.clearM })
      }
      this.total += lane.length
      if (this.itinerary.length > 25) throw new Error('경로 순환')
      if (service) {
        const desired = service.path[this.itinerary.length]
        lane = lane.next.find((v) => v.id === desired)
        if (desired && !lane) throw new Error('버스 노선의 연결이 끊겼습니다.')
        continue
      }
      const keep: number = lane.id.startsWith('toll-') ? 0.5 : lane.id === 'west-in' ? 0.67 : 0.6
      lane = lane.next[lane.next.length === 2 && rand() > keep ? 1 : 0]
    }
    this.speed = this.freeSpeed(first)
    // The first stop line may lie just inside the map. Arrive slowly enough to brake for it.
    const gate = this.turns[0]
    if (gate)
      this.speed = Math.min(this.speed, Math.sqrt(5.7 * Math.max(0, gate.line - this.half - 1.05)))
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

const newAudit = () => ({
  crossings: 0,
  red: [] as string[],
  conflicts: [] as string[],
  lost: [] as string[],
  longWait: [] as string[],
  maxWait: 0,
  completed: 0,
  hardBrakes: 0,
  perZone: {} as Record<string, number>,
})
export class Traffic {
  crossings: Crossing[]
  queues = new Map<number, Queue>()
  lanes = new Map<string, Lane>()
  gates = new Map<string, Gate>()
  entries: {
    lane: Lane
    gap: number
    countdown: number
    services: BusService[]
    due: number
    dispatch: number
  }[] = []
  active: Vehicle[] = []
  time = 0
  serial = 0
  audit = newAudit()
  private seed = 42
  private rand = () => {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0
    return this.seed / 4294967296
  }
  constructor(
    public net: Network,
    warmup = 160,
  ) {
    for (const service of net.buses ?? []) {
      for (const call of service.calls) {
        if (!this.queues.has(call.id)) this.queues.set(call.id, new Queue(call.id))
      }
    }
    for (const p of net.paths) if (p.mode === 'car') this.lanes.set(p.id, new Lane(p))
    for (const lane of this.lanes.values()) lane.next = lane.source.next.map((k) => this.lanes.get(k)!)
    for (const j of net.junctions) {
      for (const m of j.movements) {
        const g: Gate = {
          ...m,
          zone: j.id,
          signal: j.kind === 'signal',
          state: 'green',
          left: Infinity,
          occupants: new Set(),
          blockers: [],
        }
        this.gates.set(m.id, g)
        this.lanes.get(m.enter)!.gates.push(g)
      }
    }
    for (const g of this.gates.values()) g.blockers = g.conflicts.map((id) => this.gates.get(id)!)
    for (const l of this.lanes.values()) l.gates.sort((a, b) => a.sM - b.sM)
    this.crossings = stationCrossings(
      [...this.gates.values()].filter((g) => g.zone === 'station-square'),
      this.lanes,
    )
    this.entries = net.entries.map((e, i) => ({
      services: (net.buses ?? []).filter((s) => s.path[0] === e.id),
      due: (i * 23 + 8) % 63,
      dispatch: 0,
      lane: this.lanes.get(e.id)!,
      gap: e.interval,
      countdown: this.rand() * e.interval,
    }))
    this.time = -warmup
    for (let i = 0; i < Math.round(warmup / STEP); i++) this.tick(STEP)
    this.audit = newAudit()
    this.time = 0
    this.phases()
  }
  phases() {
    for (const signal of this.net.signals) {
      const cycle = signal.phases.reduce((s, p) => s + p.seconds, 0)
      let local = ((this.time % cycle) + cycle + 1e-8) % cycle
      for (const p of signal.phases) {
        if (local >= p.seconds) {
          local -= p.seconds
          continue
        }
        for (const g of this.gates.values()) {
          if (g.zone !== signal.id) continue
          g.left = p.seconds - local
          g.state = p.allow.includes(g.id) ? (g.left < 2.2 ? 'amber' : 'green') : 'red'
        }
        break
      }
    }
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
      (0.9 + 0.17 * this.rand()) * (kind === 2 ? 0.865 : 1),
      this.rand,
      service,
    )
    this.active.push(v)
    return v
  }
  // Assign a merge order before the braking point. A vehicle on another
  // approach can slow continuously while the previous car clears the taper.
  private priority = new Map<string, Vehicle>()
  private orderMerges() {
    for (const g of this.gates.values()) {
      if (g.signal || this.priority.has(g.zone)) continue
      let winner: Vehicle | undefined
      let best = Infinity
      for (const slot of [g, ...g.blockers]) {
        const lane = this.lanes.get(slot.enter)!
        for (let i = lane.cars.length - 1; i >= 0; i--) {
          const v = lane.cars[i],
            turn = v.turns[v.nextGate]
          if (turn?.gate !== slot) continue
          const distance = turn.line - v.d - v.half
          const eta = distance / Math.max(3.5, v.speed) - v.waiting
          if (distance < Math.max(32, (v.speed * v.speed) / 4.9 + 2.3 * v.speed) && eta < best) {
            winner = v
            best = eta
          }
          break
        }
      }
      if (winner) this.priority.set(g.zone, winner)
    }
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
    if (g.blockers.some((x) => x.occupants.size)) this.audit.conflicts.push(v.id + ':' + g.id)
    g.occupants.add(v)
    if (!g.signal) this.priority.delete(g.zone)
    this.audit.crossings++
    this.audit.perZone[g.zone] = (this.audit.perZone[g.zone] || 0) + 1
    v.held = p
    v.nextGate++
  }
  private advance(v: Vehicle, dt: number) {
    const lane = v.lane,
      s = v.s,
      remain = lane.length - s,
      next = v.itinerary[v.index + 1]
    let target = v.freeSpeed(lane)
    if (next && remain < 125) {
      const speed = v.freeSpeed(next)
      target = Math.min(target, Math.sqrt(speed * speed + 4.6 * remain))
    }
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
    if (s < 16 && fork?.next.length > 1) {
      for (const branch of fork.next) {
        if (branch === lane) continue
        for (const other of branch.cars) {
          if (other.s - other.half >= 16) break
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
      const safe = leader.speed + Math.max(-leader.speed, (gap - 2.4 - v.speed * 1.18) * 0.61)
      const braking = Math.sqrt(Math.max(0, leader.speed * leader.speed + 5.8 * (gap - 2.1)))
      target = Math.min(target, Math.max(0, safe), braking)
    }
    const turn = v.turns[v.nextGate],
      front = v.d + v.half
    let mayEnter = false
    if (turn && turn.line - front < 190) {
      const g = turn.gate,
        distance = turn.line - front
      // Allow occupied departures to clear after the lights have changed.
      // New entrants must have space beyond the entire conflict polygon.
      const blocked =
        g.blockers.some((other) => other.occupants.size > 0) ||
        (!g.signal && this.priority.get(g.zone) !== v)
      // Forecast the tail of a queue slowing beyond the intersection.
      // A binary 3 m/s threshold can close a gate with less than a metre
      // left to brake when the car ahead decelerates on amber.
      const required = turn.exit - front + v.model.length + 3
      // The nearest leader can turn off before the queue in our own
      // branch becomes visible. Check its tail now, while there is still
      // room to brake before the bar.
      const queue = lane.next.length > 1 && next?.cars[0]
      const downstream = queue && remain + queue.s - v.half - queue.half < required
      const tail = Math.min(leader?.speed ?? Infinity, downstream ? queue.speed : Infinity)
      const lacksSpace = gap < required || !!downstream
      const boxed = lacksSpace && tail < 3.6
      // Begin easing before the tail falls below queue speed. A merging
      // vehicle at 13 m/s needs over 18 m to slow even at 4.6 m/s².
      if (lacksSpace && tail < 9.4)
        target = Math.min(
          target,
          Math.sqrt(5.7 * Math.max(0, distance - 1.05) + (Math.max(0, tail - 3.6) * 1.5) ** 2),
        )
      // Commit to a stop before the amber dilemma zone. Re-evaluating
      // only ETA on every frame makes a slowing queue switch from go to
      // stop after the last safe braking point.
      if (g.state === 'red' || v.yielding !== turn) v.yielding = undefined
      const canStop = distance >= 1.01 + (v.speed * v.speed) / 7.2
      // A queue can leave a stationary vehicle closer to the bar than
      // the nominal stopping margin. Do not launch it on amber when
      // the tail of that queue finally clears the intersection.
      if (g.signal && g.state === 'amber' && v.speed < 0.15) v.yielding = turn
      if (
        g.signal &&
        g.state !== 'red' &&
        canStop &&
        ((g.left < Math.max(3.35, v.speed / 3.5 + 1.25) && lacksSpace && tail < 10.7) ||
          (g.state === 'amber' && g.left < distance / Math.max(1, v.speed) + 0.64))
      )
        v.yielding = turn
      const clearing =
        v.yielding === turn ||
        (g.signal && g.left < distance / Math.max(1, v.speed) + (canStop ? 0.36 : 0.07) && g.left < 4.8)
      // Once 4.6 m/s² can no longer stop the car at the 0.83 m margin, a late
      // 'boxed' or 'clearing' verdict only clamps its step to zero: a stop at
      // 16 to 50 m/s². Let it go on; the leader gap still holds it afterwards.
      const pastStop = v.speed > 0.4 && v.speed * v.speed > 9.2 * (distance - 0.83)
      mayEnter = !blocked && g.state !== 'red' && (pastStop || (!boxed && !clearing))
      if (!mayEnter) {
        target = Math.min(target, Math.sqrt(5.7 * Math.max(0, distance - 1.05)))
        bound = Math.min(bound, distance - 0.83)
      }
    }
    if (v.bus) {
      const bus = v.bus
      const call = bus.next
      bus.tick(v.d, v.speed, dt)
      if (call && (bus.boarding || call !== bus.next)) this.queues.get(call.id)!.visit(bus)
      if (bus.next) {
        const left = Math.max(0, bus.next.sM - v.d)
        // Limit stopping distance AND integrate up to the exact marker.
        // Respect a more restrictive queue or signal all the way in.
        target = Math.min(target, Math.sqrt(3.62 * left))
        bound = Math.min(bound, left)
      }
    }
    const prior = v.speed
    const speed = Math.min(Math.max(prior - 4.6 * dt, target), prior + (v.kind >= 2 ? 1.38 : 2.37) * dt)
    const advance = Math.max(0, Math.min(bound, dt * (prior + speed) * 0.5))
    v.previous = v.d
    v.speed = advance < dt * (prior + speed) * 0.5 - 0.00001 ? advance / dt : speed
    if (prior - v.speed > 8 * dt) this.audit.hardBrakes++
    v.brake = prior > v.speed + dt * 0.24 || v.speed < 0.42
    v.d += advance
    v.waiting = v.speed < 0.1 ? v.waiting + dt : 0
    this.audit.maxWait = Math.max(this.audit.maxWait, v.waiting)
    if (v.waiting >= 90 && v.waiting - dt < 90) this.audit.longWait.push(v.id + ':' + lane.id)
    if (turn && mayEnter && v.d + v.half >= turn.line) this.enter(v, turn)
    if (v.held && v.d - v.half >= v.held.exit) this.release(v)
  }
  // Advance in stable run order. Never switch to a nearby road.
  tick(dt: number, emit = true) {
    this.phases()
    for (const lane of this.lanes.values()) lane.cars.length = 0
    for (const v of this.active) v.lane.cars.push(v)
    for (const lane of this.lanes.values()) lane.cars.sort((a, b) => a.s - b.s || a.serial - b.serial)
    if (emit) {
      for (const e of this.entries) {
        e.countdown -= dt
        e.due -= dt
        if (e.countdown > 0 || (e.lane.cars[0]?.s ?? Infinity) < e.lane.source.speedMps * 1.88 + 10)
          continue
        const run =
          e.services.length && e.due <= 0 ? e.services[e.dispatch % e.services.length] : undefined
        if (run) {
          e.dispatch++
          // Compressed illustrative schedule, delayed if the entry is occupied.
          e.due = (e.services.length > 1 ? 68 : 108) + ((e.dispatch * 11) % 19)
        }
        const v = this.spawn(e.lane, run)
        e.lane.cars.unshift(v)
        e.countdown = e.gap * (0.71 + this.rand() * 0.58)
      }
    }
    for (const lane of this.lanes.values()) {
      for (let i = 0; i < lane.cars.length; i++) lane.cars[i].leader = lane.cars[i + 1]
    }
    this.orderMerges()
    for (const v of this.active) this.advance(v, dt)
    let count = 0
    for (const v of this.active) {
      if (v.d >= v.total) {
        if (v.held) {
          this.audit.lost.push(v.id + ':' + v.held.gate.id)
          this.release(v)
        }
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
