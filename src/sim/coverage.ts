// Static body-overlap coverage. Before any vehicle exists, every pair of lanes is laid against each other in 1 m steps
// with the bodies of every vehicle type, in the pose the simulation draws (Vehicle.at and Vehicle.direction, with the
// bus stop shift). Each overlap is closed in one of three ways:
//   - lanes that fork from one lane: the fork's window (forkW) in which the follower also watches the other branch;
//   - overlap inside the windows of two conflicting gates: nothing to do (the gates already keep the bodies apart);
//   - overlap where only one side is inside its gate's window: that gate's clear distance (clearM) grows to cover it;
//   - anything else is a pinch: the two lanes share a stretch no gate guards, and the cars claim it one side at a time.
import { BusTrip } from './bus'
import type { BusCall, BusService, Network } from '../model'
import { Vehicle, vehicles, type Gate, type Lane } from './traffic'

/** Pose of one body on the ground plane: centre and unit direction. */
export interface Pose {
  x: number
  z: number
  ux: number
  uz: number
}
interface Size {
  length: number
  width: number
}

/**
 * Smallest gap between two oriented rectangles: the largest separation over their four axes (negative when they
 * overlap). One definition for the static body-gap test and for this coverage.
 */
export function bodyGap(a: Pose, ma: Size, b: Pose, mb: Size) {
  return gapOf(
    a.x,
    a.z,
    a.ux,
    a.uz,
    ma.length / 2,
    ma.width / 2,
    b.x,
    b.z,
    b.ux,
    b.uz,
    mb.length / 2,
    mb.width / 2,
  )
}
function gapOf(
  ax: number,
  az: number,
  aux: number,
  auz: number,
  ah: number,
  aw: number,
  bx: number,
  bz: number,
  bux: number,
  buz: number,
  bh: number,
  bw: number,
) {
  const dx = bx - ax,
    dz = bz - az
  // Axes of a, then of b. The reach of the other body on an axis is its half length times |cos| plus its half width times |sin|.
  const dot = Math.abs(aux * bux + auz * buz),
    sin = Math.abs(aux * buz - auz * bux)
  const g1 = Math.abs(dx * aux + dz * auz) - ah - dot * bh - sin * bw
  const g2 = Math.abs(dz * aux - dx * auz) - aw - dot * bw - sin * bh
  const g3 = Math.abs(dx * bux + dz * buz) - bh - dot * ah - sin * aw
  const g4 = Math.abs(dz * bux - dx * buz) - bw - dot * aw - sin * ah
  return Math.max(g1, g2, g3, g4)
}

/**
 * A Vehicle with the given lanes as its itinerary, only to be posed (at, direction). The pose is the simulation's own.
 * The lanes are shadowed copies without a toll plaza: a plaza picks its channel per vehicle, so no static pose exists.
 */
const shadows = new WeakMap<Lane, Lane>()
const shadow = (lane: Lane) => {
  let s = shadows.get(lane)
  if (!s) {
    s = Object.create(lane) as Lane
    ;(s as { plaza?: unknown }).plaza = undefined
    shadows.set(lane, s)
  }
  return s
}
export function poser(lanes: Lane[], kind: number, calls?: BusCall[]) {
  const v = Object.create(Vehicle.prototype) as Vehicle
  v.itinerary = lanes
  v.starts = []
  let sum = 0
  for (const l of lanes) {
    v.starts.push(sum)
    sum += l.length
  }
  v.index = 0
  v.model = vehicles[kind]
  v.kind = kind
  v.serial = 0
  if (kind === vehicles.length - 1) v.bus = new BusTrip({ line: '', path: [], calls: calls ?? [] }, 0)
  return v
}

