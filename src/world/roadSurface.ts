import type { Height, Point, Street } from '../model'
import { type Batch, lerp, local } from './batch'

/** A bridge deck carries this segment. Flag 16 marks the stretches of the
 * same road that rest on an embankment before and after the abutments. */
export const onDeck = (road: Street, i: number) => road.raised && !((road.edge?.[i] ?? 0) & 16)
/** Expressway, ramps and the divided bypass have guard rails, not pavements. */
export const express = (road: Street) =>
  road.kind.startsWith('motorway') || (road.kind === 'primary' && road.one)
/** Height of a road segment above the ground just outside its edge. */
export function drop(road: Street, i: number, side: number, height: Height, beside = 1.7) {
  const a = road.points[i],
    b = road.points[i + 1],
    angle = signedYaw(a, b)
  const fall = (p: Point, w = road.width) => {
    const [x, , z] = move(p, angle, 0, 0, side * (w / 2 + beside))
    return p[1] - height(x, z)
  }
  return Math.max(fall(a, road.widths?.[i]), fall(b, road.widths?.[i + 1]))
}

export const signedYaw = (a: Point, b: Point) => Math.atan2(b[2] - a[2], b[0] - a[0])
export const length = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[2] - a[2])
export function move(p: Point, angle: number, dx: number, dy: number, dz: number): Point {
  return local(p[0], p[1] + dy, p[2], angle, dx, dz)
}
export function mix3(a: Point, b: Point, t: number): Point {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
}
/** An end stub shorter than this, from the axis of a surveyed road snapped to its mapped node, is no turn. */
const STUB = 2
export function sections(points: Point[]) {
  const last = points.length - 1
  const stub = (i: number, j: number) => points.length > 3 && length(points[i], points[j]) < STUB
  return points.map((p, i) => {
    let a = i ? signedYaw(points[i - 1], p) : signedYaw(p, points[1])
    let b = i < last ? signedYaw(p, points[i + 1]) : a
    // The cap of a road whose last piece is a hook keeps the bearing of the road, so that it meets the
    // next way without a wedge of bare ground between them.
    if (stub(last - 1, last)) {
      if (i === last) a = b = signedYaw(points[last - 2], points[last - 1])
      if (i === last - 1) b = a
    }
    if (stub(0, 1)) {
      if (i === 0) a = b = signedYaw(points[1], points[2])
      if (i === 1) a = b
    }
    const da = Math.atan2(Math.sin(b - a), Math.cos(b - a)) * 0.5
    return [a + da, 1 / Math.max(0.65, Math.cos(da))]
  })
}
/** Least height of a paved edge above the ground. */
export const LIFT = 0.113
/** One width for the whole line, or the width at each of its points. */
export type Width = number | number[]
const widthAt = (width: Width, i: number) => (typeof width === 'number' ? width : width[i])
// The two crowned kerbs include both the miter and terrain lift.
// Markings and the asphalt itself must sample identical vertices.
export function roadEdges(points: Point[], width: Width, dy: number, side: number, ground?: Height) {
  const offsets = sections(points)
  return (i: number): [Point, Point] => {
    const p = points[i]
    const [ang, k] = offsets[i]
    const w = widthAt(width, i)
    const left = move(p, ang, 0, dy, (side - w * 0.5) * k),
      right = move(p, ang, 0, dy, (side + w * 0.5) * k)
    if (ground) {
      left[1] = Math.max(left[1], ground(left[0], left[2]) + LIFT + dy)
      right[1] = Math.max(right[1], ground(right[0], right[2]) + LIFT + dy)
    }
    return [left, right]
  }
}
export function strip(
  batch: Batch,
  points: Point[],
  width: Width,
  dy: number,
  side: number,
  color: number | ((segment: number) => number),
  ground?: Height,
) {
  const edges = roadEdges(points, width, dy, side, ground)
  let l: Point | undefined,
    r: Point | undefined,
    along = 0
  points.forEach((p, i) => {
    const [left, right] = edges(i)
    if (l && r) {
      const step = length(points[i - 1], p)
      const tone = typeof color === 'number' ? color : color(i - 1)
      const w = widthAt(width, i)
      batch.quad(l, r, right, left, tone, 1, 1, step, w, along, -w / 2)
      along += step
    }
    l = left
    r = right
  })
}
/** Tie a raised path back into the floodplain with a grass slope of 1:2. Beside
 * ground that falls away as steeply, such as the river bank, keep a short verge. */
export function verges(batch: Batch, points: Point[], width: number, ground: Height) {
  const edges = roadEdges(points, width, 0, 0, ground)
  const toe = (p: Point, q: Point): Point => {
    const at = (d: number) => {
      const t = d / Math.hypot(p[0] - q[0], p[2] - q[2])
      return [p[0] + (p[0] - q[0]) * t, p[2] + (p[2] - q[2]) * t] as const
    }
    let reach = 0.3
    while (reach < 9 && p[1] - reach * 0.5 > ground(...at(reach))) reach += 0.3
    const [x, z] = at(reach < 9 ? reach : 1.8)
    return [x, Math.min(p[1] - 0.12, ground(x, z) - 0.19), z]
  }
  const sides = points.map((_, i) => {
    const [l, r] = edges(i)
    return [toe(l, r), l, r, toe(r, l)]
  })
  for (let i = 1; i < sides.length; i++) {
    const [a, l, r, b] = sides[i - 1],
      [c, left, right, d] = sides[i]
    batch.quad(a, l, left, c, 0xffffff)
    batch.quad(d, right, r, b, 0xffffff)
  }
}
