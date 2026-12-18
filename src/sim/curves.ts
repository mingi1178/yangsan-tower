// Bends on a lane: where the centre line turns sharply enough that a car must slow down for it. Built once per lane
// at construction (and cached per network, like coverage) so the tick only reads short sorted arrays.
// Two views of the same smoothed curvature: bends (the sharpest points, [s, kappa]) and runs (the stretches where the
// curvature binds, [from, to, kappa] with one kappa per stretch, the speed limit along s that a car holds inside).
import type { Network } from '../model'
import { FACTOR_MAX } from './driver'
import type { Path } from './path'

/** A lane with the lanes it joins: the bends of a lane use the unique predecessor and successor to look past its ends. */
export interface BendLane {
  path: Path
  /** Lane speed, m/s (the speed factor of a vehicle is not applied). */
  speed: number
  before?: Path
  after?: Path
  /** The lane's only successor has more than one predecessor (a merge): it cannot see a joint kink behind itself. */
  mergeAfter?: boolean
}

/** Maxima closer than this belong to one bend. */
const MERGE_M = 10
/** A run is cut where the curvature (dilated by 2 m) changes by this factor: the speed limit inside a run is within sqrt(this) of the true one. */
const RUN_STEP = 1.6
/** Floats per run in a runs array: from s, to s, kappa. */
export const RUN = 3
/**
 * The close-bend window of a limit vLow (m/s): a nominal car (a = b = 2.5 m/s²) that speeds up 6 m/s over the lower
 * limit and brakes back needs 6 (2 vLow + 6) / 2.5 = 4.8 vLow + 14.4 m (about 53 m at 8 m/s, 87 m at 15 m/s). A
 * lower limit that lies this close ahead is taken early, and an arc that is followed by a binding run this close is
 * held at its lowest limit up to that run: nobody speeds up only to brake again.
 */
export const windowOf = (vLow: number) => 4.8 * vLow + 14.4
/** Two limits vA, vB with a gap of g metres between their stretches are one bend for a driver. */
export function shortGap(vA: number, vB: number, g: number) {
  return g < windowOf(Math.min(vA, vB))
}

/** Heading of the centre line at s (s outside the lane reads the neighbour lane, or extends the end straight). */
function heading(b: BendLane, s: number) {
  const L = b.path.length
  let p = b.path,
    t = s
  if (s < 0 && b.before) {
    p = b.before
    t = Math.max(0, p.length + s)
  } else if (s > L && b.after) {
    p = b.after
    t = Math.min(p.length, s - L)
  } else t = Math.min(L, Math.max(0, s))
  const [x, , z] = p.tangent(t, 0.5)
  return Math.atan2(x, z)
}

export interface Curve {
  /** [s, kappa] pairs by rising s. */
  bends: Float64Array
  /** [from, to, kappa] triples by rising from: where the curvature binds, cut where it changes by RUN_STEP. */
  runs: Float64Array
}

/**
 * Bends of one lane as [s, kappa] pairs by rising s (kappa in rad/m after a Gaussian of sigma = max(3, v/2) m).
 * s lies in [2 - pad, length), or up to length + pad - 2 when the successor is a merge (nobody else sees the joint); a bend before 0 is one just ahead of the lane start that the previous lane cannot see.
 */
export function bendsOf(b: BendLane): Float64Array {
  return curveOf(b).bends
}

