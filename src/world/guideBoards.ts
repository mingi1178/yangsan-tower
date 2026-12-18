import { Vector3 } from 'three'
import type * as T from 'three'
import type { City, Height, Point, Street } from '../model'
import { Path } from '../sim/path'
import type { Lane, Traffic } from '../sim/traffic'
import type { Batch } from './batch'
import { axis } from './boulevard'
import type { Obstacles } from './collision'
import { BOARDS, type Board, type Cell, type Face, WHITE } from './guideBoardData'
import { OUTER_SCREEN, outerScreened, outerScreenLine } from './screens'
import { sapEdge, sapMain, sapPad } from './sapRoad'
import { signAtlas } from './signAtlas'
import { type RoadFrame, roadFrame, surveyed } from './surveyedRoad'
import { isWalk, mix3, move, signedYaw } from './transport'

const STEEL = 0x9aa3a6,
  BACK = 0xb9bfbb,
  RUST = 0x8a5a3c,
  DARK = 0x2b3134,
  BRACKET = 0xa9aaa3
/** Metres of a face per texture pixel row: 128 px per metre. */
const PX = 128
/** The least height of any member over any carriageway sample (m). */
const CLEAR = 5.0
/** Slack on the 5 m rule: the reference height and the check measure different points of a sloping deck. */
const CLEAR_TOL = 0.01
/** How far the road paint stands over the deck at most (m): ribbons 0.04 and the 0.008 raise of the zebra and arrow tris. */
const PAINT = 0.05

type Way = {
  r: Street
  path: Path
  end: number
  f?: RoadFrame
  /** Half the width between the kerbs. */
  edge(s: number, side: number): number
  /** Offset of the outer edge of what the road carries. */
  reach(s: number, side: number): number
  /** Offset of the outermost solid (deck rim) that a foot must stay clear of. */
  solid(s: number, side: number): number
  y(s: number, t: number): number
}

/** One carriageway as the scene draws it. */
function wayOf(r: Street, height: Height): Way {
  const path = new Path(r.points)
  if (surveyed(r)) {
    const f = roadFrame(r, r.raised ? undefined : height)
    const reach = (s: number, side: number) =>
      Math.abs(f.rim(s, side)) + (f.kind(s, side) === 'open' ? 0.9 : 0)
    return {
      r,
      path,
      end: path.length,
      f,
      edge: (s) => f.half(s),
      reach,
      solid: (s, side) => (f.kind(s, side) === 'deck' ? Math.abs(f.rim(s, side)) : f.half(s)),
      y: (s, t) => f.at(s, t, 0)[1],
    }
  }
  if (r.id === sapMain) {
    // paintSap draws at offset 0 of the axis
    const ax = axis(r)
    return {
      r,
      path,
      end: path.length,
      edge: sapEdge,
      reach: sapEdge,
      solid: sapEdge,
      y: (s, t) => ax.at(s, t, 0)[1],
    }
  }
  const half = (s: number) => {
    let along = 0
    for (let i = 1; i < r.points.length; i++) {
      const step = path.s[i] - path.s[i - 1]
      if (along + step >= s) return (r.widths?.[i] ?? r.width) / 2
      along += step
    }
    return r.width / 2
  }
  return { r, path, end: path.length, edge: half, reach: half, solid: half, y: (s) => path.at(s)[1] }
}

/** Where a point lies on a way: the station, and the offset to the right of its direction. */
function locate(w: Way, x: number, z: number) {
  const s = w.path.project(x, z)
  if (s < 0.01 || s > w.end - 0.01) return undefined
  const [tx, , tz] = w.path.tangent(s, 0.6)
  const a = w.path.at(s)
  return { s, t: (z - a[2]) * tx - (x - a[0]) * tz }
}
/** The deck surface under a point, or undefined when it is not over the carriageway. */
function deck(w: Way, x: number, z: number) {
  const l = locate(w, x, z)
  if (!l || Math.abs(l.t) > w.edge(l.s, Math.sign(l.t))) return undefined
  return w.y(l.s, l.t)
}

type Prim =
  | { t: 'cyl'; p: Point; r: number; h: number; r2: number; color: number }
  | { t: 'beam'; a: Point; b: Point; w: number; h: number; color: number }
  | { t: 'box'; p: Point; w: number; h: number; d: number; color: number; ang: number }
type Hull =
  | { t: 'add'; kind: 'guide' | 'sign'; a: Point; b: Point; width: number; bottom: number; top: number }
  | { t: 'disc'; p: Point; r: number; bottom: number; top: number }
type Sweep = { part: string; a: Point; b: Point; r: number }
type FaceDraw = { name: string; face: Face; a: Point; q: Point; r: Point; s: Point }

export type Placement = {
  key: string
  ref: number
  ang: number
  /** Least height of any member over a carriageway sample (m). */
  clearance: number
  /** Least distance of a foot from the nearest road at its level (m). Infinity when nothing stands on the ground. */
  offRoad: number
  /** bl, tl, tr, br of all faces. */
  faces: { name: string; a: Point; q: Point; r: Point; s: Point }[]
  /** The lowest line of pipes, arms and bottom chords. */
  overhead: { a: Point; b: Point }[]
  feet: { at: Point; r: number }[]
  /** Everything guideBoards() draws; there are no meshes here. */
  draw: { prims: Prim[]; hulls: Hull[]; sweeps: Sweep[]; faces: FaceDraw[] }
}

