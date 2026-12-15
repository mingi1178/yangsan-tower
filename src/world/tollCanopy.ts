import type * as T from 'three'
import type { Building, Point, TollSite } from '../model'
import type { Plaza } from '../sim/toll'
import { Batch, lerp } from './batch'
import type { Obstacles } from './collision'
import { label } from './signs'

const white = 0xe8e8e2,
  sky = 0x74c3df,
  brown = 0x4a4340,
  steel = 0xb9c0c1

// Heights above the pavement below the roof, measured in road-view pictures.
export const roofline = { valley: 5.35, crest: 6.15, top: 7.05, edge: 6.05 }
const deck = 6.25
// The apartment end of the roof is a later, flat extension.
const flat = 18

/** Lower edge of the scalloped fascia. Its arches spring from every second
 * island, where the columns stand. */
function soffit(p: Plaza, v: number) {
  if (v > flat) return 6.3
  const { valley, crest } = roofline
  const piers = [1, 3, 5, 7].map((i) => p.islands[i])
  const bay = piers[1] - piers[0]
  let lo = piers[0] - bay,
    hi = piers[0]
  for (let i = 1; i < piers.length && v > hi; i++) [lo, hi] = [hi, piers[i]]
  if (v > hi) [lo, hi] = [hi, hi + bay]
  const t = (v - lo) / (hi - lo)
  return valley + (crest - valley) * (1 - (t * 2 - 1) ** 2)
}

export function canopy(
  host: T.Group,
  p: Plaza,
  site: TollSite,
  b: Batch,
  lights: Batch,
  obs: Obstacles,
) {
  const at = (u: number, h: number, v: number) => p.above(u, h, v)
  const box = (u: number, h: number, v: number, l: number, t: number, w: number, c: number) =>
    b.box(...at(u, h, v), l, t, w, c, p.angle)
  const span = site.w / 2,
    { top, edge } = roofline

  // Flat white roof, sky-blue edges and a dark slatted vault below.
  const marks = [...new Set([-span, ...p.islands, flat, flat + 0.01, span])]
    .filter((v) => v >= -span && v <= span)
    .sort((a, b) => a - b)
  const rim: number[] = []
  for (let i = 1; i < marks.length; i++) {
    const n = Math.max(1, Math.round((marks[i] - marks[i - 1]) / 0.9))
    for (let j = 0; j < n; j++) rim.push(lerp(marks[i - 1], marks[i], j / n))
  }
  rim.push(span)
  b.quad(at(-edge, top, -span), at(-edge, top, flat), at(edge, top, flat), at(edge, top, -span), white)
  b.quad(
    at(-edge, 6.75, flat),
    at(-edge, 6.75, span),
    at(edge, 6.75, span),
    at(edge, 6.75, flat),
    white,
  )
  b.quad(at(-edge, 6.75, flat), at(-edge, top, flat), at(edge, top, flat), at(edge, 6.75, flat), sky)
  for (let i = 1; i < rim.length; i++) {
    const v = rim[i - 1],
      w = rim[i]
    const h = soffit(p, v + 1e-4),
      k = soffit(p, w - 1e-4),
      hi = w > flat + 0.005 ? 6.75 : top
    b.quad(
      at(-edge, h + 0.03, v),
      at(-edge, k + 0.03, w),
      at(edge, k + 0.03, w),
      at(edge, h + 0.03, v),
      brown,
      0.82,
      0.82,
    )
    for (const s of [-1, 1]) {
      b.quad(
        at(edge * s, h, v),
        at(edge * s, hi, v),
        at(edge * s, hi, w),
        at(edge * s, k, w),
        sky,
        0.92,
        1.04,
      )
      b.beam(at((edge + 0.05) * s, h + 0.05, v), at((edge + 0.05) * s, k + 0.05, w), 0.13, white, 0.15)
      b.beam(at((edge + 0.04) * s, hi, v), at((edge + 0.04) * s, hi, w), 0.16, white, 0.12)
    }
  }
  for (const s of [-1, 1]) {
    const v = span * s,
      lo = s < 0 ? soffit(p, -span) : 6.3,
      hi = s < 0 ? top : 6.75
    b.quad(at(-edge, lo, v), at(-edge, hi, v), at(edge, hi, v), at(edge, lo, v), sky, 0.92, 1.04)
    b.beam(at(-edge, hi, v), at(edge, hi, v), 0.16, white, 0.12)
  }
  // Slats follow the vault. Lamps sit above the middle of each lane.
  for (let u = -5.4; u < 5.5; u += 1.8)
    for (let i = 1; i < rim.length; i++)
      b.beam(
        at(u, soffit(p, rim[i - 1] + 1e-4), rim[i - 1]),
        at(u, soffit(p, rim[i] - 1e-4), rim[i]),
        0.07,
        0x37312f,
        0.05,
      )
  for (const i of [1, 3, 5, 7]) {
    const v = p.islands[i]
    b.cylinder(...at(4.6, 0.1, v), 0.25, 5.3, white, 12, 0.25, false)
    box(-3.4, 2.75, v, 0.42, 5.3, 0.42, 0x3f3835)
    obs.add('toll-post', at(4.35, 0, v), at(4.85, 0, v), 0.5, 0, 5.4)
    obs.add('toll-post', at(-3.61, 0, v), at(-3.19, 0, v), 0.42, 0, 5.4)
  }
  obs.add('toll-roof', at(0, 0, -span), at(0, 0, span), edge * 2 + 0.2, 5.3, 7.15)

  // The name stands on the roof, in the same order from both approaches.
  for (const [v, w] of [
    [0, 5.4],
    [-5.45, 4.9],
  ])
    box(-0.65, 9.95, v, 0.5, 2.1, w, sky)
  for (const v of [-7.4, -5.4, -3.4, -2.2, 0, 2.2]) {
    b.beam(at(-0.65, top, v), at(-0.65, 9.1, v), 0.12, steel)
    b.beam(at(0.9, top, v), at(-0.65, 9.4, v), 0.08, steel)
  }
  for (const sign of [-1, 1])
    for (const korean of [true, false]) {
      const name = label(
        host,
        at(-0.65 + 0.27 * sign, 9.95, korean === sign > 0 ? 0 : -5.45),
        korean === sign > 0 ? 5.2 : 4.7,
        korean ? 1.9 : 1.5,
        p.angle - (sign * Math.PI) / 2,
        korean ? '남양산' : 'South Yangsan',
        '',
        '#74c3df',
        '#fffef6',
        0.3,
      )
      name.material.polygonOffset = true
      name.material.polygonOffsetFactor = -1
      name.material.polygonOffsetUnits = -3
    }
  obs.add('toll-name', at(-0.65, 0, -8), at(-0.65, 0, 2.8), 0.7, 8.8, 11.1)
  footbridge(p, site, b, lights, obs)
}

