import * as T from 'three'
import portals from '../../data/overrides/underpass-portals.json'
import { Path } from '../sim/path'
import type { City, Height, Point } from '../model'
import { lerp, type Batch } from './batch'
import type { Obstacles } from './collision'
import { label } from './signs'
import { railing } from './architecturalKit'
import { mix3, roadEdges } from './roadSurface'
import { roadFrame, surveyed } from './surveyedRoad'

const yellow = 0xe9b63c,
  white = 0xf6f3e6,
  refugeTone = 0x8d978a

type Spec = (typeof portals.portals)['dabang-west']
export const dabangWest: Spec = portals.portals['dabang-west']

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
    const edges = roadEdges(r.points, r.width, 0, 0, r.raised || r.drive ? undefined : height)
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

/** The bars of the zebra over the roof. They run along the roads like the two crossings they join, and stand one behind
 * the other from the left kerb of the south road to the left kerb of the north one. */
export function zebraBars(city: City, height: Height, spec: Spec = dabangWest) {
  const { south, north, bar, period } = spec.zebra
  const kerb = (road: number[], stations: number[]) => {
    const f = surveyedWay(city, road[0], height)
    return stations.map((s) => f.at(s, road[1] * f.half(s)))
  }
  const [s0, s1] = kerb(spec.roof.south, south),
    [n0, n1] = kerb(spec.roof.north, north)
  const gap = (Math.hypot(n0[0] - s0[0], n0[2] - s0[2]) + Math.hypot(n1[0] - s1[0], n1[2] - s1[2])) / 2
  const count = Math.floor((gap - bar) / period) + 1
  return Array.from({ length: count }, (_, k) => {
    const f = (bar / 2 + k * period) / gap
    return [mix3(s0, n0, f), mix3(s1, n1, f)]
  })
}

/** Asphalt over the tunnel, with the painted islands, the yield triangle and the zebra. */
export function portalRoofs(
  city: City,
  height: Height,
  road: Batch,
  paint: Batch,
  specs: Spec[] = Object.values(portals.portals),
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
export function portalFrame(city: City, height: Height, spec: Spec = dabangWest) {
  const [sx, sz] = spec.face.south,
    [nx, nz] = spec.face.north
  const len = Math.hypot(nx - sx, nz - sz)
  const u = [(nx - sx) / len, (nz - sz) / len]
  // into the tunnel: the east normal of the face
  const e = [-u[1], u[0]]
  const south = byId(city, spec.ways.south),
    north = byId(city, spec.ways.north)
  const floor = Math.min(south.points[south.points.length - 1][1], north.points[0][1])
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

/** Furniture of the portal that stands on the street kit's batches: the refuge in the corner of the junction, and the
 * portal of the tunnel (header, piers, dark interior, name, height sign, rail). */
export function portalStructures(
  city: City,
  height: Height,
  kit: { poles: Batch; lights: Batch; mark: Batch; curb: Batch },
  signs: T.Object3D,
  obs: Obstacles,
  specs: Spec[] = Object.values(portals.portals),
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
    portal(city, height, kit, signs, obs, spec)
  }
}

function portal(
  city: City,
  height: Height,
  { poles, lights }: { poles: Batch; lights: Batch },
  signs: T.Object3D,
  obs: Obstacles,
  spec: Spec,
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
  // the pipe rail along the top of the header, joined to the rails of the trench walls
  const railY = top + hh
  const a = pt(t0, 0.15, railY),
    d = pt(t1, 0.15, railY)
  railing(poles, a, d, 1.1, 2.0)
  obs.add('barrier', a, d, 0.5, 0, 0.9)
  // the name over the north opening, a round logo beyond it, and the height sign over the south one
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
  disc(nameAt + spec.name.length / 2 + 0.5, 0.03, 0.35, 0x2e8b88)
  const signAt = pier - spec.sign.south
  disc(signAt, 0.02, spec.sign.diameter / 2, 0xd0262d)
  disc(signAt, 0.025, spec.sign.diameter / 2 - 0.09, 0xf6f6f2)
  label(signs, at(signAt, 0.035), 0.5, 0.26, angle, spec.sign.text, '', '', '#111111', 0.05)
}