/** Whether a segment touches the square of half-width h around (x, z): clipped to each slab in turn. */
export function crossesBox(a: Point, b: Point, x: number, z: number, h: number) {
  let t0 = 0,
    t1 = 1
  for (const [p, q, c] of [
    [a[0], b[0], x],
    [a[2], b[2], z],
  ]) {
    const d = q - p
    if (Math.abs(d) < 1e-9) {
      if (Math.abs(p - c) > h) return false
      continue
    }
    const u = (c - h - p) / d,
      v = (c + h - p) / d
    t0 = Math.max(t0, Math.min(u, v))
    t1 = Math.min(t1, Math.max(u, v))
    if (t0 > t1) return false
  }
  return true
}

/** Every road within 40 m of a point that carries traffic. */
function nearWays(city: City, height: Height, [x, z]: [number, number]) {
  const found: Way[] = []
  for (const r of city.roads) {
    if (isWalk(r) || r.tunnel) continue
    if (!r.points.some((_, i) => i && crossesBox(r.points[i - 1], r.points[i], x, z, 60))) continue
    const path = new Path(r.points)
    const [px, , pz] = path.at(path.project(x, z))
    if (Math.hypot(px - x, pz - z) < 40) found.push(wayOf(r, height))
  }
  return found
}

/** A board that could not be placed: the scene gave it no lane, no road or no room. */
export interface Skipped {
  key: string
  reason: string
}

/**
 * Places every board it can. One that cannot be placed is left out and named in `skipped`, so that a changed scene
 * file costs one board and not the whole city; the tests demand an empty list.
 */
export function placeBoards(
  city: City,
  lanes: Map<string, Lane>,
  height: Height,
): { placed: Placement[]; skipped: Skipped[] } {
  const byId = (id: number) => {
    const r = city.roads.find((q) => q.id === id)
    if (!r) throw new Error(`guide boards: no road ${id}`)
    return r
  }
  const placed: Placement[] = []
  const skipped: Skipped[] = []
  // A start without the mobility file has no lanes at all: there is nothing to hang the boards on, and the city still loads.
  if (!lanes.size) return { placed, skipped }
  for (const b of BOARDS) {
    try {
      const lane = lanes.get(b.lane)
      if (!lane) throw new Error(`${b.key}: no lane ${b.lane}`)
      if (!lane.source.sourceWayIds.includes(b.way))
        throw new Error(`${b.key}: lane ${b.lane} does not run on way ${b.way}`)
      placed.push(place(b, lane, byId, city, height))
    } catch (e) {
      skipped.push({ key: b.key, reason: e instanceof Error ? e.message : String(e) })
    }
  }
  return { placed, skipped }
}

