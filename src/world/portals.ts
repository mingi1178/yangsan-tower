import * as T from 'three'
import portals from '../../data/overrides/underpass-portals.json'
import { Path } from '../sim/path'
import type { City, Height, Point } from '../model'
import { lerp, surface, type Batch } from './batch'
import type { Obstacles } from './collision'
import { label } from './signs'
import { railing } from './architecturalKit'
import { mix3, roadEdges } from './roadSurface'
import { roadFrame, surveyed } from './surveyedRoad'
import { portalTrench, type Border, type Trench } from './portalTrench'

const yellow = 0xe9b63c,
  white = 0xf6f3e6,
  refugeTone = 0x8d978a

/** What every portal of `underpass-portals.json` has: the asphalt roof over the tunnel and its paint. */
interface Roof {
  roof: { south: number[]; north: number[] }
  islands: number[][][]
  yield: number[][]
  zebra: { south: number[]; north: number[]; bar: number; period: number; measured?: boolean }
  /** `reach` (m, optional) is read by the pipeline only: how far the ground under the fill looks for its lowest edge. */
  fills: { tone: string; outline: number[][]; reach?: number }[]
  /** Crosswalks across the side roads and corner fills, which the roof does not carry: the bars run from the stack line
   * `from` (its two ends) to the stack line `to`, at `period` along the stack, on the strip of `way` and the fills. */
  crosswalks?: { way: number; from: number[][]; to: number[][]; bar: number; period: number }[]
}
/** The portal face of a tunnel mouth. `name.north` is the offset of the name centre north of the pier and `name.logo`
 * the side of the name the round logo stands on (1 north, the default; -1 south); `sign.south` is the offset of the
 * sign south of the pier (negative: north). */
interface Face {
  face: { north: number[]; south: number[]; pier: number[]; pierWidth: number }
  ways: { south: number; north: number }
  clearance: number
  aboveRoof: number
  depth: number
  piers: number[]
  name: { text: string; north: number; length: number; height: number; logo?: number }
  sign: { text: string; south: number; diameter: number }
  /** Road-grey apron of this many metres in front of the face, between the walls. */
  apron?: number
  /** A stone parapet of this height under the pipe rail of the header. */
  parapet?: number
  trench?: Trench
  border?: Border
  head?: Head
}
/** What stands on the head of the portal, on the roof behind the face. Positions are `[t, d]` in the frame of the face:
 * t metres from its south end towards the north, d metres from it into the tunnel. */
interface Head {
  /** Lattice screen along the face, its solid door at the north end. */
  screen: { t: number[]; d: number; height: number; door: number }
  /** Hedge planter outline in the plan (x, z) and the conifers on it. */
  planter: { outline: number[][]; conifers: number }
  /** Camera poles: [t, d, height]. */
  cctv: number[][]
  /** Yield sign: [t, d] and its pole height. */
  yield: { at: number[]; height: number }
  bollards: number[][]
  /** Low concrete cover block: [t, d]. */
  block: number[]
}
/** A portal without `face` has only its roof, paint and fills. */
type Spec = Roof & Partial<Face>
type Full = Roof & Face
const all: Spec[] = Object.values(portals.portals)
export const dabangWest: Full = portals.portals['dabang-west']
export const dabangEast: Spec = portals.portals['dabang-east']
/** The ways that run in the open cut of a portal's trench: they lie far below the ground around them. */
export const trenchWays = new Set(
  all.flatMap((p) => (p.trench && p.ways ? [p.ways.south, p.ways.north] : [])),
)

const byId = (city: City, id: number) => {
  const r = city.roads.find((r) => r.id === id)
  if (!r) throw new Error(`portals: way ${id} is not in the scene`)
  return r
}
const surveyedWay = (city: City, id: number, height: Height) => {
  const r = byId(city, id)
  if (!surveyed(r)) throw new Error(`portals: way ${id} has no surveyed kerbs`)
  return roadFrame(r, r.raised ? undefined : height)
}

/** The ruled surface that closes the cut over the tunnel: from the left kerb of the south
 * approach road to the left kerb of the north one, west boundary on the portal face and
 * east boundary on the west edge of Yangsan-daero. Stations come from the data. */
