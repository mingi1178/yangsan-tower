import sap from '../../data/overrides/sapnyang-road.json'
import geumoSite from '../../data/overrides/geumo-road.json'
import type { Data } from '../model'
import { axis } from '../world/boulevard'
import { read, roadFrame, surveyed } from '../world/surveyedRoad'

/**
 * A way's own guard-rail median (rail, mesh, posts, fence: beams, posts, caps and striped end boxes, see
 * `median()` in src/world/roadDeck.ts) is one object for the lines: every line of every layer that runs
 * inside its footprint is lifted over its real top, with a ramp outside both ends (the end boxes stand
 * inside the strip, so the ramp never meets one).
 */
export interface Band {
  /** Corners of one piece of the footprint (x, z each, in order), the level of the road surface at them. */
  readonly c: readonly number[]
  readonly y: readonly number[]
  /** Real top above the road surface and the share of the lift this piece takes (1 inside, less on a ramp). */
  readonly top: number
  readonly share: number
  /** The way that owns the median and where along it the piece lies. */
  readonly way: number
  readonly s: number
}

/** Real top of each kind above the road surface (m): from the geometry of `median()`. */
export const TOP: Record<string, number> = { posts: 0.75, fence: 0.83, rail: 0.88, mesh: 1.3 }
/** Metres of the ramp outside each end, and of the margin beside the strip. */
export const RAMP = 2.5
const SIDE = 0.15
const PIECE = 1

export function medianBands(data: Data): Band[] {
  const out: Band[] = []
  for (const r of data.city.roads) {
    if (!surveyed(r) || !r.marks.median) continue
    const f = roadFrame(r, r.raised ? undefined : data.height)
    for (const [kind, rows] of r.marks.median) {
      const top = TOP[kind]
      if (!top) continue
      const from = rows[0][0],
        to = rows[rows.length - 1][0]
      const a = Math.max(0, from - RAMP),
        b = Math.min(f.end, to + RAMP)
      const left = (s: number) => read(rows, s),
        right = (s: number) => read(rows, s, 2)
      const n = Math.max(1, Math.ceil((b - a) / PIECE))
      for (let i = 0; i < n; i++) {
        const s0 = a + ((b - a) * i) / n,
          s1 = a + ((b - a) * (i + 1)) / n
        const mid = (s0 + s1) / 2
        const out0 = mid < from ? from - mid : mid > to ? mid - to : 0
        const share = Math.max(0, 1 - out0 / RAMP)
        if (share <= 0) continue
        // Corners: s0 left, s0 right, s1 right, s1 left (the rows give the offsets inside the strip).
        const p = [
          f.at(s0, left(s0) - SIDE),
          f.at(s0, right(s0) + SIDE),
          f.at(s1, right(s1) + SIDE),
          f.at(s1, left(s1) - SIDE),
        ]
        out.push({
          c: p.flatMap((q) => [q[0], q[2]]),
          y: p.map((q) => q[1]),
          top,
          share,
          way: r.id,
          s: mid,
        })
      }
    }
  }
  sapnyang(data, out)
  geumo(data, out)
  return out
}

/** A strip along the axis of a hand-built road (`axis()`): from..to, `half` each side of the axis. */
function strip(
  out: Band[],
  r: { id: number },
  at: ReturnType<typeof axis>['at'],
  length: number,
  from: number,
  to: number,
  half: number,
  top: number,
) {
  const a = Math.max(0, from - RAMP),
    b = Math.min(length, to + RAMP)
  const n = Math.max(1, Math.ceil((b - a) / PIECE))
  for (let i = 0; i < n; i++) {
    const s0 = a + ((b - a) * i) / n,
      s1 = a + ((b - a) * (i + 1)) / n
    const mid = (s0 + s1) / 2
    const share = Math.max(0, 1 - (mid < from ? from - mid : mid > to ? mid - to : 0) / RAMP)
    if (share <= 0) continue
    const p = [
      at(s0, -half - SIDE, 0),
      at(s0, half + SIDE, 0),
      at(s1, half + SIDE, 0),
      at(s1, -half - SIDE, 0),
    ]
    out.push({
      c: p.flatMap((q) => [q[0], q[2]]),
      y: p.map((q) => q[1]),
      top,
      share,
      way: r.id,
      s: mid,
    })
  }
}

/**
 * The median of the road beside Sapnyang Bridge (way 170472141, `paintSap` in src/world/sapRoad.ts): a rail
 * on the axis, 0.93 m wide, posts every 4.8 m with amber caps to 1.08 m, and a box at both ends.
 */
function sapnyang(data: Data, out: Band[]) {
  const r = data.city.roads.find((r) => r.id === sap.way)
  if (!r) return
  const { at, path } = axis(r)
  for (const [from, to] of sap.median) strip(out, r, at, path.length, from, to, 0.5, 1.09)
}

/**
 * The tubular median of Geumo road across the produce shop (`paintGeumo` in src/world/geumoRoad.ts): posts
 * 1.03 m high every 2.2 m with three tubes between them, 0.23 m wide.
 */
function geumo(data: Data, out: Band[]) {
  const r = data.city.roads.find((r) => r.id === geumoSite.way)
  if (!r) return
  const { at, path } = axis(r)
  const junction = geumoSite.junctions.map(([x, z]) => path.project(x, z))
  let a = 0
  for (const end of [...junction, path.length]) {
    const b = end - (end === path.length ? 7.66 : 11.85)
    if (a > 200 && b < 380) strip(out, r, at, path.length, a, b, 0.12, 1.04)
    a = end + 11.85
  }
}
