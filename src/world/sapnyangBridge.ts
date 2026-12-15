import * as T from 'three'
import type { Height, Point } from '../model'
import { type Batch, clamp, lerp } from './batch'
import { carriedAt, PAVEMENT, type Kit } from './roadDeck'
import { onDeck, signedYaw } from './roadSurface'
import { color, deckPieces, jointLine, lift, railing } from './sapnyangRailing'
import { noiseWall } from './sapnyangWall'
import { read, type RoadFrame, roadFrame, type SurveyedRoad } from './surveyedRoad'
import data from '../../data/overrides/sapnyang-bridge.json'

// Superstructure of Sapnyang Bridge (OSM way 170472153). The numbers are in
// data/overrides/sapnyang-bridge.json, which also tells what was measured. The estimates are
// P6 (never seen), the depth west of P3 (the model's Megi-ro lies about 1.2 m too high), the
// columns, the profile of the caps, the catwalks on P2-P6, the platform of P6, the NE and NW
// stone posts, the south arches left out, the height and the east end of the noise wall and
// all colours. Heights are above the carriageway, which is level across on this road.

type PierRow = { name: string; s?: number; joint?: number; thick?: number; tip: number; color?: string }
type Line = { s0: number; m: number }

export const sapnyangWay = data.way
const { girders, edge, pier, abutments } = data
const depthRows: number[][] = girders.depth
const boxes: number[][] = girders.boxes
const lean = girders.lean
/** Depth of the girders under the deck at the distance s. */
export const depthAt = (s: number) => read(depthRows, s)

/** Distances along the axis between which the deck is carried, not resting on the ground. */
export function carried(r: SurveyedRoad, f: RoadFrame): [number, number] {
  const on = f.stations.map((_, i) => i < f.stations.length - 1 && onDeck(r, i))
  const i = on.indexOf(true)
  if (i < 0) throw new Error(`way ${r.id}: no carried segment`)
  return [f.stations[i], f.stations[on.lastIndexOf(true) + 1]]
}
const joints = (f: RoadFrame) => (f.marks.joints ?? []).map(jointLine)
/** The joint line i, or an error that names it. */
const jointAt = (f: RoadFrame, i: number | undefined): Line => {
  const j = i === undefined ? undefined : joints(f)[i]
  if (!j) throw new Error(`joint ${i} missing in road-lanes.json`)
  return j
}
/** Slope of the support lines between the joints. */
export const skewAt = (f: RoadFrame, s: number) =>
  read(
    joints(f).map((j) => [j.s0, j.m]),
    s,
  )

type Support = Line & {
  name: string
  thick: number
  tip: number
  color: number
  abutment: boolean
}
/** Both abutments and the six piers, from west to east. P6 was never seen: it lies half way between
 * A1 and P5 (estimate). */
export function supports(f: RoadFrame): Support[] {
  const make = (row: PierRow): Support => {
    if (row.joint === undefined && row.s === undefined)
      throw new Error(`pier ${row.name}: needs s or joint`)
    const line = row.joint !== undefined ? jointAt(f, row.joint) : { s0: row.s!, m: skewAt(f, row.s!) }
    return {
      ...line,
      name: row.name,
      thick: row.thick ?? pier.thick,
      tip: row.tip,
      color: row.color ? parseInt(row.color.slice(1), 16) : color('concrete'),
      abutment: false,
    }
  }
  const end = (name: string, line: Line): Support => ({
    ...line,
    name,
    thick: 0,
    tip: 0,
    color: color('concrete'),
    abutment: true,
  })
  return [
    end('A1', jointAt(f, abutments.joints[0])),
    ...(data.piers as PierRow[]).map(make),
    end('A2', jointAt(f, abutments.joints[1])),
  ]
}

/** Back wall line B(t) and front of the seat F(t) of both abutments. A1 stands at the west end of
 * the carried range, A2 at the east end. Where the joint lies outside that range the wall is straight. */
