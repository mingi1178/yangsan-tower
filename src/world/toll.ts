import * as T from 'three'
import type { City, XZ } from '../model'
import { Plaza, split } from '../sim/toll'
import { Batch, clamp, lerp, surface } from './batch'
import type { Obstacles } from './collision'
import type { Lamp } from './night'
import { canopy, roofline, tollOffice } from './tollCanopy'
import { tollSigns } from './tollSigns'
import { asphalt, mix3 } from './transport'

// Every mapped link with a part inside the plaza.
const links = [
  37377941, 468186413, 957203199, 468186412, 37377948, 37377942, 468186415, 468186414, 229395187,
  37377943,
]
const ice = 0xe2e2da,
  yellow = 0xf1b43a,
  grey = 0x8c979b,
  black = 0x2e3536,
  blue = 0x3b9ec6,
  red = 0xbb5546,
  kerb = 0xb8b5a9,
  concrete = 0xa9a599
// Remove the original line-width guardrails and painted edges only inside
// the plaza. Preserve the road heights and bridge support mask.
export function reservePlaza(city: City) {
  const { rows } = city.toll
  const axes = new Plaza(city.toll)
  for (const road of city.roads) {
    if (!links.includes(road.id)) continue
    road.edge = road.points.slice(1).map((next, i) => {
      const middle = mix3(road.points[i], next, 0.5)
      const u = axes.along(middle)
      const inside =
        u > rows[0][0] - 1 && u < rows[rows.length - 1][0] + 1 && Math.abs(axes.across(middle)) < 26
      const edge = road.edge?.[i] ?? 15
      return inside ? edge & 20 : edge
    })
  }
}

