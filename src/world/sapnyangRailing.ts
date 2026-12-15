import type { Point } from '../model'
import type { Batch } from './batch'
import { carriedAt, edgeCuts, type Kit, PAVEMENT, STONE } from './roadDeck'
import type { RoadFrame } from './surveyedRoad'
import data from '../../data/overrides/sapnyang-bridge.json'

type StoneRow = { name: string; side: number; s?: number; joint?: number }
type RailRow = { first: number; count: number; skip: number[] }
export type Vec = [number, number]

/** The line s = s0 + m t of a skewed joint given by its two ends, as in road-lanes.json. */
export function jointLine([sn, tn, ss, ts]: number[]) {
  const m = (ss - sn) / (ts - tn)
  return { s0: sn - m * tn, m }
}
/** The point p, h higher. */
export const lift = (p: Point, h: number): Point => [p[0], p[1] + h, p[2]]

/** Colour of the data file by name. */
// All colours are read from pictures and are estimates.
export const color = (key: keyof typeof data.colors) => parseInt(data.colors[key].slice(1), 16)
const rule = data.railing
const stone = STONE
const RAIL_TOP = PAVEMENT + rule.height

/** The closed 'deck' pieces of one side, with the same edge rule as furnishRoad. */
export function deckPieces(f: RoadFrame, side: number) {
  const gaps = f.marks.gaps?.[f.name(side)] ?? []
  const cuts = edgeCuts(f, side)
  const found: { a: number; b: number; gap: boolean; rim: (s: number) => number }[] = []
  for (let i = 1; i < cuts.length; i++) {
    const a = cuts[i - 1],
      b = cuts[i],
      mid = (a + b) / 2
    if (f.kind(mid, side) !== 'deck' || !f.closed(mid, side)) continue
    const edge = f.rim(mid, side)
    found.push({
      a,
      b,
      gap: gaps.some(([s, e]) => mid > s && mid < e),
      rim: (s) => (f.kind(s, side) === 'deck' ? f.rim(s, side) : edge),
    })
  }
  return found
}

/** Where the railing of one side stands: its stretches, the line through their ends and the
 * lattice of posts, arches and stone posts along it. `u` is the length along that line. */
export function railLayout(f: RoadFrame, side: number) {
  const pieces = deckPieces(f, side)
  const line: { s: number; u: number; p: Point }[] = []
  const put = (s: number, rim: (s: number) => number) => {
    if (line.length && Math.abs(line[line.length - 1].s - s) < 0.06) return
    const p = f.at(s, rim(s) - side * rule.inset, 0),
      last = line[line.length - 1]
    line.push({ s, u: last ? last.u + Math.hypot(p[0] - last.p[0], p[2] - last.p[2]) : 0, p })
  }
  for (const { a, b, rim } of pieces) {
    put(a, rim)
    put(b, rim)
  }
  const stretches: [number, number][] = []
  for (const { a, b, gap } of pieces) {
    if (gap) continue
    const last = stretches[stretches.length - 1]
    if (last && Math.abs(last[1] - a) < 0.06) last[1] = b
    else stretches.push([a, b])
  }
  const segment = (key: 's' | 'u', v: number) => {
    let i = 1
    while (i < line.length - 1 && line[i][key] < v) i++
    return i
  }
  const frac = (key: 's' | 'u', v: number) => {
    const i = segment(key, v),
      a = line[i - 1],
      b = line[i]
    return { i, t: (v - a[key]) / (b[key] - a[key]) }
  }
  const u = (s: number) => {
    const { i, t } = frac('s', s)
    return line[i - 1].u + (line[i].u - line[i - 1].u) * t
  }
  const s = (v: number) => {
    const { i, t } = frac('u', v)
    return line[i - 1].s + (line[i].s - line[i - 1].s) * t
  }
  const at = (v: number): Point => {
    const { i, t } = frac('u', v),
      a = line[i - 1].p,
      b = line[i].p
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]
  }
  const row: RailRow = side < 0 ? rule.left : rule.right
  const origin = u(row.first)
  const spans = stretches.map(([a, b]) => [u(a), u(b)] as Vec)
  const lattice: number[] = []
  for (const [a, b] of spans) {
    lattice.push(a)
    for (let j = Math.ceil((a - origin) / rule.bay); origin + j * rule.bay < b; j++) {
      const x = origin + j * rule.bay
      if (x - a >= 0.3 && b - x >= 0.3) lattice.push(x)
    }
    lattice.push(b)
  }
  // The south arches left out (data: railing.right.skip) are read from four pictures and are an estimate.
  const arches: number[] = []
  for (let k = 0; k < row.count; k++) {
    const x = origin + k * rule.arch.pitch,
      half = rule.arch.width / 2
    if (!row.skip.includes(k) && spans.some(([a, b]) => x - half >= a - 1e-6 && x + half <= b + 1e-6))
      arches.push(x)
  }
  // A stone post takes the place of the nearest post of the lattice. The SE post was seen; the NE
  // and NW posts are estimates at the north end of the end joints. A SW post was not seen.
  const stones: number[] = []
  for (const mark of data.stones as StoneRow[]) {
    if (mark.side !== side) continue
    let target = mark.s
    if (mark.joint !== undefined) {
      const row = f.marks.joints?.[mark.joint]
      if (!row) throw new Error(`stone ${mark.name}: joint ${mark.joint} missing in road-lanes.json`)
      const { s0, m } = jointLine(row)
      target = s0
      for (let i = 0; i < 4; i++) target = s0 + m * (f.rim(target, side) - side * rule.inset)
    }
    if (target === undefined) throw new Error(`stone ${mark.name}: needs s or joint`)
    const x = u(target)
    stones.push(lattice.reduce((best, p) => (Math.abs(p - x) < Math.abs(best - x) ? p : best)))
  }
  return { stretches, line, posts: lattice, arches, stones, spans, u, s, at }
}