function place(
  b: Board,
  lane: Lane,
  byId: (id: number) => Street,
  city: City,
  height: Height,
): Placement {
  const [bx, bz] = b.at
  const near = nearWays(city, height, b.at)
  const cache = new Map<number, Way>()
  const way = (id: number) => {
    let w = cache.get(id)
    if (!w) cache.set(id, (w = near.find((n) => n.r.id === id) ?? wayOf(byId(id), height)))
    return w
  }
  const own = way(b.way)
  const sL = lane.project(bx, bz)
  const [tx, , tz] = lane.tangent(sL, 4)
  const laneAng = Math.atan2(tz, tx)
  const where = locate(own, bx, bz)
  if (!where) throw new Error(`${b.key}: (${bx}, ${bz}) is not on way ${b.way}`)
  if (b.structure.kind !== 'gantry' && Math.sign(where.t) !== b.side)
    throw new Error(
      `${b.key}: the real point lies on the wrong side of way ${b.way} (offset ${where.t.toFixed(2)} m)`,
    )

  const prims: Prim[] = []
  const hulls: Hull[] = []
  const sweeps: Sweep[] = []
  const drawn: FaceDraw[] = []
  const overhead: { a: Point; b: Point }[] = []
  const feet: { at: Point; r: number }[] = []
  const lows: { part: string; line: [Point, Point]; y: number }[] = []
  let ang = laneAng
  let ref = -Infinity
  let root: Point = [bx, 0, bz]
  const st = b.structure

  /** The highest paint over the deck of the given ways under a footprint: k from k0 to k1 across, u of the face and beside it. */
  const under = (ways: Way[], k0: number, k1: number, f: (u: number, k: number) => Point) => {
    let top = -Infinity
    for (const u of [-0.6, 0, 0.6])
      for (let k = k0; k <= k1 + 1e-9; k += 0.25)
        for (const w of ways) {
          const [x, , z] = f(u, k)
          const y = deck(w, x, z)
          if (y !== undefined) top = Math.max(top, y)
        }
    if (top === -Infinity) throw new Error(`${b.key}: no carriageway lies under the board`)
    return top + PAINT
  }
  const sizes = [...b.panels, ...b.plates]
  const lo = (shift: number) => Math.min(...sizes.map((f) => -(f.reach + shift + f.w))) - 1
  const hi = (shift: number) => Math.max(...sizes.map((f) => -(f.reach + shift))) + 1

  // heights above ref
  let at = (u: number, h: number, k: number): Point => move([root[0], ref, root[2]], ang, u, h, k)
  // reach axis: sign of k for a face, and u of faces and boxes
  let faceU = -0.244,
    boxU = -0.18,
    boxT = 0.12
  let shift = 0
  let kA = 0

  if (st.kind === 'mast') {
    const footS = where.s
    const footY =
      b.key === 'sapa'
        ? sapPad(own.r, height).deck(footS, where.t, 0)[1]
        : Math.min(own.y(footS, where.t) + 0.11, height(bx, bz) + 0.07)
    ref = under([own], lo(0), hi(0), (u, k) => move([bx, 0, bz], ang, u, 0, k))
    root = [bx, footY, bz]
    const r0 = st.radius[0],
      r1 = st.radius[1]
    const gap = Math.abs(where.t) - own.edge(footS, b.side) - Math.max(r0, r1)
    if (gap < 0.3)
      throw new Error(
        `${b.key}: the mast stands ${gap.toFixed(2)} m from its kerb (0.3 m needed beyond its radius)`,
      )
    const A = (u: number, h: number, k: number) => move([bx, ref, bz], ang, u, h, k)
    at = A
    const base = footY - 0.4
    const total = ref + st.top - base
    const radiusAt = (y: number) => r0 + ((r1 - r0) * (y - base)) / total
    prims.push({ t: 'cyl', p: [bx, base, bz], r: r0, h: total, r2: r1, color: STEEL })
    prims.push({
      t: 'cyl',
      p: [bx, ref + st.top, bz],
      r: r1 + 0.02,
      h: 0.05,
      r2: r1 + 0.02,
      color: STEEL,
    })
    for (const band of st.bands ?? []) {
      const y0 = footY + band.y[0]
      prims.push({
        t: 'cyl',
        p: [bx, y0, bz],
        r: radiusAt(y0) + 0.006,
        h: band.y[1] - band.y[0],
        r2: radiusAt(y0 + band.y[1] - band.y[0]) + 0.006,
        color: parseInt(band.color.slice(1), 16),
      })
    }
    feet.push({ at: [bx, footY, bz], r: Math.max(r0, r1) })
    hulls.push({ t: 'disc', p: [bx, footY, bz], r: r0 + 0.03, bottom: -0.4, top: ref + st.top - footY })
    sweeps.push({
      part: 'mast',
      a: [bx, footY + 0.3, bz],
      b: [bx, ref + st.top, bz],
      r: Math.max(r0, r1),
    })
    for (const y of st.collars ?? []) {
      const ry = radiusAt(ref + y)
      prims.push({
        t: 'cyl',
        p: [bx, ref + y - 0.06, bz],
        r: ry + 0.03,
        h: 0.12,
        r2: ry + 0.03,
        color: STEEL,
      })
      const first = b.panels[0]
      prims.push({
        t: 'beam',
        a: A(-0.06, y, -ry),
        b: A(-0.06, y, -(first.reach + 0.3)),
        w: 0.08,
        h: 0.08,
        color: STEEL,
      })
      prims.push({
        t: 'box',
        p: A(-0.06, y, -(ry + 0.12)),
        w: 0.14,
        h: 0.14,
        d: 0.14,
        color: DARK,
        ang,
      })
    }
    for (const a of st.arms ?? []) {
      prims.push({
        t: 'beam',
        a: A(-0.06, a.y, 0),
        b: A(-0.06, a.y, -a.to),
        w: 0.12,
        h: 0.12,
        color: STEEL,
      })
      prims.push({ t: 'box', p: A(-0.06, a.y, -0.85), w: 0.14, h: 0.14, d: 0.14, color: RUST, ang })
    }
    const pipes = st.pipes
    if (pipes) {
      const face = b.panels[0]
      for (const y of pipes.y) {
        prims.push({
          t: 'beam',
          a: A(0, y, -pipes.from),
          b: A(0, y, -pipes.to),
          w: 2 * pipes.r,
          h: 2 * pipes.r,
          color: STEEL,
        })
        prims.push({ t: 'box', p: A(0, y, 0), w: 0.26, h: 0.26, d: 0.26, color: STEEL, ang })
        overhead.push({ a: A(0, y - pipes.r, -pipes.from), b: A(0, y - pipes.r, -pipes.to) })
        sweeps.push({ part: `pipe ${y}`, a: A(0, y, -pipes.from), b: A(0, y, -pipes.to), r: 0.12 })
        // only the parts that stand clear of the panel are solid on their own
        for (const [k0, k1] of [
          [0, face.reach],
          [face.reach + face.w, pipes.to],
        ])
          if (k1 - k0 > 0.05)
            hulls.push({
              t: 'add',
              kind: 'guide',
              a: A(0, 0, -k0),
              b: A(0, 0, -k1),
              width: 2 * pipes.r + 0.04,
              bottom: y - pipes.r - 0.02,
              top: y + pipes.r + 0.02,
            })
      }
    }
    for (const a of st.arms ?? [])
      overhead.push({ a: A(-0.06, a.y - 0.06, 0), b: A(-0.06, a.y - 0.06, -a.to) })
  } else if (st.kind === 'wall') {
    const r = byId(b.way)
    const w = own
    const j = w.f!.segment(where.s)
    if (!outerScreened(r, j))
      throw new Error(`${b.key}: segment ${j} of way ${b.way} has no outer screen`)
    const [P, Q] = outerScreenLine(r, j)
    const dx = Q[0] - P[0],
      dz = Q[2] - P[2]
    const f = Math.max(0, Math.min(1, ((bx - P[0]) * dx + (bz - P[2]) * dz) / (dx * dx + dz * dz)))
    root = mix3(P, Q, f)
    ang = signedYaw(r.points[j], r.points[j + 1])
    if (Math.cos(ang - laneAng) < 0.95)
      throw new Error(`${b.key}: the screen does not run along the lane`)
    ref = under([own], lo(0), hi(0), (u, k) => move([root[0], 0, root[2]], ang, u, 0, k))
    const plateTop =
      ref + Math.max(...b.plates.map((p) => p.bottom + p.h), ...b.panels.map((p) => p.bottom + p.h))
    const lift = plateTop + 0.05 - (root[1] + OUTER_SCREEN.height)
    shift = Math.max(0, (OUTER_SCREEN.lean * lift) / OUTER_SCREEN.rise - b.panels[0].reach)
    at = (u, h, k) => move([root[0], ref, root[2]], ang, u, h, k)
    faceU = -0.064
    boxU = 0
    const pipes = st.pipes
    for (const y of pipes.y) {
      prims.push({
        t: 'beam',
        a: at(0.16, y, -pipes.from),
        b: at(0.16, y, -(pipes.to + shift)),
        w: 2 * pipes.r,
        h: 2 * pipes.r,
        color: STEEL,
      })
      overhead.push({
        a: at(0.16, y - pipes.r, -pipes.from),
        b: at(0.16, y - pipes.r, -(pipes.to + shift)),
      })
    }
    const [y0, y1] = st.post
    prims.push({
      t: 'box',
      p: at(0.16, (y0 + y1) / 2, -0.08),
      w: 0.16,
      h: y1 - y0,
      d: 0.16,
      color: STEEL,
      ang,
    })
    hulls.push({
      t: 'add',
      kind: 'guide',
      a: at(0.08, 0, -0.08),
      b: at(0.24, 0, -0.08),
      width: 0.16,
      bottom: y0,
      top: y1,
    })
  } else {
    // gantry: everything is derived from the scene
    const [W, C] = st.ways.map(way)
    const E = way(st.median)
    if (!W.f || !E.f) throw new Error(`${b.key}: the ways of the gantry are not surveyed`)
    const sW = W.path.project(bx, bz)
    const LW = W.f.at(sW, -W.f.half(sW), 0)
    const sE = E.path.project(LW[0], LW[2])
    const LE = E.f.at(sE, -E.f.half(sE), 0)
    const gapM = Math.hypot(LW[0] - LE[0], LW[2] - LE[2])
    if (gapM < 2 * st.radius + 0.1)
      throw new Error(`${b.key}: median ${gapM.toFixed(2)} m too narrow for the column`)
    const B = mix3(LW, LE, 0.5)
    if (Math.hypot(B[0] - bx, B[2] - bz) > 4)
      throw new Error(
        `${b.key}: the median is ${Math.hypot(B[0] - bx, B[2] - bz).toFixed(1)} m from the real column`,
      )
    const footB = Math.min(LW[1], LE[1])
    const sB = lane.project(B[0], B[2])
    const [ux, , uz] = lane.tangent(sB, 4)
    ang = Math.atan2(uz, ux)
    const hit = (k: number) => {
      const [x, , z] = move(B, ang, 0, 0, k)
      let best: { y: number; w: Way; s: number; t: number } | undefined
      for (const w of [W, C]) {
        const l = locate(w, x, z)
        if (!l || Math.abs(l.t) > w.reach(l.s, Math.sign(l.t))) continue
        const y = w.y(l.s, l.t)
        if (!best || y > best.y) best = { y, w, ...l }
      }
      return best
    }
    let last = -1
    let outer: ReturnType<typeof hit>
    for (let k = 0; k <= 45; k += 0.1) {
      const h = hit(k)
      if (h) {
        last = k
        outer = h
      } else if (last >= 0 && k - last > 3) break
    }
    if (!outer) throw new Error(`${b.key}: no carriageway lies across the gantry`)
    kA = last + st.clear
    const Apt = move(B, ang, 0, 0, kA)
    const footA = outer.y
    Apt[1] = footA
    ref = -Infinity
    for (const u of [-0.6, 0, 0.6])
      for (let k = 0; k <= kA; k += 0.25) {
        const [x, , z] = move(B, ang, u, 0, k)
        for (const w of [W, C]) {
          const y = deck(w, x, z)
          if (y !== undefined) ref = Math.max(ref, y)
        }
      }
    if (ref === -Infinity) throw new Error(`${b.key}: no carriageway lies under the gantry`)
    ref += PAINT
    root = B
    at = (u, h, k) => move([B[0], ref, B[2]], ang, u, h, k)
    faceU = -0.544
    boxU = -0.48
    const top = ref + st.top
    prims.push({
      t: 'cyl',
      p: [B[0], footB - 0.2, B[2]],
      r: st.radius,
      h: top - footB + 0.2,
      r2: st.radius,
      color: STEEL,
    })
    prims.push({
      t: 'cyl',
      p: [Apt[0], footA, Apt[2]],
      r: st.radius,
      h: top - footA,
      r2: st.radius,
      color: STEEL,
    })
    // the bracket hangs off the deck edge, so it needs no kerb, pavement or railing
    const k0 = last - 0.3,
      k1 = kA + 0.3
    const mid = move(B, ang, 0, 0, (k0 + k1) / 2)
    prims.push({
      t: 'box',
      p: [mid[0], footA - 0.3, mid[2]],
      w: 0.5,
      h: 0.6,
      d: k1 - k0,
      color: BRACKET,
      ang,
    })
    for (const p of [B, Apt])
      prims.push({
        t: 'box',
        p: [p[0], ref + 7.28, p[2]],
        w: st.depth + 0.2,
        h: 0.06,
        d: 0.6,
        color: BRACKET,
        ang,
      })
    feet.push({ at: [B[0], footB, B[2]], r: st.radius }, { at: [Apt[0], footA, Apt[2]], r: st.radius })
    hulls.push({ t: 'disc', p: [B[0], footB, B[2]], r: 0.24, bottom: -0.2, top: top - footB })
    hulls.push({ t: 'disc', p: [Apt[0], footA, Apt[2]], r: 0.24, bottom: -0.2, top: top - footA })
    sweeps.push({ part: 'column B', a: [B[0], footB + 0.3, B[2]], b: [B[0], top, B[2]], r: st.radius })
    sweeps.push({
      part: 'column A',
      a: [Apt[0], footA + 0.3, Apt[2]],
      b: [Apt[0], top, Apt[2]],
      r: st.radius,
    })
    const [c0, c1] = st.chords,
      d = st.depth / 2
    const n = Math.max(1, Math.round(kA / 1.5))
    for (const u of [-d, d])
      for (const y of st.chords) {
        prims.push({ t: 'beam', a: at(u, y, 0), b: at(u, y, kA), w: 0.14, h: 0.14, color: STEEL })
      }
    overhead.push(
      { a: at(-d, c0 - 0.07, 0), b: at(-d, c0 - 0.07, kA) },
      { a: at(d, c0 - 0.07, 0), b: at(d, c0 - 0.07, kA) },
    )
    for (let i = 0; i <= n; i++) {
      const k = (kA * i) / n
      for (const u of [-d, d])
        prims.push({ t: 'beam', a: at(u, c0, k), b: at(u, c1, k), w: 0.06, h: 0.06, color: STEEL })
      prims.push({ t: 'beam', a: at(-d, c0, k), b: at(d, c0, k), w: 0.05, h: 0.05, color: STEEL })
      prims.push({ t: 'beam', a: at(-d, c1, k), b: at(d, c1, k), w: 0.05, h: 0.05, color: STEEL })
      if (i < n) {
        const k2 = (kA * (i + 1)) / n
        for (const u of [-d, d])
          prims.push({
            t: 'beam',
            a: at(u, i % 2 ? c1 : c0, k),
            b: at(u, i % 2 ? c0 : c1, k2),
            w: 0.05,
            h: 0.05,
            color: STEEL,
          })
      }
    }
    hulls.push({
      t: 'add',
      kind: 'guide',
      a: at(0, 0, 0),
      b: at(0, 0, kA),
      width: 0.84,
      bottom: 5.62,
      top: 6.98,
    })
    sweeps.push({ part: 'truss', a: at(0, (c0 + c1) / 2, 0), b: at(0, (c0 + c1) / 2, kA), r: 0.12 })
  }
  if (!Number.isFinite(ref)) throw new Error(`${b.key}: no reference height`)

  // faces. A face on a mast or wall spans k from -(reach + w) to -reach, on a gantry from reach to reach + w.
  const gantry = st.kind === 'gantry'
  const all: [Face, string, boolean][] = [
    ...b.panels.map((f, i): [Face, string, boolean] => [f, `${b.key}-panel${i}`, false]),
    ...b.plates.map((f, i): [Face, string, boolean] => [f, `${b.key}-plate${i}`, true]),
  ]
  const faceSpan = (f: Face): [number, number] => {
    if (gantry) return [f.reach, f.reach + f.w]
    const r = f.reach + shift
    return [-(r + f.w), -r]
  }
  for (const [f, name, plate] of all) {
    const [kL, kR] = faceSpan(f)
    const centre = plate ? boxU : boxU
    const fu = plate ? centre - 0.044 : faceU
    const bottom = f.bottom,
      topY = f.bottom + f.h
    const quad: FaceDraw = {
      name,
      face: f,
      a: at(fu, bottom, kL),
      q: at(fu, topY, kL),
      r: at(fu, topY, kR),
      s: at(fu, bottom, kR),
    }
    drawn.push(quad)
    // two boxes in a cross, so that the back stops short of the rounded corners and no square shows at the front
    for (const [h, d] of [
      [f.h - 0.24, f.w],
      [f.h, f.w - 0.24],
    ])
      prims.push({
        t: 'box',
        p: at(centre, (bottom + topY) / 2, (kL + kR) / 2),
        w: plate ? 0.08 : boxT,
        h,
        d,
        color: BACK,
        ang,
      })
    hulls.push({
      t: 'add',
      kind: 'sign',
      a: at(centre, 0, kL),
      b: at(centre, 0, kR),
      width: 0.16,
      bottom,
      top: topY,
    })
    if (!gantry) {
      sweeps.push({ part: `${name} bottom`, a: at(fu, bottom, kL), b: at(fu, bottom, kR), r: 0.06 })
      sweeps.push({ part: `${name} top`, a: at(fu, topY, kL), b: at(fu, topY, kR), r: 0.06 })
    } else {
      sweeps.push({ part: `${name} bottom`, a: at(fu, bottom, kL), b: at(fu, bottom, kR), r: 0.06 })
    }
    if (f.posts !== undefined) {
      for (const k of [kL + 0.25, kR - 0.25])
        prims.push({
          t: 'beam',
          a: at(-0.1, f.posts, k),
          b: at(-0.1, bottom + 0.2, k),
          w: 0.06,
          h: 0.06,
          color: STEEL,
        })
    }
    lows.push({ part: `${name} (front)`, line: [quad.a, quad.s], y: bottom })
    lows.push({
      part: `${name} (back)`,
      line: [at(centre + 0.06, bottom, kL), at(centre + 0.06, bottom, kR)],
      y: bottom,
    })
  }
  for (const o of overhead) lows.push({ part: 'pipe or chord', line: [o.a, o.b], y: 0 })

  // rules
  const cut = (id: string, p: Point) => {
    for (const w of near) {
      const y = deck(w, p[0], p[2])
      // a road that passes over the board is not under it
      if (y === undefined || y > p[1] + 2.5) continue
      const c = p[1] - y - PAINT
      if (c < min.v) min.v = c
      if (c < CLEAR - CLEAR_TOL)
        throw new Error(
          `${b.key}: ${id} at (${p[0].toFixed(1)}, ${p[2].toFixed(1)}) is ${c.toFixed(2)} m over way ${w.r.id} (${CLEAR} m needed)`,
        )
    }
  }
  const min = { v: Infinity }
  for (const l of lows) {
    const [p, q] = l.line
    const n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[2] - p[2]) / 0.25))
    for (let i = 0; i <= n; i++) cut(l.part, mix3(p, q, i / n))
  }
  let offRoad = Infinity
  for (const foot of feet) {
    for (const w of near) {
      const l = locate(w, foot.at[0], foot.at[2])
      if (!l) continue
      if (Math.abs(w.y(l.s, l.t) - foot.at[1]) > 3) continue
      const side = Math.sign(l.t) || 1
      const d = Math.abs(l.t) - w.solid(l.s, side) - foot.r
      offRoad = Math.min(offRoad, d)
      if (d < 0.05)
        throw new Error(
          `${b.key}: a foot at (${foot.at[0].toFixed(1)}, ${foot.at[2].toFixed(1)}) stands ${d.toFixed(2)} m from way ${w.r.id} (0.05 m needed)`,
        )
    }
  }
  return {
    key: b.key,
    ref,
    ang,
    clearance: min.v,
    offRoad,
    faces: drawn.map(({ name, a, q, r, s }) => ({ name, a, q, r, s })),
    overhead,
    feet,
    draw: { prims, hulls, sweeps, faces: drawn },
  }
}

