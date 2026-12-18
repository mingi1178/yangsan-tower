import type { Height, Point } from '../model'
import { type Batch, lerp } from './batch'
import type { Obstacles } from './collision'
import { loweredOf } from './loweredKerb'
import { onDeck } from './roadSurface'
import { sinjuRoad } from './sinjuRoad'
import { BARE, read, type RoadFrame, roadFrame, type SurveyedRoad } from './surveyedRoad'

const amber = 0xe8b432,
  black = 0x2b2f30,
  zinc = 0xbcc4c5,
  pipe = 0xe3e8e6,
  stone = 0xb3b0a5
/** Height of the pavement on a bridge above the carriageway, as KERB in pipeline/walks.py. */
export const PAVEMENT = 0.2
/** Colour of the stone coping and posts, shared with the railing of Sapnyang Bridge. */
export const STONE = stone

/** The two carriageways of Yangsan-daero (NORTH and SOUTH in pipeline/profiles.py) face each other
 * over a flush strip between two yellow lines. Their left side has no kerb, and `screens.ts` draws
 * the guard rail. */
export const northWays = [1500204260, 170417855, 661085830, 892218811, 473814347]
export const southWays = [1500221269, 1500221268, 1500221267, 1500221266, 1500204257]
export const flushMedian = new Set([...northWays, ...southWays])
/** Surveyed streets whose pavement was paved along its whole length before the survey (streetkit.ts drew a 2.35 m
 * strip of paving beside every kerb). The survey keeps it paved: no soil strip with shrubs replaces it. */
export const pavedStreets = new Set([672601505, 255562453])

export type Kit = { works: Batch; rails: Batch; obstacles: Obstacles }

/** Yellow and black bands along a kerb or a raised strip. They slant across the top. */
function bands(
  b: Batch,
  f: RoadFrame,
  [from, to]: [number, number],
  [near, far]: [(s: number) => number, (s: number) => number],
  top: number,
  slant: number,
  faces: number[],
) {
  const pace = 0.57
  const on = (s: number) => Math.min(to, Math.max(from, s))
  for (let k = -Math.ceil(Math.abs(slant) / pace); from + k * pace < to; k++) {
    const a = from + k * pace,
      color = k % 2 ? black : amber
    const [p, q, u, v] = [on(a), on(a + pace), on(a + slant), on(a + pace + slant)]
    const at = (s: number, t: (s: number) => number, h: number) => f.at(s, t(s), h)
    if (q > p || v > u)
      b.quad(at(p, near, top), at(u, far, top), at(v, far, top), at(q, near, top), color)
    for (const side of faces) {
      const [s, e, t] = side < 0 ? [p, q, near] : [u, v, far]
      if (e > s) b.quad(at(s, t, -0.05), at(s, t, top), at(e, t, top), at(e, t, -0.05), color, 0.72)
    }
  }
}