export function abutmentLines(f: RoadFrame) {
  const [first, last] = carried(f.r, f)
  const js = joints(f),
    [a, b] = abutments.joints.map((i) => js[i])
  const west = (t: number) => Math.max(a.s0 + a.m * t, first),
    east = (t: number) => Math.min(b.s0 + b.m * t, last)
  return [
    {
      name: 'A1',
      toward: 1,
      edge: first,
      line: a,
      B: west,
      F: (t: number) => west(t) + abutments.seat,
    },
    {
      name: 'A2',
      toward: -1,
      edge: last,
      line: b,
      B: east,
      F: (t: number) => east(t) - abutments.seat,
    },
  ]
}
type Abutment = ReturnType<typeof abutmentLines>[number]

const WEB_NORTH = boxes[0][0] - lean,
  WEB_SOUTH = boxes[boxes.length - 1][1] + lean
// The gap g lies between the boxes g and g + 1; the widest gap is the slot, above the opening
// between the two caps of a pier.
const gaps = boxes.slice(1).map(([b0], g) => b0 - boxes[g][1])
const slot = gaps.indexOf(Math.max(...gaps))

/** Where the girders of one unit begin and end at the offset t. West of the joint of the pier with
 * a `joint` row (P3) and east of it. They end `abutments.gap` from the back walls. */
export function reach(f: RoadFrame) {
  const [a1, a2] = abutmentLines(f)
  const mid = jointAt(f, (data.piers as PierRow[]).find((p) => p.joint !== undefined)?.joint)
  const J = (t: number) => mid.s0 + mid.m * t
  return {
    mid,
    west: (t: number): [number, number] => [a1.B(t) + abutments.gap, J(t) - girders.joint / 2],
    east: (t: number): [number, number] => [J(t) + girders.joint / 2, a2.B(t) - abutments.gap],
  }
}

/** What the parts of the bridge share: the batches and the hulls, the frame of the road, the carried
 * range, the two units of girders, the supports and the height of the ground under a point. */
type Bridge = Kit & {
  f: RoadFrame
  first: number
  last: number
  units: ReturnType<typeof reach>
  sups: Support[]
  ground: (p: Point) => number
}

/** Builds the superstructure into the batches of the kit and adds the glass to the parent. */
export function sapnyangBridge(parent: T.Object3D, k: Kit, r: SurveyedRoad, height: Height) {
  const f = roadFrame(r)
  const [first, last] = carried(r, f)
  const ground = (p: Point) => height(p[0], p[2])
  const bridge: Bridge = { ...k, f, first, last, units: reach(f), sups: supports(f), ground }
  deckEdge(bridge)
  boxGirders(bridge)
  crossFrames(bridge)
  piers(bridge)
  for (const a of abutmentLines(f)) abutment(bridge, a)
  noiseWall(parent, k, f, ground)
  for (const side of [-1, 1]) railing(k, f, side)
}

/** Fascia, drip band and the soffit of the cantilever on both sides of the carried part. */
function deckEdge({ f, works }: Bridge) {
  for (const side of [-1, 1]) {
    for (const { a, b, gap, rim } of deckPieces(f, side)) {
      if (!carriedAt(f, (a + b) / 2)) continue
      const at = (s: number, h: number) => f.at(s, rim(s), h)
      const top = gap ? PAVEMENT : edge.fascia
      const [d0, d1] = edge.drip
      works.quad(at(a, d0), at(a, top), at(b, top), at(b, d0), color('fascia'), 0.85)
      works.quad(at(a, d1), at(a, d0), at(b, d0), at(b, d1), color('drip'), 0.8)
      const web = side < 0 ? WEB_NORTH : WEB_SOUTH
      const inner = (s: number) => f.at(s, web, girders.slab)
      works.quad(at(a, d1), inner(a), inner(b), at(b, d1), color('soffit'), 0.7, 0.55)
    }
  }
}