// ---------------------------------------------------------------- painting

const HANGUL = '"Apple SD Gothic Neo","Noto Sans KR","Malgun Gothic",sans-serif'
const LATIN = '"Helvetica Neue",Arial,system-ui,sans-serif'
type Pen = CanvasRenderingContext2D & { letterSpacing: string }

const probes = new Map<string, { ascent: number; ink: number }>()
/** The rows of ink of a string at 200 px, found by drawing it: font metrics of the fallback fonts are not reliable. */
function probe(text: string, family: string, weight: number) {
  const key = `${weight} ${family} ${text}`
  let found = probes.get(key)
  if (!found) {
    const scratch = document.createElement('canvas')
    const pen = scratch.getContext('2d', { willReadFrequently: true })!
    pen.font = `${weight} 200px ${family}`
    scratch.width = Math.ceil(pen.measureText(text).width) + 40
    scratch.height = 460
    pen.font = `${weight} 200px ${family}`
    pen.textBaseline = 'alphabetic'
    pen.fillStyle = '#000'
    pen.fillText(text, 20, 300)
    const data = pen.getImageData(0, 0, scratch.width, scratch.height).data
    let top = -1,
      bottom = -1
    for (let y = 0; y < scratch.height; y++) {
      let row = false
      for (let x = 0; x < scratch.width && !row; x++) row = data[(y * scratch.width + x) * 4 + 3] > 60
      if (row) {
        if (top < 0) top = y
        bottom = y
      }
    }
    if (top < 0) throw new Error(`guide boards: no ink in '${text}'`)
    found = { ascent: 300 - top, ink: bottom - top + 1 }
    probes.set(key, found)
  }
  return found
}