/** Staff cross all lanes on a covered bridge beside the roof. Steep stairs
 * lead down to every second island. */
function footbridge(p: Plaza, site: TollSite, b: Batch, lights: Batch, obs: Obstacles) {
  const at = (u: number, h: number, v: number) => p.above(u, h, v)
  const box = (u: number, h: number, v: number, l: number, t: number, w: number, c: number) =>
    b.box(...at(u, h, v), l, t, w, c, p.angle)
  const [u0, u1, v0, v1] = site.passage
  const middle = (u0 + u1) / 2,
    wide = u1 - u0
  box(middle, deck - 0.15, (v0 + v1) / 2, wide, 0.3, v1 - v0, 0xc3c6c3)
  box(middle, deck + 0.015, (v0 + v1) / 2, wide - 0.2, 0.03, v1 - v0, 0x8f938f)
  const n = Math.round((v1 - v0) / 3.4)
  const bay = (v1 - v0) / n
  const stairs: [number, boolean][] = [2, 4, 6, 8].map((i) => [
    p.islands[i] - (i < 8 ? 0.45 : 0),
    i < 8,
  ])
  for (const u of [u0, u1]) {
    for (let i = 0; i <= n; i++) {
      const v = v0 + i * bay
      b.beam(at(u, deck - 0.3, v), at(u, 8.4, v), 0.11, white)
    }
    for (let i = 0; i < n; i++) {
      const v = v0 + i * bay
      for (const h of [deck + 0.06, deck + 0.62, deck + 1.1])
        b.beam(at(u, h, v), at(u, h, v + bay), h > deck + 1 ? 0.08 : 0.05, steel)
      // Pale sheets close the lower half of the railing.
      b.quad(
        at(u, deck + 0.1, v),
        at(u, deck + 0.6, v),
        at(u, deck + 0.6, v + bay),
        at(u, deck + 0.1, v + bay),
        0xa9c4cf,
        0.9,
        1,
      )
      for (let k = 1; k < 5; k++)
        b.beam(at(u, deck, v + (bay * k) / 5), at(u, deck + 1.1, v + (bay * k) / 5), 0.035, steel)
    }
  }
  // A cream polycarbonate roof rests on brown ribs.
  for (let i = 0; i < n * 2; i++) {
    const v = v0 + (i * bay) / 2,
      w = v + bay / 2
    const lip = u0 - 0.35,
      ridge = u1 + 0.25
    b.quad(at(lip, 8.42, v), at(lip, 8.42, w), at(middle, 8.72, w), at(middle, 8.72, v), 0xe4dfcf)
    b.quad(at(middle, 8.72, v), at(middle, 8.72, w), at(ridge, 8.5, w), at(ridge, 8.5, v), 0xe4dfcf)
    b.beam(at(lip, 8.39, v), at(middle, 8.69, v), 0.05, 0x6d5a45)
    b.beam(at(middle, 8.69, v), at(ridge, 8.47, v), 0.05, 0x6d5a45)
    if (i % 4 === 1) lights.box(...at(middle, 8.6, v), 0.16, 0.06, 1.1, 0xf3ecd2, p.angle)
  }
  for (const v of [...p.islands, v0 + 1.4]) {
    const low = v < p.islands[0] - 1 ? 0 : 0.1
    b.cylinder(...at(middle, low, v), 0.29, 0.5, white, 10, 0.2, false)
    b.cylinder(...at(middle, low + 0.5, v), 0.2, 4.6, white, 10, 0.2, false)
    b.cylinder(...at(middle, low + 5.1, v), 0.2, 0.85 - low, white, 10, 0.55, false)
    box(middle, deck - 0.4, v, wide, 0.2, 0.3, white)
    obs.add('toll-post', at(middle - 0.29, 0, v), at(middle + 0.29, 0, v), 0.58, 0, deck - 0.3)
  }
  obs.add('toll-bridge', at(middle, 0, v0), at(middle, 0, v1), wide + 0.6, deck - 0.5, 8.8)

  const flight = (from: Point, to: Point, width: number, dark: boolean, steps: number) => {
    const body = dark ? 0x4b4341 : white,
      tread = dark ? 0x6b625d : 0xc9ccc8
    const q = (t: number, dy: number): Point => [
      lerp(from[0], to[0], t),
      lerp(from[1], to[1], t) + dy,
      lerp(from[2], to[2], t),
    ]
    const run = Math.hypot(to[0] - from[0], to[2] - from[2])
    const nx = (-(to[2] - from[2]) / run) * (width / 2),
      nz = ((to[0] - from[0]) / run) * (width / 2)
    const angle = Math.atan2(to[2] - from[2], to[0] - from[0])
    const side = (c: Point, s: number): Point => [c[0] + nx * s, c[1], c[2] + nz * s]
    for (let i = 0; i < steps; i++) {
      const [x, y, z] = q((i + 0.5) / steps, 0)
      b.box(x, y, z, run / steps + 0.03, 0.05, width, tread, angle)
      if (dark) {
        const [a, h, c] = q((i + 0.96) / steps, 0)
        b.box(a, h + (to[1] - from[1]) * (-0.46 / steps) + 0.028, c, 0.05, 0.02, width, white, angle)
      }
    }
    for (const s of [-1, 1]) {
      b.beam(side(q(0, -0.08), s), side(q(1, -0.08), s), 0.06, body, 0.24)
      for (const h of [0.5, 1.0]) b.beam(side(q(0, h), s), side(q(1, h), s), 0.05, body)
      for (let i = 0; i <= 6; i++) b.beam(side(q(i / 6, 0), s), side(q(i / 6, 1), s), 0.045, body)
    }
  }
  for (const [v, dark] of stairs) {
    // Landing between the bridge and the edge of the roof, then the flight.
    const foot = 0.6,
      head = u1 + 0.75
    box((u1 + head) / 2, deck - 0.08, v, head - u1, 0.12, 1, 0x8f938f)
    flight(at(head, deck, v), at(foot, 0.16, v), 0.9, dark || v > flat, 28)
    for (let k = 0; k < 3; k++) {
      const a = lerp(head, foot, k / 3),
        c = lerp(head, foot, (k + 1) / 3)
      const h = lerp(deck, 0.16, k / 3),
        j = lerp(deck, 0.16, (k + 1) / 3)
      obs.add('toll-stair', at(a, 0, v), at(c, 0, v), 1.02, Math.max(0, j - 0.25), h + 1.05)
    }
  }
  // The northern stair has a half landing and a roof of its own.
  const north = v0 + 0.35
  const foot = -18.3,
    rest = -15.4
  flight(at(u0, deck, north), at(rest + 0.6, 2.95, north), 1.3, false, 15)
  box(rest, 2.9, north, 1.25, 0.12, 1.36, 0xc9ccc8)
  flight(at(rest - 0.6, 2.95, north), at(foot, 0.35, north), 1.3, false, 11)
  for (const s of [-1, 1]) {
    for (const [u, h] of [
      [u0, deck],
      [rest, 2.95],
    ])
      b.beam(
        at(u, h === deck ? h : 0, north + 0.68 * s),
        at(u, h + 2.15, north + 0.68 * s),
        0.09,
        white,
      )
  }
  b.quad(
    at(u0, 8.42, north - 0.8),
    at(u0, 8.42, north + 0.8),
    at(rest, 5.2, north + 0.8),
    at(rest, 5.2, north - 0.8),
    0xdcdcd2,
  )
  b.quad(
    at(rest, 5.2, north - 0.8),
    at(rest, 5.2, north + 0.8),
    at(foot + 0.8, 3.1, north + 0.8),
    at(foot + 0.8, 3.1, north - 0.8),
    0xdcdcd2,
  )
  for (const [a, c, lo, hi] of [
    [foot, rest, 0, 5.3],
    [rest, u0, 2.2, 8.5],
  ])
    obs.add('toll-stair', at(a, 0, north), at(c, 0, north), 1.6, lo, hi)
  // A ladder with a cage at the apartment end.
  const south = v1 + 0.4
  flight(at(u1 - 0.2, deck, south), at(-13.5, 0.05, south), 0.7, true, 24)
  obs.add('toll-stair', at(-13.5, 0, south), at(u1, 0, south), 0.8, 0, 7.3)
}

