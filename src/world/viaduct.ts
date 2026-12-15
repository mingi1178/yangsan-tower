import type { Height, Point } from '../model'
import { Path } from '../sim/path'
import { type Batch, clamp, ink, lerp, surface, TAU } from './batch'
import type { Obstacles } from './collision'
import { mix3, signedYaw } from './roadSurface'
import data from '../../data/overrides/viaduct.json'

// Line 2 outside its stations: two steel box girders on hammerhead piers, then
// a bank between walls with two concrete frames over streets. Heights are above
// the railhead, and `v` is metres east of the middle of the deck.

/** Top of the parapet and the walls, lower edge of the slab, its underside between the girders. */
const TOP = 0.3,
  EDGE = -0.7,
  SLAB = -0.6
const [INNER, OUTER] = data.deck.box
const { half: HALF, wall: WALL, bay: BAY } = data.deck

const pale = 0xc9cac4,
  concrete = 0xbdbeb8,
  cap = 0xd2d3ce,
  under = 0xc9c1ae,
  walkway = 0xa5a197,
  galvanised = 0xb4bbbf,
  tube = 0x9aa5a6,
  wire = 0x444a4a,
  insulator = 0x55625e,
  fencing = 0x9cc3a6
const hex = (color: string) => parseInt(color.slice(1), 16)

/** A stretch of the line by the z of its ends. */
export type Span = number[]
const within = (spans: Span[], z: number) => spans.some(([from, to]) => z > from && z < to)
type Frame = (typeof data.frames)[number]
/** The frame over a street at this place. Its ends and rows run askew, along the street. */
const frameAt = (z: number, v: number) =>
  data.frames.find((f) => z - f.skew * v > f.from && z - f.skew * v < f.to)
const structure = (z: number, v = 0) =>
  frameAt(z, v) ? 'frame' : within([data.bank], z) ? 'bank' : 'girder'

/** Underside of the deck. The girders curve down to the four river piers. */
export function underside(z: number) {
  const frame = frameAt(z, 0)
  if (frame) return frame.soffit
  const { north, south, haunch } = data.underside
  const flat = z < 110 ? north : south
  const arch = data.haunches.find(([from, , to]) => z > from && z < to)
  if (!arch) return flat
  const [from, pier, to] = arch
  return flat - haunch * (1 - (z - pier) / ((z < pier ? from : to) - pier)) ** 2
}

type Fence = [from: number, to: number, look: string, tall: number]
const fences = [data.fences.west, data.fences.east] as Fence[][]
const fence = (side: number, z: number): Fence =>
  fences[side < 0 ? 0 : 1].find(([from, to]) => z > from && z < to) ?? [z, z, '', 0]

/** The middle of the deck, halfway between the two tracks. On every stretch that
 * is built here z only grows or only falls along the line. */
export class Axis {
  readonly path: Path
  private readonly east: number
  private readonly known = new Map<number, number[]>()
  /** `seam`: the line continues another one that ends between the first points
   * of both tracks, so it starts there as well. */
  constructor(
    private readonly one: Path,
    two: Path,
    seam = false,
  ) {
    const points = one.points.map((p) => mix3(p, two.at(two.project(p[0], p[2])), 0.5))
    const start = mix3(one.points[0], two.points[0], 0.5)
    if (seam && Math.hypot(start[0] - points[0][0], start[2] - points[0][2]) > 0.05)
      points.unshift(start)
    this.path = new Path(points)
    this.east = Math.sign(points[0][2] - points[points.length - 1][2])
  }
  private section(s: number) {
    let q = this.known.get(s)
    if (!q) {
      const [x, y, z] = this.path.at(s),
        [tx, , tz] = this.path.tangent(s, 3),
        track = this.one.at(this.one.project(x, z))
      q = [x, y, z, -tz * this.east, tx * this.east, Math.hypot(track[0] - x, track[2] - z)]
      this.known.set(s, q)
    }
    return q
  }
  at(s: number, v = 0, h = 0): Point {
    const [x, y, z, u, w] = this.section(s)
    return [x + u * v, y + h, z + w * v]
  }
  z(s: number) {
    return this.section(s)[2]
  }
  /** Heading of the line, always the one that runs south. */
  yaw(s: number) {
    const [, , , u, w] = this.section(s)
    return Math.atan2(u, -w)
  }
  /** From the middle to either track. */
  track(s: number) {
    return this.section(s)[5]
  }
  /** The deck grows where the tracks part for the platform of a station. */
  spread(s: number) {
    return Math.max(0, this.track(s) - 2.4)
  }
  covers(z: number) {
    const { points } = this.path
    return (points[0][2] - z) * (points[points.length - 1][2] - z) < 0
  }
  /** Distance along the line where it passes z, or its nearer end. */
  place(z: number) {
    const { points, s } = this.path
    const i = points.findIndex((p) => (z - p[2]) * this.east >= 0)
    if (i < 1) return i ? this.path.length : 0
    const [a, b] = [points[i - 1][2], points[i][2]]
    return lerp(s[i - 1], s[i], (z - a) / (b - a))
  }
  /** Those of the given places that lie on this part of the line. */
  places(list: number[]) {
    return list.filter((z) => this.covers(z)).map((z) => this.place(z))
  }
  /** Regular distances along the track, where nothing was surveyed. */
  row({ from, to, every }: { from: number; to: number; every: number }) {
    const spots: number[] = []
    if (this.covers(from)) for (let s = this.place(from); s < this.place(to); s += every) spots.push(s)
    return spots
  }
}