/** Draw text so that the ink of the whole string fills the box (metres), whichever font is installed. */
function fit(
  c: Pen,
  k: [number, number],
  text: string,
  x: [number, number],
  y: [number, number],
  align: CanvasTextAlign,
  color: string,
  weight = 700,
  spacing = 0,
) {
  const family = /[가-힣]/.test(text) ? HANGUL : LATIN
  const { ascent: a200, ink } = probe(text, family, weight)
  const size = (200 * (y[1] - y[0]) * k[1]) / ink
  c.save()
  c.font = `${weight} ${size}px ${family}`
  c.letterSpacing = spacing ? `${spacing * k[0]}px` : '0px'
  c.textAlign = align
  c.textBaseline = 'alphabetic'
  c.fillStyle = color
  const px = align === 'left' ? x[0] : align === 'right' ? x[1] : (x[0] + x[1]) / 2
  c.setTransform(1, 0, 0, 1, c.getTransform().e, c.getTransform().f)
  c.fillText(text, px * k[0], y[0] * k[1] + (a200 * size) / 200, (x[1] - x[0]) * k[0])
  c.restore()
}

function arrow(c: Pen, a: Extract<Cell, { kind: 'arrow' }>) {
  const P = a.path
  const n = P.length
  const [tx, ty] = P[n - 1],
    [px, py] = P[n - 2]
  const len = Math.hypot(tx - px, ty - py)
  const dx = (tx - px) / len,
    dy = (ty - py) / len
  const bx = tx - dx * a.length,
    by = ty - dy * a.length
  const shaft = (w: number, color: string) => {
    c.beginPath()
    c.moveTo(P[0][0], P[0][1])
    for (let i = 1; i < n - 1; i++) {
      if (a.round) c.arcTo(P[i][0], P[i][1], P[i + 1][0], P[i + 1][1], a.round)
      else c.lineTo(P[i][0], P[i][1])
    }
    c.lineTo(bx + dx * 0.01, by + dy * 0.01)
    c.lineWidth = w
    c.lineCap = 'butt'
    c.lineJoin = 'round'
    c.strokeStyle = color
    c.stroke()
  }
  const head = () => {
    c.beginPath()
    c.moveTo(tx, ty)
    c.lineTo(bx - dy * (a.head / 2), by + dx * (a.head / 2))
    c.lineTo(bx + dy * (a.head / 2), by - dx * (a.head / 2))
    c.closePath()
  }
  if (a.edge) {
    shaft(a.width + 0.06, a.edge)
    head()
    c.lineWidth = 0.06
    c.lineJoin = 'round'
    c.strokeStyle = a.edge
    c.stroke()
  }
  shaft(a.width, a.fill ?? WHITE)
  head()
  c.fillStyle = a.fill ?? WHITE
  c.fill()
}