export function roofSurface(city: City, height: Height, spec: Spec = dabangWest) {
  const edge = ([way, side, from, to]: number[]) => {
    const f = surveyedWay(city, way, height)
    const [a, b] = from < to ? [from, to] : [to, from]
    const pts = f.cuts(a, b).map((s) => f.at(s, side * f.half(s)))
    return new Path(from < to ? pts : pts.reverse())
  }
  const S = edge(spec.roof.south),
    N = edge(spec.roof.north)
  const nu = Math.max(2, Math.ceil(Math.max(S.length, N.length)))
  const rows = Array.from({ length: nu + 1 }, (_, i) => ({
    s: S.at((S.length * i) / nu),
    n: N.at((N.length * i) / nu),
  }))
  /** Height of the roof under (x, z), or undefined outside it. */
  function roofAt(x: number, z: number): number | undefined {
    for (let i = 0; i < nu; i++) {
      const a = rows[i],
        b = rows[i + 1]
      // v: 0 on the north edge, 1 on the south edge, u along the roof between rulings i and i + 1
      const corner = (p: Point) => [p[0], p[2]]
      const [n0, n1, s1, s0] = [corner(a.n), corner(b.n), corner(b.s), corner(a.s)]
      let u = 0.5,
        v = 0.5
      for (let k = 0; k < 12; k++) {
        const bil = (c: number) =>
          (1 - u) * (1 - v) * n0[c] + u * (1 - v) * n1[c] + u * v * s1[c] + (1 - u) * v * s0[c]
        const fx = bil(0) - x,
          fz = bil(1) - z
        const dux = (1 - v) * (n1[0] - n0[0]) + v * (s1[0] - s0[0]),
          duz = (1 - v) * (n1[1] - n0[1]) + v * (s1[1] - s0[1]),
          dvx = (1 - u) * (s0[0] - n0[0]) + u * (s1[0] - n1[0]),
          dvz = (1 - u) * (s0[1] - n0[1]) + u * (s1[1] - n1[1])
        const det = dux * dvz - duz * dvx
        if (Math.abs(det) < 1e-9) break
        u -= (fx * dvz - fz * dvx) / det
        v -= (dux * fz - duz * fx) / det
      }
      if (u < -1e-6 || u > 1 + 1e-6 || v < -1e-6 || v > 1 + 1e-6) continue
      return lerp(lerp(a.n[1], b.n[1], u), lerp(a.s[1], b.s[1], u), v)
    }
  }
  return { nu, rows, roofAt }
}

/** Where the outline of a fill touches the kerbs of the roads it is attached to: per vertex the x and z read from the
 * picture, the way and the side (-1 left kerb, 1 right, 0 the axis). A surveyed road gives its own kerb; an unsurveyed
 * one the edge its strip is drawn with, so the fill meets the asphalt without a lip. */
export function fillOutline(city: City, height: Height, outline: number[][]) {
  return outline.map(([x, z, way, side]) => {
    const r = byId(city, way)
    const path = new Path(r.points)
    const s = path.project(x, z)
    if (surveyed(r)) {
      const f = roadFrame(r, r.raised ? undefined : height)
      return f.at(Math.min(s, f.end), side * f.half(s)) as Point
    }
    // an unsurveyed road is a strip of its constant width, drawn by roadEdges at the ground it stands on
    const edges = roadEdges(
      r.points,
      r.width,
      0,
      0,
      r.raised || r.drive || trenchWays.has(r.id) ? undefined : height,
    )
    const at = path.s.findIndex((d) => d >= s)
    // s past the end by float error stays on the last segment
    const k = at < 0 ? path.s.length - 1 : Math.max(1, at)
    const f = (s - path.s[k - 1]) / (path.s[k] - path.s[k - 1] || 1)
    const [a0, a1] = edges(k - 1),
      [b0, b1] = edges(k)
    return mix3(mix3(a0, b0, f), mix3(a1, b1, f), (side + 1) / 2)
  })
}

/** Every fill of a portal in the corner of the junction, with its tone: the refuge island and the asphalt between roads. */
export const portalFills = (city: City, height: Height, spec: Spec = dabangWest) =>
  spec.fills.map((fill) => ({ tone: fill.tone, points: fillOutline(city, height, fill.outline) }))