export interface Pair {
  s: number
  /** Half the length of the bay for the masts, at its front and where it leaves the edge. */
  bay: number[]
  /** A lattice beam joins the two masts. */
  beam: boolean
  /** Two arms on each mast, where one length of wire takes over from the next. */
  twin: boolean
}
/** Opposite pairs of masts in the order of the line. */
export function masts(axis: Axis): Pair[] {
  const pair = (s: number, beam: boolean, twin = false) => ({
    s,
    bay: axis.z(s) < 110 ? data.bays.north : data.bays.south,
    beam,
    twin,
  })
  const pairs = data.masts
    .filter((z) => axis.covers(z))
    .map((z) => pair(axis.place(z), data.beams.includes(z), data.twinArms.includes(z)))
  for (const rule of data.beyond.masts)
    pairs.push(...axis.row(rule).map((s, i) => pair(s, i % rule.beam === 0)))
  return pairs.sort((a, b) => a.s - b.s)
}
type Kind = keyof typeof data.heads
export interface Pier {
  kind: Kind
  s: number
  z: number
}
export function piers(axis: Axis, gaps: Span[]): Pier[] {
  const list = data.piers
    .map(([kind, , z]) => ({ kind: kind as Kind, z: Number(z) }))
    .filter(({ z }) => axis.covers(z))
    .map((p) => ({ ...p, s: axis.place(p.z) }))
  for (const rule of data.beyond.piers)
    for (const s of axis.row(rule))
      if (!within(gaps, axis.z(s))) list.push({ kind: 'A', s, z: axis.z(s) })
  return list
}

/** Where the parts of the line are collected. */
export interface Works {
  /** Concrete and steel. */
  solid: Batch
  /** Faces for cladding(). */
  panels: Batch
  /** Arms and wires. */
  fine: Batch
  height: Height
  obstacles?: Obstacles
  /** Leave out the small parts, on phones and beyond the square. */
  plain: boolean
}
/** Everything that carries the tracks and the wires, except in the stations at `gaps`. */
export function viaduct(works: Works, axis: Axis, gaps: Span[]) {
  const pairs = masts(axis).filter((p) => !within(gaps, axis.z(p.s)))
  edges(works, axis, pairs, gaps)
  if (!works.plain) posts(works, axis, pairs, gaps)
  girders(works, axis, gaps)
  for (const z of data.bank) if (axis.covers(z)) abutment(works, axis, z, SLAB)
  for (const f of data.frames) if (axis.covers(f.from)) frame(works, axis, f)
  for (const p of piers(axis, gaps)) pier(works, axis, p)
  for (const p of pairs) portal(works, axis, p)
  feeders(works, axis, pairs)
  hulls(works, axis, gaps)
}

/** Even steps between fixed marks. */
function cuts(length: number, step: number, marks: number[]) {
  const out = [0]
  for (const s of [...marks, length].sort((a, b) => a - b)) {
    const from = out[out.length - 1],
      n = Math.max(1, Math.round((s - from) / step))
    if (s - from > 0.02 && s <= length) for (let i = 1; i <= n; i++) out.push(lerp(from, s, i / n))
  }
  return out
}
/** The deck steps out around a mast. These are the corners of that bay. */
const corners = (pairs: Pair[]) =>
  pairs.flatMap(({ s, bay: [flat, foot] }) => [s - foot, s - flat, s + flat, s + foot])
/** From the middle to the edge of the deck, or of the wall. */
function reach(axis: Axis, pairs: Pair[], s: number, type: string) {
  const half = type === 'girder' ? HALF : WALL
  let out = half
  for (const { s: middle, bay } of pairs) {
    const [flat, foot] = bay,
      d = Math.abs(s - middle)
    if (d < foot) out = lerp(BAY, half, clamp((d - flat) / (foot - flat), 0, 1))
  }
  return out + axis.spread(s)
}

// Patterns of the panels and walls, drawn by cladding(). The first three carry
// their height above the parapet, the others their depth below it.
const SLATS = 0,
  SCREEN = 1,
  HOOD = 2,
  STONE = 3,
  STAINED = 4,
  RIBBED = 5,
  HAZARD = 6,
  BANDED = 7
const code = (pattern: number, h: number) => pattern * 16 + 4 + clamp(h, -3.9, 11.9)

/** A line along the deck: its place in the cross section for a given edge. */
type Line = (edge: number) => [v: number, h: number]
const beside =
  (d: number, h: number): Line =>
  (edge) => [edge + d, h]

