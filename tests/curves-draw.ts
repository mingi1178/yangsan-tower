// Lane geometry for the curve tests: a turtle that draws straights and arcs, and a one-lane network from them.
import type { Network, Point, Route } from '../src/model'

// geometry
// A turtle in the XZ plane: phi is the direction (cos phi, sin phi) as (x, z). A kink turns in place.
export type Seg = { line: number } | { arc: number; R: number } | { kink: number }
export interface Pen {
  x: number
  z: number
  phi: number
}
export function draw(pen: Pen, segs: Seg[]): Point[] {
  const pts: Point[] = [[pen.x, 0, pen.z]]
  for (const g of segs) {
    if ('kink' in g) pen.phi += g.kink
    else if ('line' in g) {
      const n = Math.max(1, Math.ceil(g.line / 5))
      const x0 = pen.x,
        z0 = pen.z
      for (let k = 1; k <= n; k++) {
        const f = (g.line * k) / n
        pts.push([x0 + f * Math.cos(pen.phi), 0, z0 + f * Math.sin(pen.phi)])
      }
      pen.x = x0 + g.line * Math.cos(pen.phi)
      pen.z = z0 + g.line * Math.sin(pen.phi)
    } else {
      const sign = Math.sign(g.arc),
        turn = Math.abs(g.arc)
      const nx = -Math.sin(pen.phi),
        nz = Math.cos(pen.phi)
      const cx = pen.x + sign * g.R * nx,
        cz = pen.z + sign * g.R * nz
      const n = Math.max(2, Math.ceil(turn / 0.005))
      for (let k = 1; k <= n; k++) {
        const a = pen.phi + (sign * turn * k) / n
        pts.push([cx - sign * g.R * -Math.sin(a), 0, cz - sign * g.R * Math.cos(a)])
      }
      pen.phi += sign * turn
      const last = pts[pts.length - 1]
      pen.x = last[0]
      pen.z = last[2]
    }
  }
  return pts
}
export const route = (
  id: string,
  points: Point[],
  speedMps: number,
  next: string[] = [],
  split?: number[],
): Route => ({
  id,
  mode: 'car',
  points,
  stops: [],
  name: id,
  speedMps,
  next,
  ...(split ? { split } : {}),
  sM: [],
  sourceWayIds: [],
})
export const network = (paths: Route[]): Network => ({ paths, junctions: [], signals: [], entries: [] })