/** Single-storey office of the toll gate. Two wings with dark tiled slopes
 * flank a flat white hall. */
export function tollOffice(hall: Building, p: Plaza, b: Batch, lights: Batch, obs: Obstacles) {
  // The slab of the model stands 0.15 m above the yard.
  const floor = hall.h - 4.4
  const at = (u: number, h: number, v: number) => p.position(u, floor + h, v)
  const box = (u: number, h: number, v: number, l: number, t: number, w: number, c: number) =>
    b.box(...at(u, h, v), l, t, w, c, p.angle)
  const wall = 0xe4e2d8,
    tile = 0x24474b,
    glass = 0x3b5157,
    frame = 0xd9dcd8
  const body = (
    [a, c]: number[],
    [v, w]: number[],
    top: number,
    color = wall,
    low = hall.base - floor,
  ) => box((a + c) / 2, (top + low) / 2, (v + w) / 2, c - a, top - low, w - v, color)

  // West wing: white eaves band, two tiled slopes and a flat strip between.
  body([-36.2, -16.7], [-55.2, -43.9], 2.85)
  box(-26.45, 0.1, -49.5, 19.9, 0.5, 11.6, 0xa29f94)
  const slope = (u0: number, u1: number, v0: number, h0: number, v1: number, h1: number) => {
    b.quad(at(u0, h0, v0), at(u0, h1, v1), at(u1, h1, v1), at(u1, h0, v0), tile, 0.92, 1.06)
    const n = Math.round((u1 - u0) / 0.75)
    for (let i = 1; i < n; i++) {
      const u = lerp(u0, u1, i / n)
      b.beam(at(u, h0 + 0.03, v0), at(u, h1 + 0.03, v1), 0.09, 0x2f5458, 0.07)
    }
    for (let k = 1; k < 5; k++) {
      const v = lerp(v0, v1, k / 5),
        h = lerp(h0, h1, k / 5)
      b.beam(at(u0, h + 0.02, v), at(u1, h + 0.02, v), 0.05, 0x1c3b3f, 0.04)
    }
    // White gables close both ends of each slope.
    for (const u of [u0, u1]) {
      b.quad(at(u, 2.8, v0), at(u, h0, v0), at(u, h1 + 0.12, v1), at(u, 2.8, v1), wall, 0.92, 1)
      b.beam(at(u, h0 + 0.06, v0), at(u, h1 + 0.14, v1), 0.26, wall, 0.2)
    }
  }
  for (const [lo, hi] of [
    [-43.35, -48.3],
    [-55.75, -50.7],
  ]) {
    slope(-36.5, -16.6, lo, 3.5, hi, 4.7)
    const s = Math.sign(lo - hi)
    box(-26.55, 3.15, lo + s * 0.3, 20.1, 0.8, 0.7, white)
    box(-26.55, 2.71, lo - s * 0.1, 20.1, 0.08, 1.3, 0xbab8ae)
  }
  box(-26.55, 4.3, -49.5, 19.9, 0.5, 2.5, 0xe6e5df)
  // East wing around the entrance.
  body([-16.4, 0.2], [-50.5, -45.6], 4)
  body([-6.3, 0.2], [-45.6, -43.4], 4)
  body([-16.4, -13], [-45.6, -43.9], 4)
  box(-8.1, 4.02, -47, 16.5, 0.06, 7, 0xdededa)
  for (const [u, v, l, w] of [
    [-8.1, -43.5, 16.8, 0.24],
    [0.1, -47, 0.24, 7.2],
    [-16.4, -45.3, 0.24, 3.8],
  ])
    box(u, 4.2, v, l, 0.45, w, white)
  box(-9.65, 3.7, -44.5, 6.8, 0.6, 2.3, white)
  box(-8.1, 2.97, -43.3, 16.6, 0.85, 0.3, 0xefeee8)
  for (const h of [0.1, -0.08])
    box(-9.65, h - 0.06, -43.6 + (h < 0 ? 0.65 : 0.1), 6.6, 0.17, 1.9 + (h < 0 ? 1.1 : 0), 0xb7b2a6)
  slope(-13, -1.2, -55.6, 3.5, -50.8, 4.7)
  body([-13, -0.8], [-55.5, -50.5], 3.3)
  box(-7, 3.15, -55.85, 12.4, 0.7, 0.4, white)
  body([-17.2, -13], [-57.5, -50.8], 6.2, 0xdcdad0)
  box(-15.1, 6.28, -54.15, 4.4, 0.2, 6.9, white)
  body([0.2, 2], [-47, -45.3], 2.5, 0xd5d4cc)
  body([-1, 1], [-53, -50.5], 2.7, 0xd5d4cc)

  // Window bands and the glazed entrance.
  const window = (u: number, v: number, w: number, s: number, lo = 0.95, hi = 2.35) => {
    box(u, (lo + hi) / 2, v + 0.04 * s, w, hi - lo, 0.1, glass)
    box(u, hi + 0.04, v + 0.07 * s, w + 0.1, 0.08, 0.14, frame)
    box(u, lo - 0.04, v + 0.09 * s, w + 0.14, 0.08, 0.2, frame)
    const n = Math.max(1, Math.round(w / 1.2))
    for (let i = 0; i <= n; i++)
      box(u - w / 2 + (w * i) / n, (lo + hi) / 2, v + 0.08 * s, 0.07, hi - lo, 0.08, frame)
  }
  for (const u of [-33.4, -28.8, -24.2, -19.6]) {
    window(u, -43.9, 3.7, 1)
    window(u, -55.2, 3.7, -1)
  }
  window(-3, -43.4, 2.6, 1, 0.95, 2.2)
  window(-14.7, -43.9, 2.4, 1)
  for (const u of [-11, -8.4, -4.4]) window(u, -55.5, 1.8, -1)
  box(-9.65, 1.35, -45.55, 5.4, 2.7, 0.12, glass)
  for (const u of [-12.3, -10.9, -9.65, -8.4, -7]) box(u, 1.35, -45.47, 0.08, 2.7, 0.1, frame)
  box(-9.65, 2.1, -45.46, 5.4, 0.08, 0.1, frame)
  for (const u of [-11.6, -7.7]) lights.box(...at(u, 3.36, -44.4), 0.5, 0.06, 0.5, 0xffe2b0, p.angle)
  // Three flag poles beside the northern stair.
  for (const v of [-34.6, -33.9, -33.2])
    b.cylinder(...p.position(-20.6, floor - 1.3, v), 0.05, 8, steel, 6, 0.035)
  b.box(...p.position(-20.05, floor + 5.9, -33.9), 1.1, 0.74, 0.03, 0xf4f2ec, p.angle)
  b.box(...p.position(-20.05, floor + 5.98, -33.9), 0.36, 0.17, 0.04, 0xc2403c, p.angle)
  b.box(...p.position(-20.05, floor + 5.82, -33.9), 0.36, 0.17, 0.04, 0x2b4a86, p.angle)
  obs.add('toll-office', at(-17.2, 0, -54.15), at(-13, 0, -54.15), 6.9, 4, 6.4)
  obs.add('toll-office', at(-36.6, 0, -49.5), at(-16.5, 0, -49.5), 13, 0, 4.8)
}