/** Walkway, parapet or wall, and the panels on top of them. */
function edges({ solid, panels, height, plain }: Works, axis: Axis, pairs: Pair[], gaps: Span[]) {
  const limits = [data.bank, ...gaps, ...fences.flat().map(([from, to]) => [from, to])].flat()
  const skewed = data.frames.flatMap((f) =>
    [-1, 0, 1].flatMap((side) => [f.from, f.to].map((z) => z + f.skew * side * WALL)),
  )
  const grid = cuts(axis.path.length, plain ? 12 : 8, [
    ...axis.places([...limits, ...skewed]),
    ...corners(pairs),
  ])
  for (let i = 1; i < grid.length; i++)
    for (const side of [-1, 1]) {
      const s = grid[i - 1],
        t = grid[i],
        z = axis.z((s + t) / 2),
        type = structure(z, side * WALL),
        shut = within(gaps, z)
      if (shut && type === 'girder') continue
      const a = reach(axis, pairs, s, type),
        b = reach(axis, pairs, t, type),
        wide = axis.spread((s + t) / 2)
      const inside =
        (v: number, h: number): Line =>
        () => [v + wide, h]
      const at = (s: number, [v, h]: [number, number]) => axis.at(s, side * v, h)
      const face = (p: Line, q: Line, color: number, low = 1, high = low) =>
        solid.quad(at(s, p(a)), at(s, q(a)), at(t, q(b)), at(t, p(b)), color, low, high)
      const panel = (
        pattern: number,
        p: Line,
        q: Line,
        from: number,
        to: number,
        tint = 0xffffff,
        shade = 1,
      ) => {
        const v = code(pattern, from),
          w = code(pattern, to) - v
        panels.quad(
          at(s, p(a)),
          at(s, q(a)),
          at(t, q(b)),
          at(t, p(b)),
          tint,
          shade,
          shade,
          t - s,
          w,
          s,
          v,
        )
      }
      let lip = 0
      if (type === 'girder') {
        face(beside(0.04, EDGE), beside(0.04, EDGE + 0.17), pale, 0.97)
        panel(
          z < 110 ? STAINED : z < data.ribs ? RIBBED : BANDED,
          beside(0, EDGE + 0.17),
          beside(0, TOP),
          TOP - EDGE - 0.17,
          0,
        )
        face(beside(0.04, EDGE), () => [OUTER, SLAB], under, 0.92, 0.72)
      } else if (type === 'frame') {
        const { soffit } = frameAt(z, side * WALL)!
        panel(BANDED, beside(0, soffit), beside(0, TOP), TOP - soffit, 0)
      } else {
        // The walls reach below the lowest ground beside them.
        const beneath = [s, t].flatMap((s) =>
          [0.3, 1.2].map((d) => {
            const [x, y, z] = axis.at(s, side * (WALL + wide + d))
            return height(x, z) - 0.9 - y
          }),
        )
        const foot = Math.min(...beneath)
        if (Math.max(a, b) > WALL + wide + 0.01) {
          // Under a mast the top of the wall stands out on a corbel.
          panel(STONE, inside(WALL, foot), inside(WALL, -1.9), TOP - foot, TOP + 1.9)
          face(inside(WALL, -1.9), beside(0, -1.3), concrete, 0.6)
          panel(STONE, beside(0, -1.3), beside(0, 0.08), TOP + 1.3, TOP - 0.08)
        } else panel(STONE, beside(0, foot), beside(0, 0.08), TOP - foot, TOP - 0.08)
        lip = 0.05
        face(beside(lip, 0.08), beside(lip, TOP), pale, 0.93)
      }
      face(beside(lip, TOP), beside(-0.22, TOP), concrete)
      face(beside(-0.22, TOP), beside(-0.22, -0.1), concrete, 0.86)
      face(beside(-0.22, -0.1), inside(4.25, -0.1), walkway)
      face(inside(4.25, -0.1), inside(4.25, -0.28), walkway, 0.7)
      if (shut) continue

      const [, , look, tall] = fence(side, z),
        up = (h: number) => TOP + h
      if (look === 'slats') {
        panel(SLATS, beside(-0.08, TOP), beside(-0.08, up(tall)), 0, tall)
        face(beside(-0.04, up(tall)), beside(-0.14, up(tall)), 0xc9d34c)
      } else if (look === 'capped') {
        // A hood of ribbed sheet metal stands out over the panels and keeps their top in the shade.
        panel(SLATS, beside(-0.08, TOP), beside(-0.08, up(1.5)), 0, 1.5, 0xa0e0f0)
        hood.slice(1).forEach(([v, h], i) => {
          const [w, k] = hood[i]
          panel(HOOD, beside(w, up(k)), beside(v, up(h)), k, h, 0xffffff, i ? 1 : 0.62)
        })
      } else if (look === 'screen') {
        // The upper half folds in over the walkway.
        panel(SCREEN, beside(-0.08, TOP), beside(-0.08, up(tall / 2)), 0, 0.5)
        panel(SCREEN, beside(-0.08, up(tall / 2)), beside(-0.36, up(tall)), 0.5, 1)
      } else if (look === 'mesh')
        for (const h of [0.06, tall / 2, tall - 0.05])
          face(beside(-0.1, up(h)), beside(-0.1, up(h + 0.05)), fencing)
    }
  // A plate closes the free end of the hood.
  for (const [from, , look] of fences[0]) {
    if (look !== 'capped' || !axis.covers(from)) continue
    const s = axis.place(from),
      edge = reach(axis, pairs, s, 'girder')
    const [a, b, c, d, e, f] = hood.map(([v, h]) => axis.at(s, -edge - v, TOP + h))
    solid.quad(a, b, c, d, 0xb4b9c0, 0.85, 0.85)
    solid.quad(a, d, e, f, 0xb4b9c0, 0.85, 0.85)
  }
}

/** Section of the hood from the top of the panels outwards, over the top and down on the inner side. */
const hood = [
  [-0.06, 1.5],
  [0.1, 1.9],
  [0.1, 2.36],
  [0, 2.45],
  [-0.2, 2.47],
  [-0.2, 1.5],
]

/** Posts of the noise walls and wire fences, every two metres and at the corners beside a mast. */
function posts({ solid }: Works, axis: Axis, pairs: Pair[], gaps: Span[]) {
  const spots = corners(pairs)
  for (let s = 0; s <= axis.path.length; s += 2)
    if (!pairs.some((p) => Math.abs(s - p.s) < p.bay[1] + 0.3)) spots.push(s)
  for (const s of spots) {
    const z = axis.z(s),
      yaw = axis.yaw(s)
    if (within(gaps, z)) continue
    for (const side of [-1, 1]) {
      const [, , look, tall] = fence(side, z)
      if (!look || look === 'screen') continue
      const edge = reach(axis, pairs, s, structure(z, side * WALL))
      const mesh = look === 'mesh',
        w = mesh ? 0.03 : 0.07,
        top = TOP + (look === 'capped' ? hood[0][1] : tall + 0.03)
      const at = (u: number, v: number, h: number): Point => {
        const [x, y, z] = axis.at(s, side * (edge - (mesh ? 0.1 : 0.05) + v * w), h)
        return [x + Math.cos(yaw) * u * w, y, z + Math.sin(yaw) * u * w]
      }
      for (let i = 0; i < 4; i++) {
        const [[u, v], [x, y]] = [square[i], square[(i + 1) % 4]],
          color = mesh ? fencing : 0xa9b0b1
        solid.quad(at(u, v, TOP), at(u, v, top), at(x, y, top), at(x, y, TOP), color, 0.9)
        if (look === 'slats') solid.tri(at(u, v, top), at(0, 0, top + 0.13), at(x, y, top), color)
      }
    }
  }
}
const square = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
]

const DRAIN = OUTER + 0.09,
  pipe = 0xdcdccb