/** Height of the paved surface under (x, z) on the fills of the portal and on the strip of `way`, or undefined where
 * there is none: the lookup the crosswalks of the corners are painted with. */
export function cornerSurface(city: City, height: Height, spec: Spec, way: number) {
  const tris = portalFills(city, height, spec).flatMap(({ points }) =>
    T.ShapeUtils.triangulateShape(
      points.map((p) => new T.Vector2(p[0], p[2])),
      [],
    ).map(([a, b, c]) => [points[a], points[b], points[c]]),
  )
  const r = byId(city, way)
  const path = new Path(r.points)
  return (x: number, z: number): number | undefined => {
    for (const [a, b, c] of tris) {
      const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2])
      const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d,
        v = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d
      if (u >= 0 && v >= 0 && u + v <= 1) return u * a[1] + v * b[1] + (1 - u - v) * c[1]
    }
    const on = path.at(path.project(x, z))
    if (Math.hypot(on[0] - x, on[2] - z) > r.width / 2) return undefined
    const [l, e] = fillOutline(city, height, [
      [x, z, way, -1],
      [x, z, way, 1],
    ])
    const span = (e[0] - l[0]) ** 2 + (e[2] - l[2]) ** 2
    const f = Math.min(1, Math.max(0, ((x - l[0]) * (e[0] - l[0]) + (z - l[2]) * (e[2] - l[2])) / span))
    return lerp(l[1], e[1], f)
  }
}

/** The bars of a crosswalk of the corners as pieces of at most `piece` metres laid on the surface they cross; a piece
 * that leaves the surface is left out. */
export function crosswalkBars(
  city: City,
  height: Height,
  spec: Spec,
  piece = 1.2,
): { bar: number; pieces: { a: Point; b: Point }[] }[] {
  return (spec.crosswalks ?? []).map((cw) => {
    const under = cornerSurface(city, height, spec, cw.way)
    const [f0, f1] = cw.from,
      [t0, t1] = cw.to
    const stack = Math.hypot(f1[0] - f0[0], f1[1] - f0[1])
    // the stack runs between the two ends; the period is measured square to the bars
    const bar = [t0[0] - f0[0], t0[1] - f0[1]],
      run = [f1[0] - f0[0], f1[1] - f0[1]]
    const square = Math.abs(bar[0] * run[1] - bar[1] * run[0]) / (Math.hypot(...bar) * stack)
    const n = Math.floor((stack * square - cw.bar) / cw.period) + 1
    const out: { a: Point; b: Point }[] = []
    for (let k = 0; k < n; k++) {
      const f = (cw.bar / 2 + k * cw.period) / (stack * square)
      const p = [f0[0] + (f1[0] - f0[0]) * f, f0[1] + (f1[1] - f0[1]) * f],
        q = [t0[0] + (t1[0] - t0[0]) * f, t0[1] + (t1[1] - t0[1]) * f]
      const m = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / piece))
      const node = (i: number): Point => {
        const x = p[0] + ((q[0] - p[0]) * i) / m,
          z = p[1] + ((q[1] - p[1]) * i) / m
        return [x, under(x, z) ?? NaN, z]
      }
      for (let i = 0; i < m; i++) {
        const a = node(i),
          b = node(i + 1)
        if (!Number.isNaN(a[1]) && !Number.isNaN(b[1])) out.push({ a, b })
      }
    }
    return { bar: cw.bar, pieces: out }
  })
}

/** The bars of the zebra over the roof. They run along the roads like the two crossings they join, and stand one behind
 * the other from the left kerb of the south road to the left kerb of the north one. */