/** A flat ribbon of the given width through points of (along, height), which `at` places in the
 * world. `back` turns its face the other way. */
export function ribbon(
  b: Batch,
  at: (along: number, h: number) => Point,
  points: Vec[],
  width: number,
  hue: number,
  back = false,
) {
  for (let i = 1; i < points.length; i++) {
    const [a, c] = [points[i - 1], points[i]]
    const du = c[0] - a[0],
      dh = c[1] - a[1],
      l = Math.hypot(du, dh)
    if (l < 1e-6) continue
    const nu = ((-dh / l) * width) / 2,
      nh = ((du / l) * width) / 2
    const [p, q, r, s] = [
      at(a[0] - nu, a[1] - nh),
      at(a[0] + nu, a[1] + nh),
      at(c[0] + nu, c[1] + nh),
      at(c[0] - nu, c[1] - nh),
    ]
    if (back) b.quad(s, r, q, p, hue)
    else b.quad(p, q, r, s, hue)
  }
}

/** A bay of the railing, as a vertical plane between two posts. Heights are above the deck. */
function plane(p0: Point, p1: Point, side: number) {
  const length = Math.hypot(p1[0] - p0[0], p1[2] - p0[2])
  const dx = (p1[0] - p0[0]) / length,
    dz = (p1[2] - p0[2]) / length
  // The road lies on the side of smaller offset, the offset grows with (-dz, dx).
  const road: Vec = [dz * side, -dx * side]
  const at = (du: number, h: number, out = 0): Point => [
    p0[0] + dx * du + road[0] * out,
    p0[1] + ((p1[1] - p0[1]) * du) / length + h,
    p0[2] + dz * du + road[1] * out,
  ]
  return {
    length,
    at,
    /** A flat ribbon through points of (along, height), also for the curves. */
    ribbon: (b: Batch, points: Vec[], width: number, hue: number, out = 0) =>
      ribbon(b, (du, h) => at(du, h, out), points, width, hue),
    yaw: Math.atan2(dz, dx),
  }
}