/** Two boxes with an open slot between them, cross frames and a drain along the web. */
function girders({ solid, plain }: Works, axis: Axis, gaps: Span[]) {
  const { path } = axis,
    { change, north, south } = data.paint
  const curves = data.haunches.flatMap(([from, pier, to]) =>
    [0, 0.25, 0.5, 0.75, 1].flatMap((k) => [lerp(from, pier, k), lerp(to, pier, k)]),
  )
  const marks = [...data.bank, ...data.joints, change, ...curves, ...gaps.flat()]
  const grid = cuts(path.length, plain ? 12 : 8, axis.places(marks))
  const bare = (s: number) => structure(axis.z(s)) !== 'girder' || within(gaps, axis.z(s))
  const paint = (s: number) => hex(axis.z(s) < change ? north : south)
  for (let i = 1; i < grid.length; i++) {
    const s = grid[i - 1],
      t = grid[i],
      middle = (s + t) / 2
    if (bare(middle)) continue
    // Read just inside the stretch, where the next structure does not count yet.
    const h = underside(axis.z(lerp(s, t, 0.001))),
      k = underside(axis.z(lerp(t, s, 0.001)))
    type Corner = [v: number, from: number, to: number]
    const face = ([v, a, b]: Corner, [w, c, d]: Corner, color: number, low: number, high = low) =>
      solid.quad(
        axis.at(s, v, a),
        axis.at(s, w, c),
        axis.at(t, w, d),
        axis.at(t, v, b),
        color,
        low,
        high,
      )
    for (const side of [-1, 1]) {
      const [web, slot] = [side * OUTER, side * INNER],
        color = paint(middle)
      face([web, h, k], [web, SLAB, SLAB], color, 1.04, 0.66)
      face([web, h, k], [slot, h, k], color, 0.62)
      // Little light gets into the slot.
      face([slot, h, k], [slot, SLAB, SLAB], color, 0.42, 0.2)
      if (!plain)
        solid.beam(axis.at(s, side * DRAIN, -1.06), axis.at(t, side * DRAIN, -1.06), 0.14, pipe)
    }
    face([-INNER, SLAB, SLAB], [INNER, SLAB, SLAB], concrete, 0.2)
  }
  if (plain) return
  for (let i = 0, s = 3; s < path.length; i++, s += 5.25) {
    if (bare(s) || bare(s - 1) || bare(s + 1)) continue
    const low = underside(axis.z(s)),
      color = paint(s)
    solid.beam(axis.at(s, -INNER, low + 0.3), axis.at(s, INNER, low + 0.3), 0.16, 0x3d5f52, 0.3)
    for (const side of [-1, 1])
      // Bolted splice plates at every second frame, and the drain of the deck between them.
      if (i % 2 === 0) band(s, side * (OUTER + 0.015), 0.25, low, SLAB, color)
      else solid.beam(axis.at(s, side * DRAIN, -1), axis.at(s, side * DRAIN, SLAB), 0.14, pipe)
  }
  for (const s of axis.places(data.joints))
    for (const side of [-1, 1]) {
      band(s, side * (OUTER + 0.03), 0.07, underside(axis.z(s)), SLAB, 0x1d2124)
      band(s, side * (HALF + 0.05), 0.07, EDGE, TOP, 0x1d2124)
    }
  function band(s: number, v: number, w: number, low: number, high: number, color: number) {
    const at = (d: number, h: number) => axis.at(s + d, v, h)
    solid.quad(at(-w, low), at(-w, high), at(w, high), at(w, low), color, 0.72, 0.72)
  }
}

/** End wall of the bank, where a girder or a frame takes over. */
function abutment({ solid, height }: Works, axis: Axis, z: number, top: number, skew = 0) {
  const [a, b] = [-WALL, WALL].map((v) => axis.at(axis.place(z + skew * v), v, top))
  const foot = Math.min(...[a, b].map(([x, , z]) => height(x, z))) - 0.9
  solid.quad([a[0], foot, a[2]], a, b, [b[0], foot, b[2]], concrete, 0.72, 0.62)
}
/** Flat slab over a street, on rows of columns with a haunch above them. */
function frame(works: Works, axis: Axis, f: Frame) {
  const { solid, height, obstacles } = works
  const spot = (z: number, v: number, h: number) => axis.at(axis.place(z + f.skew * v), v, h)
  const marks = [f.from, ...f.rows, f.to]
  for (let i = 1; i < marks.length; i++) {
    const [a, b] = [marks[i - 1], marks[i]].map((z) => [-WALL, WALL].map((v) => spot(z, v, f.soffit)))
    solid.quad(a[0], a[1], b[1], b[0], concrete, 0.6, 0.6)
  }
  for (const z of [f.from, f.to]) abutment(works, axis, z, f.soffit, f.skew)
  for (const z of f.rows) {
    // The slab thickens above the columns, which leave only narrow gaps.
    const low = f.soffit - 0.55,
      rib = [
        [-1.15, f.soffit],
        [-0.5, low],
        [0.5, low],
        [1.15, f.soffit],
      ]
    for (let i = 1; i < rib.length; i++) {
      const [[u, h], [v, k]] = [rib[i - 1], rib[i]]
      solid.quad(
        spot(z + u, -WALL, h),
        spot(z + u, WALL, h),
        spot(z + v, WALL, k),
        spot(z + v, -WALL, k),
        concrete,
        0.7,
        0.7,
      )
    }
    for (const v of [-WALL, WALL]) {
      const [a, b, c, d] = rib.map(([u, h]) => spot(z + u, v, h))
      solid.quad(a, b, c, d, concrete, 0.9, 0.9)
    }
    const yaw = signedYaw(spot(z, -1, 0), spot(z, 1, 0))
    for (let i = -2; i <= 2; i++) {
      const [x, y, w] = spot(z, 2.25 * i, low),
        foot = height(x, w) - 0.8,
        [c, s] = [Math.cos(yaw), Math.sin(yaw)]
      const at = (a: number, b: number, h: number): Point => [
        x + 0.8 * a * c - 0.42 * b * s,
        h,
        w + 0.8 * a * s + 0.42 * b * c,
      ]
      square.forEach(([a, b], k) => {
        const [d, e] = square[(k + 1) % 4],
          shade = k % 2 ? 0.45 : 0.94
        solid.quad(at(a, b, foot), at(a, b, y), at(d, e, y), at(d, e, foot), concrete, shade, shade)
      })
      obstacles?.add('metro-pier', at(-1, 0, foot), at(1, 0, foot), 0.85, 0, y - foot)
    }
  }
}