/** A stretch of two lanes that no gate guards. A car claims its side before it comes in; the other side lets it. */
export interface PinchData {
  /** Lane ids of the two sides. */
  lanes: [string, string]
  /** Centre positions along each lane (m) between which a body can touch the other side's. */
  c: [[number, number], [number, number]]
  /** K[ka * 4 + kb]: a vehicle of kind ka on side 0 can touch one of kind kb on side 1. */
  K: Uint8Array
}
export interface CoverageStats {
  ms: number
  samples: number
  checks: number
  first: { unresolved: number; pinchSamples: number }
  second: { unresolved: number; pinchSamples: number }
  /** `gate: old -> new` for every clear distance that grew. */
  extended: string[]
  /** `lane: window` for every fork window above 16 m. */
  forks: string[]
  pinches: string[]
}
export interface Coverage {
  /** Fork window (m) by the lane the fork leaves. */
  forkW: Map<string, number>
  /** New clear distance (m) by gate, only where it grew. */
  clear: Map<string, number>
  pinches: PinchData[]
  stats: CoverageStats
}

const MARGIN = 0.02
const PREFILTER = 0.3
export const FORK_MIN = 16

const cache = new WeakMap<Network, Coverage>()

/**
 * Coverage of a network. Lanes and gates are read, never changed; the caller applies the result. Cached per Network:
 * the result is data (ids and numbers), so every Traffic built from the same Network takes the same one.
 */
export function coverage(
  net: Network,
  lanes: Map<string, Lane>,
  gates: Map<string, Gate>,
  services: BusService[] = net.buses ?? [],
): Coverage {
  const hit = cache.get(net)
  if (hit) return hit
  const out = compute(lanes, gates, services)
  cache.set(net, out)
  return out
}