export function tollGate(
  host: T.Group,
  city: City,
  mark: Batch,
  lights: Batch,
  lamps: Lamp[],
  obs: Obstacles,
) {
  const site = city.toll,
    { rows } = site,
    p = new Plaza(site),
    b = new Batch(),
    deck = new Batch()
  const first = rows[0][0],
    last = rows[rows.length - 1][0],
    pace = rows[1][0] - first
  // Kerbs, edge lines and median of one surveyed section. The surface joins
  // the two mapped directions, which keep their own levels.
  const section = (u: number) => {
    const f = clamp((u - first) / pace, 0, rows.length - 1)
    const i = Math.min(Math.floor(f), rows.length - 2)
    const [, lo, north, insideL, insideR, south, hi, v0, y0, v1, y1] = rows[i].map((v, k) =>
      lerp(v, rows[i + 1][k], f - i),
    )
    const at = (v: number, dy = 0) =>
      p.position(u, lerp(y0, y1, clamp((v - v0) / (v1 - v0), 0, 1)) + 0.019 + dy, v)
    return { u, lo, north, insideL, insideR, south, hi, at }
  }
  type Section = ReturnType<typeof section>
  const ground = (u: number, v: number, h = 0) => section(u).at(v, h)
  const stroke = (path: XZ[], h: number, width: number, color: number, shift = 0) => {
    for (let i = 1; i < path.length; i++) {
      const [u0, v0] = path[i - 1],
        [u1, v1] = path[i]
      const n = Math.max(1, Math.ceil(Math.abs(u1 - u0) / 4))
      const at = (k: number) => ground(lerp(u0, u1, k / n), lerp(v0, v1, k / n) + shift, h)
      for (let k = 0; k < n; k++) mark.line(at(k), at(k + 1), width, 0, color)
    }
  }
  const rail = (l: Section, r: Section, v: number, w: number, h: number) => {
    for (const y of [h, h - 0.16]) b.beam(l.at(v, y), r.at(w, y), 0.07, 0xb4bbb8, 0.14)
    if (Math.round(l.u) % 4 === 0) b.cylinder(...l.at(v, -0.1), 0.07, h + 0.12, grey, 6)
  }

  const stations = [...new Set([...rows.map(([u]) => u), ...site.concrete])].sort((a, b) => a - b)
  const [from, to] = site.islands[split].slice(1)
  for (let i = 1; i < stations.length; i++) {
    const l = section(stations[i - 1]),
      r = section(stations[i])
    const middle = (l.u + r.u) / 2
    const slab = middle > site.concrete[0] && middle < site.concrete[1]
    for (const [v, w, x, z, side] of [
      [l.lo, l.insideL, r.lo, r.insideL, 0],
      [l.insideR, l.hi, r.insideR, r.hi, 1],
    ]) {
      if (slab) {
        // Subdivide the slab itself across the wheel tracks. Separate nearly
        // coincident surfaces alias from the gallery, 470 m from the gate.
        let A = l.at(v),
          D = r.at(x),
          shade = 1
        const next = (B: typeof A, C: typeof D, f = 1) => {
          deck.quad(A, B, C, D, 0x9c968c, shade, f)
          A = B
          D = C
          shade = f
        }
        for (let k = side ? split : 0; k < (side ? 8 : split); k++)
          for (const t of [-0.82, 0.82]) {
            const a = p.lane(k, l.u) + t,
              c = p.lane(k, r.u) + t
            next(l.at(a - 0.6), r.at(c - 0.6))
            next(l.at(a), r.at(c), k === site.closed ? 0.94 : 0.82)
            next(l.at(a + 0.6), r.at(c + 0.6))
          }
        next(l.at(w), r.at(z))
      } else
        deck.quad(l.at(v), l.at(w), r.at(z), r.at(x), side === 0 && middle < 0 ? 0x65686b : 0x757675)
      obs.add('plaza', l.at(v), l.at(w), 2.16, -0.81, 0.015)
    }
    for (const [v, w, side] of [
      [l.lo, r.lo, -1],
      [l.hi, r.hi, 1],
    ]) {
      // The drive to the office leaves across the northern kerb.
      if (side > 0 || middle < -44 || middle > -33) b.line(l.at(v), r.at(w), 0.3, 0.17, kerb)
      deck.quad(l.at(v), r.at(w), r.at(w, -0.66), l.at(v, -0.66), concrete)
      if (side < 0 && (middle < -62 || middle > 26)) {
        rail(l, r, v + 0.1, w + 0.1, 0.78)
        obs.add('plaza-edge', l.at(v), r.at(w), 0.41, 0, 0.92)
      }
    }
    // The median carries a guard rail and widens to a verge towards the
    // interchange. Painted stripes end it at Yangsan-daero.
    deck.quad(l.at(l.insideL), l.at(l.insideR), r.at(r.insideR), r.at(r.insideL), 0x8d8a82)
    if (middle < from - 1 || (middle > to + 11 && middle < 121)) {
      const wide = middle < -62
      const c = (l.insideL + l.insideR) / 2,
        d = (r.insideL + r.insideR) / 2
      const half = (q: Section) => Math.max(0.16, (q.insideR - q.insideL) / 2 - 0.35)
      b.quad(
        l.at(c - half(l), 0.13),
        l.at(c + half(l), 0.13),
        r.at(d + half(r), 0.13),
        r.at(d - half(r), 0.13),
        wide ? 0x8b6f56 : 0xa7a49a,
      )
      for (const s of [-1, 1]) {
        b.line(l.at(c + s * half(l)), r.at(d + s * half(r)), 0.14, 0.15, kerb)
        rail(l, r, c + s * 0.12, d + s * 0.12, 0.8)
      }
      obs.add('divider', l.at(c), r.at(d), 0.6, 0, 0.86)
    }
    if (slab && Math.round(l.u) % 8 === 0)
      mark.line(l.at(l.lo + 0.3, 0.022), l.at(l.hi - 0.3, 0.022), 0.043, 0, 0x756f69)
  }

  // Lines, dashes and coloured guide lines.
  const edge = (k: 'north' | 'south' | 'insideL' | 'insideR') =>
    rows.map(([u]): XZ => [u, section(u)[k]])
  for (const k of ['north', 'south'] as const) stroke(edge(k), 0.033, 0.18, ice)
  for (const k of ['insideL', 'insideR'] as const) {
    const beside = k === 'insideL' ? -0.12 : 0.12
    stroke(
      edge(k).filter(([u]) => u < from - 1),
      0.04,
      0.17,
      ice,
      beside,
    )
    stroke(
      edge(k).filter(([u]) => u > to + 1),
      0.04,
      0.17,
      ice,
      beside,
    )
  }
  for (const [u0, v0, u1, v1] of site.dashes) {
    const ends: XZ[] = [
      [u0, v0],
      [u1, v1],
    ]
    stroke(ends, 0.049, 0.15, ice)
  }
  for (const [kind, path] of site.guides) {
    if (kind === 'both') {
      stroke(path, 0.026, 0.2, red, -0.1)
      stroke(path, 0.026, 0.2, blue, 0.1)
    } else stroke(path, 0.026, 0.34, kind === 'red' ? red : blue)
  }
  for (const [u0, v0, u1, v1] of site.arrows) {
    const s = Math.sign(u1 - u0),
      neck = u1 - s * 2.1
    const v = lerp(v0, v1, (neck - u0) / (u1 - u0))
    mark.line(ground(u0, v0, 0.05), ground(neck, v, 0.05), 0.24, 0, ice)
    mark.tri(ground(neck, v - 0.5, 0.05), ground(u1, v1, 0.05), ground(neck, v + 0.5, 0.05), ice)
  }
  // Striped ends of the median on both sides of the gate.
  for (let u = to + 1.4; u < to + 10; u += 1.9)
    for (const s of [-1, 1]) {
      const { insideL, insideR } = section(u)
      const c = (insideL + insideR) / 2
      const half = (s * (insideR - insideL - 0.5)) / 2
      mark.quad(
        ground(u, c, 0.04),
        ground(u - 0.5, c, 0.04),
        ground(u - 1.3, c + half, 0.04),
        ground(u - 0.8, c + half, 0.04),
        ice,
      )
    }
  for (let u = 122; u < last - 1; u += 1.6) {
    const q = section(u),
      r = section(u + 1.1)
    if (q.insideR - q.insideL > 0.7)
      mark.line(r.at(r.insideL + 0.1, 0.04), q.at(q.insideR - 0.1, 0.04), 0.4, 0, ice)
  }
  // Detector loops were cut across the lanes.
  for (const [u, v0, v1] of [
    [-23.9, p.islands[3] + 1.3, p.islands[8] - 0.5],
    [22, p.islands[0] + 0.6, p.islands[2] - 1],
    [26.8, p.islands[0] + 0.6, p.islands[2] - 1],
    [28.9, p.islands[0] + 0.6, p.islands[2] - 1],
    [21.8, p.islands[2] + 1.1, p.islands[3] - 1.2],
  ])
    mark.line(ground(u, v0, 0.024), ground(u, v1, 0.024), 0.13, 0, 0x4c4a46)

  // A glazed noise screen on a concrete base shields the apartments.
  const wall = site.screen
  for (let i = 1; i < wall.length; i++) {
    const [u0, v0] = wall[i - 1],
      [u1, v1] = wall[i]
    const n = Math.max(1, Math.round(Math.hypot(u1 - u0, v1 - v0) / 4))
    for (let k = 0; k < n; k++) {
      const at = (f: number, h: number) => ground(lerp(u0, u1, f / n), lerp(v0, v1, f / n), h - 0.06)
      b.line(at(k, -0.7), at(k + 1, -0.7), 0.34, 1.52, concrete)
      b.line(at(k, 0.82), at(k + 1, 0.82), 0.07, 1.02, 0x566a6a)
      b.line(at(k, 1.84), at(k + 1, 1.84), 0.15, 1.24, k % 2 ? 0xb9bbb6 : 0xb3b6b1)
      for (const h of [0.84, 1.84, 3.08]) b.beam(at(k, h), at(k + 1, h), 0.11, 0x75818a, 0.2)
      b.beam(at(k, 0.8), at(k, 3.14), 0.17, 0x75818a, 0.2)
      obs.add('noise-wall', at(k, 0), at(k + 1, 0), 0.36, -0.6, 3.16)
    }
  }

  canopy(host, p, site, b, lights, obs)
  tollOffice(
    city.buildings.find((h) => h.id === 'toll-office')!,
    p,
    b,
    lights,
    obs,
  )
  tollSigns(host, p, site, b, (u, v) => ground(u, v, 0.06))
  islands(p, site, b, mark, obs, ground)

  // Lamps below the vault light every lane.
  for (let j = 0; j < 8; j++)
    for (const u of [-2.6, 2.6]) {
      const h = roofline.crest - 0.72
      lights.box(...p.above(u, h, p.mid(j)), 1.7, 0.1, 0.3, 0xf5f2d4, p.angle)
      lamps.push({ bulb: p.above(u, h - 0.1, p.mid(j)), height: h - 0.1 })
    }
  deck.add(host, asphalt(), 'toll-paving', false)
  b.add(host, surface(), 'namyangsan-gate')
  if (last < 108 || first > -110) throw new Error('요금소 연결도로 범위 오류')
}