/** The slab between the outer webs and the box girders of the two units, with their hulls. */
function boxGirders({ f, works, obstacles, first, last, units }: Bridge) {
  const cuts = f.cuts(first, last)
  for (let i = 1; i < cuts.length; i++) {
    const [a, b] = [cuts[i - 1], cuts[i]]
    const at = (s: number, t: number) => f.at(s, t, girders.slab)
    works.quad(
      at(a, WEB_NORTH),
      at(a, WEB_SOUTH),
      at(b, WEB_SOUTH),
      at(b, WEB_NORTH),
      color('slab'),
      0.45,
    )
    // Slab and girders as solids for collisions.
    const rimN = Math.min(f.rim(a, -1), f.rim(b, -1)),
      rimS = Math.max(f.rim(a, 1), f.rim(b, 1)),
      mid = (rimN + rimS) / 2
    obstacles.add('deck', f.at(a, mid, 0), f.at(b, mid, 0), rimS - rimN + 0.02, girders.slab, 0)
    const gt = (WEB_NORTH + WEB_SOUTH) / 2
    obstacles.add(
      'deck',
      f.at(a, gt, 0),
      f.at(b, gt, 0),
      WEB_SOUTH - WEB_NORTH,
      -Math.max(depthAt(a), depthAt(b)),
      girders.slab,
    )
  }

  // Box girders of the two units, each edge ending at its own place on the skewed joints.
  /** Bottom and top shade of a web that faces the gap g, or the outside beyond the outer boxes. */
  const webShade = (g: number): [number, number] => {
    if (g < 0 || g >= gaps.length) return [0.95, 0.8]
    if (g === slot) return [0.5, 0.3]
    return [0.6, 0.45]
  }
  const stations = (lo: number, hi: number) =>
    [
      ...f.cuts(lo, hi),
      ...depthRows.map((d) => d[0]).filter((s) => s > lo + 0.05 && s < hi - 0.05),
    ].sort((a, b) => a - b)
  const low = (s: number, t: number): Point => f.at(s, t, -depthAt(s))
  const top = (s: number, t: number): Point => f.at(s, t, girders.slab)
  for (const unit of [units.west, units.east]) {
    const edges = boxes.flatMap(([b0, b1]) => [b0, b1, b0 - lean, b1 + lean])
    const lo = Math.min(...edges.map((t) => unit(t)[0])),
      hi = Math.max(...edges.map((t) => unit(t)[1]))
    const list = stations(lo, hi)
    boxes.forEach(([b0, b1], i) => {
      // The north and the south web lean out from their foot on the bottom flange up to the slab.
      const webs = [
        { foot: b0, head: b0 - lean, shade: webShade(i - 1) },
        { foot: b1, head: b1 + lean, shade: webShade(i) },
      ]
      for (let j = 1; j < list.length; j++) {
        /** Where the piece j begins and ends at the offset t, within the unit. */
        const span = (t: number) => {
          const [from, to] = unit(t)
          return [clamp(list[j - 1], from, to), clamp(list[j], from, to)]
        }
        for (const { foot, head, shade } of webs) {
          const [p, n] = span(foot),
            [u, v] = span(head)
          if (n - p > 1e-6 || v - u > 1e-6)
            works.quad(low(p, foot), top(u, head), top(v, head), low(n, foot), color('steel'), ...shade)
        }
        // The bottom flange between the feet of the two webs.
        const [p0, n0] = span(b0),
          [p1, n1] = span(b1)
        if (n0 - p0 > 1e-6 || n1 - p1 > 1e-6)
          works.quad(low(p0, b0), low(p1, b1), low(n1, b1), low(n0, b0), color('steel'), 0.62, 0.62)
      }
      // The ends at P3 are seen from below the joint.
      const end = (t: number) => unit(t)[unit === units.west ? 1 : 0]
      const [north, south] = webs
      works.quad(
        low(end(b0), b0),
        low(end(b1), b1),
        top(end(south.head), south.head),
        top(end(north.head), north.head),
        color('steel'),
        0.5,
        0.5,
      )
    })
  }
}