function national(c: Pen, k: [number, number], n: Extract<Cell, { kind: 'national' }>) {
  const [cx, cy] = n.at
  c.fillStyle = WHITE
  c.beginPath()
  c.ellipse(cx, cy, n.w / 2, n.h / 2, 0, 0, Math.PI * 2)
  c.fill()
  c.fillStyle = '#1d4fa6'
  c.beginPath()
  c.ellipse(cx, cy, n.w / 2 - 0.08 * n.h, n.h / 2 - 0.08 * n.h, 0, 0, Math.PI * 2)
  c.fill()
  fit(
    c,
    k,
    n.number,
    [cx - 0.36 * n.w, cx + 0.36 * n.w],
    [cy - 0.27 * n.h, cy + 0.27 * n.h],
    'center',
    WHITE,
    800,
  )
}

function shieldPath(c: Pen, x: number, y: number, w: number, h: number) {
  const P = (u: number, v: number): [number, number] => [x + u * w, y + v * h]
  c.beginPath()
  c.moveTo(...P(0, 0.1))
  c.quadraticCurveTo(...P(0.25, -0.02), ...P(0.5, 0.1))
  c.quadraticCurveTo(...P(0.75, -0.02), ...P(1, 0.1))
  c.lineTo(...P(1, 0.5))
  c.bezierCurveTo(...P(1, 0.8), ...P(0.7, 0.92), ...P(0.5, 1))
  c.bezierCurveTo(...P(0.3, 0.92), ...P(0, 0.8), ...P(0, 0.5))
  c.closePath()
}

