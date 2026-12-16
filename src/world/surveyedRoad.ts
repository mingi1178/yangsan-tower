import type { Height, Point, RoadMarks, SideKind, Street } from '../model'
import { clamp, lerp } from './batch'
import { length, mix3, move, roadEdges, sections, signedYaw } from './roadSurface'

export type SurveyedRoad = Street & { widths: number[]; marks: RoadMarks }
/** Roads whose kerbs and paint were read on the aerial picture, see
 * `data/overrides/road-lanes.json`. */
/** A deck rim this close to the kerb (m) is a bare side. Keep it in step with BARE_RIM in road_survey.py. */
export const BARE = 0.05

export const surveyed = (r: Street): r is SurveyedRoad => !!r.widths && !!r.marks

/** Flags of the kerbs of one segment of a street (1 left, 2 right closed; 4 posts; 8 furniture).
 * The scene lists them only for streets where one is open; a street without a list is closed all along,
 * but a list that stops short of the segment is a mistake in the data. */
export function edgeBits(r: Street, segment: number) {
  if (!r.edge) return 15
  const bits = r.edge[segment]
  if (bits === undefined) throw new Error(`way ${r.id}: no kerb flags for segment ${segment}`)
  return bits
}

/** Refuse a stretch of a surveyed road that does not lie inside it (the frame clamps stations to the ends).
 * `what` names the caller in the message. */
export function insideRoad(way: number, what: string, from: number, to: number, end: number) {
  if (!(from >= 0 && from < to && to <= end + 0.01))
    throw new Error(
      `${what} on way ${way}: s ${from} to ${to} is not inside the road (0 to ${end.toFixed(1)} m)`,
    )
}

/** Linear interpolation in rows that start with a distance. */
export function read(rows: number[][], s: number, column = 1) {
  const k = rows.findIndex((row) => row[0] > s)
  if (k === 0) return rows[0][column]
  if (k < 0) return rows[rows.length - 1][column]
  const a = rows[k - 1],
    b = rows[k]
  return lerp(a[column], b[column], (s - a[0]) / (b[0] - a[0]))
}

/** Half the distance between the kerbs of any street. */
export function halfWidth(r: Street, s: number) {
  if (!r.widths) return r.width / 2
  let along = 0
  for (let i = 1; i < r.points.length; i++) {
    const step = length(r.points[i - 1], r.points[i])
    if (along + step >= s)
      return lerp(r.widths[i - 1], r.widths[i], clamp((s - along) / step, 0, 1)) / 2
    along += step
  }
  return r.widths[r.widths.length - 1] / 2
}

export type RoadFrame = ReturnType<typeof roadFrame>
/** Places on a surveyed road, given by the distance along its axis and the
 * offset to the right. They lie on the same mitred surface as the asphalt. */
export function roadFrame(r: SurveyedRoad, ground?: Height) {
  const { points, widths, marks } = r
  const edges = roadEdges(points, widths, 0, 0, ground)
  const rims = points.map((_, i) => edges(i))
  const bends = sections(points)
  const stations = [0]
  for (let i = 1; i < points.length; i++)
    stations.push(stations[i - 1] + length(points[i - 1], points[i]))
  const end = stations[stations.length - 1]
  function segment(s: number) {
    let low = 0,
      high = stations.length - 2
    while (low < high) {
      const mid = (low + high + 1) >> 1
      if (stations[mid] <= s) low = mid
      else high = mid - 1
    }
    return low
  }
  const part = (s: number, i: number) =>
    clamp((s - stations[i]) / (stations[i + 1] - stations[i]), 0, 1)
  function half(s: number) {
    const i = segment(s)
    return lerp(widths[i], widths[i + 1], part(s, i)) / 2
  }
  function node(i: number, t: number): Point {
    const [x, , z] = move(points[i], bends[i][0], 0, 0, t * bends[i][1])
    const [left, right] = rims[i]
    return [x, lerp(left[1], right[1], clamp(0.5 + t / widths[i], 0, 1)), z]
  }
  function at(s: number, t: number, h = 0): Point {
    const i = segment(s)
    const p = mix3(node(i, t), node(i + 1, t), part(s, i))
    p[1] += h
    return p
  }
  const yaw = (s: number) => {
    const i = segment(s)
    return signedYaw(points[i], points[i + 1])
  }
  /** Stations from a to b with every vertex of the road between them. */
  const cuts = (a: number, b: number) => [a, ...stations.filter((s) => s > a + 0.05 && s < b - 0.05), b]
  const name = (side: number) => (side < 0 ? 'left' : 'right')
  function kind(s: number, side: number): SideKind {
    let found: SideKind = 'walk'
    for (const [from, value] of marks.sides?.[name(side)] ?? []) if (from <= s + 0.01) found = value
    return found
  }
  /** Offset of the outer edge of everything that the road carries. */
  function rim(s: number, side: number) {
    const deck = marks.deck?.[name(side)]
    if (deck && kind(s, side) === 'deck') {
      const edge = Math.abs(read(deck, s))
      // A rim on the kerb itself is a bare side (twin decks with no room between them), see roadDeck.ts.
      return side * (edge < half(s) + BARE ? half(s) : Math.max(edge, half(s) + 0.5))
    }
    return side * (half(s) + (kind(s, side) === 'rail' ? 0.42 : 0))
  }
  const closed = (s: number, side: number) => ((r.edge?.[segment(s)] ?? 15) & (side < 0 ? 1 : 2)) !== 0
  return { r, marks, stations, end, segment, half, at, yaw, cuts, kind, rim, closed, name }
}
