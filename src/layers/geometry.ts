import type { Height, Point } from '../model'
import { WATER } from '../world/batch'
import { mix3 } from '../world/roadSurface'
import { BOARD } from './style'

/** Liang-Barsky on the board square: the part of a-b inside it as [t0, t1], or null. */
export function clipSegment(a: Point, b: Point, half = BOARD): [number, number] | null {
  let t0 = 0,
    t1 = 1
  const dx = b[0] - a[0],
    dz = b[2] - a[2]
  for (const [p, q] of [
    [-dx, a[0] + half],
    [dx, half - a[0]],
    [-dz, a[2] + half],
    [dz, half - a[2]],
  ]) {
    if (p === 0) {
      if (q < 0) return null
    } else {
      const r = q / p
      if (p < 0) {
        if (r > t1) return null
        if (r > t0) t0 = r
      } else {
        if (r < t0) return null
        if (r < t1) t1 = r
      }
    }
  }
  return t1 > t0 ? [t0, t1] : null
}
/** A polyline cut at the board edge; it may fall apart into several runs. */
export function clipLine(points: Point[], half = BOARD): Point[][] {
  const out: Point[][] = []
  let run: Point[] = []
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i]
    const t = clipSegment(a, b, half)
    if (!t) {
      if (run.length > 1) out.push(run)
      run = []
      continue
    }
    const p = t[0] > 0 ? mix3(a, b, t[0]) : a
    const q = t[1] < 1 ? mix3(a, b, t[1]) : b
    if (t[0] > 0 && run.length > 1) {
      out.push(run)
      run = []
    }
    if (!run.length) run.push(p)
    run.push(q)
    if (t[1] < 1) {
      out.push(run)
      run = []
    }
  }
  if (run.length > 1) out.push(run)
  return out
}
/** Insert points so that no step is longer than `step` metres (the height is interpolated). */
export function densify(points: Point[], step: number): Point[] {
  const out: Point[] = [points[0]]
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1],
      b = points[i]
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / step)
    for (let k = 1; k < n; k++) out.push(mix3(a, b, k / n))
    out.push(b)
  }
  return out
}
/** A way this far above the ground runs on a deck (a bridge, a viaduct), not on the earth. */
export const DECK_RISE = 0.8
/**
 * Lift a line by `lift` above the larger of its own level and the ground. On a deck (its own level
 * `DECK_RISE` or more above the ground) the lift is `deck`: the deck surface lies up to 0.3 m above the
 * way's own level (kerbs, parapet bases), and the line must clear it or the deck would hide its own road.
 */
export const drapeAbove =
  (height: Height, lift: number, deck = lift) =>
  (points: Point[]): Point[] =>
    points.map(([x, y, z]) => {
      const g = height(x, z)
      return [x, y >= g + DECK_RISE ? y + deck : Math.max(y, g) + lift, z]
    })
/** Lay a line on the ground, ignoring its own level (tunnels). */
export const drapeGround =
  (height: Height, lift: number) =>
  (points: Point[]): Point[] =>
    points.map(([x, , z]) => [x, height(x, z) + lift, z])
/** Boundaries lie on the ground, but not below the river surface. */
export const drapeBoundary =
  (height: Height) =>
  (points: Point[]): Point[] =>
    points.map(([x, , z]) => [x, Math.max(height(x, z), WATER) + 0.3, z])
/** Per segment: both ends, and the metres along the line at both ends. Zero-length input gives one point segment. */
export interface Strip {
  a: number[]
  b: number[]
  dist: number[]
  count: number
}
export function strip(runs: Point[][]): Strip {
  const a: number[] = [],
    b: number[] = [],
    dist: number[] = []
  for (const run of runs) {
    let s = 0
    for (let i = 1; i < run.length; i++) {
      const p = run[i - 1],
        q = run[i]
      const l = Math.hypot(q[0] - p[0], q[2] - p[2])
      a.push(...p)
      b.push(...q)
      dist.push(s, s + l)
      s += l
    }
  }
  return { a, b, dist, count: dist.length / 2 }
}
