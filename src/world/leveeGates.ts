import type { Height, Point, Street, XZ } from '../model'
import works from '../../data/overrides/levee-works.json'
import { railing } from './architecturalKit'
import { lerp, pick, random, WATER } from './batch'
import { above, along, beside, dense, fence, gap, type Site, wall } from './leveeStairs'
import { parkFrame } from './parkCourt'

const concrete = 0xb9b8ae,
  wet = 0x66675f,
  grating = 0x6c777e,
  white = 0xe2e5e4

function rails(k: Site, path: Point[], pitch = 1.8) {
  for (let i = 1; i < path.length; i++) {
    railing(k.detail, path[i - 1], path[i], 1.05, pitch)
    k.obstacles.add('rail', path[i - 1], path[i], 0.08, 0, 1.1)
  }
}

type Platform = (typeof works.platforms)[number]
/** Hoist deck of a sluice on the river side of the crest. U runs from the
 * river to the crest, V along it. The bank falls away below the deck. */
export function platform(k: Site, plan: Platform, roads: Street[]) {
  const { x, z, w, d, deg, hoists } = plan
  const { a, p, flat } = parkFrame(k, x, z, deg)
  const y = above(roads, plan)
  const at = (u: number, v: number, h = 0) => flat(u, v, y + h)
  const low = Math.min(p(-w / 2, -d / 2)[1], p(-w / 2, d / 2)[1]) - 0.5
  k.solid.box(...at(0, 0, -0.17), w, 0.34, d, concrete, a)
  // Walls carry the two ends and the side towards the crest.
  for (const v of [-1, 1])
    k.solid.box(
      ...flat(0, v * (d / 2 - 0.2), (y - 0.3 + low) / 2),
      w - 0.3,
      y - 0.3 - low,
      0.36,
      0x9a998f,
      a,
    )
  for (const u of hoists ? [0.12 * w, w / 2 - 0.2] : [0.2 - w / 2, w / 2 - 0.2])
    k.solid.box(
      ...flat(u, 0, (y - 0.3 + low) / 2),
      0.36,
      y - 0.3 - low,
      d - 0.4,
      hoists ? 0x45494a : 0x9a998f,
      a,
    )
  k.obstacles.add('levee-gate', at(0, -d / 2), at(0, d / 2), w, low - y, 0)
  const [gw, gd, gu] = hoists ? [1.9, d - 2.2, 0.15] : [w - 0.4, d - 0.4, 0]
  k.detail.quad(
    at(gu - gw / 2, -gd / 2, 0.02),
    at(gu - gw / 2, gd / 2, 0.02),
    at(gu + gw / 2, gd / 2, 0.02),
    at(gu + gw / 2, -gd / 2, 0.02),
    hoists ? grating : 0x8a9499,
  )
  for (let i = 1; i < gd / 0.5; i++) {
    const v = i * 0.5 - gd / 2
    k.detail.line(at(gu - gw / 2, v, 0.03), at(gu + gw / 2, v, 0.03), 0.06, 0, 0x565f64)
  }
  const [l, r, n, s] = [0.1 - w / 2, w / 2 - 0.1, 0.1 - d / 2, d / 2 - 0.1]
  rails(k, [at(r, n), at(l, n), at(l, s), at(r, s)])
  rails(k, [at(r, hoists ? n + 2.2 : n), at(r, s)])
  if (!hoists) return
  // Gear boxes of the gates on one beam, a cabinet and a twin lamp.
  const u = w / 2 - 0.78
  k.solid.beam(at(u, 1 - d / 2, 0.34), at(u, d / 2 - 1.4, 0.34), 0.3, 0x8d989d, 0.22, true)
  for (let i = 0; i < hoists; i++) {
    const v = lerp(1.9 - d / 2, d / 2 - 2, i / (hoists - 1))
    k.solid.box(...at(u, v, 0.72), 0.5, 0.56, 0.66, white, a)
    k.solid.cylinder(...at(u, v, 0.98), 0.07, 0.85, 0x9fb0b8, 8)
    k.solid.cylinder(...at(u - 0.38, v, 0.62), 0.05, 0.3, 0x5c8f86, 6)
  }
  k.obstacles.add('levee-gate', at(u, 1 - d / 2), at(u, d / 2 - 1.4), 0.6, 0, 1.4)
  k.solid.box(...at(w / 2 - 0.55, 0.6 - d / 2, 0.95), 0.6, 1.8, 0.5, 0xb9cdd9, a)
  const [pu, pv] = [0.5 - w / 2, d / 2 - 1.1]
  k.solid.cylinder(...at(pu, pv, 0), 0.07, 4.4, 0x8d9a9f, 8, 0.05)
  for (const side of [-1, 1]) {
    k.solid.beam(at(pu, pv, 4.3), at(pu + side * 0.9, pv, 4.45), 0.05, 0x8d9a9f)
    k.solid.box(...at(pu + side * 0.95, pv, 4.45), 0.5, 0.1, 0.22, 0xdfe2df, a)
  }
  k.obstacles.add('post', at(pu - 0.08, pv), at(pu + 0.08, pv), 0.16, 0, 4.5)
}

