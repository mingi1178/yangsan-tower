import type { Network } from '../model'
import { FACTOR_MAX } from './driver'
import type { Gate, Lane, Vehicle } from './traffic'

// Actuated signal control. Each vehicle phase starts with a short minimum green, which a detector
// extends while cars are approaching, up to a maximum. Only the base plan (planned greens, ambers
// and the fixed phases) sums to the data's cycle; the running cycle varies with the calls, for
// example up to 77.5 s at station-square and 85 s at beomeo. The controller keeps its own counters
// and never reads the simulation clock, so the warm-up does not have to restart it.
export const HZ = 3 // extension per detection, s
export const GMIN = 7 // floor of the planned green, s
export const GMIN_RUN = 6 // green shown when nothing is detected, s
export const GX = 1.5 // largest ratio of maximum green to planned green
export const CMAX = 85 // longest cycle the extensions may reach, s

type Mode = 'green' | 'amber' | 'fixed'
interface Phase {
  kind: 'veh' | 'clear' | 'side' | 'walk'
  dur: number // data seconds; for a vehicle phase the data green plus its clearance
  allow: Set<string>
  gates: Gate[] // gates of the zone that this phase lets through
  Y: number // amber, s
  y: number // flow ratio of the busiest approach
  green: number // planned green, s
  gmin: number
  gmax: number
}
interface Plan {
  id: string
  ph: Phase[]
  gates: Gate[]
  i: number
  mode: Mode
  tIn: number // seconds spent in the current mode
  end: number // end of green, in seconds from the start of green
}

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))

export class Signals {
  plans: Plan[] = []
  private byId = new Map<string, Plan>()
  private signalGates: Gate[]

  constructor(net: Network, gates: Map<string, Gate>, lanes: Map<string, Lane>) {
    this.signalGates = [...gates.values()].filter((g) => g.signal)
    const flow = this.flows(net, lanes)
    for (const signal of net.signals) {
      const zone = [...gates.values()].filter((g) => g.zone === signal.id)
      this.checkPhases(signal, zone)
      const ph: Phase[] = signal.phases.map((p) => {
        const allow = new Set(p.allow)
        const mine = zone.filter((g) => allow.has(g.id))
        let vmax = 0,
          y = 0
        for (const g of mine) {
          const lane = lanes.get(g.enter)!
          vmax = Math.max(vmax, lane.source.speedMps)
          y = Math.max(y, ((flow.get(lane.id) ?? 0) * this.headway(lane)) / 3600)
        }
        return {
          kind: p.kind,
          dur: p.seconds,
          allow,
          gates: mine,
          Y: p.kind === 'veh' ? Math.max(3, Math.ceil((1 + (FACTOR_MAX * vmax) / 6.1) * 2) / 2) : 0,
          green: 0,
          gmin: 0,
          gmax: 0,
          y,
        }
      })
      this.allocate(
        signal.id,
        ph,
        signal.phases.reduce((s, p) => s + p.seconds, 0),
      )
      this.checkPlan(signal.id, ph)
      const plan: Plan = { id: signal.id, ph, gates: zone, i: 0, mode: 'fixed', tIn: 0, end: 0 }
      this.start(plan)
      this.apply(plan)
      this.plans.push(plan)
      this.byId.set(plan.id, plan)
    }
  }

  // Every vehicle phase lets through gates of its own zone, and every gate of the zone gets a phase.
  private checkPhases(signal: Network['signals'][0], zone: Gate[]) {
    const ids = new Set(zone.map((g) => g.id))
    const served = new Set<string>()
    let veh = 0
    signal.phases.forEach((p, i) => {
      if (p.kind !== 'veh') return
      veh++
      for (const a of p.allow) {
        if (!ids.has(a))
          throw new Error('신호 현시 오류: ' + signal.id + ' ' + i + ' 구역 밖 진입로 ' + a)
        served.add(a)
      }
    })
    if (!veh) throw new Error('신호 현시 오류: ' + signal.id + ' 차량 현시 없음')
    for (const id of ids)
      if (!served.has(id))
        throw new Error('신호 현시 오류: ' + signal.id + ' 어느 현시도 허용하지 않는 진입로 ' + id)
  }