/** Strip between the two directions, by the kind found in the street photographs. */
function median(k: Kit, f: RoadFrame, kind: string, rows: number[][], free: (s: number) => boolean) {
  const { works, rails, obstacles } = k
  const from = rows[0][0],
    to = rows[rows.length - 1][0]
  const left = (s: number) => read(rows, s),
    right = (s: number) => read(rows, s, 2),
    middle = (s: number) => (left(s) + right(s)) / 2
  const at = (s: number, h: number, t = 0) => f.at(s, middle(s) + t, h)
  const cuts = f.cuts(from, to)
  const along = (b: Batch, t: number, h: number, w: number, depth: number, color: number) => {
    for (let i = 1; i < cuts.length; i++)
      b.line(at(cuts[i - 1], h, t), at(cuts[i], h, t), w, depth, color)
  }
  const each = (pace: number, put: (s: number, i: number) => void) => {
    const n = Math.max(1, Math.round((to - from) / pace))
    for (let i = 0; i <= n; i++) put(from + ((to - from) * i) / n, i)
  }
  const wall = (height: number) => {
    for (let i = 1; i < cuts.length; i++)
      obstacles.add('median', at(cuts[i - 1], 0), at(cuts[i], 0), 0.6, 0, height)
  }
  if (kind === 'striped') {
    bands(works, f, [from, to], [left, right], 0.28, 0.5, [-1, 1])
    wall(0.3)
    return
  }
  if (kind === 'raised' || kind === 'planted') {
    // A kerbed island: two faces and a flat top, tan concrete or planted soil.
    const top = 0.2,
      color = kind === 'planted' ? 0x5f7a45 : 0xb4a58c,
      face = 0xa89a82
    const put = (s: number, t: (s: number) => number, h: number) => f.at(s, t(s), h)
    for (let i = 1; i < cuts.length; i++) {
      const [a, b] = [cuts[i - 1], cuts[i]]
      works.quad(put(a, left, top), put(a, right, top), put(b, right, top), put(b, left, top), color)
      // The two kerb faces mirror each other, so both face outward.
      for (const [t, s, e] of [
        [left, a, b],
        [right, b, a],
      ] as const)
        works.quad(put(s, t, -0.05), put(s, t, top), put(e, t, top), put(e, t, -0.05), face, 0.72)
    }
    wall(top)
    return
  }
  if (kind === 'posts') {
    each(3, (s) => {
      works.cylinder(...at(s, 0), 0.11, 0.05, black, 8)
      rails.cylinder(...at(s, 0.04), 0.045, 0.71, 0xd2472c, 7, 0.038)
      for (const h of [0.44, 0.6]) rails.cylinder(...at(s, h), 0.049, 0.075, 0xf4f1e6, 7)
    })
    return
  }
  if (kind === 'fence') {
    each(2.9, (s) => {
      works.cylinder(...at(s, -0.03), 0.072, 0.83, black, 8)
      for (const h of [0.14, 0.52, 0.67]) rails.cylinder(...at(s, h), 0.077, 0.045, amber, 8)
    })
    for (const h of [0.25, 0.42, 0.59]) along(rails, 0, h, 0.035, 0.035, amber)
    wall(0.8)
    return
  }
  // Galvanised beams on both sides of the posts, over a low strip of concrete.
  for (let i = 1; i < cuts.length; i++) {
    const [a, b] = [cuts[i - 1], cuts[i]]
    const lip = (s: number, side: number, h: number) =>
      f.at(s, middle(s) + side * Math.max(0.16, (right(s) - left(s)) / 2 - 0.2), h)
    works.quad(lip(a, -1, 0.07), lip(a, 1, 0.07), lip(b, 1, 0.07), lip(b, -1, 0.07), 0x98968c)
  }
  for (const side of [-1, 1]) {
    along(rails, side * 0.17, 0.4, 0.05, 0.3, zinc)
    along(rails, side * 0.2, 0.5, 0.03, 0.09, 0x8f999b)
  }
  each(4, (s) => {
    works.box(...at(s, 0.36), 0.13, 0.76, 0.14, 0x9aa3a4, f.yaw(s))
    rails.box(...at(s, 0.79), 0.11, 0.13, 0.15, amber, f.yaw(s))
  })
  if (kind === 'mesh') {
    for (const h of [0.82, 1.28]) along(rails, 0, h, 0.035, 0.04, 0xaab1b1)
    for (const h of [0.93, 1.04, 1.16]) along(rails, 0, h, 0.012, 0.012, 0xa1a9a9)
    each(2, (s) => works.box(...at(s, 1.06), 0.05, 0.54, 0.05, 0x9aa3a4, f.yaw(s)))
  }
  wall(kind === 'mesh' ? 1.3 : 0.8)
  // Striped boxes mark both ends of the rail.
  for (const s of [from + 0.25, to - 0.25]) {
    if (!free(s)) continue
    works.box(...at(s, 0.44), 0.34, 0.88, 0.5, amber, f.yaw(s))
    for (const h of [0.26, 0.62]) rails.box(...at(s, h), 0.36, 0.14, 0.52, black, f.yaw(s))
  }
}