/** Bends and runs of one lane (see bendsOf). */
export function curveOf(b: BendLane): Curve {
  const L = b.path.length,
    sigma = Math.max(3, 0.5 * b.speed),
    pad = Math.ceil(3 * Math.max(4, sigma)) + 2
  const n = Math.floor(L + 2 * pad) + 1,
    theta = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    theta[i] = heading(b, i - pad)
    if (i) {
      let dt = theta[i] - theta[i - 1]
      dt -= 2 * Math.PI * Math.round(dt / (2 * Math.PI))
      theta[i] = theta[i - 1] + dt
    }
  }
  const r = Math.ceil(3 * sigma),
    w = new Float64Array(2 * r + 1)
  for (let k = -r; k <= r; k++) w[k + r] = Math.exp(-(k * k) / (2 * sigma * sigma))
  // The kernel is cut (and renormalised) where it would leave the padded samples.
  const g = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    let sum = 0,
      wt = 0
    for (let k = Math.max(-r, -i); k <= Math.min(r, n - 1 - i); k++) {
      sum += w[k + r] * theta[i + k]
      wt += w[k + r]
    }
    g[i] = sum / wt
  }
  const kappa = new Float64Array(n)
  for (let i = 1; i < n - 1; i++) kappa[i] = Math.abs(g[i + 1] - g[i - 1]) / 2
  const limit = 1.5 / (FACTOR_MAX * b.speed) ** 2
  const out: number[] = []
  const lo = 2,
    sMax = b.mergeAfter ? L + pad - 2 : L,
    hi = Math.min(n - 2, Math.ceil(sMax - 1e-9) + pad - 1)
  for (let i = lo; i <= hi; i++) {
    const s = i - pad,
      k = kappa[i]
    if (!(s < sMax) || k < limit || k <= kappa[i - 1] || k < kappa[i + 1]) continue
    const m = out.length
    if (m && s - out[m - 2] < MERGE_M) {
      if (k > out[m - 1]) {
        out[m - 2] = s
        out[m - 1] = k
      }
    } else out.push(s, k)
  }
  // Runs: the curvature dilated by 2 m (a car is not a point) where it binds, cut into pieces of one level
  // floor(log_RUN_STEP(kappa / limit)); a piece takes the largest dilated kappa inside it. Pieces of one arc touch.
  const kd = new Float64Array(n),
    runs: number[] = []
  for (let i = Math.max(1, lo - 2); i <= Math.min(n - 2, hi + 2); i++) {
    let m = 0
    for (let k = Math.max(1, i - 2); k <= Math.min(n - 2, i + 2); k++) m = Math.max(m, kappa[k])
    kd[i] = m
  }
  const step = Math.log(RUN_STEP)
  let from = -1,
    level = -1,
    top = 0
  for (let i = lo; i <= hi + 1; i++) {
    const s = i - pad,
      k = i <= hi && s < sMax ? kd[i] : 0,
      l = k >= limit ? Math.floor(Math.log(k / limit) / step) : -1
    if (l !== level) {
      if (level >= 0) runs.push(from - pad - 0.5, i - pad - 0.5, top)
      from = i
      level = l
      top = 0
    }
    if (l >= 0 && k > top) top = k
  }
  return { bends: Float64Array.from(out), runs: Float64Array.from(runs) }
}

export interface NetworkCurves {
  bends: Map<string, Float64Array>
  runs: Map<string, Float64Array>
  /** How far before its start a lane can hold a run (m); a car looks that much further ahead. */
  lead: number
  /** Per lane, how far ahead (m) a car on it looks for runs: see horizonOf. */
  horizon: Map<string, number>
}

/** Shortest look-ahead (m), and the margin (m) added to a braking distance. */
export const HORIZON_MIN = 125,
  HORIZON_MARGIN = 25
/** The gentlest driver brakes b = 2 m/s² (cars; buses and trucks are slower), and the bend term starts at half of it. */
const B_REF = 2,
  A_LAT_LOW = 2

/**
 * How far ahead a car of a lane looks for runs: the distance in which a car at the lane's top speed brakes at b / 2
 * down to the lowest limit (aLat 2) of any run it can reach inside that distance, plus a margin, never under 125 m.
 * Reach goes through every successor, from the end of the lane (a car can be anywhere on it); it is found by growing
 * the distance until it holds.
 */