export function zebraBars(city: City, height: Height, spec: Spec = dabangWest) {
  const { south, north, bar, period } = spec.zebra
  const kerb = (road: number[], stations: number[]) => {
    const f = surveyedWay(city, road[0], height)
    return stations.map((s) => f.at(s, road[1] * f.half(s)))
  }
  let [s0, s1] = kerb(spec.roof.south, south),
    [n0, n1] = kerb(spec.roof.north, north)
  let first = bar / 2
  if (spec.zebra.measured) {
    // The roads carry measured zebras of their own over the roof side of the kerb: the bars continue the south road's
    // pattern at its period and stop at the outer edge of the north road's.
    const lateral = (road: number[], stations: number[]) => {
      const marks = (byId(city, road[0]).marks?.zebra ?? []) as number[][]
      const z = marks.find(
        ([a, b]) => Math.min(...stations) >= a - 1e-6 && Math.max(...stations) <= b + 1e-6,
      )
      if (!z) throw new Error(`portals: way ${road[0]} has no measured zebra over stations ${stations}`)
      const [, , t, u] = z
      const n = Math.max(1, Math.round((u - t + 0.46) / 0.92))
      // distance from the axis towards the roof of the outermost bar centre
      const centre = (road[1] * (t + u)) / 2 + ((n - 1) / 2) * 0.92
      return { centre, n }
    }
    const at = (road: number[], stations: number[], d: number) => {
      const f = surveyedWay(city, road[0], height)
      return stations.map((s) => f.at(s, road[1] * d))
    }
    const S = lateral(spec.roof.south, south),
      N = lateral(spec.roof.north, north)
    ;[s0, s1] = at(spec.roof.south, south, S.centre + period)
    ;[n0, n1] = at(spec.roof.north, north, N.centre + 0.46 / 2)
    first = 0
  }
  const gap = (Math.hypot(n0[0] - s0[0], n0[2] - s0[2]) + Math.hypot(n1[0] - s1[0], n1[2] - s1[2])) / 2
  const count = Math.floor((gap - first - bar / 2) / period) + 1
  return Array.from({ length: count }, (_, k) => {
    const f = (first + k * period) / gap
    return [mix3(s0, n0, f), mix3(s1, n1, f)]
  })
}

/** Asphalt over the tunnel, with the painted islands, the yield triangle and the zebra. */
export function portalRoofs(
  city: City,
  height: Height,
  road: Batch,
  paint: Batch,
  specs: Spec[] = all,
) {
  for (const spec of specs) portalRoof(city, height, road, paint, spec)
}

function portalRoof(city: City, height: Height, road: Batch, paint: Batch, spec: Spec) {
  const roof = roofSurface(city, height, spec)
  road.grid(roof.nu, 1, 0x747877, (u, v) => {
    const row = roof.rows[Math.round(u * roof.nu)]
    return [v ? row.s : row.n, 1]
  })
  /** A straight paint line laid on the roof in short pieces; off the roof it runs straight from a to b. */
  const drape = (a: Point, b: Point, w: number, color: number, piece: number, lift: number) => {
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / piece))
    const at = (k: number): Point => {
      const [x, , z] = mix3(a, b, k / n)
      const y = roof.roofAt(x, z)
      if (y === undefined)
        throw new Error(`portals: a paint line leaves the roof at (${x.toFixed(2)}, ${z.toFixed(2)})`)
      return [x, y + lift, z]
    }
    for (let i = 0; i < n; i++) paint.line(at(i), at(i + 1), w, 0, color)
  }
  const outline = (pts: number[][], color: number) => {
    const on = ([x, z]: number[]): Point => [x, 0, z]
    for (let i = 1; i < pts.length; i++) drape(on(pts[i - 1]), on(pts[i]), 0.15, color, 0.6, 0.045)
  }
  for (const line of spec.islands) outline(line, yellow)
  outline(spec.yield, white)
  // The zebra continues the two crossings of the approach roads across the roof.
  for (const [a, b] of zebraBars(city, height, spec)) drape(a, b, spec.zebra.bar, white, 1.5, 0.037)
  for (const { bar, pieces } of crosswalkBars(city, height, spec))
    for (const { a, b } of pieces)
      paint.line([a[0], a[1] + 0.045, a[2]], [b[0], b[1] + 0.045, b[2]], bar, 0, white)
  // asphalt that fills the gaps between the approach roads
  for (const { tone, points } of portalFills(city, height, spec)) {
    if (tone !== 'asphalt') continue
    const shape = points.map((p) => new T.Vector2(p[0], p[2]))
    for (const [i, j, k] of T.ShapeUtils.triangulateShape(shape, []))
      road.tri(points[i], points[k], points[j], 0x747877)
  }
}

/** The portal face of a tunnel mouth: where it stands, what is under and over it, in the frame (t along the face to the
 * north from its south end, e from the face into the tunnel, y up). Everything is data from `underpass-portals.json` and
 * the finished roads. */