// Height above the kerb, lean and thickness of the pipes of a guard rail.
const onBridge = [
    [0.27, 0, 0.13],
    [0.67, 0, 0.16],
  ],
  onWall = [
    [0.28, 0.03, 0.08],
    [0.5, 0, 0.08],
    [0.73, 0.06, 0.08],
  ]
/** Pipes on posts beside the carriageway: two thick ones on the bridge, three on the ramps. */
function guardRail(
  k: Kit,
  f: RoadFrame,
  a: number,
  b: number,
  side: number,
  off: number,
  foot: number,
  pipes: number[][],
) {
  const t = (s: number) => side * (f.half(s) + off)
  const at = (s: number, h: number, v = 0) => f.at(s, t(s) + side * v, foot + h)
  for (const [h, v, size] of pipes) k.rails.line(at(a, h, v), at(b, h, v), size, size, pipe)
  const top = pipes[pipes.length - 1][0]
  const n = Math.max(1, Math.round((b - a) / 2))
  for (let j = 0; j < n; j++) {
    const s = lerp(a, b, j / n)
    // Behind the pipes
    k.works.beam(at(s, -0.02, 0.16), at(s, top + 0.06, 0.1), 0.1, 0xd3d8d6, 0.13)
  }
  k.obstacles.add('barrier', at(a, -foot), at(b, -foot), 0.25, 0, foot + 0.8)
}

/** White frame with pale green infill at the outer edge of the pavement. */
function parapet(
  k: Kit,
  f: RoadFrame,
  a: number,
  b: number,
  side: number,
  rim: (s: number) => number,
  drawn = true,
) {
  const t = (s: number) => rim(s) - side * 0.14
  const at = (s: number, h: number) => f.at(s, t(s), PAVEMENT + h)
  if (drawn) {
    for (const [h, w] of [
      [0.16, 0.06],
      [0.98, 0.06],
      [1.12, 0.1],
    ])
      k.rails.line(at(a, h), at(b, h), w, 0.06, h > 1 ? pipe : 0xd5e3da)
    const n = Math.max(1, Math.round((b - a) / 0.5))
    for (let j = 0; j < n; j++) {
      const s = lerp(a, b, j / n)
      const post = j % 4 === 0
      k.rails.beam(at(s, 0.1), at(s, post ? 1.16 : 0.99), post ? 0.1 : 0.035, post ? pipe : 0x9fc6b1)
    }
  }
  k.obstacles.add('barrier', at(a, -PAVEMENT), at(b, -PAVEMENT), 0.2, 0, 1.35)
}

/** The deck outline of this side lies on the kerb: there is nothing to draw beyond it. */
const bare = (f: RoadFrame, s: number, side: number) =>
  f.kind(s, side) === 'deck' && Math.abs(f.rim(s, side)) - f.half(s) < BARE

/** Stations where the edge of one side is cut: road vertices, changes of kind and railing gaps. */
export function edgeCuts(f: RoadFrame, side: number) {
  const gaps = f.marks.gaps?.[f.name(side)] ?? []
  const turns = (f.marks.sides?.[f.name(side)] ?? []).map(([s]) => s)
  return [...f.stations, ...turns, ...gaps.flat()]
    .sort((a, b) => a - b)
    .filter((s, i, all) => s <= f.end && (!i || s - all[i - 1] > 0.05))
}

/** A bridge deck carries the road at the distance s: onDeck holds for the segment there. */
export const carriedAt = (f: RoadFrame, s: number) => onDeck(f.r, f.segment(s))

/** Medians, kerbs, railings and the pavements on a bridge. A bridge that draws its own railing and
 * deck edge keeps only their collision hulls here. */