export function horizonOf(
  top: number,
  start: string,
  next: Map<string, string[]>,
  runs: Map<string, Float64Array>,
  length: Map<string, number>,
) {
  // A run at distance d with limit v needs the car to look (top² - v²) / B_REF + margin ahead; it counts when d is inside
  // that. The search reaches as far as a stop from the top speed would need.
  const far = (top * top) / B_REF + HORIZON_MARGIN
  let h = HORIZON_MIN
  // A car can be anywhere on its own lane: its own runs all count, and the lanes after it start at its end.
  const seen = new Map<string, number>([[start, -(length.get(start) ?? 0)]]),
    todo = [start]
  while (todo.length) {
    const id = todo.pop()!,
      at = seen.get(id)!,
      r = runs.get(id)!
    for (let j = 0; j < r.length; j += RUN) {
      const low = Math.min(top, Math.sqrt(A_LAT_LOW / r[j + 2])),
        need = (top * top - low * low) / B_REF + HORIZON_MARGIN
      if (at + r[j] < need && need > h) h = need
    }
    const end = at + length.get(id)!
    if (end >= far) continue
    for (const n of next.get(id) ?? [])
      if (!((seen.get(n) ?? Infinity) <= end)) {
        seen.set(n, end)
        todo.push(n)
      }
  }
  return h
}

const cache = new WeakMap<Network, { key: string; curves: NetworkCurves }>()
/** What the curves of a network depend on: lane ids, speeds, links and every coordinate (the Network may be changed in place). */
function keyOf(net: Network, paths: Map<string, Path>) {
  let h = 2166136261
  const mix = (x: number) => {
    h = Math.imul(h ^ (x | 0), 16777619)
    h = Math.imul(h ^ Math.round((x - Math.trunc(x)) * 1e6), 16777619)
  }
  let n = 0
  for (const r of net.paths) {
    if (!paths.has(r.id)) continue
    n++
    for (let i = 0; i < r.id.length; i++) mix(r.id.charCodeAt(i))
    mix(r.speedMps)
    for (const id of r.next) for (let i = 0; i < id.length; i++) mix(id.charCodeAt(i))
    mix(r.next.length)
    mix(r.points.length)
    for (const p of r.points) {
      mix(p[0])
      mix(p[2])
    }
  }
  return n + ':' + h
}

/**
 * Bends and runs of every car lane of a network, by lane id; cached per Network and rebuilt when its lanes, speeds,
 * links or points change. paths are the car lanes only: a lane's predecessors and successors are counted among them.
 */
export function networkCurves(net: Network, paths: Map<string, Path>): NetworkCurves {
  const key = keyOf(net, paths),
    hit = cache.get(net)
  if (hit && hit.key === key) return hit.curves
  const preds = new Map<string, string[]>()
  for (const r of net.paths) {
    if (!paths.has(r.id)) continue
    for (const id of r.next) if (paths.has(id)) (preds.get(id) ?? preds.set(id, []).get(id)!).push(r.id)
  }
  const curves: NetworkCurves = { bends: new Map(), runs: new Map(), lead: 0, horizon: new Map() }
  for (const r of net.paths) {
    const path = paths.get(r.id)
    if (!path) continue
    const p = preds.get(r.id),
      nx = r.next.filter((id) => paths.has(id))
    const c = curveOf({
      path,
      speed: r.speedMps,
      before: p?.length === 1 ? paths.get(p[0]) : undefined,
      after: nx.length === 1 ? paths.get(nx[0]) : undefined,
      mergeAfter: nx.length === 1 && (preds.get(nx[0])?.length ?? 0) > 1,
    })
    curves.bends.set(r.id, c.bends)
    curves.runs.set(r.id, c.runs)
    if (c.runs.length) curves.lead = Math.max(curves.lead, -c.runs[0])
  }
  const next = new Map<string, string[]>(),
    length = new Map<string, number>()
  for (const r of net.paths)
    if (paths.has(r.id)) {
      next.set(
        r.id,
        r.next.filter((id) => paths.has(id)),
      )
      length.set(r.id, paths.get(r.id)!.length)
    }
  for (const r of net.paths)
    if (paths.has(r.id))
      curves.horizon.set(r.id, horizonOf(r.speedMps * FACTOR_MAX, r.id, next, curves.runs, length))
  cache.set(net, { key, curves })
  return curves
}

/** Bends of every lane of a network, by lane id (see networkCurves). */
export function networkBends(net: Network, paths: Map<string, Path>): Map<string, Float64Array> {
  return networkCurves(net, paths).bends
}