/** The ground without the pits of the pools, up to the top of their walls. */
export function undug(ground: Height, roads: Street[]): Height {
  const pits = works.pools.map((s) => ({ beds: s.beds, top: above(roads, s) - 0.15 }))
  return (x, z) => {
    const pit = pits.find(({ beds }) => beds.some((ring) => gap(ring, x, z) < 2.5))
    return Math.max(ground(x, z), pit?.top ?? -Infinity)
  }
}

type Pool = (typeof works.pools)[number]
/** Vertical walls around water. The path keeps the water on its right. */
export function pool(
  k: Site,
  s: Pool,
  roads: Street[],
  lid: (path: XZ[], top: number, side: 1 | -1) => void,
) {
  const face = s.walls as XZ[],
    line = beside(face, -0.2),
    y = above(roads, s)
  wall(k.solid, line, 0.4, y, WATER - 0.9, wet, 0xc2c1b7)
  fence(k, 'levee-wall', line, 0.4, y, WATER - 0.9)
  lid(beside(face, -0.38), y - 0.04, -1)
  for (const [x, z] of dense(beside(face, 0.05) as number[][], 1.7))
    k.solid.box(x, (y - 0.2 + WATER - 0.6) / 2, z, 0.2, y - 0.2 - WATER + 0.6, 0.2, 0x7d7e75)
  for (const path of s.rails)
    rails(
      k,
      beside(path as XZ[], -0.2).map(([x, z]): Point => [x, y, z]),
    )
}

/** Outlet south of Namyangsan Station: the block with the gate hoists and
 * its painted reeds, a footbridge from the crest and a slab for the riverside
 * path in front of the pool, open towards the river in three bays. */