  // Every number the controller runs on must be usable, or the signal would stay in one phase for good.
  private checkPlan(id: string, ph: Phase[]) {
    ph.forEach((p, i) => {
      const ok =
        Number.isFinite(p.dur) &&
        p.dur > 0 &&
        Number.isFinite(p.Y) &&
        Number.isFinite(p.y) &&
        Number.isFinite(p.green) &&
        Number.isFinite(p.gmin) &&
        Number.isFinite(p.gmax) &&
        (p.kind !== 'veh' || (p.green > 0 && p.gmin > 0 && p.gmax >= p.green))
      if (!ok)
        throw new Error(
          `신호 계획 오류: ${id} ${i} 지속 ${p.dur} 황색 ${p.Y} 유량비 ${p.y} 녹색 ${p.green} 최소 ${p.gmin} 최대 ${p.gmax}`,
        )
    })
  }

  // Vehicles per hour on every lane: entries first, then each lane's flow shared among its successors.
  private flows(net: Network, lanes: Map<string, Lane>) {
    const flow = new Map<string, number>()
    for (const e of net.entries) flow.set(e.id, (flow.get(e.id) ?? 0) + 3600 / e.interval)
    const indegree = new Map<string, number>()
    for (const l of lanes.values()) indegree.set(l.id, 0)
    for (const l of lanes.values()) for (const n of l.next) indegree.set(n.id, indegree.get(n.id)! + 1)
    const ready = [...lanes.values()].filter((l) => !indegree.get(l.id))
    for (let k = 0; k < ready.length; k++) {
      const l = ready[k],
        f = flow.get(l.id) ?? 0
      l.next.forEach((n, i) => {
        flow.set(n.id, (flow.get(n.id) ?? 0) + f * (l.next.length > 1 ? l.source.split![i] : 1))
        const d = indegree.get(n.id)! - 1
        indegree.set(n.id, d)
        if (!d) ready.push(n)
      })
    }
    if (ready.length !== lanes.size) {
      const stuck = [...lanes.keys()].filter((id) => !ready.some((l) => l.id === id))
      throw new Error('경로 순환: ' + stuck.join(' '))
    }
    return flow
  }

  // Saturation headway of the lane, weighted by where its cars go next.
  private headway(lane: Lane) {
    const v = lane.source.speedMps
    if (!lane.next.length) return 0.85 + 6.9 / clamp(v, 4, 8)
    let h = 0
    lane.next.forEach((n, i) => {
      const w = lane.next.length > 1 ? lane.source.split![i] : 1
      h += w * (0.85 + 6.9 / clamp(Math.min(v, n.source.speedMps), 4, 8))
    })
    return h
  }

  // Share the data cycle among the vehicle phases in proportion to their flow ratio.
  private allocate(id: string, ph: Phase[], cycle: number) {
    const veh = ph.filter((p) => p.kind === 'veh')
    const fixed = ph.reduce((s, p) => s + (p.kind === 'veh' ? p.Y : p.dur), 0)
    // A NaN amber (from a bad approach speed) would pass the rest check below as false: blame it first.
    veh.forEach((p) => {
      if (!Number.isFinite(p.Y))
        throw new Error(`신호 계획 오류: ${id} ${ph.indexOf(p)} 황색 ${p.Y} 이(가) 유한하지 않음`)
    })
    const rest = cycle - fixed
    const floored = new Set<Phase>()
    // The data cycle cannot hold a floor for every vehicle phase: the data is wrong, not the signal.
    if (!(rest >= GMIN * veh.length))
      throw new Error(
        `신호 계획 오류: ${id} 남는 시간 ${rest} s로 차량 현시 ${veh.length}개의 최소 녹색 ${GMIN} s를 줄 수 없음`,
      )
    for (let n = 0; n < 6; n++) {
      const free = veh.filter((p) => !floored.has(p))
      const avail = rest - GMIN * floored.size
      const sum = free.reduce((s, p) => s + p.y, 0)
      let low = false
      for (const p of free) {
        p.green = sum > 0 ? (avail * p.y) / sum : avail / free.length
        if (p.green < GMIN) {
          floored.add(p)
          low = true
        }
      }
      if (!low) break
    }
    for (const p of floored) p.green = GMIN
    // Hand what the floors took back out of the unfloored phases so that the cycle stays exact.
    // Needed only when the sixth pass still floored a phase: that takes seven or more vehicle phases (see E10e).
    const free = veh.filter((p) => !floored.has(p))
    const over = veh.reduce((s, p) => s + p.green, 0) - rest
    if (free.length && Math.abs(over) > 1e-12) {
      const sum = free.reduce((s, p) => s + p.green, 0)
      for (const p of free) p.green -= (over * p.green) / sum
    }
    const k = Math.min(GX, Math.max(1, (CMAX - fixed) / veh.reduce((s, p) => s + p.green, 0)))
    for (const p of veh) {
      p.gmin = Math.min(GMIN_RUN, p.green)
      p.gmax = p.green * k
    }
  }