type Outline = [v: number, u: number][]
/** Outline with half-round ends: `a` metres either way across the track, `b` along it. */
function oval(a: number, b: number, n: number) {
  const points: Outline = []
  for (const end of [1, -1])
    for (let j = 0; j <= n; j++) {
      const t = (j / n - 0.5) * Math.PI
      points.push([end * (a - b + b * Math.cos(t)), end * b * Math.sin(t)])
    }
  return points
}
function pier({ solid, panels, height, obstacles, plain }: Works, axis: Axis, { kind, s, z }: Pier) {
  const { along, column, profile, ...head } = data.heads[kind],
    [[wide], [, upright]] = profile,
    half = along / 2,
    n = plain ? 3 : 8,
    flat = kind === 'C'
  const [x0, rail, z0] = axis.at(s),
    [x1, , z1] = axis.at(s, 1)
  // Square to the track: v east of the middle, u south along it, y above the sea.
  const at = (v: number, u: number, y: number): Point => [
    x0 + (x1 - x0) * v - (z1 - z0) * u,
    y,
    z0 + (z1 - z0) * v + (x1 - x0) * u,
  ]
  const soil = [-1.8, 0, 1.8].flatMap((v) =>
    [-1.5, 1.5].map((u) => {
      const [x, , z] = at(v, u, 0)
      return height(x, z)
    }),
  )
  const top = rail + underside(z) - 0.5,
    foot = Math.min(...soil) - 0.7,
    plan = (a: number, b: number): Outline =>
      flat ? square.map(([v, u]) => [a * v, b * u]) : oval(a, b, n)
  const ring = (p: Outline, y: number, q: Outline, h: number, shade: number) =>
    p.forEach((a, i) => {
      const j = (i + 1) % p.length
      solid.quad(at(...q[i], h), at(...a, y), at(...p[j], y), at(...q[j], h), cap, shade, shade)
    })
  const lid = (p: Outline, y: number) => {
    for (let i = 2; i < p.length; i++)
      solid.tri(at(...p[0], y), at(...p[i - 1], y), at(...p[i], y), cap)
  }
  // Black and yellow from this depth down to the ground, rising to the right as seen from outside.
  const warned = data.striped.find(([at]) => at === z)?.[1] ?? Infinity
  const hazard = (a: Outline[0], y: number, b: Outline[0], h: number, from: number, to: number) => {
    const low = code(HAZARD, y - foot)
    const v = code(HAZARD, h - foot) - low
    panels.quad(
      at(...a, y),
      at(...a, h),
      at(...b, h),
      at(...b, y),
      0xffffff,
      1,
      1,
      to - from,
      v,
      from,
      low,
    )
  }

  const shaft = oval(column[0], column[1], n)
  let neck = top - profile[profile.length - 1][1]
  if (kind === 'B' || flat) {
    // An upright block, hollowed from below at both ends.
    const [base] = profile[profile.length - 1],
      bulge = (v: number) => Math.sqrt(half ** 2 - Math.max(0, v - wide + half) ** 2),
      edge = profile.slice(1)
    if (!flat) edge.splice(1, 0, [wide - 0.08, upright + 0.02], [wide - 0.3, upright + 0.06])
    const across = (v: number, a: number, y: number, w: number, b: number, h: number, shade: number) =>
      solid.quad(at(v, -a, y), at(v, a, y), at(w, b, h), at(w, -b, h), cap, shade, shade)
    for (const end of [-1, 1]) {
      for (let i = 1; i < edge.length; i++) {
        const [[v, d], [w, k]] = [edge[i - 1], edge[i]],
          [a, b] = flat ? [half, half] : [bulge(v), bulge(w)]
        for (const u of [-1, 1])
          solid.quad(
            at(end * v, u * a, top - d),
            at(end * v, u * a, top),
            at(end * w, u * b, top),
            at(end * w, u * b, top - k),
            cap,
            0.9,
            0.97,
          )
        across(end * v, a, top, end * w, b, top, 1)
        if ((d + k) / 2 < warned) across(end * v, a, top - d, end * w, b, top - k, 0.7)
        else {
          const low = code(HAZARD, top - k - foot),
            [c, e] = [-1, 1].map((u) => [at(end * w, u * b, top - k), at(end * v, u * a, top - d)])
          panels.quad(c[0], c[1], e[1], e[0], 0xffffff, 0.8, 0.8, 2 * a * end, k - d, 0, low)
        }
      }
      if (flat)
        solid.quad(
          at(end * wide, -half, top - upright),
          at(end * wide, -half, top),
          at(end * wide, half, top),
          at(end * wide, half, top - upright),
          cap,
          0.92,
        )
    }
    for (const u of [-half, half])
      solid.quad(
        at(-base, u, neck),
        at(-base, u, top),
        at(base, u, top),
        at(base, u, neck),
        cap,
        0.9,
        0.97,
      )
    across(-base, half, top, base, half, top, 1)
    across(-base, half, neck, base, half, neck, 0.6)
  } else {
    const rings = profile.map(([a, d]) => ({ outline: oval(a, half, n), y: top - d }))
    for (let i = 1; i < rings.length && rings[i - 1].y > foot; i++)
      ring(rings[i - 1].outline, rings[i - 1].y, rings[i].outline, rings[i].y, i > 1 ? 0.84 : 0.95)
    lid(rings[0].outline, top)
    if (neck > foot) ring(rings[rings.length - 1].outline, neck, shaft, neck, 0.6)
  }
  if (neck > foot) {
    if (warned < Infinity) {
      let from = 0
      shaft.forEach((p, i) => {
        const q = shaft[(i + 1) % shaft.length],
          to = from + Math.hypot(q[0] - p[0], q[1] - p[1])
        if (to > from) hazard(p, foot, q, neck, from, to)
        from = to
      })
    } else ring(shaft, neck, shaft, foot, 0.92)
  }
  let rise = 0
  if ('stub' in head) {
    // Beside the girders the ends of the head stand up like ears.
    const middle = wide - half,
      t = Math.acos((head.stub[0] - middle) / half)
    rise = head.stub[1]
    for (const side of [-1, 1]) {
      const ear = Array.from({ length: 5 }, (_, i): Outline[0] => {
        const a = lerp(-t, t, i / 4)
        return [side * (middle + half * Math.cos(a)), half * Math.sin(a)]
      })
      ring(ear, top + rise, ear, top, 0.97)
      lid(ear, top + rise)
    }
  }
  // Two rows of bearings where one girder ends and the next begins.
  for (const v of [-2.4, 2.4])
    for (const u of data.joints.includes(z) ? [-0.75, 0.75] : [0])
      solid.box(...at(v, u, top + 0.25), 0.8, 0.5, 1.3, 0x5d6463, axis.yaw(s), 0.76, false)
  if (obstacles) {
    const block = (v: number, w: number, low: number, high: number) =>
      obstacles.add('metro-pier', at(-v, 0, top), at(v, 0, top), w, low, high)
    block(wide, along, -upright, rise)
    block(profile[3][0], along, -profile[4][1], -upright)
    block(column[0], 2 * column[1], foot - top, -profile[4][1])
  }
  if (plain) return

  const floor = top - 1.15,
    steel = 0x8f9794,
    white = flat || (kind === 'B' && z > data.paint.change)
  if (!data.walks.none.includes(z)) {
    // Inspection walk round the head, or only along its two sides.
    const sides = data.walks.sides.includes(z),
      paint = white ? 0xe4e6e2 : 0x8d9590,
      outer = plan(sides ? wide : wide + 0.62, half + 0.62),
      inner = plan(wide, half)
    outer.forEach((p, i) => {
      const j = (i + 1) % outer.length,
        q = outer[j]
      if (sides && i % 2) return
      solid.quad(
        at(...inner[i], floor),
        at(...p, floor),
        at(...q, floor),
        at(...inner[j], floor),
        0x6b7170,
        0.72,
      )
      const strip = (h: number, w: number, color: number) =>
        solid.quad(
          at(...p, floor + h),
          at(...p, floor + h + w),
          at(...q, floor + h + w),
          at(...q, floor + h),
          color,
        )
      strip(-0.12, 0.14, 0x59605f)
      for (const h of white ? [0.35, 0.7, 1.05] : [0.5, 1]) strip(h, 0.05, paint)
      const k = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 1.4))
      for (let m = 0; m < k; m++) {
        const on = (a: Outline[0], b: Outline[0], y: number) =>
          at(lerp(a[0], b[0], m / k), lerp(a[1], b[1], m / k), y)
        solid.beam(on(p, q, floor), on(p, q, floor + 1.07), 0.05, paint)
        solid.beam(on(inner[i], inner[j], floor - 0.18), on(p, q, floor - 0.1), 0.1, 0x3f4644, 0.16)
      }
    })
  }
  if (kind === 'R') return
  // The drains of the deck meet on the north side.
  const drain = (v: number, y: number) => at(v, -half - 0.12, y),
    short = white && !flat,
    apex = top - (short ? 2 : kind === 'A' ? 3.8 : 3.4)
  for (const end of [-1, 1])
    solid.beam(drain((short ? 0.9 : 3.2) * end, top - 1.2), drain(0.25 * end, apex), 0.13, pipe)
  solid.beam(drain(-0.3, apex), drain(0.3, apex), 0.13, pipe)
  solid.beam(drain(0, apex), drain(0, foot), 0.13, pipe)
  if (kind !== 'A') return
  // A caged ladder on the south side.
  const rung = (v: number, u: number, y: number) => at(0.6 + v, half + u, y)
  const strap = ([v, u]: number[], [w, k]: number[], y: number) =>
    solid.quad(rung(v, u, y), rung(v, u, y + 0.04), rung(w, k, y + 0.04), rung(w, k, y), steel)
  for (const v of [-0.22, 0.22]) solid.beam(rung(v, 0.16, foot), rung(v, 0.16, floor), 0.05, steel)
  for (let y = foot + 1; y < floor; y += 0.45) strap([-0.22, 0.16], [0.22, 0.16], y)
  const cage = [
    [-0.22, 0.16],
    [-0.42, 0.5],
    [0, 0.85],
    [0.42, 0.5],
    [0.22, 0.16],
  ]
  for (const [v, u] of cage.slice(1, 4))
    solid.beam(rung(v, u, foot + 3), rung(v, u, floor), 0.035, steel)
  for (let y = foot + 3; y < floor; y += 0.9) for (let i = 1; i < 5; i++) strap(cage[i - 1], cage[i], y)
}