// Heart ornament of a bay and spirals of an arch panel, as (along, height) from the middle of
// the bay or from the centre post. Read from the street pictures, so the numbers are estimates.
/** A spiral about (cu, ch): clockwise when turns > 0, the radius falling from r0 to r1. */
function spiral(cu: number, ch: number, a0: number, r0: number, r1: number, turns: number, n: number) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n,
      a = a0 - t * turns * 2 * Math.PI,
      r = r0 + (r1 - r0) * t
    return [cu + r * Math.cos(a), ch + r * Math.sin(a)] as Vec
  })
}
/** n + 1 points of the cubic Bezier curve with the control points p0 to p3. */
function bezier([p0, p1, p2, p3]: number[][], n: number) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n,
      m = 1 - t
    const w = [m * m * m, 3 * m * m * t, 3 * m * t * t, t * t * t]
    return [
      w[0] * p0[0] + w[1] * p1[0] + w[2] * p2[0] + w[3] * p3[0],
      w[0] * p0[1] + w[1] * p1[1] + w[2] * p2[1] + w[3] * p3[1],
    ] as Vec
  })
}
/** The right arm of the heart: a curve from the top rail down to the post, then a curl. */
function heartArm(): Vec[] {
  const [p0, p1, p2, p3] = [
    [0, 1.165],
    [0.3, 1.16],
    [0.62, 0.98],
    [0.86, 0.82],
  ]
  const arm = bezier([p0, p1, p2, p3], 8)
  const [cu, ch] = [0.7, 0.7]
  const curl = spiral(
    cu,
    ch,
    Math.atan2(p3[1] - ch, p3[0] - cu),
    Math.hypot(p3[0] - cu, p3[1] - ch),
    0.05,
    1.15,
    14,
  )
  return [...arm, ...curl.slice(1)]
}
const heart = heartArm()
/** The spiral of the right half of an arch panel, from the centre post; the left is mirrored. */
const coil = spiral(1.0, 0.78, Math.PI, 0.34, 0.07, 1.4, 20)
/** Half of an ogee arch: cubic Bezier from the post (width / 2, 0) up to the apex (0, rise). */
function ogee(scale: Vec): Vec[] {
  const [hw, rise] = [rule.arch.width / 2, rule.arch.rise]
  const half = bezier(
    [
      [hw, 0],
      [1.04 * hw, 0.42 * rise],
      [0.15 * hw, 0.52 * rise],
      [0, rise],
    ],
    12,
  )
  return half.map(([x, y]) => [x * scale[0], y * scale[1]] as Vec)
}

/** Ornamental railing of one side: white posts and bars, heart ornaments, an ogee arch on
 * every sixth bay and the stone posts at the ends. The pavement edge stays with furnishRoad. */