export function furnishRoad(
  works: Batch,
  rails: Batch,
  r: SurveyedRoad,
  height: Height,
  obstacles: Obstacles,
  ownEdge = false,
  banks: readonly { way: number; side: number; from: number; to: number }[] = [],
) {
  const f = roadFrame(r, r.raised ? undefined : height)
  const k = { works, rails, obstacles }
  const medians = r.marks.median ?? []
  // A rail that another one continues, here or on the next road, has no end piece.
  const free = (s: number) =>
    s > 3 &&
    s < f.end - 3 &&
    medians.filter(([, rows]) => s > rows[0][0] - 2 && s < rows[rows.length - 1][0] + 2).length < 2
  for (const [kind, rows] of medians) median(k, f, kind, rows, free)
  for (const side of [-1, 1]) {
    const gaps = r.marks.gaps?.[f.name(side)] ?? []
    // Where a cut beside this side has a wall of its own, the retaining wall would stand in front of its tile.
    const cut = banks.filter((b) => b.way === r.id && b.side === side)
    const cuts = [...edgeCuts(f, side), ...cut.flatMap((b) => [b.from, b.to])]
      .sort((x, y) => x - y)
      .filter((s, i, all) => s <= f.end && (!i || s - all[i - 1] > 0.05))
    for (let i = 1; i < cuts.length; i++) {
      const a = cuts[i - 1],
        b = cuts[i],
        mid = (a + b) / 2,
        kind = f.kind(mid, side)
      if (kind === 'walk' || kind === 'kerb') continue
      // Twin decks less than 0.4 m apart have no pavement or parapet on the median side: the rim
      // lies on the kerb and the median barrier stands between the two faces (screens.ts).
      if (kind === 'deck' && bare(f, mid, side)) continue
      const inner = (s: number, v: number, h: number) => f.at(s, side * (f.half(s) + v), h)
      if (kind === 'open') {
        // The asphalt runs on to the lane of the road beside it.
        works.quad(inner(a, 0, 0), inner(a, 0.9, -0.09), inner(b, 0.9, -0.09), inner(b, 0, 0), 0x747877)
        continue
      }
      if (!f.closed(mid, side)) continue
      const carried = carriedAt(f, mid)
      // Both ends belong to this stretch, also where the next one differs.
      const edge = f.rim(mid, side),
        rim = (s: number) => (f.kind(s, side) === kind ? f.rim(s, side) : edge),
        outer = (s: number, h: number, v = 0) => f.at(s, rim(s) + side * v, h)
      if (kind === 'rail') {
        works.quad(inner(a, 0, 0.3), inner(a, 0.42, 0.3), inner(b, 0.42, 0.3), inner(b, 0, 0.3), stone)
        works.quad(
          inner(a, 0, -0.1),
          inner(a, 0, 0.3),
          inner(b, 0, 0.3),
          inner(b, 0, -0.1),
          stone,
          0.72,
        )
        guardRail(k, f, a, b, side, 0.2, 0.3, onWall)
      } else {
        const tone = 0x937d73
        works.quad(
          inner(a, 0.4, PAVEMENT),
          outer(a, PAVEMENT),
          outer(b, PAVEMENT),
          inner(b, 0.4, PAVEMENT),
          tone,
        )
        guardRail(k, f, a, b, side, 0.16, 0.25, onBridge)
        if (!gaps.some(([s, e]) => mid > s && mid < e)) parapet(k, f, a, b, side, rim, !ownEdge)
      }
      // A wall holds the bank wherever the ground beside the road is lower.
      const top = kind === 'rail' ? 0.3 : PAVEMENT
      const fall = (s: number) => {
        const p = outer(s, 0, 1.3)
        return p[1] - height(p[0], p[2])
      }
      const deep = carried ? 0 : Math.max(fall(a), fall(b))
      const foot = (s: number): Point => {
        const p = outer(s, 0),
          q = outer(s, 0, 1.3)
        return [p[0], Math.min(p[1] - 0.45, height(q[0], q[2]) - 0.4), p[2]]
      }
      const lip = (s: number, h: number) => {
        const p = outer(s, h)
        p[1] = Math.max(p[1], foot(s)[1])
        return p
      }
      const coping = carried ? 0 : -0.18
      const tiled = cut.some((b) => mid > b.from && mid < b.to)
      if (!(ownEdge && carried) && !tiled)
        works.quad(lip(a, coping), outer(a, top), outer(b, top), lip(b, coping), stone, 0.82)
      // Close the step to the edge of the next stretch.
      const next = f.kind(b, side)
      if (next !== kind && (next === 'rail' || next === 'deck') && f.closed(b, side)) {
        const low = carried ? outer(b, -1.25)[1] : foot(b)[1]
        const corner = (t: number, h: number): Point => {
          const p = f.at(b, t, h)
          return [p[0], Math.max(low, p[1]), p[2]]
        }
        const there = f.rim(b, side)
        works.quad(
          corner(rim(b), -9),
          corner(rim(b), top),
          corner(there, next === 'rail' ? 0.3 : PAVEMENT),
          corner(there, -9),
          stone,
          0.72,
        )
      }
      if (carried || tiled) continue
      // Patterned blocks below the coping, pale panels below them.
      const band = deep > 1.4 ? -1.15 : -9
      works.quad(lip(a, band), lip(a, -0.18), lip(b, -0.18), lip(b, band), 0x85837a, 0.8, 0.9)
      if (deep > 1.4) works.quad(foot(a), lip(a, band), lip(b, band), foot(b), 0xcac9c2, 0.78, 0.92)
    }
    // The kerb under the rail of the bridge carries warning bands.
    const runs = r.marks.sides?.[f.name(side)] ?? []
    for (const [i, [from, kind]] of runs.entries()) {
      const to = Math.min(f.end, runs[i + 1]?.[0] ?? f.end)
      if (kind !== 'deck' || to - from < 1 || bare(f, (from + to) / 2, side)) continue
      const face = (s: number) => side * f.half(s),
        back = (s: number) => side * (f.half(s) + 0.42)
      bands(works, f, [from, to], [face, back], 0.25, 0.22, [-1])
      for (const s of f.cuts(from, to).slice(0, -1)) {
        const e = f.cuts(s, to)[1]
        works.quad(
          f.at(s, back(s), 0),
          f.at(s, back(s), 0.25),
          f.at(e, back(e), 0.25),
          f.at(e, back(e), 0),
          stone,
          0.7,
        )
      }
    }
  }
}