function expressway(c: Pen, k: [number, number], n: Extract<Cell, { kind: 'expressway' }>) {
  const bx = n.at[0] - n.w / 2,
    by = n.at[1] - n.h / 2
  let x = bx,
    y = by,
    w = n.w,
    h = n.h
  if (n.rim) {
    shieldPath(c, bx, by, n.w, n.h)
    c.fillStyle = n.rim
    c.fill()
    const i = 0.06 * n.h
    x += i
    y += i
    w -= 2 * i
    h -= 2 * i
  }
  shieldPath(c, x, y, w, h)
  c.fillStyle = n.field
  c.fill()
  if (n.band) {
    c.save()
    shieldPath(c, x, y, w, h)
    c.clip()
    c.fillStyle = n.band
    c.fillRect(x, y - 0.1, w, 0.1 + 0.3 * h)
    c.restore()
  }
  fit(
    c,
    k,
    n.number,
    [n.at[0] - 0.36 * n.w, n.at[0] + 0.36 * n.w],
    [by + 0.38 * n.h, by + 0.82 * n.h],
    'center',
    n.digits,
    800,
  )
}

function exit(c: Pen, k: [number, number], f: Face, e: Extract<Cell, { kind: 'exit' }>) {
  const q = f.h - 0.03
  c.fillStyle = '#141718'
  c.fillRect(0.015, 0.015, q, q)
  fit(
    c,
    k,
    e.number,
    [0.015 + 0.2 * q, 0.015 + 0.8 * q],
    [0.015 + 0.2 * q, 0.015 + 0.8 * q],
    'center',
    WHITE,
    800,
  )
  const P = 0.6 * f.h
  const px = f.w - 0.06 - P,
    py = (f.h - P) / 2
  c.fillStyle = WHITE
  c.beginPath()
  c.moveTo(px + 0.12 * P, py + P)
  c.lineTo(px + 0.42 * P, py)
  c.lineTo(px + 0.58 * P, py)
  c.lineTo(px + 0.88 * P, py + P)
  c.closePath()
  c.fill()
  c.beginPath()
  c.moveTo(px + 0.5 * P, py + P)
  c.lineTo(px + 0.8 * P, py + 0.25 * P)
  c.lineWidth = 0.08 * P
  c.lineCap = 'butt'
  c.strokeStyle = f.fill
  c.stroke()
  const x0 = q + 0.115,
    x1 = px - 0.1
  fit(c, k, e.name, [x0, x1], [f.h / 2 - e.ink / 2, f.h / 2 + e.ink / 2], 'center', WHITE)
}