/** Cross frames between the boxes, in planes of constant s, and splice plates on the outer webs. */
function crossFrames({ f, works, rails, units, sups }: Bridge) {
  const lines = sups.map((p) => p.s0)
  const inside = (s: number, t: number) => {
    const [from, to] = s < units.mid.s0 + units.mid.m * t ? units.west(t) : units.east(t)
    return (
      s > from + girders.margin &&
      s < to - girders.margin &&
      sups.every((p) => Math.abs(s - (p.s0 + p.m * t)) >= girders.margin)
    )
  }
  const frameAt: number[] = []
  for (let i = 1; i < lines.length; i++) {
    const [a, b] = [lines[i - 1], lines[i]],
      n = Math.max(1, Math.round((b - a) / girders.frames))
    for (let j = 1; j < n; j++) frameAt.push(a + ((b - a) * j) / n)
  }
  frameAt.forEach((s, index) => {
    const D = depthAt(s)
    // Offset of a web at the height h: the webs lean outward by `lean` over their depth.
    const web = (t0: number, out: number, h: number) =>
      lerp(t0, t0 + out * lean, (h + D) / (D + girders.slab))
    const hb = -D + 0.3,
      ht = -0.62
    for (let i = 0; i + 1 < boxes.length; i++) {
      const [ta, tb] = [boxes[i][1], boxes[i + 1][0]]
      if (!inside(s, ta) || !inside(s, tb)) continue
      const [xa, xb, ya, yb] = [web(ta, 1, hb), web(tb, -1, hb), web(ta, 1, ht), web(tb, -1, ht)]
      const p = (t: number, h: number) => f.at(s, t, h)
      const mid = (ya + yb) / 2
      for (const [a, b] of [
        [p(ya, ht), p(yb, ht)],
        [p(xa, hb), p(xb, hb)],
        [p(xa, hb), p(mid, ht)],
        [p(xb, hb), p(mid, ht)],
      ])
        works.beam(a, b, 0.12, color('frame'))
    }
    if (index % 2) return
    for (const [t0, out] of [
      [boxes[0][0], -1],
      [boxes[boxes.length - 1][1], 1],
    ]) {
      if (!inside(s, t0)) continue
      const [bottom, top] = [-D + 0.05, -0.45]
      const q = (ds: number, h: number, gap: number) => f.at(s + ds, web(t0, out, h) + out * gap, h)
      const plate = (ds: number, w: number, gap: number, hue: Parameters<typeof color>[0], shade = 1) =>
        rails.quad(
          q(ds - w, bottom, gap),
          q(ds - w, top, gap),
          q(ds + w, top, gap),
          q(ds + w, bottom, gap),
          color(hue),
          shade,
          shade,
        )
      plate(0, 0.25, 0.015, 'steel', 0.8)
      for (const ds of [-0.17, 0.17]) plate(ds, 0.015, 0.03, 'bolts')
    }
  })
}

/** A bearing block under the girders, below the point [x, y, z] of the carriageway at the distance s. */
function bearing(works: Batch, [x, y, z]: Point, s: number, yaw: number) {
  works.box(
    x,
    y - depthAt(s) - pier.bearing / 2,
    z,
    0.9,
    pier.bearing,
    0.7,
    color('bearing'),
    yaw,
    0.7,
    false,
  )
}

/** Piers: bearings, two hammerhead caps, columns, an inspection catwalk and a platform at the
 * south tip. */