/** Four chords with flat lacing on every side. `corner` gives a chord at a share of the length. */
function lattice(b: Batch, corner: (i: number, t: number) => Point, length: number, panels: number) {
  const w = 0.075,
    e = (1.1 * w) / length
  for (let i = 0; i < 4; i++) {
    b.beam(corner(i, 0), corner(i, 1), w, galvanised)
    for (let k = 0; k < panels; k++) {
      const [p, q] = k % 2 ? [i, (i + 1) % 4] : [(i + 1) % 4, i],
        [s, t] = [k / panels, (k + 1) / panels]
      b.quad(corner(p, s), corner(p, s + e), corner(q, t), corner(q, t - e), galvanised, 0.9, 0.9)
    }
  }
}
/** Two opposite masts, each with a hinged arm over its own track and a bracket for the feeder. */
function portal({ solid, fine, plain }: Works, axis: Axis, { s, beam, twin }: Pair) {
  const { foot: base, top, feeder } = data.mast,
    [low, high] = data.mast.beam,
    foot = base + axis.spread(s),
    track = axis.track(s),
    w = 0.21,
    stem = foot - w
  const at = (v: number, h: number, u = 0) => axis.at(s + u, v, h)
  for (const side of [-1, 1]) {
    const corner = (i: number, t: number) =>
      at(side * foot + w * square[i][1], lerp(TOP, top, t), w * square[i][0])
    lattice(solid, corner, top - TOP, plain ? 6 : 14)
    solid.box(...at(side * foot, TOP + 0.06), 0.62, 0.12, 0.62, concrete, axis.yaw(s))
    type End = [v: number, h: number]
    const arm = ([v, h]: End, [x, y]: End, u: number, size: number, color = tube) =>
      fine.beam(at(side * v, h, u), at(side * x, y, u), size, color)
    const line = feeder[0] + axis.spread(s),
      above = beam ? high + 1 : top
    if (!beam) arm([foot, top - 0.05], [line, top], 0, 0.07)
    arm([line, above], [line, feeder[1]], 0, 0.1, insulator)
    for (const u of twin ? [-0.55, 0.55] : [0]) {
      // Two tubes meet above the wire, and a light arm below them steadies it.
      const tip = track + 0.15
      arm([stem, 5.72], [tip, 6], u, 0.06)
      arm([stem, 4.5], [tip + 0.35, 5.94], u, 0.06)
      arm([stem, 5.72], [stem - 0.45, 5.76], u, 0.14, insulator)
      arm([stem, 4.5], [stem - 0.42, 4.72], u, 0.14, insulator)
      arm([track + 1.1, 5.62], [track + 0.05, 5.23], u, 0.04)
      if (u)
        for (const h of [4.5, 5.72]) fine.beam(at(side * stem, h), at(side * stem, h, u), 0.07, tube)
    }
    if (!beam) continue
    // Small gates on the beam carry the feeder where its wires change over.
    const gate: End[] = [
      [line - 1.25, high],
      [line - 1.25, high + 1],
      [line + 0.15, high + 1],
      [line + 0.15, high],
    ]
    for (let i = 1; i < 4; i++) arm(gate[i - 1], gate[i], 0, 0.07)
  }
  if (!beam) return
  const corner = (i: number, t: number) =>
    at(lerp(-stem, stem, t), square[i][1] < 0 ? low : high, 0.26 * square[i][0])
  lattice(solid, corner, 2 * stem, plain ? 9 : 18)
}
/** A feeder hangs from mast to mast on either side. */
function feeders({ fine }: Works, axis: Axis, pairs: Pair[]) {
  const [v, h] = data.mast.feeder,
    { length } = axis.path
  const run = (from: number, to: number, sag: (t: number) => number) => {
    const n = Math.max(3, Math.round(Math.abs(to - from) / 9))
    for (const side of [-1, 1]) {
      const at = (t: number) => {
        const s = lerp(from, to, t)
        return axis.at(s, side * (v + axis.spread(s)), h - sag(t))
      }
      for (let i = 0; i < n; i++) fine.beam(at(i / n), at((i + 1) / n), 0.034, wire)
    }
  }
  for (let i = 1; i < pairs.length; i++) {
    const [from, to] = [pairs[i - 1].s, pairs[i].s]
    if (to - from < 80) run(from, to, (t) => 2.2 * t * (1 - t))
  }
  // The edge of the square lies about halfway between two pairs.
  for (const [end, p] of [[0, pairs[0]] as const, [length, pairs[pairs.length - 1]] as const])
    if (p && Math.abs(end - p.s) < 30) run(p.s, end, (t) => 0.55 * (1 - (1 - t) ** 2))
}