export function portalFrame(city: City, height: Height, spec: Full = dabangWest) {
  const [sx, sz] = spec.face.south,
    [nx, nz] = spec.face.north
  const len = Math.hypot(nx - sx, nz - sz)
  const u = [(nx - sx) / len, (nz - sz) / len]
  // into the tunnel: the normal of the face away from the approach roads (the side their far ends lie on); the floor:
  // the lower of their ends at the face (as `mouths` in pipeline/portals.py)
  const n = [-u[1], u[0]]
  const side = (p: Point) => (p[0] - sx) * n[0] + (p[2] - sz) * n[1]
  const ends = (id: number) => {
    const pts = byId(city, id).points
    const [a, b] = [pts[0], pts[pts.length - 1]]
    return Math.abs(side(a)) > Math.abs(side(b))
      ? { far: side(a), floor: b[1] }
      : { far: side(b), floor: a[1] }
  }
  const S = ends(spec.ways.south),
    N = ends(spec.ways.north)
  const e = S.far + N.far > 0 ? [-n[0], -n[1]] : n
  const floor = Math.min(S.floor, N.floor)
  const roof = roofSurface(city, height, spec)
  const roofY = (t: number) => {
    const a = roof.rows[0]
    return a.s[1] + ((a.n[1] - a.s[1]) * t) / len
  }
  const pt = (t: number, d: number, y: number): Point => [
    sx + u[0] * t + e[0] * d,
    y,
    sz + u[1] * t + e[1] * d,
  ]
  /** t and e of a point of the plan. */
  const tOf = (x: number, z: number) => ({
    t: (x - sx) * u[0] + (z - sz) * u[1],
    e: (x - sx) * e[0] + (z - sz) * e[1],
  })
  const pier = tOf(spec.face.pier[0], spec.face.pier[1]).t
  return { len, u, e, floor, roof, roofY, pt, tOf, pier }
}

/** The mesh of the rim floor (the north asphalt, the south concrete cover): flat vertex colours, no paver tiles, no
 * shadow cast (the floor would stripe itself). Named so that the detail stage and the night lamps treat it as a street batch. */
export function addPortalFloor(parent: T.Object3D, floor: Batch) {
  return floor.add(parent, surface(), 'portal-floor', false)
}

/** Furniture of the portal that stands on the street kit's batches: the refuge in the corner of the junction, and the
 * portal of the tunnel (header, piers, dark interior, name, height sign, rail). */
export function portalStructures(
  city: City,
  height: Height,
  kit: { poles: Batch; lights: Batch; mark: Batch; curb: Batch; floor: Batch },
  signs: T.Object3D,
  obs: Obstacles,
  specs: Spec[] = all,
) {
  for (const spec of specs) {
    for (const { tone, points: pts } of portalFills(city, height, spec)) {
      if (tone !== 'refuge') continue
      const shape = pts.map((p) => new T.Vector2(p[0], p[2]))
      // the triangulation turns every outline one way, which faces down once the plan's second axis is z (as in reeds.ts)
      for (const [a, b, c] of T.ShapeUtils.triangulateShape(shape, []))
        kit.curb.tri(pts[a], pts[c], pts[b], refugeTone)
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i],
          b = pts[(i + 1) % pts.length]
        kit.mark.line([a[0], a[1] + 0.03, a[2]], [b[0], b[1] + 0.03, b[2]], 0.15, 0, yellow)
      }
    }
    if (spec.face) portal(city, height, kit, signs, obs, spec as Full)
    if (spec.face && spec.head) portalHead(city, height, kit.poles, obs, spec as Full & { head: Head })
    if (spec.face && spec.trench && spec.border)
      portalTrench(
        city,
        height,
        kit.poles,
        kit.floor,
        obs,
        spec as Full & { trench: Trench; border: Border },
        spec.parapet ?? 0.95,
      )
  }
}