function piers({ f, works, rails, obstacles, sups, ground }: Bridge) {
  for (const sp of sups) {
    if (sp.abutment) continue
    const kk = Math.hypot(1, sp.m)
    const Q = (u: number, v: number) => f.at(sp.s0 + (sp.m * u + v) / kk, (u - sp.m * v) / kk)
    const sAt = (u: number) => sp.s0 + (sp.m * u) / kk
    const yaw = signedYaw(Q(0, 0), Q(1, 0))
    // Top of the cap, 0.45 m under the girders, and a point at that offset along and across the line.
    const capTop = (u: number) => Q(u, 0)[1] - depthAt(sAt(u)) - pier.bearing
    const P = (u: number, v: number, y: number): Point => {
      const q = Q(u, v)
      return [q[0], y, q[2]]
    }
    for (const [b0, b1] of boxes)
      for (const v of sp.name === 'P3' ? [-0.7, 0.7] : [0]) {
        const u = ((b0 + b1) / 2) * kk + sp.m * v
        const s = sp.s0 + (sp.m * u + v) / kk
        bearing(works, Q(u, v), s, yaw)
      }
    const half = sp.thick / 2
    const tN = f.rim(sp.s0 - 15 * sp.m, -1) + pier.north,
      tS = f.rim(sp.s0 + 15 * sp.m, 1) + pier.south
    const [cn, cs] = pier.columns
    const [length, thick, radius] = pier.column
    const reachT = length / 2 / kk
    const { outer, deep, inner, meet } = pier
    const slotMid = (boxes[slot][1] + boxes[slot + 1][0]) / 2
    // Profile of both caps: offset t and depth below the top. Measured on P1 only (apex of the
    // opening, catwalk height); the tapering of the other caps is an estimate.
    const north = [
      [tN, outer],
      [cn - reachT, deep],
      [cn + reachT, deep],
      [slotMid - meet / 2, inner],
    ]
    const south = [
      [slotMid + meet / 2, inner],
      [cs - reachT, deep],
      [cs + reachT, deep],
      [tS, outer],
    ]
    for (const profile of [north, south]) {
      for (let i = 1; i < profile.length; i++) {
        const [[ta, da], [tb, db]] = [profile[i - 1], profile[i]]
        const [ua, ub] = [ta * kk, tb * kk]
        const [ca, cb] = [capTop(ua), capTop(ub)]
        const face = (v: number, shade: number) =>
          works.quad(
            P(ua, v, ca - da),
            P(ua, v, ca),
            P(ub, v, cb),
            P(ub, v, cb - db),
            sp.color,
            shade,
            shade,
          )
        face(half, 0.82)
        face(-half, 0.72)
        // The hull follows the taper in steps of about 1.5 m, each as deep as its deeper end.
        const steps = da === db ? 1 : Math.ceil(Math.abs(ub - ua) / 1.5)
        for (let j = 0; j < steps; j++) {
          const [u0, u1] = [lerp(ua, ub, j / steps), lerp(ua, ub, (j + 1) / steps)]
          const d = Math.max(lerp(da, db, j / steps), lerp(da, db, (j + 1) / steps))
          obstacles.add(
            'pier',
            P(u0, 0, capTop(u0)),
            P(u1, 0, capTop(u1)),
            sp.thick + 0.1,
            -d,
            pier.bearing,
          )
        }
        const flat = (da0: number, db0: number, shade: number) =>
          works.quad(
            P(ua, -half, ca - da0),
            P(ua, half, ca - da0),
            P(ub, half, cb - db0),
            P(ub, -half, cb - db0),
            sp.color,
            shade,
            shade,
          )
        flat(da, db, 0.6)
        flat(0, 0, 0.9)
      }
      for (const [t, d] of [profile[0], profile[3]]) {
        const [u, c] = [t * kk, capTop(t * kk)]
        works.quad(
          P(u, -half, c - d),
          P(u, half, c - d),
          P(u, half, c),
          P(u, -half, c),
          sp.color,
          0.7,
          0.7,
        )
      }
    }
    // One column under each cap, standing in the ground. Columns are an estimate: none was seen
    // above the water or the floodplain. P1 has none: its cap bottom lies at or below the lowest ground
    // under it, so a column there would be wholly buried and add nothing.
    for (const col of pier.columns) {
      const uc = col * kk
      const spots = [
        Q(uc, 0),
        ...[-1, 1].flatMap((a) => [-1, 1].map((b) => Q(uc + (a * length) / 2, (b * thick) / 2))),
      ]
      const low = Math.min(...spots.map(ground)),
        foot = low - pier.embed,
        bottom = capTop(uc) - deep
      if (bottom <= low) continue
      const ring: [number, number][] = []
      const [cu, cv] = [length / 2 - radius, thick / 2 - radius]
      for (const [q, [x, z]] of [
        [cu, cv],
        [-cu, cv],
        [-cu, -cv],
        [cu, -cv],
      ].entries())
        for (let i = 0; i <= 3; i++) {
          const angle = ((q + i / 3) * Math.PI) / 2
          ring.push([x + radius * Math.cos(angle), z + radius * Math.sin(angle)])
        }
      for (let i = 0; i < ring.length; i++) {
        const [a, b] = [ring[i], ring[(i + 1) % ring.length]]
        works.quad(
          P(uc + a[0], a[1], foot),
          P(uc + a[0], a[1], bottom),
          P(uc + b[0], b[1], bottom),
          P(uc + b[0], b[1], foot),
          sp.color,
          0.8,
          0.8,
        )
      }
      obstacles.add(
        'pier',
        P(uc - length / 2, 0, bottom),
        P(uc + length / 2, 0, bottom),
        thick,
        foot - bottom,
        0,
      )
    }
    // Catwalk on the east face, continuous across the slot, with a mesh rail on its outer edge.
    // Seen on P1 only; the catwalks of P2-P6 and the platform of P6 are estimates.
    const cat = pier.catwalk
    const floor = (u: number) => capTop(u) - cat.drop
    const rows = [...north, ...south]
    const depthOf = (u: number) => read(rows, u / kk)
    const [from, to] = [(tN + 0.2) * kk, (tS - 0.2) * kk]
    const n = Math.max(1, Math.ceil((to - from) / 4))
    const walk = Array.from({ length: n + 1 }, (_, i) => lerp(from, to, i / n))
    for (let i = 1; i < walk.length; i++) {
      const [ua, ub] = [walk[i - 1], walk[i]]
      const onFloor = (u: number, v: number) => P(u, v, floor(u))
      works.quad(
        onFloor(ua, half),
        onFloor(ua, half + cat.width),
        onFloor(ub, half + cat.width),
        onFloor(ub, half),
        color('grating'),
        0.8,
        0.8,
      )
      // Dark edge channel under the outer side.
      works.quad(
        onFloor(ua, half + cat.width),
        P(ua, half + cat.width, floor(ua) - 0.25),
        P(ub, half + cat.width, floor(ub) - 0.25),
        onFloor(ub, half + cat.width),
        color('grating'),
        0.7,
        0.7,
      )
      obstacles.add(
        'pier',
        onFloor(ua, half + cat.width / 2),
        onFloor(ub, half + cat.width / 2),
        cat.width + 0.1,
        -0.15,
        1.45,
      )
    }
    fence(
      rails,
      walk.map((u) => P(u, half + cat.width, floor(u))),
    )
    // Brackets, every 3 m, where the cap is deep enough to carry them: from `bracketDrop` under the
    // top of the cap up to the catwalk.
    const bracketDrop = 1.75
    for (let u = from; u < to; u += 3)
      if (depthOf(u) >= bracketDrop)
        works.beam(
          P(u, half, capTop(u) - bracketDrop),
          P(u, half + 0.9, floor(u) - 0.02),
          0.08,
          color('grating'),
        )
    if (sp.tip > 0) {
      const c = sp.s0 + sp.m * tS,
        rim = f.rim(c, 1),
        t1 = rim + sp.tip,
        w = pier.platform / 2,
        y = floor(tS * kk)
      const at = (s: number, t: number): Point => {
        const q = f.at(s, t, 0)
        return [q[0], y, q[2]]
      }
      works.quad(
        at(c - w, rim - 0.3),
        at(c - w, t1),
        at(c + w, t1),
        at(c + w, rim - 0.3),
        color('grating'),
        0.8,
        0.8,
      )
      const outline = [at(c - w, rim), at(c - w, t1), at(c + w, t1), at(c + w, rim)]
      for (let i = 1; i < outline.length; i++) {
        const [a, b] = [outline[i - 1], outline[i]]
        works.quad(a, lift(a, -0.25), lift(b, -0.25), b, color('grating'), 0.7, 0.7)
      }
      fence(rails, outline)
      obstacles.add(
        'pier',
        at(c - w, (rim - 0.3 + t1) / 2),
        at(c + w, (rim - 0.3 + t1) / 2),
        t1 - rim + 0.6,
        -0.15,
        1.45,
      )
    }
  }
}