export function railing({ works, rails, obstacles }: Kit, f: RoadFrame, side: number) {
  const layout = railLayout(f, side)
  const white = color('white'),
    ornament = color('ornament'),
    arch = color('arch')
  // Concrete upstand under the rail. The fascia covers its outer face on the carried part.
  const pieces = deckPieces(f, side).filter((p) => !p.gap)
  const [wide, top] = rule.upstand
  const upstand = color('upstand')
  const ends = (s: number) =>
    layout.stretches.some(([x, y]) => Math.abs(x - s) < 0.06 || Math.abs(y - s) < 0.06)
  for (const { a, b, rim } of pieces) {
    const at = (s: number, v: number, h: number) => f.at(s, rim(s) - side * v, h)
    works.quad(at(a, wide, top), at(a, 0, top), at(b, 0, top), at(b, wide, top), upstand, 0.92)
    works.quad(
      at(a, wide, PAVEMENT),
      at(a, wide, top),
      at(b, wide, top),
      at(b, wide, PAVEMENT),
      upstand,
      0.75,
    )
    if (!carriedAt(f, (a + b) / 2))
      works.quad(at(a, 0, PAVEMENT), at(a, 0, top), at(b, 0, top), at(b, 0, PAVEMENT), stone, 0.82)
    for (const s of [a, b])
      if (ends(s))
        works.quad(
          at(s, wide, PAVEMENT),
          at(s, wide, top),
          at(s, 0, top),
          at(s, 0, PAVEMENT),
          upstand,
          0.75,
        )
  }
  // Top and bottom rail along the pieces of each stretch.
  for (let i = 1; i < layout.line.length; i++) {
    const [p, q] = [layout.line[i - 1], layout.line[i]],
      mid = (p.s + q.s) / 2
    if (!layout.stretches.some(([a, b]) => mid > a && mid < b)) continue
    rails.line(lift(p.p, 0.36), lift(q.p, 0.36), 0.05, 0.05, white)
    rails.line(lift(p.p, RAIL_TOP - 0.06), lift(q.p, RAIL_TOP - 0.06), 0.11, 0.06, white)
  }
  const posts = layout.posts.filter((x) => !layout.stones.some((m) => Math.abs(m - x) < 1e-6))
  for (const x of posts) {
    const p = layout.at(x)
    rails.box(p[0], p[1] + 0.32, p[2], 0.22, 0.04, 0.22, white, 0, 0.76, false)
    rails.beam([p[0], p[1] + 0.3, p[2]], [p[0], p[1] + RAIL_TOP, p[2]], 0.09, white, 0.09, true)
  }
  const inArch = (a: number, b: number) =>
    layout.arches.some(
      (c) =>
        (Math.abs(a - (c - rule.arch.width / 2)) < 0.01 && Math.abs(b - c) < 0.01) ||
        (Math.abs(a - c) < 0.01 && Math.abs(b - (c + rule.arch.width / 2)) < 0.01),
    )
  layout.spans.forEach(([a, b]) => {
    const here = layout.posts.filter((x) => x >= a - 1e-6 && x <= b + 1e-6)
    for (let i = 1; i < here.length; i++) {
      const [x, y] = [here[i - 1], here[i]]
      if (inArch(x, y)) continue
      const bay = plane(layout.at(x), layout.at(y), side)
      const bars = rule.bars
      for (let j = 0; j < bars; j++) {
        const c = ((j + 0.5) * bay.length) / bars,
          w = 0.011
        rails.quad(
          bay.at(c - w, 0.41),
          bay.at(c - w, 1.2),
          bay.at(c + w, 1.2),
          bay.at(c + w, 0.41),
          white,
        )
      }
      if (bay.length < 1.2) continue
      const mid = bay.length / 2,
        fit = bay.length / 2
      for (const sign of [-1, 1])
        bay.ribbon(
          rails,
          heart.map(([du, h]) => [mid + sign * du * fit, h] as Vec),
          0.04,
          ornament,
          0.02,
        )
    }
  })
  const { width, tube } = rule.arch
  for (const c of layout.arches) {
    const bay = plane(layout.at(c - width / 2), layout.at(c + width / 2), side)
    for (const h of [0.55, 0.78, 1.0])
      for (const [a, b] of [
        [0, width / 2 - 0.045],
        [width / 2 + 0.045, width],
      ])
        bay.ribbon(
          rails,
          [
            [a, h],
            [b, h],
          ],
          0.035,
          white,
        )
    for (const sign of [-1, 1])
      bay.ribbon(
        rails,
        coil.map(([du, h]) => [width / 2 + sign * du, h] as Vec),
        0.04,
        ornament,
        0.02,
      )
    for (const scale of [
      [1, 1],
      [0.96, 0.92],
    ] as Vec[])
      for (const sign of [-1, 1])
        bay.ribbon(
          rails,
          ogee(scale).map(([x, y]) => [width / 2 + sign * x, RAIL_TOP + y] as Vec),
          tube,
          arch,
        )
  }
  // Stone posts with a ball cap, 0.19 m further in so that they do not overhang the edge.
  for (const x of layout.stones) {
    const a = layout.at(x - 0.3),
      b = layout.at(x + 0.3),
      bay = plane(a, b, side),
      p = bay.at(0.3, 0, 0.19)
    const yaw = bay.yaw
    const c = color('stone')
    works.box(p[0], p[1] + 0.275, p[2], 0.62, 0.15, 0.62, c, yaw, 0.8, false)
    works.box(p[0], p[1] + 0.875, p[2], 0.5, 1.05, 0.5, c, yaw, 0.8)
    works.box(p[0], p[1] + 1.46, p[2], 0.64, 0.12, 0.64, c, yaw, 0.8)
    works.cylinder(p[0], p[1] + 1.52, p[2], 0.1, 0.1, c, 10, 0.2, false)
    works.cylinder(p[0], p[1] + 1.62, p[2], 0.2, 0.12, c, 10, 0.2, false)
    works.cylinder(p[0], p[1] + 1.74, p[2], 0.2, 0.12, c, 10, 0.06, true)
    obstacles.add('barrier', bay.at(0, 0, 0.19), bay.at(0.6, 0, 0.19), 0.65, 0, 1.9)
  }
}