  // Longest cycle the extensions can produce.
  cycleMax(id: string) {
    const plan = this.byId.get(id)
    if (!plan) throw new Error('신호 없음: ' + id)
    return plan.ph.reduce((s, p) => s + (p.kind === 'veh' ? p.gmax + p.Y : p.dur), 0)
  }

  private start(pl: Plan) {
    const p = pl.ph[pl.i]
    pl.tIn = 0
    if (p.kind === 'veh') {
      pl.mode = 'green'
      pl.end = p.gmin
    } else pl.mode = 'fixed'
  }

  private next(pl: Plan) {
    pl.i = (pl.i + 1) % pl.ph.length
    this.start(pl)
  }

  private apply(pl: Plan) {
    const p = pl.ph[pl.i]
    const left =
      pl.mode === 'green' ? pl.end - pl.tIn + p.Y : pl.mode === 'amber' ? p.Y - pl.tIn : p.dur - pl.tIn
    for (const g of pl.gates) {
      g.left = left
      g.state = pl.mode !== 'fixed' && p.allow.has(g.id) ? pl.mode : 'red'
    }
  }

  // Put a signal in a given phase and mode with `left` seconds to go (tests and tools). `left` must be one the
  // controller can show: green from its amber Y up to its maximum green plus Y, amber from 0 to Y, a fixed
  // phase from 0 to its data seconds. Anything else throws instead of being clamped.
  force(id: string, phase: number, mode: Mode, left: number) {
    const pl = this.byId.get(id)
    if (!pl) throw new Error('신호 없음: ' + id)
    const p = pl.ph[phase]
    if (
      !p ||
      (mode !== 'green' && mode !== 'amber' && mode !== 'fixed') ||
      (mode === 'fixed') === (p.kind === 'veh')
    )
      throw new Error('신호 현시 오류: ' + id + ' ' + phase + ' ' + mode)
    // `left` is what the gates show: green counts its amber, so it runs from Y to gmax + Y.
    const range = mode === 'green' ? [p.Y, p.gmax + p.Y] : mode === 'amber' ? [0, p.Y] : [0, p.dur]
    if (!Number.isFinite(left) || left < range[0] || left > range[1])
      throw new Error(
        `신호 시간 오류: ${id} ${phase} ${mode} left ${left} 허용 ${range[0]}..${range[1]}`,
      )
    pl.i = phase
    pl.mode = mode
    if (mode === 'green') {
      pl.tIn = 0
      pl.end = Math.max(0, left - p.Y)
    } else if (mode === 'amber') pl.tIn = p.Y - left
    else pl.tIn = p.dur - left
    this.apply(pl)
  }

  private anyCalls(gates: Gate[]) {
    for (let i = 0; i < gates.length; i++) if (gates[i].calls > 0) return true
    return false
  }

  tick(dt: number, active: Vehicle[]) {
    for (const g of this.signalGates) g.calls = 0
    for (const v of active) {
      const t = v.turns[v.nextGate]
      if (!t || !t.gate.signal) continue
      const dist = t.line - (v.d + v.half)
      if ((dist >= 0 && dist <= t.gate.reach) || (v.speed < 0.5 && dist <= 60)) t.gate.calls++
    }
    for (const pl of this.plans) {
      const p = pl.ph[pl.i]
      pl.tIn += dt
      if (pl.mode === 'green') {
        if (pl.end - pl.tIn >= HZ - 1e-9 && this.anyCalls(p.gates))
          pl.end = Math.min(p.gmax, Math.max(pl.end, pl.tIn + HZ + dt))
        if (pl.tIn >= pl.end - 1e-9) {
          pl.mode = 'amber'
          pl.tIn = 0
        }
      } else if (pl.mode === 'amber') {
        if (pl.tIn >= p.Y - 1e-9) this.next(pl)
      } else if (pl.tIn >= p.dur - 1e-9) this.next(pl)
      this.apply(pl)
    }
  }
}