function compute(
  laneMap: Map<string, Lane>,
  gateMap: Map<string, Gate>,
  services: BusService[],
): Coverage {
  const T0 = performance.now()
  const list = [...laneMap.values()]
  const N = list.length
  const index = new Map(list.map((l, i) => [l, i]))
  const preds: number[][] = list.map(() => [])
  list.forEach((l, i) => l.next.forEach((nx) => preds[index.get(nx)!].push(i)))
  const BUS = vehicles.length - 1
  const half = vehicles.map((m) => m.length / 2)
  const wide = vehicles.map((m) => m.width / 2)

  // Which gates reach which lanes, and from how far back: the enter lane (offset 0) and the lanes that follow
  // while the gate's window (stop line, clear distance and 40 m) still reaches them.
  const clear = new Map<Gate, number>()
  const clearOf = (g: Gate) => clear.get(g) ?? g.clearM
  const reach: { g: Gate; off: number }[][] = list.map(() => [])
  for (const g of gateMap.values()) {
    const first = laneMap.get(g.enter)!
    reach[index.get(first)!].push({ g, off: 0 })
    const walk = (l: Lane, off: number, depth: number) => {
      for (const nx of l.next) {
        const o = off + l.length
        if (depth < 3 && g.sM + g.clearM + 40 > o) {
          reach[index.get(nx)!].push({ g, off: o })
          walk(nx, o, depth + 1)
        }
      }
    }
    walk(first, 0, 0)
  }
  const conflict = (a: Gate, b: Gate) =>
    a !== b &&
    (a.blockers.includes(b) || b.blockers.includes(a) || (!a.signal && !b.signal && a.zone === b.zone))

  // Tracks: a set of samples of one lane for the kinds that can drive there. Cars, SUVs and trucks share one track
  // (the pose does not depend on the kind). A bus has one track per distinct stop shift of the services that use the lane.
  interface Track {
    li: number
    kinds: number[]
    size: number
  }
  const tracks: Track[] = []
  const busLane = new Uint8Array(N)
  const posX: number[] = [],
    posY: number[] = [],
    posZ: number[] = [],
    lane: number[] = [],
    along: number[] = [],
    trackOf: number[] = []
  const dirX: number[][] = vehicles.map(() => []),
    dirZ: number[][] = vehicles.map(() => [])
  const sample = (
    t: number,
    li: number,
    s: number,
    at: [number, number, number],
    dirs: [number, number][],
  ) => {
    posX.push(at[0])
    posY.push(at[1])
    posZ.push(at[2])
    lane.push(li)
    along.push(s)
    trackOf.push(t)
    for (let k = 0; k < vehicles.length; k++) {
      dirX[k].push(dirs[k]?.[0] ?? 0)
      dirZ[k].push(dirs[k]?.[1] ?? 0)
    }
  }
  // Cars, SUVs and trucks.
  list.forEach((l, li) => {
    const t = tracks.push({ li, kinds: [0, 1, 2], size: 2 }) - 1
    const ps = [0, 1, 2].map((k) => poser([shadow(l)], k))
    for (let s = 0; s <= l.length; s += 1) {
      const p = ps[0].at(s)
      sample(
        t,
        li,
        s,
        p,
        ps.map((v) => {
          const d = v.direction(s)
          return [d[0], d[2]] as [number, number]
        }),
      )
    }
  })
  // Buses: the pose of the whole service path, so the stop shift and the chord across lane ends are the sim's own.
  const variants = new Map<string, boolean>()
  for (const svc of services) {
    const path = svc.path.map((id) => laneMap.get(id)).filter((l): l is Lane => !!l)
    if (path.length !== svc.path.length) continue
    const v = poser(path.map(shadow), BUS, svc.calls)
    path.forEach((l, i) => {
      const li = index.get(l)!
      busLane[li] = 1
      const shifts: number[] = []
      for (let s = 0; s <= l.length; s += 1)
        shifts.push(Math.round(v.bus!.shift(v.starts[i] + s) * 1000))
      const key = li + ':' + shifts.join(',')
      if (variants.has(key)) return
      variants.set(key, true)
      const t = tracks.push({ li, kinds: [BUS], size: BUS }) - 1
      for (let s = 0; s <= l.length; s += 1) {
        const d = v.starts[i] + s
        const dir = v.direction(d)
        const dirs: [number, number][] = []
        dirs[BUS] = [dir[0], dir[2]]
        sample(t, li, s, v.at(d), dirs)
      }
    })
  }
  const n = posX.length
  const X = Float64Array.from(posX),
    Y = Float64Array.from(posY),
    Z = Float64Array.from(posZ),
    LI = Int32Array.from(lane),
    SS = Float64Array.from(along),
    TR = Int32Array.from(trackOf)
  const TX = dirX.map((a) => Float64Array.from(a)),
    TZ = dirZ.map((a) => Float64Array.from(a))
  // Bucket every sample into 11 m cells.
  const C = 11
  const grid = new Map<number, number[]>()
  for (let q = 0; q < n; q++) {
    const key = Math.floor(X[q] / C) * 4096 + Math.floor(Z[q] / C)
    let c = grid.get(key)
    if (!c) grid.set(key, (c = []))
    c.push(q)
  }
  // Do two bodies, grown by the margin on every side, overlap? (Same test as the body-gap test: their gap is under twice the margin.)
  const gapAt = (q: number, p: number, ka: number, kb: number) =>
    gapOf(
      X[q],
      Z[q],
      TX[ka][q],
      TZ[ka][q],
      half[ka],
      wide[ka],
      X[p],
      Z[p],
      TX[kb][p],
      TZ[kb][p],
      half[kb],
      wide[kb],
    )

  const forkW = new Map<number, number>()
  const ext = new Map<Gate, number>()
  const pins = new Map<
    string,
    { li: number; lj: number; a0: number; a1: number; b0: number; b1: number; K: Uint8Array }
  >()
  let checks = 0
  const pass = (final: boolean) => {
    let unresolved = 0,
      pinchSamples = 0
    for (let q = 0; q < n; q++) {
      const cx = Math.floor(X[q] / C),
        cz = Math.floor(Z[q] / C),
        li = LI[q],
        A = list[li],
        tq = tracks[TR[q]]
      for (let gx = -1; gx <= 1; gx++)
        for (let gz = -1; gz <= 1; gz++) {
          const cell = grid.get((cx + gx) * 4096 + cz + gz)
          if (!cell) continue
          for (const p of cell) {
            const lj = LI[p]
            if (lj <= li) continue
            const dx = X[p] - X[q],
              dz = Z[p] - Z[q]
            if (dx * dx + dz * dz > 110 || Math.abs(Y[p] - Y[q]) > 3.11) continue
            const B = list[lj],
              tp = tracks[TR[p]]
            if (A.next.includes(B) || B.next.includes(A)) continue
            checks++
            if (gapAt(q, p, tq.size, tp.size) >= 2 * PREFILTER) continue
            const fork = preds[li].find((x) => preds[lj].includes(x))
            for (const ka of tq.kinds)
              for (const kb of tp.kinds) {
                if (gapAt(q, p, ka, kb) >= 2 * MARGIN) continue
                if (fork !== undefined) {
                  if (!final) forkW.set(fork, Math.max(forkW.get(fork) ?? 0, SS[q], SS[p]))
                  continue
                }
                let covered = false
                const res: [{ g: Gate; off: number }, { g: Gate; off: number }, boolean][] = []
                for (const ra of reach[li]) {
                  for (const rb of reach[lj]) {
                    if (!conflict(ra.g, rb.g)) continue
                    const a0 = ra.g.sM - half[ka] - ra.off,
                      a1 = ra.g.sM + clearOf(ra.g) + half[ka] - ra.off
                    const b0 = rb.g.sM - half[kb] - rb.off,
                      b1 = rb.g.sM + clearOf(rb.g) + half[kb] - rb.off
                    const inA = SS[q] >= a0 && SS[q] <= a1,
                      inB = SS[p] >= b0 && SS[p] <= b1
                    if (inA && inB) {
                      covered = true
                      break
                    }
                    if ((inB && SS[q] >= a0) || (inA && SS[p] >= b0)) res.push([ra, rb, inB])
                  }
                  if (covered) break
                }
                if (covered) continue
                if (!res.length) {
                  pinchSamples++
                  if (final) continue
                  const key = li + '|' + lj
                  let h = pins.get(key)
                  if (!h)
                    pins.set(
                      key,
                      (h = { li, lj, a0: 1e9, a1: -1e9, b0: 1e9, b1: -1e9, K: new Uint8Array(16) }),
                    )
                  h.a0 = Math.min(h.a0, SS[q])
                  h.a1 = Math.max(h.a1, SS[q])
                  h.b0 = Math.min(h.b0, SS[p])
                  h.b1 = Math.max(h.b1, SS[p])
                  h.K[ka * 4 + kb] = 1
                  continue
                }
                unresolved++
                if (final) continue
                for (const [ra, rb, extendA] of res) {
                  if (extendA)
                    ext.set(ra.g, Math.max(ext.get(ra.g) ?? 0, SS[q] + ra.off - ra.g.sM - half[ka] + 1))
                  else
                    ext.set(rb.g, Math.max(ext.get(rb.g) ?? 0, SS[p] + rb.off - rb.g.sM - half[kb] + 1))
                }
              }
          }
        }
    }
    return { unresolved, pinchSamples }
  }
  const first = pass(false)
  const extended: string[] = []
  const grown = new Map<string, number>()
  for (const [g, need] of ext)
    if (need > g.clearM) {
      extended.push(g.id + ': ' + g.clearM.toFixed(1) + ' -> ' + need.toFixed(1))
      clear.set(g, need)
      grown.set(g.id, need)
    }
  const forks = new Map<string, number>()
  const forkList: string[] = []
  for (const [f, w] of forkW) {
    const W = Math.max(FORK_MIN, Math.ceil(w) + 1)
    forks.set(list[f].id, W)
    if (W > FORK_MIN) forkList.push(list[f].id + ': ' + W)
  }
  const second = pass(true)
  const pinches: PinchData[] = [...pins.values()].map((h) => ({
    lanes: [list[h.li].id, list[h.lj].id],
    c: [
      [h.a0 - 1, h.a1 + 1],
      [h.b0 - 1, h.b1 + 1],
    ],
    K: h.K,
  }))
  const kindsOf = (K: Uint8Array) => [...K].map((x, i) => (x ? i : -1)).filter((x) => x >= 0)
  return {
    forkW: forks,
    clear: grown,
    pinches,
    stats: {
      ms: Math.round(performance.now() - T0),
      samples: n,
      checks,
      first,
      second,
      extended,
      forks: forkList,
      pinches: pinches.map(
        (P) =>
          P.lanes.join('|') +
          ' ' +
          P.c.map((r) => r.map((x) => x.toFixed(1)).join('..')).join(' x ') +
          ' K' +
          kindsOf(P.K).join(','),
      ),
    },
  }
}