function portal(
  city: City,
  height: Height,
  { poles, lights }: { poles: Batch; lights: Batch },
  signs: T.Object3D,
  obs: Obstacles,
  spec: Full,
) {
  const F = portalFrame(city, height, spec)
  const { len, floor, pt, pier, tOf, roof } = F
  const top = floor + spec.clearance
  const angleU = Math.atan2(F.u[1], F.u[0]),
    angleE = Math.atan2(F.e[1], F.e[0])
  const roofTop = (t: number) => F.roofY(t) + spec.aboveRoof
  // the walls of the trench stand 0.32 m beyond the kerb and its back 0.78 m: the face ends on the wall backs
  const wallS = 0.46 - 0.03,
    wallN = len - 0.46 + 0.03
  // header: light grey concrete from the clearance up to the top rail, 1.2 m deep, 0.6 m into each wall but never past
  // the kerbs of the roof (the left kerbs of the two roads), where the carriageways begin
  const kerbT = (p: Point) => tOf(p[0], p[2]).t
  const t0 = Math.max(-0.6, kerbT(roof.rows[0].s)),
    t1 = Math.min(len + 0.6, kerbT(roof.rows[0].n)),
    top0 = roofTop(t0),
    top1 = roofTop(t1)
  const hy = (top + Math.max(top0, top1)) / 2,
    hh = Math.max(top0, top1) - top
  const c = pt((t0 + t1) / 2, 0.6, hy)
  poles.box(c[0], c[1], c[2], t1 - t0, hh, 1.2, 0xbebeb9, angleU)
  // the piers: cream tile with a black and amber band at the foot, on the median at the face and then every 4 m
  const band = spec.face.pierWidth / 4
  for (const d of [0.5, ...spec.piers]) {
    const p = pt(pier, d, (floor + 0.15 + top) / 2)
    poles.box(p[0], p[1], p[2], spec.face.pierWidth, top - floor - 0.15, 1.0, 0xe3d9c5, angleU)
    for (let k = 0; k < 4; k++) {
      const q = pt(pier + band * (k - 1.5), d, floor + 0.3)
      poles.box(q[0], q[1], q[2], band, 0.3, 1.02, k % 2 ? 0x1d1f1f : 0xe8b432, angleU)
    }
  }
  // the dark inside, from wall to wall: floor, side walls with navy panels and pipes, soffit, back
  const depth = spec.depth
  const quad = (
    a: [number, number, number],
    b: [number, number, number],
    c2: [number, number, number],
    d: [number, number, number],
    color: number,
  ) => poles.quad(pt(...a), pt(...b), pt(...c2), pt(...d), color, 0.9, 0.9)
  quad(
    [wallS, 0, floor - 0.005],
    [wallN, 0, floor - 0.005],
    [wallN, depth, floor - 0.005],
    [wallS, depth, floor - 0.005],
    0x2b2f30,
  )
  quad([wallS, 1.2, top], [wallN, 1.2, top], [wallN, depth, top], [wallS, depth, top], 0x45494a)
  quad([wallS, depth, floor], [wallN, depth, floor], [wallN, depth, top], [wallS, depth, top], 0x0b0e0f)
  for (const t of [wallS, wallN]) {
    const inward = t === wallS ? 1 : -1
    quad([t, 0, floor], [t, depth, floor], [t, depth, top], [t, 0, top], 0x9a9378)
    for (let d = 1.5; d < 9; d += 1.5)
      quad(
        [t + 0.01 * inward, d, floor + 0.8],
        [t + 0.01 * inward, d + 0.4, floor + 0.8],
        [t + 0.01 * inward, d + 0.4, floor + 3.8],
        [t + 0.01 * inward, d, floor + 3.8],
        0x1c2638,
      )
    for (const row of [1.2, 2.4, 3.6]) {
      const a = pt(t + 0.08 * inward, 0, floor + row),
        b = pt(t + 0.08 * inward, 9, floor + row)
      poles.beam(a, b, 0.09, 0xe8b432, 0.09)
    }
    // LED strip along the wall top
    const l = pt(t + 0.04 * inward, (0.5 + depth) / 2, floor + 4.0)
    lights.box(l[0], l[1], l[2], depth - 0.5, 0.06, 0.1, 0xf3f5ef, angleE)
  }
  // the apron: the road ends a little short of the face, so a strip of road-grey closes the gap between the walls
  if (spec.apron)
    poles.quad(
      pt(wallS, -spec.apron, floor - 0.05),
      pt(wallN, -spec.apron, floor - 0.05),
      pt(wallN, 0, floor - 0.05),
      pt(wallS, 0, floor - 0.05),
      0x747877,
    )
  // the pipe rail along the top of the header (on a stone parapet where the data has one), joined to the rails of the
  // trench walls
  const railY = top + hh
  const a = pt(t0, 0.15, railY),
    d = pt(t1, 0.15, railY)
  if (spec.parapet) {
    const m = pt((t0 + t1) / 2, 0.15, railY + spec.parapet / 2)
    poles.box(m[0], m[1], m[2], t1 - t0, spec.parapet, 0.25, 0xc9c4b8, angleU)
    a[1] += spec.parapet
    d[1] += spec.parapet
  }
  railing(poles, a, d, 1.1, 2.0)
  obs.add('barrier', a, d, 0.5, 0, 0.9)
  // the name (over the north opening in the west portal, in the middle in the east one), a round logo beside it and the
  // height sign: the signs of `name.logo` and `sign.south` in the data say which side, negative being north
  const yc = (top + Math.min(top0, top1)) / 2 + 0.15
  const nameAt = pier + spec.name.north
  const angle = -Math.atan2(-F.e[0], -F.e[1])
  const at = (t: number, off: number) => pt(t, -off, yc)
  label(
    signs,
    at(nameAt, 0.02),
    spec.name.length,
    spec.name.height,
    angle,
    spec.name.text,
    '',
    '',
    '#1d356b',
    0.05,
  )
  const disc = (t: number, off: number, r: number, color: number) => {
    const rim = (m: number) => {
      const a = (m * 2 * Math.PI) / 16
      return pt(t + r * Math.cos(a), -off, yc + r * Math.sin(a))
    }
    for (let k = 0; k < 16; k++) poles.tri(at(t, off), rim(k), rim(k + 1), color)
  }
  disc(nameAt + (spec.name.logo ?? 1) * (spec.name.length / 2 + 0.5), 0.03, 0.35, 0x2e8b88)
  const signAt = pier - spec.sign.south
  disc(signAt, 0.02, spec.sign.diameter / 2, 0xd0262d)
  disc(signAt, 0.025, spec.sign.diameter / 2 - 0.09, 0xf6f6f2)
  label(signs, at(signAt, 0.035), 0.5, 0.26, angle, spec.sign.text, '', '', '#111111', 0.05)
}