/** What stops the camera: the deck or the bank, the fences on it, and the space of the wires. */
function hulls({ height, obstacles }: Works, axis: Axis, gaps: Span[]) {
  if (!obstacles) return
  const { points, s } = axis.path
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]],
      z = (a[2] + b[2]) / 2,
      type = structure(z)
    if (within(gaps, z)) {
      obstacles.add('metro', a, b, 10.2, -3.9, 1.32)
      obstacles.add('catenary', a, b, 10.85, 1.32, 7.39)
      continue
    }
    const half = type === 'girder' ? HALF : WALL
    let low = Math.min(underside(a[2]), underside(b[2]))
    if (type === 'bank')
      for (const j of [i - 1, i])
        for (const v of [-6, 6]) {
          const [x, y, z] = axis.at(s[j], v)
          low = Math.min(low, height(x, z) - 0.9 - y)
        }
    obstacles.add('metro', a, b, 2 * half, low, 1.32)
    for (const side of [-1, 1]) {
      const v = side * (half - 0.15),
        [, , , tall] = fence(side, z)
      if (tall > 1.1) obstacles.add('metro', axis.at(s[i - 1], v), axis.at(s[i], v), 0.3, 0, TOP + tall)
    }
    obstacles.add('catenary', a, b, 2 * data.mast.foot + 0.5, 1.32, data.mast.top + 0.2)
  }
}

/** Height of the carrying wire above the rail at a point of either track. It is highest at the masts. */
export function messenger(axis: Axis) {
  const supports = masts(axis).map((p) => p.s)
  // Under the roof of the station nothing was surveyed: about the same spans again.
  for (let i = supports.length - 1; i > 0; i--) {
    const [a, b] = [supports[i - 1], supports[i]],
      n = Math.round((b - a) / 44)
    for (let k = n - 1; k > 0; k--) supports.splice(i, 0, lerp(a, b, k / n))
  }
  return (p: Point) => {
    const s = axis.path.project(p[0], p[2]),
      next = supports.findIndex((q) => q > s),
      i = next < 0 ? supports.length - 1 : Math.max(1, next)
    const t = (s - supports[i - 1]) / (supports[i] - supports[i - 1])
    return 5.58 + 0.39 * (0.5 + 0.5 * Math.cos(t * TAU))
  }
}

