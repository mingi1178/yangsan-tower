import site from '../../data/overrides/sinju-road.json'
import type { Height, Point, Street } from '../model'
import { clamp, lerp, type Batch } from './batch'
import { axis } from './boulevard'
import type { Obstacles } from './collision'
import { roadFrame, surveyed, type SurveyedRoad } from './surveyedRoad'

export const sinjuRoad = site.way
const white = 0xfff9ec,
  gold = 0xe4b134
const shoulder = site.width / 2

/** Horizontal distances run southeast from the NW corner of the map.
 * Leave room both for the turning pocket and for the kerbside bus bay. */
export function paintSinju(mark: Batch, r: Street) {
  const { path, at } = axis(r)
  for (const [a, b] of [
    [0, 85.9],
    [115.4, 199.21],
    [203.46, 312.37],
    [339.48, 437.06],
    [487.44, 557],
    [564, 648],
    [655, 768.6],
    [776, path.length - 6.25],
  ]) {
    for (const side of [-1, 1]) {
      for (let s = a; s < b; s += 3.163) {
        const e = Math.min(s + 3.163, b)
        for (const t of [0.148, 8.599]) mark.line(at(s, side * t), at(e, side * t), 0.122, 0, gold)
      }
      for (let s = a; s < b; s += 7.658) {
        const end = Math.min(s + 3.676, b)
        for (const t of [3.15, 6.068]) mark.line(at(s, side * t), at(end, side * t), 0.136, 0, white)
      }
    }
  }
  for (const [index, s] of site.crossings.entries()) {
    for (let i = -9; i <= 9; i++)
      mark.line(at(s - 1.871, i * 0.913, 0.081), at(s + 1.871, i * 0.913, 0.081), 0.457, 0, white)
    // Facing traffic only at junctions. Both directions at the mid-block crossing.
    const exit = [1, -1, 0, 1, -1, 1, -1][index]
    for (const side of [-1, 1]) {
      if (exit && exit !== side) continue
      const stop = s - side * 4.826
      mark.line(at(stop, side * 0.274), at(stop, side * 8.616), 0.423, 0, white)
      for (const t of [1.644, 4.596]) {
        const arrow = (u: number, v: number) => at(s + side * (u - 18.47), side * (t + v), 0.08)
        mark.line(arrow(-2.681, 0), arrow(0.378, 0), 0.281, 0, white)
        mark.tri(arrow(2.068, 0), arrow(0.31, 0.591), arrow(0.31, -0.591), white)
        if (t > 2 || exit === 0) continue
        mark.line(arrow(-1.262, 0), arrow(-0.773, -0.638), 0.298, 0, white)
        mark.tri(arrow(-0.35, -1.215), arrow(-0.63, -0.345), arrow(-1.273, -0.65), white)
      }
    }
  }
}

/** Crossings of a surveyed road: the zebra rows (two blocks side by side make one), as [centre, half length]. */
function surveyedCrossings(r: SurveyedRoad, half: (s: number) => number) {
  const found: [number, number][] = []
  const rows = (r.marks.zebra ?? [])
    .map(([a, b, t0, t1]) => [Number(a), Number(b), Number(t0), Number(t1)])
    .sort((x, y) => x[0] - y[0])
  for (const [a, b, t0, t1] of rows) {
    const mid = (a + b) / 2
    // Only a zebra that spans the carriageway has kerb ramps.
    if (t0 > -half(mid) * 0.5 || t1 < half(mid) * 0.5) continue
    const last = found[found.length - 1]
    if (last && a - (last[0] + last[1]) < 0.6) {
      const from = last[0] - last[1]
      last[0] = (from + b) / 2
      last[1] = (b - from) / 2
    } else found.push([mid, (b - a) / 2])
  }
  return found
}

/** Stretches where the survey reads the kerb as open but the pavement runs on in reality (street view and aerial,
 * 2026-01): a zebra landing with a lowered kerb or a corner pavement, not a side street. `side` is -1 for the left
 * (north-east) and 1 for the right (south-west) kerb; `from` and `to` are way stations (m). A row counts as pavement over
 * its whole range, whatever the survey reads there, so the tactile strips of a zebra landing in it come back too.
 * `lamp` lets the old loop lamp stand again: a real pole stands on that pavement about 5 m further on (s 788). */