/** The furniture on the head of the portal: the brown lattice screen with its door, the hedge planter with its conifers,
 * the camera poles, the yield sign, the bollards and the cover block, all standing on the roof behind the face. */
function portalHead(
  city: City,
  height: Height,
  poles: Batch,
  obs: Obstacles,
  spec: Full & { head: Head },
) {
  const F = portalFrame(city, height, spec)
  const h = spec.head
  const angleU = Math.atan2(F.u[1], F.u[0])
  const onRoof = (t: number, d: number, up = 0): Point => {
    const p = F.pt(t, d, 0)
    p[1] = (F.roof.roofAt(p[0], p[2]) ?? F.roofY(t)) + up
    return p
  }
  // lattice screen: a frame, vertical slats every 0.3 m and diagonal laths, brown; the door is a solid panel
  const brown = 0x5e4330
  const [s0, s1] = h.screen.t,
    sh = h.screen.height
  const door = s1 - h.screen.door
  for (const [a, b, hh] of [
    [s0, door, sh],
    [door, s1, 2.3],
  ] as const) {
    const m = onRoof((a + b) / 2, h.screen.d, hh / 2)
    if (hh === sh) {
      poles.box(m[0], m[1], m[2], b - a, 0.08, 0.1, brown, angleU)
      poles.box(m[0], m[1] - sh / 2 + 0.04, m[2], b - a, 0.08, 0.1, brown, angleU)
      poles.box(m[0], m[1] + sh / 2 - 0.04, m[2], b - a, 0.08, 0.1, brown, angleU)
      const n = Math.round((b - a) / 0.3)
      for (let i = 0; i <= n; i++) {
        const q = onRoof(a + ((b - a) * i) / n, h.screen.d, sh / 2)
        poles.box(q[0], q[1], q[2], 0.04, sh, 0.06, 0x6d4f39, angleU)
      }
      for (const k of [0.33, 0.66])
        poles.box(m[0], m[1] - sh / 2 + sh * k, m[2], b - a, 0.05, 0.08, 0x6d4f39, angleU)
    } else {
      poles.box(m[0], m[1], m[2], b - a, hh, 0.12, 0x4b3526, angleU)
    }
  }
  const e0 = onRoof(s0, h.screen.d),
    e1 = onRoof(s1, h.screen.d)
  obs.add('barrier', e0, e1, 0.3, 0, sh)
  // planter: stone kerb, soil, a low hedge and conifers along its middle
  const ring = h.planter.outline.map(([x, z]): Point => [
    x,
    (F.roof.roofAt(x, z) ?? F.roofY(0)) + 0.02,
    z,
  ])
  const shape = ring.map((p) => new T.Vector2(p[0], p[2]))
  for (const [i, j, k] of T.ShapeUtils.triangulateShape(shape, []))
    poles.tri(
      [ring[i][0], ring[i][1] + 0.32, ring[i][2]],
      [ring[k][0], ring[k][1] + 0.32, ring[k][2]],
      [ring[j][0], ring[j][1] + 0.32, ring[j][2]],
      0x5b4e3a,
    )
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i],
      b = ring[(i + 1) % ring.length]
    poles.beam([a[0], a[1] + 0.15, a[2]], [b[0], b[1] + 0.15, b[2]], 0.3, 0xc2b68f, 0.3, true)
  }
  // the middle line runs from the mid of the first edge to the mid of the opposite one
  const half = Math.floor(ring.length / 2)
  const mid = (a: Point, b: Point): Point => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]
  const m0 = mid(ring[0], ring[ring.length - 1]),
    m1 = mid(ring[half], ring[half + 1])
  poles.beam([m0[0], m0[1] + 0.5, m0[2]], [m1[0], m1[1] + 0.5, m1[2]], 0.9, 0x4f6b3a, 0.5)
  for (let i = 0; i < h.planter.conifers; i++) {
    const f = (i + 0.5) / h.planter.conifers
    poles.cylinder(
      m0[0] + (m1[0] - m0[0]) * f,
      m0[1] + 0.3,
      m0[2] + (m1[2] - m0[2]) * f,
      0.5,
      2.0,
      0x35553a,
      8,
      0.06,
    )
  }
  // camera poles with a dome or a box, the yield sign with its pole, the bollards and the cover block
  for (const [t, d, hh] of h.cctv) {
    const p = onRoof(t, d)
    poles.cylinder(p[0], p[1], p[2], 0.08, hh, 0x9aa2a4, 6)
    poles.box(p[0], p[1] + hh, p[2], 0.3, 0.25, 0.3, 0xe9ecec, angleU)
    obs.add('pole', p, [p[0], p[1], p[2] + 0.01], 0.16, 0, hh)
  }
  const y = onRoof(h.yield.at[0], h.yield.at[1])
  poles.cylinder(y[0], y[1], y[2], 0.04, h.yield.height, 0x9aa2a4, 6)
  const face = F.e
  const side = [-face[1], face[0]]
  const top = h.yield.height - 0.4,
    w = 0.45
  const corner = (k: number, up: number): Point => [
    y[0] + face[0] * 0.06 + side[0] * k,
    y[1] + top + up,
    y[2] + face[1] * 0.06 + side[1] * k,
  ]
  poles.tri(corner(-w, 0.7), corner(w, 0.7), corner(0, 0), 0xd0262d)
  poles.tri(corner(-w * 0.62, 0.6), corner(w * 0.62, 0.6), corner(0, 0.12), 0xf6f6f2)
  for (const [t, d] of h.bollards) {
    const p = onRoof(t, d)
    for (let k = 0; k < 4; k++)
      poles.cylinder(p[0], p[1] + 0.22 * k, p[2], 0.05, 0.22, k % 2 ? 0xf3f3ef : 0xc9302c, 6)
    obs.add('pole', p, [p[0], p[1], p[2] + 0.01], 0.12, 0, 0.9)
  }
  const b = onRoof(h.block[0], h.block[1], 0.22)
  poles.box(b[0], b[1], b[2], 1.4, 0.45, 0.6, 0xa9a9a2, angleU)
}