/** An abutment stands on its joint, and on the end of the carried range where that lies further in. */
function abutment({ f, works, obstacles, ground }: Bridge, a: Abutment) {
  const TOP = -0.3
  const tA = f.rim(a.edge, -1) + abutments.inset,
    tB = f.rim(a.edge, 1) - abutments.inset
  const kink = (a.edge - a.line.s0) / a.line.m
  const ts = new Set<number>([tA, tB])
  for (let t = Math.ceil(tA); t < tB; t++) ts.add(t)
  for (const t of [kink, ...boxes.flatMap(([b0, b1]) => [b0, b1, b0 - lean, b1 + lean])])
    if (t > tA && t < tB) ts.add(t)
  const list = [...ts].sort((x, y) => x - y)
  const seat = (s: number) => -depthAt(s) - pier.bearing
  // A foot half a metre below the ground, or below the given height where the ground is higher.
  const foot = (s: number, t: number, h: number): Point => {
    const p = f.at(s, t, h)
    return [p[0], Math.min(ground(p), p[1]) - abutments.embed, p[2]]
  }
  const yaw = signedYaw(f.at(a.line.s0, 0, 0), f.at(a.line.s0 + a.line.m, 1, 0))
  for (const [b0, b1] of boxes) {
    const t = (b0 + b1) / 2,
      s = a.B(t) + a.toward * pier.bearing
    bearing(works, f.at(s, t, 0), s, yaw)
  }
  for (let i = 1; i < list.length; i++) {
    const [ta, tb] = [list[i - 1], list[i]]
    const at = (t: number) => {
      const [B, F, E] = [a.B(t), a.F(t), a.edge]
      return { B, F, E, hb: seat(B), hf: seat(F) }
    }
    const [A, C] = [at(ta), at(tb)]
    // The front face, from the foot up to the seat.
    works.quad(
      foot(A.F, ta, A.hf),
      f.at(A.F, ta, A.hf),
      f.at(C.F, tb, C.hf),
      foot(C.F, tb, C.hf),
      color('concrete'),
      0.62,
    )
    works.quad(
      f.at(A.B, ta, A.hb),
      f.at(A.F, ta, A.hf),
      f.at(C.F, tb, C.hf),
      f.at(C.B, tb, C.hb),
      color('concrete'),
      0.75,
    )
    works.quad(
      f.at(A.B, ta, A.hb),
      f.at(A.B, ta, TOP),
      f.at(C.B, tb, TOP),
      f.at(C.B, tb, C.hb),
      color('seat'),
      0.7,
    )
    works.quad(
      foot(A.E, ta, TOP),
      f.at(A.E, ta, TOP),
      f.at(C.E, tb, TOP),
      foot(C.E, tb, TOP),
      color('concrete'),
      0.6,
    )
  }
  for (const t of [tA, tB]) {
    const [B, F, E] = [a.B(t), a.F(t), a.edge]
    const [hb, hf] = [seat(B), seat(F)]
    works.quad(
      f.at(E, t, TOP),
      f.at(B, t, TOP),
      f.at(B, t, hb),
      f.at(E, t, hb),
      color('concrete'),
      0.66,
    )
    works.quad(f.at(E, t, hb), f.at(F, t, hf), foot(F, t, hf), foot(E, t, hb), color('concrete'), 0.66)
  }
  for (let t = tA; t < tB; t += 2) {
    const w = Math.min(2, tB - t),
      mid = t + w / 2
    const far = [t, mid, t + w]
      .map((x) => a.F(x))
      .reduce((x, y) => (a.toward > 0 ? Math.max(x, y) : Math.min(x, y)))
    const [p, q] = [f.at(a.edge, mid, 0), f.at(far, mid, 0)]
    const low = Math.min(...[a.edge, (a.edge + far) / 2, far].map((s) => ground(f.at(s, mid, 0))))
    obstacles.add('abutment', p, q, w, low - abutments.embed - p[1], TOP)
  }
}

