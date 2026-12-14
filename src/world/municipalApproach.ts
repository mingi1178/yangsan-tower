import { lightPools, type Lamp } from './night'
import * as T from 'three'
import type { City, Height, Point } from '../model'
import { Batch, clamp, lerp, local, surface } from './batch'
import { move, signedYaw, asphalt as asphaltMaterial, pavers } from './transport'

// Survey frame. U is positive along the line to Nopo and V towards the
// apartment side of Yangsan-daero. Both the terrain cut and the deck use it.
const x0 = 1035.49,
  z0 = -948.99,
  az = (106.71 * Math.PI) / 180
const c = Math.cos(az),
  s = Math.sin(az)
const begin = -121.5,
  portal = 43.67,
  left = 8.627,
  right = 22.842

export const passage = `
  vec2 atStation=(vMapUv-.5)*vec2(12000.,-12000.)-vec2(${x0},${z0});
  vec2 st=vec2(dot(atStation,vec2(${c},${s})),dot(atStation,vec2(${-s},${c})));
  if(st.x>${begin} && st.x<${portal} && st.y>${left} && st.y<${right}) discard;
`

export function municipalApproach(
  host: T.Group,
  ground: Height,
  site: City['yangsanLine'],
  night: { value: number },
) {
  const lamps: Lamp[] = []
  const platform = new Batch(),
    paving = new Batch(),
    curbs = new Batch(),
    paint = new Batch(),
    glow = new Batch()
  const p = (u: number, y: number, v: number) => local(x0, y, z0, az, u, v)
  const level = (u: number, v: number) => {
    const [x, , z] = p(u, 0, v)
    return ground(x, z)
  }

  // Join the surveyed grades of the two one-way roads over the tunnel.
  // The DEM is up to 1.3 m below the deck at the stop line.
  const westY = [
    [42, -1.14],
    [45, -1.09],
    [55, -0.31],
    [63, 0.251],
    [68, 0.53],
    [72, 0.594],
    [130, 0.594],
    [140, 0.456],
    [150, 0.14],
    [155, 0.01],
  ]
  const eastY = [
    [111, 0.594],
    [119, 0.676],
    [124, 0.7],
    [132, 0.66],
    [141, 0.54],
    [150, 0.371],
    [155, 0.26],
  ]
  const top = (u: number, v: number, dy = 0): Point => {
    let h = level(u, v) + 0.124
    if (u > 40.25 && v > -15) {
      const grade = lerp(
        sample(u, westY),
        sample(u, eastY),
        clamp((u - 103) / 12, 0, 1) * clamp((23 - v) / 12, 0, 1),
      )
      h = Math.max(h, grade + 0.013)
    }
    return p(u, h + dy, v)
  }
  const border = (v: number) => (1000 - x0 + s * v) / c
  const concrete = 0xc6c6be,
    light = 0xe3e2d9,
    back = 0x838a87,
    graphite = 0x43515a,
    stripe = 0xeeeada,
    yellow = 0xf7c85b,
    asphalt = 0x727675,
    deep = 0x505654

  // Grade the middle pair below the surface. The flanking one-way streets
  // run at grade, on either side of the retaining walls. Coordinates reflect
  // the visible ramp, rather than the combined OSM lane-count envelope.
  const mid = (left + right) * 0.5
  const ramp = (u: number, v: number, dy = 0): Point => {
    const t = clamp((u - begin) / (portal - begin), 0, 1)
    return p(u, lerp(top(begin, v)[1], -7.68, t * t * (3 - 2 * t)) + dy, v)
  }
  const edge = (u: number, v: number, dy = 0) => top(Math.min(u, border(v) + 0.17), v, dy)
  const lane = (u: number, v: number, dy = 0): Point => {
    const q = top(u, v, dy)
    if (u < begin - 7 || u > begin || v < left - 0.1 || v > right + 0.1) return q
    q[1] = lerp(q[1], ramp(begin, v, dy)[1], (u + 7 - begin) / 7)
    return q
  }
  type Station = (u: number, v: number, h?: number) => Point
  function span(
    where: Station,
    u0: number,
    u1: number,
    v0: number,
    v1: number,
    col: number,
    h = 0,
    step = 3,
    whereBatch = platform,
  ) {
    const d = Math.max(1, Math.ceil((u1 - u0) / step)),
      w = Math.max(1, Math.ceil((v1 - v0) / 4.2))
    whereBatch.grid(d, w, col, (a, b) => [where(lerp(u0, u1, a), lerp(v0, v1, b), h), 1])
  }
  function mark(
    where: Station,
    u0: number,
    u1: number,
    v: number,
    col: number,
    width = 0.142,
    skip = 0,
  ) {
    const ds = skip || 2.7
    for (let u = u0; u < u1 - 0.085; u += ds) {
      const end = Math.min(u1, u + (skip ? ds * 0.435 : ds))
      paint.line(where(u, v, 0.041), where(end, v, 0.041), width, 0, col)
    }
  }
  const apron = 0xaca9a1
  span(edge, -134, 133, 1.78, left, asphalt)
  span(edge, -134, 68, right, 32.35, asphalt)
  span(lane, -134, begin, left, right, asphalt)
  span(ramp, begin, portal, left - 0.063, right + 0.063, deep)
  // Stop at the paved edges of the two roads in the central model.
  // Begin outside that model, at the end of the ramp.
  span(top, portal, 112, left - 0.09, 22.86, asphalt, 0.014)
  span(top, 112, 153, 9.81, 23.06, asphalt, 0.014)
  span(top, 69, 113, 1.78, 8.7, asphalt)
  for (const [v, h] of [
    [2.188, -1],
    [8.12, 1],
    [22.36, -1],
  ]) {
    mark(top, 131, 152, v + h * 0.02, h > 0 ? yellow : stripe, 0.135)
  }
  for (const v of [13.32, 18.43]) mark(top, 132, 152, v, stripe, 0.151, 6.74)
  span(edge, -134, 44, 32.35, 36.4, apron, 0.109, 2.45, paving)
  span(edge, -135, 134, -4.84, 1.78, 0xaeaaa1, 0.126, 2.45, paving)
  span(edge, -56.4, 52.35, -19.37, -4.84, 0xb0a89a, 0.124, 2.45, paving)
  span(edge, -41.4, 33.48, -25.31, -19.37, 0x908984, 0.123, 2.45, paving)
  span(edge, 52.35, 90, -14.54, -4.84, 0x829358, 0.034, 2.45, paving)
  // The thin verge and crossing at the end of the covered section.
  for (const [v, r] of [
    [32.35, 0.146],
    [1.78, -0.124],
  ]) {
    for (let u = -134; u < border(v); u += 3.47) {
      if (v < 3 && ((u > 70 && u < 90) || (u > -68 && u < -56))) continue
      const a = edge(u, v, 0.055),
        b = edge(u + 3.47, v, 0.055)
      curbs.line(a, b, 0.334, 0.112, concrete, r)
    }
  }
  for (const [v, sign] of [
    [left, -1],
    [right, 1],
  ]) {
    for (let j = 0; j < 48; j++) {
      const a = lerp(begin, portal, j / 48),
        b = lerp(begin, portal, (j + 1) / 48)
      const inner = v - sign * 0.029,
        outer = v + sign * 0.19
      const up = (u: number) => top(u, inner, 0.463)
      platform.quad(ramp(a, inner, -0.094), up(a), up(b), ramp(b, inner, -0.094), 0x9ea29c, 0.39, 0.87)
      curbs.line(top(a, v, -0.14), top(b, v, -0.14), 0.412, 0.627, concrete)
      curbs.line(top(a, v, 0.485), top(b, v, 0.485), 0.44, 0.056, light)
      if (j % 2 === 0) {
        curbs.beam(top(a, outer, 0.42), top(a, outer, 1.11), 0.093, graphite)
        if (j > 5) curbs.box(...top(a, v, 0.63), 0.143, 0.193, 0.112, 0xf0c56a, az)
      }
      for (const dz of [0.858, 1.114]) curbs.beam(top(a, outer, dz), top(b, outer, dz), 0.061, 0x748082)
      if (j % 3 === 2 && j > 12) {
        const pad = (u: number) => ramp(u, v - sign * 0.142, 1.617)
        curbs.line(pad(a + 0.83), pad(a + 2.52), 0.255, 0.202, graphite)
        glow.line(pad(a + 0.931), pad(a + 2.422), 0.293, 0.117, 0xffedc1)
        lamps.push({ bulb: pad(a + 1.48), height: 1.617 })
      }
    }
    mark(ramp, begin, portal, v - sign * 0.41, stripe)
    mark(ramp, begin, portal, (v + mid) * 0.5, stripe, 0.151, 7.37)
    mark(ramp, begin, portal, mid + sign * 0.355, yellow)
  }
  for (let u = begin; u < portal; u += 3.9) {
    curbs.line(ramp(u, mid, 0.003), ramp(Math.min(portal, u + 3.9), mid, 0.003), 0.419, 0.722, 0xacaea4)
  }
  // Concrete mouth below the intersection, with a shaded return and
  // progressively recessed lamps inside the entrance.
  const cap = portal - 0.34
  const sill = (v: number) => p(cap, -2.05, v)
  platform.quad(ramp(portal, left), sill(left), sill(right), ramp(portal, right), 0x10191e)
  curbs.box(...p(cap + 0.083, -1.41, mid), 0.951, 1.451, right - left + 0.65, concrete, az)
  curbs.box(...p(cap - 0.455, -1.306, mid), 0.178, 0.62, right - left, 0x616766, az)
  for (const sign of [-1, 1]) {
    const v = mid + sign * 3.41
    glow.box(...p(cap - 0.17, -2.207, v), 0.425, 0.19, 2.593, 0xffdfaa, az)
    for (let j = 0; j < 6; j++)
      curbs.box(...p(cap - 0.547, -1.299, v - 2.9 + j * 1.054), 0.073, 0.58, 0.47, 0xeec658, az)
  }
  // Only the middle lanes dip. Keep actual through lanes under the guideway.
  mark(edge, -133, 67, 2.179, stripe)
  mark(edge, -133, 65, 5.31, stripe, 0.144, 7.31)
  mark(edge, -127, 38, left - 0.332, yellow)
  mark(edge, -132, 27, right + 0.41, yellow)
  mark(edge, -133, 21, 27.833, stripe, 0.152, 7.31)
  mark(edge, -133, 12, 31.947, stripe)
  mark(edge, 85, 119, 2.258, stripe)
  mark(edge, 86, 99, 5.31, stripe, 0.144, 7.31)
  mark(edge, 86, 97, 8.241, yellow)
  for (const [u, l, r] of [
    [76.79, 1.97, 20.19],
    [126.7, -2.2, 35.4],
    [-60.8, -13.85, 1.426],
  ]) {
    for (let v = l; v < r; v += 0.92) {
      const h = u < 0 ? 0.263 : 0.077
      const j = u === 76.79 ? u + (v - 20.19) * 0.186 : u > 100 ? u + v * 0.074 : u
      paint.line(top(j - 1.935, v, h), top(j + 1.935, v, h), 0.48, 0, stripe)
    }
  }
  for (const [u, v, d] of [
    [-112, 6.81, -1],
    [-42, 6.81, -1],
    [30, 3.785, -1],
    [-94, 25.42, 1],
    [-34, 29.724, 1],
    [11, 25.29, 1],
  ]) {
    const a = (dx: number, z = 0) => edge(u + dx * d, v + z, 0.065)
    paint.line(a(-1.81), a(0.66), 0.356, 0, stripe)
    paint.tri(a(0.484, -0.752), a(2.291), a(0.484, 0.752), stripe)
  }

  // North of the station the guideway sweeps across the northbound lanes,
  // then follows the median. Work along the mapped curve, not a straight chord.
  const north = site.northern
  const yaw = (i: number) =>
    signedYaw(north[Math.max(i - 1, 0)], north[Math.min(i + 1, north.length - 1)])
  const cross = (i: number, r: number, dy = 0): Point => {
    const [x, , z] = move(north[i], yaw(i), 0, 0, r)
    return [x, ground(x, z) + 0.141 + dy, z]
  }
  const track = (i: number, r: number, dy = 0) => move(north[i], yaw(i), 0, dy, r)
  function sample(i: number, marks: number[][]) {
    if (i <= marks[0][0]) return marks[0][1]
    for (let j = 1; j < marks.length; j++) {
      const [q, a] = marks[j - 1],
        [r, b] = marks[j]
      if (i <= r) return lerp(a, b, (i - q) / (r - q))
    }
    return marks[marks.length - 1][1]
  }
  const offset = (i: number) =>
    sample(i, [
      [55, 0.01],
      [73, -1.1],
      [105, -3.43],
      [130, -4.56],
      [139, -2.04],
      [147, -0.65],
      [154, 3.45],
      [162, 10.17],
      [174, 14.31],
      [181, 15.05],
      [188, 11.97],
    ])
  const road = (i: number, v: number, dy = 0) => {
    const pos = cross(i, offset(i) + v, dy)
    if (i < 184) return pos
    const end = lane(-134, v + mid, dy)
    const t = clamp((i - 184) / 4, 0, 1)
    return pos.map((a, j) => lerp(a, end[j], t * t)) as Point
  }
  for (let j = 56; j <= 188; j++) {
    for (let k = -4; k < 4; k++) {
      const a = k * 3.821,
        b = a + 3.821
      platform.quad(road(j - 1, a), road(j, a), road(j, b), road(j - 1, b), asphalt)
      if (k === 0 || (j % 2 === 0 && k > -4)) {
        const u = k === 0 ? 0.411 : k * 3.73
        paint.line(road(j - 1, u, 0.042), road(j, u, 0.042), 0.156, 0, k === 0 ? yellow : stripe)
      }
    }
    paint.line(road(j - 1, -0.411, 0.042), road(j, -0.411, 0.042), 0.156, 0, yellow)
    if (j < 186 && (j < 128 || j > 137) && j > 64)
      curbs.line(road(j - 1, 0), road(j, 0), 0.53, 0.792, concrete)
    for (const sign of [-1, 1]) {
      paint.line(road(j - 1, 14.889 * sign, 0.052), road(j, 14.889 * sign, 0.052), 0.17, 0, stripe)
      curbs.line(road(j - 1, 15.24 * sign, -0.07), road(j, 15.24 * sign, -0.07), 0.36, 0.24, concrete)
    }
  }
  for (let j = north.length - 4; j > 4; j -= 7) {
    const r =
      j >= 189
        ? -4.42
        : j >= 169
          ? offset(j) - 17.18
          : j >= 158
            ? offset(j) - 16.57
            : j >= 55
              ? offset(j)
              : j >= 48
                ? 1.74
                : j >= 41
                  ? -6.68
                  : j >= 34
                    ? 4.48
                    : 0
    const column = (offset: number) => {
      const [x, y, z] = track(j, offset)
      const h = ground(x, z)
      curbs.cylinder(x, h - 1.94, z, 1.052, y - h - 0.42, concrete, 11, 0.991)
      curbs.cylinder(x, y - 3.421, z, 1.096, 0.86, back, 10, 1.599)
    }
    const span = Math.abs(r) > 4.99
    if (span && j >= 158 && j < 169) {
      column(r)
      column(offset(j))
      curbs.box(...track(j, r + 8.284, -2.673), 2.637, 1.199, 19.52, concrete, yaw(j))
    } else {
      column(r)
      curbs.box(...track(j, r * 0.5, -2.611), 2.61, 1.077, Math.abs(r) + 5.15, concrete, yaw(j))
    }
  }

  // Plaza finishes and access. Follow the grade at each end independently.
  const platformLevel = (u: number, v: number, h = 0) => top(u, v, h + 0.147)
  const brushed = 0x99a3a1,
    metal = 0x49626b,
    tactile = 0xe6b748,
    granite = 0xaea497
  const band = (u: number, end: number, v: number, r: number, w: number, col: number) => {
    const n = Math.ceil(Math.hypot(u - end, v - r) / 1.34)
    const pos = (t: number) => platformLevel(lerp(u, end, t), lerp(v, r, t), 0.014)
    for (let i = 0; i < n; i++) paint.line(pos(i / n), pos((i + 1) / n), w, 0, col)
  }
  for (const [start, end, v, w] of [
    [-125, 73, -3.716, 0.4],
    [-53, 49, -17.482, 0.35],
    [-53, 49, -18.722, 0.21],
    [-53, 50, -6.455, 0.17],
  ])
    band(start, end, v, v, w, 0x8b867b)
  for (let u = -52.81; u < 49; u += 6.472) {
    band(u, u, -4.653, -19.314, 0.127, 0x80786a)
  }
  for (const sign of [-1, 1]) {
    band(sign * 45, sign * 45, -18.04, -12.17, 0.334, tactile)
    band(sign * 45, sign * 40.934, -12.17, -12.17, 0.334, tactile)
    band(sign * 45, 0, -18.04, -18.04, 0.328, tactile)
    for (const u of [45 * sign, 41.41 * sign, 0])
      paint.box(...platformLevel(u, u ? -12.17 : -18.042, 0.031), 0.611, 0.056, 0.823, tactile, az)
    const first = sign * 10.31
    const far = sign * (sign < 0 ? 40.54 : 33.06)
    span(top, Math.min(first, far), Math.max(first, far), -24.98, -20.62, 0x768039, 0.173, 1.54)
    for (const v of [-20.62, -24.91]) {
      for (let j = 0; j < 12; j++) {
        const f = (i: number) => platformLevel(lerp(first, far, i / 12), v, 0.074)
        curbs.line(f(j), f(j + 1), 0.19, 0.274, light)
      }
    }
    for (const u of [first, far])
      curbs.line(platformLevel(u, -24.97, 0.07), platformLevel(u, -20.469, 0.07), 0.183, 0.287, light)
    for (let j = 0; j < 18; j++) {
      const u = lerp(first, far, (j + 0.63) / 18.3),
        v = -21.461 - 0.443 * Math.cos(4.1 * j)
      const [x, y, z] = platformLevel(u, v, -0.073)
      curbs.cylinder(x, y, z, 0.797, 0.499 + Math.cos(u) * 0.12, j % 3 ? 0x506425 : 0x486335, 6, 0.61)
      curbs.cylinder(
        x,
        y + 0.499 + Math.cos(u) * 0.12,
        z,
        0.61,
        0.27,
        j % 3 ? 0x6b853f : 0x57753a,
        6,
        0.172,
      )
    }
    for (const seat of [14.59, 27.12]) {
      const u = sign * seat
      const point = (dx: number, y: number, d: number) => platformLevel(u + dx, -19.949 + d, y)
      for (const post of [-0.92, 0.92]) {
        curbs.box(...point(post, 0.176, 0), 0.103, 0.46, 0.457, metal, az)
        curbs.box(...point(post, 0.59, -0.255), 0.08, 0.677, 0.09, metal, az)
      }
      for (let j = -1; j < 2; j++)
        curbs.line(point(-1.27, 0.419, j * 0.19), point(1.27, 0.419, j * 0.19), 0.172, 0.074, 0x985c34)
      for (let j = 0; j < 2; j++)
        curbs.line(
          point(-1.27, 0.676 + j * 0.177, -0.191),
          point(1.27, 0.676 + j * 0.177, -0.191),
          0.067,
          0.147,
          0xb57248,
        )
    }
    const u = sign * 41.98
    const h = sign > 0 ? 0.51 : -0.114
    for (let j = 0; j < 3; j++) {
      const step = p(u + sign * (j * 0.324 - 0.768), h - 0.196 - j * 0.104, -12.179)
      curbs.box(...step, 0.366, 0.345, 4.123, granite, az)
    }
  }
  // Painted curb ends, drains, paired handrails and bus-side lighting.
  for (const u of [-91, -45, -21, 2, 26, 49, 69, 94]) {
    const v = u > 64 ? -0.712 : -2.469
    const a = (h: number, l = 0) => platformLevel(u, v + l, h)
    curbs.cylinder(...a(-0.21), 0.144, 7.642, brushed, 8, 0.083)
    curbs.cylinder(...a(-0.06), 0.224, 0.641, metal, 8, 0.161)
    curbs.beam(a(7.351), a(7.845, 1.65), 0.133, brushed)
    curbs.box(...a(7.816, 1.947), 0.416, 0.193, 1.179, graphite, az)
    lamps.push({ bulb: a(7.7, 1.992), height: 7.815 })
    glow.box(...a(7.7, 1.992), 0.377, 0.049, 1.031, 0xffedd5, az)
    paint.box(...a(0.039, 3.842), 0.835, 0.026, 0.386, graphite, az)
  }
  for (const u of [-49.45, -37, -10.12, 9.73, 42.62, 51.08]) {
    const a = (h: number) => platformLevel(u, -19.148, h)
    curbs.cylinder(...a(-0.187), 0.093, 3.855, metal, 7, 0.069)
    curbs.cylinder(...a(3.498), 0.234, 0.186, metal, 8, 0.283)
    lamps.push({ bulb: a(3.673), height: 3.673 })
    glow.cylinder(...a(3.673), 0.232, 0.336, 0xfff4d5, 8, 0.366)
    curbs.cylinder(...a(4.009), 0.44, 0.292, metal, 8, 0.097)
  }
  for (const [lo, hi] of [
    [-57, -48],
    [-39, 38],
    [48, 65],
  ]) {
    const count = Math.ceil((hi - lo) / 2.96)
    const loc = (i: number, y: number) => platformLevel(lerp(lo, hi, i / count), 0.925, y)
    for (let i = 0; i <= count; i++) {
      curbs.beam(loc(i, -0.04), loc(i, 1.108), 0.104, metal)
      if (i) for (const h of [0.45, 1.054]) curbs.beam(loc(i - 1, h), loc(i, h), 0.062, brushed)
    }
  }

  for (const sign of [-1, 1]) {
    lamps.push({ bulb: platformLevel(41.248 * sign, -12.183, 3.16), height: 3.17 })
    lamps.push({ bulb: platformLevel(3.544 * sign, -17.421, 3.677), height: 3.677 })
  }
  // Light the edge of each split carriageway with the same optical falloff as
  // the core. The recessed wall lights only reach the lower road surface.
  const pole = (at: (r: number, dy: number) => Point, angle: number, side: number) => {
    const v = (r: number, h: number) => at(-side * r, h)
    curbs.cylinder(...v(0, -0.563), 0.127, 9.24, brushed, 7, 0.094)
    curbs.cylinder(...v(0, -0.07), 0.22, 1.36, metal, 7, 0.176)
    curbs.beam(v(0, 8.62), v(1.951, 8.989), 0.114, brushed)
    curbs.box(...v(2.3, 8.957), 0.492, 0.216, 1.161, graphite, angle)
    glow.box(...v(2.3, 8.83), 0.417, 0.046, 1.117, 0xfff1da, angle)
    lamps.push({ bulb: v(2.34, 8.83), height: 8.94 })
  }
  for (let u = -121; u < 24; u += 30.86) pole((r, h) => top(u, 33.163 + r, h), az, 1)
  for (let j = 60; j < 185; j += 7) {
    for (const side of [-1, 1]) {
      const k = j + (side < 0 ? 2 : 0)
      pole((r, h) => road(k, side * 15.79 + r, h), yaw(k), side)
    }
  }

  const shade = lightPools(lamps, night, new T.Vector3(704, -2024, 1336), 768)
  const pavement = pavers(true),
    roadway = asphaltMaterial(),
    stone = surface(),
    linework = surface({ polygonOffset: true, polygonOffsetFactor: -0.8, polygonOffsetUnits: -1 })
  for (const mat of [pavement, roadway, stone, linework]) shade(mat)
  paving.add(host, pavement, '시청역 · 보도', false)
  platform.add(host, roadway, '남부지하차도 · 진입로', false)
  curbs.add(host, stone, '양산대로 · 방호벽과 교각', false)
  paint.add(host, linework, '양산대로 · 차선', false)
  const lit = surface()
  lit.onBeforeCompile = (shader) => {
    shader.uniforms.dusk = night
    shader.fragmentShader =
      'uniform float dusk;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        'outgoingLight+=dusk*diffuseColor.rgb*1.91;\n#include <opaque_fragment>',
      )
  }
  glow.add(host, lit, '시청역 · 조명', false)
}
