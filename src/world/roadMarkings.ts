import type { Height, Point, Street } from '../model'
import type { Batch } from './batch'
import { length, mix3, roadEdges } from './roadSurface'

// Metres from the start of each way. Beomgu 1/2-gil and Beomeo 1/3-gil,
// read against the four park mouths in the October 2025 orthophoto.
export const parkCrossings = new Map([
  [255548973, 109.86],
  [255548974, 153.03],
  [229543650, 171.76],
  [229543652, 153.72],
])

// Split a patch on the same A-C diagonal as Batch.quad. A bilinear
// interpolation alone can put the middle of a white bar underground.
function markPatch(
  batch: Batch,
  a: Point,
  b: Point,
  c: Point,
  d: Point,
  u0: number,
  u1: number,
  v0: number,
  v1: number,
  color: number,
) {
  if (u1 - u0 < 1e-6) return
  // Preserve distances across a mitered turn in plan. Interpolate
  // only the height with barycentric weights on each asphalt triangle.
  const at = (u: number, v: number) => mix3(mix3(a, d, u), mix3(b, c, u), v)
  const corners = [at(u0, v0), at(u0, v1), at(u1, v1), at(u1, v0)]
  const cross = (p: Point, q: Point) => (p[0] - a[0]) * (q[2] - a[2]) - (q[0] - a[0]) * (p[2] - a[2])
  for (const edge of [b, d]) {
    const area = cross(edge, c)
    if (Math.abs(area) < 1e-8) continue
    const sample = (p: Point): Point => {
      const u = cross(p, c) / area,
        v = cross(edge, p) / area
      const y = a[1] + u * (edge[1] - a[1]) + v * (c[1] - a[1])
      return [p[0], y + 0.024, p[2]]
    }
    const poly: Point[] = []
    for (const [j, p] of corners.entries()) {
      const q = corners[(j + 1) % 4]
      const from = cross(p, c) / area,
        to = cross(q, c) / area
      if (from >= 0) poly.push(sample(p))
      if (from * to < 0) poly.push(sample(mix3(p, q, from / (from - to))))
    }
    for (let i = 2; i < poly.length; i++) batch.tri(poly[0], poly[i - 1], poly[i], color)
  }
}

export function paintParkCrossing(r: Street, height: Height, paths: Batch, paint: Batch) {
  const station = parkCrossings.get(r.id)
  if (station === undefined) return
  const edge = roadEdges(r.points, r.width, 0, 0, height)
  const v = (m: number) => 0.5 + m / r.width
  let s = -station
  for (let i = 1; i < r.points.length; i++) {
    const len = length(r.points[i - 1], r.points[i])
    if (len < 0.001) continue
    const [a, b] = edge(i - 1),
      [d, c] = edge(i)
    const u = (m: number) => Math.min(1, Math.max(0, (m - s) / len))
    const center = (start: number, end: number) =>
      markPatch(paint, a, b, c, d, start, end, v(-0.0935), v(0.0935), 0xf3bc52)
    if ((r.edge?.[i - 1] ?? 15) & 8) {
      center(0, u(-2.4))
      center(u(2.4), 1)
    }
    // Approach stop bars in the right-hand lane on either side.
    markPatch(paint, a, b, c, d, u(-3.91), u(-3.62), v(0.28), v(2.8), 0xf3efe1)
    markPatch(paint, a, b, c, d, u(3.62), u(3.91), v(-2.8), v(-0.28), 0xf3efe1)
    const start = u(-1.85),
      end = u(1.85)
    s += len
    if (end - start < 1e-6) continue
    for (let j = 0; j < 8; j++) {
      const offset = (j - 3.5) * 0.72
      markPatch(paint, a, b, c, d, start, end, v(offset - 0.207), v(offset + 0.207), 0xfffaed)
    }
    // Lower the outer paving to meet the asphalt. Interpolate along
    // the actual edge, not the centreline, even on a bend.
    for (const side of [-1, 1]) {
      const foot = (t: number, m: number): Point => {
        const edge = mix3(side < 0 ? a : b, side < 0 ? d : c, t)
        const other = mix3(side < 0 ? b : a, side < 0 ? c : d, t)
        const p = mix3(edge, other, -m / length(edge, other))
        p[1] = Math.max(
          edge[1] + 0.006 + ((height(p[0], p[2]) + 0.158 - edge[1]) * m) / 2.85,
          height(p[0], p[2]) + 0.045,
        )
        return p
      }
      for (const [from, to, color] of [
        [0, 0.16, 0xc7c5b9],
        [0.16, 0.42, 0xc1afa0],
        [0.42, 0.78, 0xe9b945],
        [0.78, 1.65, 0xc1afa0],
        [1.65, 2.85, 0xc1afa0],
      ]) {
        const l = side < 0 ? to : from,
          h = side < 0 ? from : to
        paths.quad(
          foot(start, l),
          foot(start, h),
          foot(end, h),
          foot(end, l),
          color,
          1,
          1,
          (end - start) * len,
          to - from,
        )
      }
    }
  }
}