export function outfall(k: Site, roads: Street[]) {
  const r = random(437)
  for (const { way, ring, block, bridge, wings, rocks } of works.outfall) {
    const line = roads.find((road) => road.id === way)!.points
    const [nw, ne, se, sw] = ring
    // Both edges share the level of the path between them.
    const edge = (side: 0 | 1, t: number, drop: number): Point => {
      const [[a, b], [c, d]] = [
        [nw, sw],
        [ne, se],
      ].map(([p, q]) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)])
      const y = along(line, (a + c) / 2, (b + d) / 2)[0] - 0.03 - drop
      return side ? [c, y, d] : [a, y, b]
    }
    const west = (t: number, drop = 0) => edge(0, t, drop),
      east = (t: number, drop = 0) => edge(1, t, drop)
    const n = 10
    for (let i = 0; i < n; i++) {
      const [s, t] = [i / n, (i + 1) / n]
      // The face that casts the shadow lies well below the visible one.
      k.solid.quad(west(s, 0.4), east(s, 0.4), east(t, 0.4), west(t, 0.4), 0xcfc9be)
      k.detail.quad(west(s), east(s), east(t), west(t), 0xcfc9be)
      k.solid.quad(east(s, 0.55), east(s), east(t), east(t, 0.55), concrete, 0.72, 0.8)
      for (const side of [west, east]) k.solid.line(side(s), side(t), 0.24, 0.16, concrete)
    }
    // Dark bays between two piers and the abutments.
    const back = (t: number, y: number): Point => {
      const [x, , z] = east(t)
      return [x - 0.25, y, z]
    }
    k.solid.quad(
      back(0, WATER - 1),
      back(0, east(0)[1] - 0.5),
      back(1, east(1)[1] - 0.5),
      back(1, WATER - 1),
      0x24292a,
    )
    const angle = Math.atan2(se[1] - ne[1], se[0] - ne[0])
    for (const [t, w] of [
      [0.02, 0.9],
      [1 / 3, 0.6],
      [2 / 3, 0.6],
      [0.94, 2.6],
    ]) {
      const [x, y, z] = east(t, 0.5)
      k.solid.box(x - 0.2, (y + WATER - 1) / 2, z, w, y - WATER + 1, 0.6, 0x9f9e94, angle)
    }
    rails(
      k,
      [0, 0.25, 0.5, 0.75, 1].map((t) => east(t, -0.16)),
      1.2,
    )
    // Wing walls fall from both ends of the slab to the water.
    for (const [from, to] of wings) {
      const high = along(line, from[0], from[1])[0] - 0.05,
        run = Math.hypot(to[0] - from[0], to[1] - from[1])
      const top = (x: number, z: number) =>
        lerp(high, WATER + 0.3, Math.min(1, Math.hypot(x - from[0], z - from[1]) / run))
      wall(k.solid, dense([from, to], 1), 0.35, top, WATER - 1, concrete)
    }
    // Pale rubble in the current below the bays.
    for (let i = 0; i < 70; i++) {
      const t = r(),
        size = 0.14 + 0.24 * r() ** 2
      const [x, z] = [0, 1].map((j) => lerp(rocks[0][j], rocks[1][j], t) + (r() + r() - 1) * 1.9)
      const tone = pick([0xc3c2ba, 0xa8a79f, 0xd5d4cc], r())
      k.solid.cylinder(x, WATER - 0.4, z, size * 1.3, 0.46 + 0.16 * r(), tone, 5, size * 0.7)
    }

    const { x, z, w, d, deg, paint } = block,
      y = above(roads, block)
    const { a, p, flat } = parkFrame(k, x, z, deg)
    const at = (u: number, v: number, h = 0) => flat(u, v, y + h)
    const low =
      Math.min(...[-1, 1].flatMap((i) => [-1, 1].map((j) => p((i * w) / 2, (j * d) / 2)[1])), WATER) -
      0.4
    k.solid.box(...flat(0, 0, (y + low) / 2), w, y - low, d, white, a)
    k.obstacles.add('levee-gate', at(0, -d / 2), at(0, d / 2), w, low - y, 0.1)
    // Painted water and reeds on the lower part of every side.
    for (let side = 0; side < 4; side++) {
      const half = side % 2 ? d / 2 : w / 2,
        out = (side % 2 ? w : d) / 2 + 0.015,
        sign = side < 2 ? 1 : -1
      const q = (s: number, h: number) =>
        side % 2 ? at(sign * out, s * half, h) : at(s * half, sign * out, h)
      k.detail.quad(q(-1, low - y), q(-1, paint), q(1, paint), q(1, low - y), 0x8fb9d4, 1, 1.08)
      for (let s = -0.96; s < 0.96; s += 0.3 / half) {
        const h = paint + 0.35 + 1.2 * r(),
          tone = pick([0x7fb0c8, 0x9cc9c9, 0x6fa3b4, 0x86b79a], r())
        const [foot, tip] = [paint - 0.4, s + (r() - 0.5) * 0.12]
        k.detail.tri(q(s, foot), q(tip, h), q(s + 0.16 / half, foot), tone)
      }
    }
    const [l, e, m, o] = [0.12 - w / 2, w / 2 - 0.12, 0.12 - d / 2, d / 2 - 0.12]
    k.detail.quad(at(0.2, m, 0.02), at(0.2, o, 0.02), at(e, o, 0.02), at(e, m, 0.02), 0x4f575b)
    rails(k, [at(l, -1.2), at(l, m), at(e, m), at(e, o), at(l, o), at(l, 0.4)])
    for (const [u, v, bw, bd, h, tone] of [
      [-0.45, -0.2, 1.3, 2.8, 1.15, 0xecebe6],
      [-0.4, 3.55, 1.4, 2.7, 1.15, 0xecebe6],
      [-0.4, -4.15, 0.7, 2.6, 1.3, 0x4f9a7c],
    ])
      k.solid.box(...at(u, v, h / 2), bw, h, bd, tone, a)
    k.obstacles.add('levee-gate', at(-0.4, m), at(-0.4, o), 1.4, 0, 1.3)

    const [c, b] = bridge
    const deck = (t: number, side: number): Point => {
      const g = Math.atan2(b[1] - c[1], b[0] - c[0]) + Math.PI / 2
      const rise = lerp(Math.max(k.height(c[0], c[1]) + 0.1, y - 0.35), y, t)
      return [
        lerp(c[0], b[0], t) + side * 0.65 * Math.cos(g),
        rise,
        lerp(c[1], b[1], t) + side * 0.65 * Math.sin(g),
      ]
    }
    const lowered = ([u, h, v]: Point, by: number): Point => [u, h - by, v]
    k.solid.beam(lowered(deck(0, 0), 0.06), lowered(deck(1, 0), 0.06), 1.3, 0x8b99a3, 0.1, true)
    for (const side of [-1, 1]) {
      k.solid.beam(
        lowered(deck(0, side * 0.9), 0.22),
        lowered(deck(1, side * 0.9), 0.22),
        0.1,
        0x73838d,
        0.24,
      )
      rails(k, [deck(0, side), deck(1, side)], 1.5)
      const [u, h, v] = deck(0.53, side * 0.8)
      k.solid.beam([u, k.height(u, v) - 0.3, v], [u, h - 0.2, v], 0.14, 0x73838d)
    }
    k.obstacles.add('deck', deck(0, 0), deck(1, 0), 1.3, -0.35, 0)
  }
}