/** Concrete parapets, blue kerbs and the machines between the lanes. */
function islands(
  p: Plaza,
  site: City['toll'],
  b: Batch,
  mark: Batch,
  obs: Obstacles,
  ground: (u: number, v: number, h?: number) => [number, number, number],
) {
  const at = (u: number, h: number, v: number) => p.above(u, h, v)
  const block = (u: number, h: number, v: number, w: number, t: number, d: number, c: number) =>
    b.box(...at(u, h, v), w, t, d, c, p.angle)
  const navy = 0x2f62a8,
    pipe = 0x3a7fbd
  const post = (u: number, v: number, h: number) => {
    for (let k = 0; k < 4; k++)
      b.cylinder(...at(u, 0.1 + (h * k) / 4, v), 0.15, h / 4, k % 2 ? black : yellow, 8, 0.15, k === 3)
  }
  const nose = (tip: number, s: number, d: number) => {
    // Striped block, white wedge and yellow posts face the traffic.
    block(tip - 0.45 * s, 0.6, d, 0.9, 0.95, 1.5, yellow)
    for (const dir of [-1, 1])
      for (const h of [0.45, 0.85])
        b.beam(
          at(tip + 0.02 * s, h + 0.2, d),
          at(tip + 0.02 * s, h - 0.22, d + dir * 0.7),
          0.07,
          black,
          0.17,
          true,
        )
    block(tip - 1.7 * s, 0.45, d, 1.6, 0.66, 1.36, 0xe9e8e1)
    for (const dir of [-1, 1]) {
      post(tip - 3 * s, d + 0.5 * dir, 1.35)
      block(tip - 4 * s, 0.87, d + 0.44 * dir, 0.42, 1.55, 0.42, yellow)
    }
    obs.add('toll-nose', at(tip - 4.3 * s, 0, d), at(tip + 0.05 * s, 0, d), 1.5, 0, 1.66)
  }
  for (const [i, [d, low, high]] of site.islands.entries()) {
    if (i === 0 || i === 8) {
      // Guard rails and movable plastic barriers close the outer lanes.
      for (let u = low; u < high - 0.5; u += 4) {
        const next = Math.min(high, u + 4)
        for (const h of [0.72, 0.56]) b.beam(at(u, h, d), at(next, h, d), 0.07, 0xb4bbb8, 0.14)
        b.cylinder(...at(u, -0.05, d), 0.07, 0.86, grey, 6)
      }
      obs.add('plaza-edge', at(low, 0, d), at(high, 0, d), 0.3, 0, 0.86)
      const row = i === 0 ? [-9, 13, -0.7] : [-30, -13, 0.7]
      for (let u = row[0]; u < row[1]; u += 1.55) {
        const c = i === 0 ? 0xe9b429 : Math.round((u - row[0]) / 1.55) % 2 ? 0xe8e4da : 0xcf4a38
        block(u, 0.22, d + row[2], 1.45, 0.44, 0.46, c)
        block(u, 0.62, d + row[2], 1.45, 0.38, 0.24, c)
      }
      obs.add('plaza-edge', at(row[0] - 0.7, 0, d + row[2]), at(row[1], 0, d + row[2]), 0.46, 0, 0.85)
      continue
    }
    const middle = (low + high) / 2,
      long = high - low
    block(middle, 0.07, d, long, 0.2, 1.62, concrete)
    obs.add('island', at(low, 0, d), at(high, 0, d), 2.14, 0, 0.9)
    for (const s of [-1, 1]) {
      block(middle, 0.08, d + s * 0.94, long, 0.2, 0.26, navy)
      // Parapets leave room for the booth under the roof.
      for (const [u0, u1] of [
        [low + 1, 1.8],
        [4, high - 1],
      ]) {
        if (u1 - u0 < 1) continue
        block((u0 + u1) / 2, 0.5, d + s * 0.8, u1 - u0, 0.72, 0.18, 0xa39f94)
        const n = Math.max(1, Math.round((u1 - u0) / 2.6))
        for (const h of [1.14]) b.beam(at(u0, h, d + s * 0.8), at(u1, h, d + s * 0.8), 0.055, pipe)
        for (let k = 0; k <= n; k++) {
          const u = lerp(u0, u1, k / n)
          b.beam(at(u, 0.84, d + s * 0.8), at(u, 1.14, d + s * 0.8), 0.045, pipe)
        }
      }
      // Edge lines end in a painted point with chevrons beyond both noses.
      const tip = s < 0 ? low : high
      const point = tip + s * 5.6
      for (const dir of [-1, 1]) {
        mark.line(ground(low, d + dir * 1.32, 0.04), ground(high, d + dir * 1.32, 0.04), 0.13, 0, ice)
        mark.line(ground(tip, d + dir * 1.32, 0.04), ground(point, d, 0.04), 0.14, 0, ice)
        for (const k of [0.9, 2.3, 3.7]) {
          const reach = 1.12 * (1 - k / 5.6)
          const q = (u: number, v: number) => ground(tip + s * (k + u), d + dir * v, 0.04)
          mark.quad(q(0.75, 0), q(0.25, 0), q(-0.45, reach), q(0.05, reach), ice)
        }
      }
    }
    if (i <= split) nose(high, 1, d)
    if (i >= split) nose(low, -1, d)

    // Booth with dark windows below a rust-coloured band.
    block(2.9, 0.62, d, 1.9, 0.9, 1.25, 0xd4d5d0)
    block(2.9, 1.5, d, 1.84, 0.88, 1.19, 0x33434a)
    for (const u of [1.99, 2.9, 3.81])
      for (const s of [-1, 1]) block(u, 1.5, d + s * 0.6, 0.08, 0.9, 0.08, 0xd4d5d0)
    block(2.9, 2.24, d, 1.96, 0.6, 1.31, 0xb5522d)
    block(2.9, 2.57, d, 2.1, 0.08, 1.45, 0xc9c9c2)
    obs.add('toll-booth', at(1.9, 0, d), at(3.9, 0, d), 1.5, 0, 2.65)
    if (i < split) {
      block(7.5, 0.99, d, 0.8, 1.64, 0.7, 0x2b5f9e)
      block(7.5, 1.35, d, 0.83, 0.4, 0.5, 0x1d2529)
      block(8.9, 0.9, d, 0.36, 1.4, 0.36, 0x4c9bc4)
      obs.add('toll-reader', at(7.1, 0, d), at(9.1, 0, d), 0.76, 0, 1.85)
    }
    // Round planters stand on the approach.
    const s = i < split ? 1 : -1
    const from = s > 0 ? high : -low
    for (let u = from - 7.5; u > from - 18 && u > 11; u -= 2.6) {
      b.cylinder(...at(u * s, 0.17, d), 0.27, 0.5, 0x8d8a82, 9, 0.44)
      b.cylinder(...at(u * s, 0.62, d), 0.4, 0.26, 0x5c5a39, 8, 0.2)
    }
  }
  // Lane 4 is closed by a striped arm, as in every picture of the gate.
  const v0 = p.islands[site.closed] + 1,
    v1 = p.islands[site.closed + 1] - 1
  for (let k = 0; k < 6; k++)
    b.beam(
      at(-21.7, 0.98, lerp(v0, v1, k / 6)),
      at(-21.7, 0.98, lerp(v0, v1, (k + 1) / 6)),
      0.07,
      k % 2 ? ice : 0xc8402f,
      0.12,
    )
  block(-21.7, 0.65, v0 - 0.1, 0.32, 1.1, 0.32, yellow)
  // Small customer office beyond the gate.
  block(64.5, 1.3, 21.5, 4.4, 2.6, 2.4, 0xe4e3dc)
  block(64.5, 1.55, 20.27, 3.2, 1, 0.06, 0x3c5059)
  for (let k = 0; k < 8; k++)
    b.quad(
      at(62.3 + k * 0.55, 2.55, 20.3),
      at(62.85 + k * 0.55, 2.55, 20.3),
      at(62.85 + k * 0.55, 2.15, 19.35),
      at(62.3 + k * 0.55, 2.15, 19.35),
      k % 2 ? 0xf1eee6 : 0xc8453a,
    )
  obs.add('toll-kiosk', at(62.3, 0, 21.5), at(66.7, 0, 21.5), 2.4, 0, 2.65)
  // Orange posts keep the lanes apart in front of the electronic gates.
  for (const lane of [4, 5, 7])
    for (let j = 0; j < 8; j++) {
      const u = site.islands[lane][1] - 6.4 - j * 2.4
      const v = p.islands[lane] + 0.1
      b.cylinder(...ground(u, v), 0.094, 0.79, 0xe6613e, 7, 0.087)
      b.cylinder(...ground(u, v, 0.54), 0.099, 0.147, ice, 7)
    }
}