function paint(ctx: CanvasRenderingContext2D, f: Face, pw: number, ph: number) {
  const c = ctx as Pen
  const k: [number, number] = [pw / f.w, ph / f.h]
  c.save()
  c.scale(k[0], k[1])
  // outside the rounded rim the sheet stays clear, so the alpha test drops it
  c.beginPath()
  c.roundRect(0, 0, f.w, f.h, 0.1175)
  c.clip()
  c.fillStyle = f.fill
  c.fillRect(0, 0, f.w, f.h)
  for (const band of f.bands ?? []) {
    c.fillStyle = band.fill
    c.fillRect(0, band.y[0], f.w, band.y[1] - band.y[0])
    for (const x of band.dividers ?? []) {
      c.strokeStyle = WHITE
      c.lineWidth = 0.03
      c.beginPath()
      c.moveTo(x, band.y[0] + 0.05)
      c.lineTo(x, band.y[1] - 0.05)
      c.stroke()
    }
  }
  for (const cell of f.cells) {
    switch (cell.kind) {
      case 'text':
        fit(
          c,
          k,
          cell.text,
          cell.x,
          cell.y,
          cell.align ?? 'center',
          cell.color ?? WHITE,
          700,
          cell.spacing,
        )
        break
      case 'arrow':
        arrow(c, cell)
        break
      case 'chevron': {
        const mid = (cell.y[0] + cell.y[1]) / 2
        const [x0, x1] = cell.dir === 1 ? cell.x : [cell.x[1], cell.x[0]]
        c.beginPath()
        c.moveTo(x0, cell.y[0])
        c.lineTo(x1, mid)
        c.lineTo(x0, cell.y[1])
        c.strokeStyle = WHITE
        c.lineWidth = cell.width
        c.lineJoin = 'miter'
        c.lineCap = 'butt'
        c.stroke()
        break
      }
      case 'ring':
        c.beginPath()
        c.arc(cell.at[0], cell.at[1], cell.r, 0, Math.PI * 2)
        c.strokeStyle = WHITE
        c.lineWidth = cell.width
        c.stroke()
        break
      case 'rail':
        c.fillStyle = '#f2c200'
        c.beginPath()
        c.roundRect(cell.x[0], cell.y[0], cell.x[1] - cell.x[0], cell.y[1] - cell.y[0], 0.06)
        c.fill()
        break
      case 'national':
        national(c, k, cell)
        break
      case 'expressway':
        expressway(c, k, cell)
        break
      case 'exit':
        exit(c, k, f, cell)
        break
      case 'blank':
        break
    }
  }
  for (const side of f.frame ?? []) {
    c.fillStyle = WHITE
    c.fillRect(side === 'left' ? 0 : f.w - 0.05, 0, 0.05, f.h)
  }
  c.strokeStyle = WHITE
  c.lineWidth = 0.035
  c.beginPath()
  c.roundRect(0.0175, 0.0175, f.w - 0.035, f.h - 0.035, 0.1)
  c.stroke()
  c.restore()
}

/** The six direction boards at their real places. Faces share one texture sheet and one material. */
export function guideBoards(
  host: T.Object3D,
  poles: Batch,
  obs: Obstacles,
  data: { city: City; height: Height },
  traffic: Traffic,
) {
  const { placed: all, skipped } = placeBoards(data.city, traffic.lanes, data.height)
  const placed = all.filter((p) => {
    try {
      for (const s of p.draw.sweeps)
        if (obs.sweep(new Vector3(...s.a), new Vector3(...s.b), s.r) < 1)
          throw new Error(`${p.key}: ${s.part} meets ${obs.last}`)
      return true
    } catch (e) {
      skipped.push({ key: p.key, reason: e instanceof Error ? e.message : String(e) })
      return false
    }
  })
  for (const k of skipped) console.error(`guide board ${k.key} skipped: ${k.reason}`)
  for (const p of placed) {
    for (const m of p.draw.prims) {
      if (m.t === 'cyl') poles.cylinder(m.p[0], m.p[1], m.p[2], m.r, m.h, m.color, 12, m.r2)
      else if (m.t === 'beam') poles.beam(m.a, m.b, m.w, m.color, m.h)
      else poles.box(m.p[0], m.p[1], m.p[2], m.w, m.h, m.d, m.color, m.ang)
    }
    for (const h of p.draw.hulls) {
      if (h.t === 'disc') obs.disc('guide', h.p, h.r, h.bottom, h.top)
      else obs.add(h.kind, h.a, h.b, h.width, h.bottom, h.top)
    }
  }
  // one sheet: tallest faces first so that the shelves pack tight
  const sheet = signAtlas(2048, 1024)
  const faces = placed.flatMap((p) => p.draw.faces)
  const painted = new Map<string, ReturnType<typeof sheet.panel>>()
  for (const f of [...faces].sort((a, b) => Math.ceil(b.face.h * PX) - Math.ceil(a.face.h * PX))) {
    const pw = Math.ceil(f.face.w * PX),
      ph = Math.ceil(f.face.h * PX)
    painted.set(
      f.name,
      sheet.panel(pw, ph, (c) => paint(c, f.face, pw, ph)),
    )
  }
  for (const f of faces) painted.get(f.name)!(f.a, f.q, f.r, f.s)
  sheet.finish(host, 'guide-boards', 0.31)
  return placed.map(({ draw: _draw, ...rest }) => rest)
}