/** White mesh fence of the catwalks and platforms along a line of points: posts, three rails and
 * thin bars. */
function fence(b: Batch, line: Point[]) {
  const cat = pier.catwalk,
    hue = color('mesh')
  const [h0, h1, h2] = cat.rails
  let next = 0
  for (let i = 1; i < line.length; i++) {
    const [a, c] = [line[i - 1], line[i]]
    const length = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2])
    if (length < 1e-6) continue
    const dx = (c[0] - a[0]) / length,
      dz = (c[2] - a[2]) / length
    const at = (d: number, h: number, w = 0): Point => [
      a[0] + ((c[0] - a[0]) * d) / length + dx * w,
      a[1] + ((c[1] - a[1]) * d) / length + h,
      a[2] + ((c[2] - a[2]) * d) / length + dz * w,
    ]
    for (const h of [h0, h1, h2]) b.line(at(0, h), at(length, h), 0.04, 0.04, hue)
    let d = next
    for (; d <= length; d += cat.post) b.beam(at(d, 0), at(d, h2), 0.05, hue)
    next = d - length
    for (let e = 0; e < length; e += cat.mesh)
      b.quad(at(e, h0, -0.006), at(e, h2, -0.006), at(e, h2, 0.006), at(e, h0, 0.006), hue)
  }
}
