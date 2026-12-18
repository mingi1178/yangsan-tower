import { Path } from '../sim/path'
import type { City, Height, Point } from '../model'
import { roadFrame, surveyed, type RoadFrame } from './surveyedRoad'

/** The cuts down to the 다방지하차도: each has a wall of cream tile on the outer side of its road (screens.ts), up to
 * the kerb of the at-grade road `beside` it. `minWall` of its stations must have a wall. */
export const trenches = [
  { way: 275735653, side: 1, span: [381, 530], minWall: 40, beside: [275739726, -1] },
  { way: 170417862, side: 1, span: [0, 90], minWall: 37, beside: [275739727, -1] },
] as const

/** The wall of a cut stands up to the kerb of the road beside it or to the ground behind it, whichever is higher.
 * Per station of the cut: its half width, the foot of the wall, the kerb of the road beside it and the rise of the wall. */
export function trenchRise(
  f: RoadFrame,
  g: RoadFrame,
  gp: Path,
  side: -1 | 1,
  beside: readonly [number, -1 | 1],
  height: Height,
) {
  return (s: number) => {
    const h = f.half(s)
    const foot = f.at(s, side * (h + 0.32), -0.05),
      out = f.at(s, side * (h + 2), 0)
    const k = Math.min(Math.max(gp.project(foot[0], foot[2]), 0), g.end)
    const e: Point = g.at(k, beside[1] * g.half(k))
    // the coping reaches the kerb of the road beside it; 2.2 m is the most a coping may span, so a farther kerb raises nothing
    const near = Math.hypot(e[0] - foot[0], e[2] - foot[2]) <= 2.2
    const ground = height(out[0], out[2]) - foot[1]
    return { h, foot, e, near, rise: near ? Math.max(ground, e[1] - foot[1]) : ground }
  }
}

/** Stations of a cut between `from` and `to`, every 2 m or so. */
export const trenchStations = (from: number, to: number) => {
  const n = Math.max(1, Math.ceil((to - from) / 2))
  return Array.from({ length: n + 1 }, (_, i) => from + ((to - from) * i) / n)
}

/** Where a cut draws its own wall beside an at-grade road: that road, its side, and the stretch of it (s) along the
 * stations that have a wall. The at-grade road draws no retaining wall of its own there: it would stand a few
 * centimetres in front of the cream tile. */
export function walledBanks(city: City, height: Height) {
  const frame = (id: number) => {
    const r = city.roads.find((q) => q.id === id)
    if (!r || !surveyed(r)) throw new Error(`trenches: way ${id} has no surveyed kerbs`)
    return roadFrame(r, r.raised ? undefined : height)
  }
  return trenches.map(({ way, side, span, beside }) => {
    const f = frame(way),
      g = frame(beside[0])
    const gp = new Path(g.r.points)
    const rising = trenchRise(f, g, gp, side, beside, height)
    const at = trenchStations(span[0], span[1])
      .map((s) => rising(s))
      .filter((q) => q.rise >= 0.5)
      .map((q) => gp.project(q.foot[0], q.foot[2]))
    return { way: beside[0], side: beside[1], from: Math.min(...at), to: Math.max(...at) }
  })
}