type Lamp = (
  p: Point,
  angle: number,
  side: number,
  reach?: number,
  height?: number,
  /** A second arm that is drawn with the lamp; the lamp is refused when it meets something. */
  second?: [Point, Point],
) => boolean
/** Kerbs with the strip of soil or paving behind them, and the street lamps. */
export function kerbside(
  curb: Batch,
  soil: Batch,
  poles: Batch,
  r: SurveyedRoad,
  height: Height,
  lamp: Lamp,
  /** Called for each surveyed lamp that `lamp` refused, so that a dropped lamp is never silent. */
  dropped: (side: string, s: number) => void,
  /** Called for each surveyed lamp that was asked for. */
  asked: () => void,
) {
  const f = roadFrame(r, r.raised ? undefined : height)
  const { marks } = r
  for (const side of [-1, 1]) {
    const inner = (s: number, v: number, h: number) => f.at(s, side * (f.half(s) + v), h)
    const near = (s: number, from: number, to: number, reach: number) =>
      s > from - reach && s < to + reach
    // Pedestrians wait here. Trees and shrubs stand along the rest of the kerb.
    const paved = (s: number) =>
      !r.drive ||
      pavedStreets.has(r.id) ||
      (marks.zebra ?? []).some((row) => near(s, Number(row[0]), Number(row[1]), 3)) ||
      [-9, -5, 5, 9].some((d) => s + d > 0 && s + d < f.end && !f.closed(s + d, side))
    const turns = (marks.sides?.[f.name(side)] ?? []).map(([s]) => s)
    // Corner pavement that the survey reads as open but street view shows (loweredKerb.ts).
    const lowered = loweredOf(r.id, side)
    const cuts = [...f.stations, ...turns, ...lowered.flatMap((x) => [x.from, x.to])]
      .sort((a, b) => a - b)
      .filter((s, i, all) => !i || s - all[i - 1] > 0.05)
    for (let i = 1; i < cuts.length; i++) {
      const a = cuts[i - 1],
        b = cuts[i],
        mid = (a + b) / 2
      const lift = lowered.some((x) => mid > x.from && mid < x.to)
      const kind = lift ? 'walk' : f.kind(mid, side)
      if ((kind !== 'walk' && kind !== 'kerb') || !(lift || f.closed(mid, side))) continue
      if (side < 0 && flushMedian.has(r.id)) continue
      // Sinju-ro draws its own kerb and pavement (sinjuWalk).
      if (r.id === sinjuRoad) continue
      curb.line(inner(a, 0.15, -0.35), inner(b, 0.15, -0.35), 0.3, 0.48, 0xb4b1a6)
      curb.quad(
        inner(a, -0.34, 0.012),
        inner(a, 0, 0.012),
        inner(b, 0, 0.012),
        inner(b, -0.34, 0.012),
        0x9b9c96,
      )
      if (kind === 'kerb') continue
      const far = (s: number, h = 0) => {
        const p = inner(s, 2.6, 0)
        p[1] = Math.min(p[1] + 0.4, Math.max(p[1] - 0.5, height(p[0], p[2]) + 0.07)) + h
        return p
      }
      const [b1, tone] = paved(mid) ? [curb, 0xb7b1a4] : [soil, 0x847a5e]
      b1.quad(inner(a, 0.3, 0.11), far(a), far(b), inner(b, 0.3, 0.11), tone)
      b1.quad(far(a, -0.3), far(a), far(b), far(b, -0.3), tone, 0.6)
      if (i % 3 === 1) curb.box(...inner(mid, -0.19, 0.017), 0.72, 0.02, 0.27, 0x454e52, f.yaw(mid))
    }
    for (const s of marks.lamps?.[f.name(side)] ?? []) {
      const kind = f.kind(s, side)
      const [off, foot] = kind === 'rail' ? [0.22, 0.3] : kind === 'deck' ? [0.3, 0.2] : [0.75, 0.1]
      const base = inner(s, off, foot),
        yaw = f.yaw(s)
      // A second, shorter arm lights the pavement.
      const tip = inner(s, off + 1, foot + 7.7),
        root = inner(s, off, foot + 7.3)
      asked()
      let placed = lamp(base, yaw, -side, 2.1, 9, kind === 'deck' ? [root, tip] : undefined)
      if (!placed && kind === 'deck') {
        // The first place is in the railing. Real poles stand on the outer fascia of the bridge deck.
        const v = side * f.rim(s, side) - f.half(s) + 0.25
        placed = lamp(inner(s, v, foot), yaw, -side, 2.1, 9, [
          inner(s, v, foot + 7.3),
          inner(s, v + 1, foot + 7.7),
        ])
        if (placed) {
          poles.beam(inner(s, v, foot + 7.3), inner(s, v + 1, foot + 7.7), 0.075, 0x6a7479)
          poles.box(...inner(s, v + 1, foot + 7.7), 0.26, 0.11, 0.55, 0x495357, yaw)
        }
        if (placed) continue
      }
      if (!placed) {
        dropped(f.name(side), s)
        continue
      }
      if (kind !== 'deck') continue
      poles.beam(root, tip, 0.075, 0x6a7479)
      poles.box(...tip, 0.26, 0.11, 0.55, 0x495357, yaw)
    }
  }
}