const lowered: { side: number; from: number; to: number; lamp?: boolean; why: string }[] = [
  { side: -1, from: 87, to: 90.5, why: 'corner pavement before the radius of the 신주1길 mouth' },
  { side: -1, from: 108.5, to: 110, why: 'corner pavement after the radius of the 신주1길 mouth' },
  {
    side: -1,
    from: 670,
    to: 679,
    why: 'zebra landing with tactile paving; fence and pavement run on behind it',
  },
  {
    side: 1,
    from: 670,
    to: 679,
    why: 'mid-block zebra ramp at the school; the school pavement runs on behind it',
  },
  {
    side: -1,
    from: 812.5,
    to: 820,
    why: 'pavement behind the kerb of the pine island before the corner arc',
  },
  {
    side: 1,
    from: 762.7,
    to: 785.5,
    lamp: true,
    why: 'pavement and fence run beside the carriageway; it ends where the link lane c064 reaches the kerb line',
  },
]

/** The pavement, kerb, grates, tactile strips and lamps of Sinju-ro.
 * On the surveyed road the kerbs lie where the survey put them; the pavement keeps its old width behind them,
 * the grate frames stay on the old offset from the axis where the street trees stand. */
export function sinjuWalk(
  curb: Batch,
  poles: Batch,
  r: Street,
  height: Height,
  obs: Obstacles,
  lamp: (p: Point, a: number, side: number, d: number, h: number) => unknown,
) {
  const { path, at } = axis(r)
  const f = surveyed(r) ? roadFrame(r, r.raised ? undefined : height) : undefined
  const half = (s: number) => (f ? f.half(s) : shoulder)
  const crossings: [number, number][] = f
    ? surveyedCrossings(f.r as SurveyedRoad, half)
    : site.crossings.map((x) => [x, 3.1])
  // A side street, ramp or mouth is open on its side: no pavement, no lamp.
  // The kerb bit that stops.py clears beside a bus platform is no mouth: the pavement runs on behind the landing.
  const platformGap = (s: number, side: number) =>
    (r.platforms ?? []).some((p) => p.side === side && Math.abs(s - p.sM) < (p.bay ? 19.2 : 8.77) + 2)
  const isLowered = (s: number, side: number) =>
    lowered.some((x) => x.side === side && s >= x.from && s <= x.to)
  const walk = (s: number, side: number) =>
    !f ||
    isLowered(s, side) ||
    ((f.kind(s, side) === 'walk' || f.kind(s, side) === 'kerb') &&
      (f.closed(s, side) || platformGap(s, side)))
  /** The survey's open runs where a lamp cannot stand: the lowered stretches with a seen pole are cut out. */
  const open = (side: number) => {
    const runs = f?.marks.sides?.[f.name(side)] ?? []
    const found = runs.flatMap(([from, kind], i) =>
      kind === 'open' ? [[Number(from), Number(runs[i + 1]?.[0] ?? path.length)]] : [],
    )
    // A lowered stretch is no mouth: cut it out of the open runs where a pole was seen.
    return lowered
      .filter((x) => x.side === side && x.lamp)
      .reduce(
        (rows, x) =>
          rows.flatMap(([a, b]) =>
            x.to <= a || x.from >= b
              ? [[a, b]]
              : [
                  [a, Math.max(a, x.from)],
                  [Math.min(b, x.to), b],
                ].filter(([c, d]) => d - c > 0.01),
          ),
        found,
      )
  }
  for (const side of [-1, 1]) {
    /** t is the offset from the axis of the old straight road; behind the survey kerb it counts from that kerb. */
    const edge = (s: number, t: number, h = 0, fixed = false): Point => {
      const p = f && !fixed ? f.at(s, side * (t - shoulder + half(s)), 0) : at(s, t * side, 0)
      const ramp = clamp(Math.min(...crossings.map(([x, w]) => Math.abs(x - s) - w + 1.7)) / 1.83, 0, 1)
      p[1] =
        lerp(p[1] + 0.022 + ramp * 0.138, height(p[0], p[2]) + 0.179, clamp((t - 10) / 4.282, 0, 1)) + h
      return p
    }
    const end = f ? f.end : path.length
    const ranges: [number, number][] = f
      ? Array.from({ length: Math.ceil(end / 1.714) }, (_, i) => [
          i * 1.714,
          Math.min(end, (i + 1) * 1.714),
        ])
      : [
          [7, 94.25],
          [106, 319.39],
          [331.08, 455.22],
          [478.7, 555.42],
          [565.47, 647.83],
          [656.27, 767.3],
          [776.53, 840.2],
        ]
    for (const [a, b] of ranges) {
      for (let s = a; s < b; s += 1.714) {
        const e = Math.min(b, s + 1.714)
        if (!walk((s + e) / 2, side)) continue
        const shops = side === -1 && s > 330 && s < 454
        const far = shops ? 14.694 : 13.117
        const t = shoulder - 0.02
        curb.quad(edge(s, t), edge(s, far), edge(e, far), edge(e, t), shops ? 0x969b8f : 0xa29e94)
        curb.quad(edge(s, t, -0.39), edge(s, t), edge(e, t), edge(e, t, -0.39), 0x888b8a)
        curb.beam(edge(s, t + 0.127, -0.086), edge(e, t + 0.127, -0.086), 0.224, 0xbcc0c1, 0.22)
        if (s > 330 && s < 555) {
          curb.line(edge(s, 10.859, 0.012), edge(e, 10.859, 0.012), 0.225, 0, 0xaea79d)
          curb.line(edge(s, 9.193, 0.023), edge(s, far, 0.023), 0.048, 0, 0xb8b5a8)
          if (shops) {
            const p = s + 0.48 * (e - s)
            curb.line(edge(p, 11.136, 0.021), edge(p, 13.971, 0.021), 0.325, 0, 0xa6a09e)
          }
        }
      }
    }
    for (const [s, w] of crossings) {
      // A zebra that starts on the closed kerb keeps its strips although its middle lies over a mouth.
      if (!walk(s, side) && !walk(s - w, side) && !walk(s + w, side)) continue
      for (let i = -5; i <= 5; i++)
        curb.line(
          edge(s + 0.281 * i, 9.21, 0.051),
          edge(s + 0.281 * i, 9.853, 0.051),
          0.241,
          0,
          0xe9b54f,
        )
    }
    for (const s of side > 0 ? site.school : site.beds) {
      const t = Math.abs(site.offset)
      curb.line(edge(s - 0.583, t, 0.068, true), edge(s + 0.583, t, 0.068, true), 1.143, 0, 0x494d46)
      for (let i = -3; i <= 3; i++)
        curb.line(
          edge(s + 0.146 * i, t - 0.534, 0.094, true),
          edge(s + 0.146 * i, t + 0.534, 0.094, true),
          0.045,
          0,
          0x737469,
        )
      poles.cylinder(...edge(s, t, -0.14, true), 0.108, 2.26, 0x615440, 7, 0.078)
      obs.add('tree', edge(s - 0.063, t, 0, true), edge(s + 0.063, t, 0, true), 0.381, 0, 2.8)
    }
    const stops = (r.platforms ?? []).filter((p) => p.side === side)
    const blocked = open(side)
    const poleAt = f?.marks.lamps?.[f.name(side)] ?? []
    const beds = side > 0 ? site.school : site.beds
    const standable = (p: number) =>
      p > 0 &&
      p <= end &&
      !stops.some((q) => Math.abs(p - q.sM) < 9.5) &&
      !crossings.some(([x, w]) => Math.abs(p - x) < w + 0.13) &&
      !blocked.some(([c, d]) => p > c - 1 && p < d + 1) &&
      !poleAt.some((x) => Math.abs(p - x) < 6)
    for (let s = 24 + side * 2.71; s < path.length - 5; s += 34.3) {
      if (stops.some((p) => Math.abs(s - p.sM) < 9.5)) continue
      if (
        [100, 324.6, 466.8, 560.5, 651.5, 772.1].some(
          (x) => Math.abs(s - x) < (x === 466.8 ? 13 : 6.52),
        )
      )
        continue
      let place = s
      // A wider survey zebra takes the lamp that the old, narrower one left standing: it moves to the zebra's end.
      const zebra = crossings.find(([x, w]) => Math.abs(s - x) < w + 0.13)
      if (zebra) {
        if (site.crossings.some((x) => Math.abs(s - x) < 3.23)) continue
        place = zebra[0] + Math.sign(s - zebra[0]) * (zebra[1] + 0.8)
        if (Math.abs(place - s) > 4) continue
      }
      // The shift on s keeps the later lamps where they were; the lamp itself stands at the shifted station.
      if (beds.some((x) => Math.abs(s - x) < 1.46)) {
        s += 2.95
        place += 2.95
      }
      // A lamp that would stand in a mouth moves to the nearest kerb beside it; the survey's own pole replaces its twin.
      const mouth = blocked.find(([a, b]) => place > a - 1 && place < b + 1)
      if (mouth) {
        const [a, b] = mouth
        const moved = place - a < b - place ? a - 1.5 : b + 1.5
        if (Math.abs(moved - place) > 10) continue
        place = moved
      }
      // After any move the lamp must still keep clear of the tree beds: step along the road, away from the bed.
      const bed = beds.find((x) => Math.abs(place - x) < 1.46)
      if (bed !== undefined) place += place < bed ? -2.95 : 2.95
      if (!standable(place) || beds.some((x) => Math.abs(place - x) < 1.46)) continue
      const dir = path.tangent(place)
      lamp(edge(place, 9.435, -0.114), Math.atan2(dir[2], dir[0]), -side, 2.597, 8.104)
    }
  }
}