// From the foot of the noise wall to its top.
const SLAT_TONES = [0x4a9274, 0x4c9476, 0x509878, 0x5cb686, 0x68c88e, 0x86d684, 0xace466, 0xc2ea50]
const tone = (color: number) => {
  const { r, g, b } = ink(color)
  return `vec3(${[r, g, b].map((c) => c.toFixed(4)).join()})`
}
/** Material for the panels: coloured slats, folded screens, sheet metal and stained walls.
 * A pattern fades to its mean colour where its lines are thinner than a pixel.
 * `posted` leaves out the posts of the noise wall, which are then solid. */
export function cladding(posted: boolean) {
  const mat = surface()
  mat.defines = posted ? { POSTED: 1 } : {}
  mat.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec2 clad;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nclad=uv;')
    s.fragmentShader =
      `varying vec2 clad;
      const vec3 slats[8]=vec3[8](${SLAT_TONES.map(tone).join()});
      // Share of a pixel of size e that a line of half width w covers at distance d.
      float seam(float d,float w,float e){return max(0.,min(w,d+.5*e)-max(-w,d-.5*e))/e;}
      float away(float x,float p){return abs(mod(x+.5*p,p)-.5*p);}
      float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      float drift(float x,float e){
        float i=floor(x),f=fract(x);
        f=mix(hash(vec2(i,7.)),hash(vec2(i+1.,7.)),f*f*(3.-2.*f));
        return mix(f,.5,smoothstep(.3,.9,e));
      }
      // Dark streaks that the rain draws down from the top of a wall.
      float stain(float u,float d,float e){
        float n=.5*drift(u*.9,e*.9)+.3*drift(u*3.7,e*3.7)+.2*drift(u*11.,e*11.);
        return smoothstep(.38,.66,n)*exp(-d*(.35+1.4*drift(u*1.7+40.,e*1.7)));
      }
      ` +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          float look=floor(clad.y/16.),h=clad.y-16.*look-4.,u=clad.x;
          vec2 e=clamp(fwidth(clad),vec2(.002),vec2(4.));
          vec3 c;
          if(look<.5){
            float k=clamp(h/.2563-.5,0.,7.),i=min(floor(k),6.);
            c=mix(slats[int(i)],slats[int(i)+1],clamp((k-i-.5)/max(e.y/.2563,.04)+.5,0.,1.));
            c=mix(c,${tone(0x17221d)},.82*seam(away(h-.02,.41),.014,min(e.y,.41)));
            #ifndef POSTED
              c=mix(c,${tone(0xb3bcc2)},seam(away(u,2.),.07,min(e.x,2.)));
            #endif
          }else if(look<1.5){
            // Light posts, and dark gaps between the panes of the upper half.
            c=mix(${tone(0xa2b1bf)},${tone(0x6a7984)},step(.5,h));
            c=mix(c,${tone(0xc3ccd2)},.8*seam(away(u,1.),.022,min(e.x,1.)));
            if(h>.5)c=mix(c,${tone(0x2c363e)},seam(away(u+.5,1.),.025,min(e.x,1.)));
            c=mix(c,${tone(0xced6da)},seam(min(abs(h-.49),abs(h-1.)),.028,e.y));
          }else if(look<2.5){
            c=${tone(0xeef1f4)}*(1.-.45*seam(away(u,.2),.012,min(e.x,.2)));
          }else if(look>5.5&&look<6.5){
            c=mix(${tone(0xdcae35)},${tone(0x24262a)},seam(away(u+.83*h,.68),.17,min(e.x+e.y,.68)));
          }else if(look>4.5){
            // A pale strip on top, under its ledge a dark band with stripes of newer mortar at odd distances.
            float n=.5*drift(u*1.7,e.x*1.7)+.3*drift(u*5.,e.x*5.)+.2*drift(u*13.,e.x*13.);
            vec3 strip=mix(${tone(0xb9b9b4)},${tone(0x4e4c47)},.85*smoothstep(.5,.6,n)*(1.-smoothstep(.08,.24,h)));
            c=mix(${tone(0x99958b)},${tone(0x57544d)},smoothstep(.66,.36,n)*(1.-.5*smoothstep(.4,.8,h)));
            if(look<5.5){
              float i=floor(u/.9),x=u-.9*(i+.5+.6*(hash(vec2(i,11.))-.5));
              float rib=seam(abs(x),.08,e.x)*step(.15,hash(vec2(i,5.)));
              c=mix(c,${tone(0xc9c7be)},.9*mix(rib,.15,smoothstep(.3,.9,e.x)));
            }
            c=mix(c,strip,1.-smoothstep(-.5,.5,(h-.3)/max(e.y,.01)));
            c=mix(c,${tone(0xc6c4bc)},.8*max(seam(abs(h-.31),.02,e.y),seam(abs(h-.81),.03,e.y)));
          }else{
            if(look<3.5){
              float row=floor(h/.31),x=u+.31*mod(row,2.);
              float near=1.-smoothstep(.12,.5,e.x);
              float joint=max(seam(away(h,.31),.012,min(e.y,.31)),seam(away(x,.62),.012,min(e.x,.62)));
              c=${tone(0xc9c3b7)}*(1.+.16*near*(hash(vec2(floor(x/.62),row))-.5)-.34*joint);
              c=mix(c,${tone(0x4b4a45)},.62*stain(u,h,e.x));
            }else{
              // Dirt runs down from the top, but not over the ribs or below some of the posts.
              float n=.5*drift(u*2.3,e.x*2.3)+.3*drift(u*7.,e.x*7.)+.2*drift(u*17.,e.x*17.);
              float end=.2+.9*drift(u*4.+9.,e.x*4.);
              float dirt=smoothstep(.72,.36,n)*(1.-.6*smoothstep(.5*end,end,h));
              float post=floor(u*.5+.5),clean=seam(away(u,2.),.16,min(e.x,2.))*step(.45,hash(vec2(post,3.)));
              c=mix(${tone(0xb7b1a4)},${tone(0x5c5a54)},.22+.68*dirt);
              c=mix(c,${tone(0xc4bcab)},.85*clean);
            }
          }
          diffuseColor.rgb*=c;
        }
        `,
      )
  }
  return mat
}
