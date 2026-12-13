import type { Building, Point } from '../model'
import nambu from '../../data/overrides/yard-nambu.json'
import { local, TAU } from './batch'
import { patch, steel, type Kit } from './buildingKit'
import { planFor } from './roofProfile'
const dark = 0x3f534f,
  timber = 0x93603c,
  ivory = 0xf1ebce,
  post = 0x626664

// The toilets have a much smaller registered area than the old mapped
// polygon. Keep the covered apron and the solid enclosure separate.
export function parkBuilding(k: Kit, b: Building) {
  if (b.finish!.style === 'park-wc') {
    const { walls, top, angle, w, d, at } = k.mass(b, 0xcfc3aa)
    const f = walls.reduce((p, q) => (Math.cos(q.angle - angle) > Math.cos(p.angle - angle) ? q : p))
    const y = k.base(f)
    k.solid.box(...at(w * 0.5, top - 0.27, d * 0.5 + 0.6), w + 0.62, 0.329, d + 1.734, 0x52665e, angle)
    for (let i = 0; i < 2; i++) {
      const u = f.w * (0.254 + i * 0.492)
      k.bar(f, u, y + 1.162, 0.082, 1.206, 2.454, 0.18, 0x564a3c)
      patch(k.detail, f, u - 0.511, u + 0.511, y + 0.157, y + 2.284, 0.181, 0x887761)
      const sign = k.name(i ? '여' : '남', i ? '#b84e48' : '#246388', '#fffefa', 32, 37)
      patch(sign, f, u - 0.234, u + 0.234, y + 1.228, y + 1.731, 0.207)
      k.bar(f, u + 0.414, y + 1, 0.211, 0.105, 0.283, 0.078, steel)
      k.lights.box(...f.at(u, top - 0.475, 1.05), 0.922, 0.06, 0.171, 0xffdeab, angle)
    }
    patch(
      k.name('화장실', '#4c6053', '#fffcea', 115, 41),
      f,
      f.mid - 0.816,
      f.mid + 0.816,
      top - 0.926,
      top - 0.431,
      0.198,
    )
    k.bar(f, f.mid, y - 0.103, 1.02, w + 0.2, 0.527, 2.136, 0xb9b6ab)
    const level = (u: number, v: number): Point => {
      const q = f.at(u, y + 0.167, v)
      if (v > 2.1) q[1] = k.height(q[0], q[2]) + 0.092
      return q
    }
    k.solid.quad(level(0.06, 2), level(w - 0.06, 2), level(w - 0.06, 3.32), level(0.06, 3.32), 0xa3a295)
    for (const u of [0.052, w - 0.052])
      k.obstacles.add('pier', f.at(u, y, 1.534), f.at(u, y, 1.592), 0.177, -0.19, top - y - 0.454)
    for (const u of [0.052, w - 0.052])
      k.bar(f, u, (top + y - 0.48) / 2, 1.561, 0.125, top - y - 0.106, 0.163, dark)
    k.entranceGlow(f, f.mid, w)
    return
  }
  const { at, angle, w, d } = planFor(b)
  const [x, , z] = at(w * 0.5, 0, d * 0.5)
  const y = k.height(x, z)
  const corner = (j: number, hi: number, v: number) => at(j * w, hi, v * d)
  const e = b.h - 0.762,
    center = at(w * 0.5, b.h, d * 0.5)
  for (const [i, j, a, c] of [
    [0, 0, 0, 1],
    [0, 1, 1, 1],
    [1, 1, 1, 0],
    [1, 0, 0, 0],
  ]) {
    const t = corner(i, e, j),
      q = corner(a, e, c)
    k.solid.tri(t, q, center, 0x58625a)
    k.solid.beam(t, q, 0.14, timber, 0.243, true)
    k.detail.beam(t, center, 0.117, post, 0.139)
    const u = 0.382 + i * (w - 0.764),
      v = 0.382 + j * (d - 0.764)
    k.solid.box(...at(u, (e + y) / 2 - 0.089, v), 0.206, e - y + 0.48, 0.206, timber, angle)
    k.solid.beam(at(u, e - 0.639, v), at(u + (i ? -0.746 : 0.746), e, v), 0.093, 0x62472f)
    k.solid.beam(at(u, e - 0.639, v), at(u, e, v + (j ? -0.746 : 0.746)), 0.093, 0x62472f)
  }
  k.solid.box(...at(w * 0.5, y + 0.038, d * 0.5), w - 0.079, 0.465, d - 0.056, 0x99958c, angle)
  for (let i = 0; i < 12; i++)
    k.solid.box(
      ...at(w * 0.5, y + 0.292, (d * (i + 0.5)) / 12),
      w - 0.19,
      0.094,
      d / 12 - 0.022,
      0xa5704b,
      angle,
    )
  for (const s of [-1, 1]) {
    const u = w * 0.5 + s * (w * 0.5 - 0.551)
    k.solid.box(...at(u, y + 0.735, d * 0.5), 0.534, 0.123, d - 0.481, 0xbd8754, angle)
    for (const v of [0.91, d - 0.91])
      k.solid.box(...at(u, y + 0.53, v), 0.349, 0.388, 0.245, timber, angle)
  }
}

// Outdoor fitness station with separate foot plates, swing arms and
// rotating hand wheels. Each post meets the local grade independently.
export function exercise(k: Kit, x: number, z: number, angle: number) {
  const y = k.height(x, z)
  const at = (u: number, h: number, v: number) => local(x, h + y, z, angle, u, v)
  const color = 0x257a87,
    orange = 0xee932e,
    grip = 0x484845
  const bar = (a: Point, b: Point, w = 0.068, c = steel) => k.solid.beam(a, b, w, c, w, true)
  function pole(u: number, v: number, h: number) {
    const [px, , pz] = at(u, 0, v)
    k.solid.cylinder(px, k.height(px, pz) - 0.14, pz, 0.096, h + 0.18, color, 8)
    k.detail.cylinder(px, k.height(px, pz) + 0.008, pz, 0.174, 0.191, post, 10)
    k.detail.cylinder(px, k.height(px, pz) + 0.197, pz, 0.16, 0.031, steel, 10)
    for (let i = -1; i <= 1; i += 2)
      k.detail.cylinder(...at(u + i * 0.125, 0.21, v), 0.021, 0.034, dark, 5)
    k.detail.cylinder(...at(u, h, v), 0.119, 0.098, orange, 9, 0.081)
  }
  for (const s of [-1, 1]) {
    const a = 1.879 + s * 0.641
    pole(a, 0, 1.431)
    bar(at(a, 0.978, 0), at(1.879 + s * 0.408, 0.241, s * 0.263), 0.104, orange)
    k.solid.box(...at(1.879 + s * 0.296, 0.194, s * 0.263), 0.319, 0.105, 0.561, grip, angle)
    bar(at(a, 1.337, 0), at(a, 1.191, -0.415))
    pole(-2.037 + s * 0.473, 0.07, 1.566)
    const u = -2.037 + s * 0.473,
      v = -0.217
    bar(at(u, 1.257, 0.07), at(u, 1.257, v), 0.118)
    const circle = (j: number) =>
      at(u + 0.353 * Math.cos((j * TAU) / 14), 1.257 + 0.353 * Math.sin((j * TAU) / 14), v)
    for (let i = 0; i < 14; i++) bar(circle(i), circle(i + 1), 0.061, orange)
    for (const j of [0, 4, 9]) bar(at(u, 1.257, v), circle(j), 0.042, color)
    bar(circle(11), at(u + 0.078, 0.913, v - 0.172), 0.061, grip)
  }
  bar(at(1.23, 1.191, -0.415), at(2.537, 1.191, -0.415), 0.061, grip)
  pole(0, -0.11, 1.118)
  for (const s of [-1, 1]) {
    const v = -0.11 + s * 0.649
    bar(at(0, 0.818, -0.11), at(0, 0.977, v * 0.722), 0.072)
    bar(at(-0.443, 0.977, v * 0.722), at(0.443, 0.977, v * 0.722), 0.074, grip)
    k.solid.cylinder(...at(0, -0.117, v), 0.219, 0.307, post, 9)
    k.solid.cylinder(...at(0, 0.173, v), 0.377, 0.067, orange, 16)
  }
  for (const s of [-1, 1]) {
    const u = 1.879 + s * 0.641
    k.detail.cylinder(...at(u, 0.935, 0), 0.151, 0.125, steel, 10)
    for (let j = 0; j < 5; j++)
      bar(
        at(1.879 + s * 0.296 - 0.124, 0.252, s * 0.263 + (j - 2) * 0.091),
        at(1.879 + s * 0.296 + 0.124, 0.252, s * 0.263 + (j - 2) * 0.091),
        0.022,
        0x737373,
      )
  }
  for (const u of [-2.037, 0, 1.879]) {
    const t = at(u - 0.551, 0, 0),
      q = at(u + 0.551, 0, 0)
    k.obstacles.add('fitness', t, q, 1.13, -0.162, 1.626)
  }
}

export function nambuPark(k: Kit) {
  const [x, z, a] = nambu.axis
  const axis = (a * Math.PI) / 180
  const flat = (u: number, v: number, h = 0): Point => {
    const t = local(x, h, z, axis, u, v)
    t[1] += k.height(t[0], t[2])
    return t
  }
  const line = (u: number, v: number, q: number, t: number, w: number, c: number, h = 0.136) =>
    k.detail.line(flat(u, v, h), flat(q, t, h), w, 0.009, c)
  // Break up the rubber surface along both axes to follow the bank.
  function ground(u: number, v: number, w: number, d: number, c: number, y = 0.086) {
    const nu = Math.ceil(w / 2.23),
      nv = Math.ceil(d / 2.23)
    const p = (i: number, j: number) => flat(u + (w * i) / nu, v + (d * j) / nv, y)
    for (let i = 0; i < nu; i++)
      for (let j = 0; j < nv; j++) k.solid.quad(p(i, j), p(i, j + 1), p(i + 1, j + 1), p(i + 1, j), c)
  }
  function fence(u: number, v: number, e: number, t: number, h: number) {
    const n = Math.ceil(Math.hypot(e - u, t - v) / 3.41)
    const at = (i: number, y: number) => flat(u + ((e - u) * i) / n, v + ((t - v) * i) / n, y)
    for (let i = 0; i <= n; i++) {
      k.solid.cylinder(...at(i, -0.095), 0.061, h + 0.221, dark, 6)
      if (i === n) break
      k.solid.beam(at(i, h), at(i + 1, h), 0.071, dark)
      k.solid.beam(at(i, 0.19), at(i + 1, 0.19), 0.084, dark)
      k.net.quad(at(i, 0.21), at(i, h), at(i + 1, h), at(i + 1, 0.21), 0x3a7569, 0.91, 1, 4, 5)
    }
    k.obstacles.add('fence', at(0, 0), at(n, 0), 0.132, -0.09, h + 0.15)
  }
  // A long common surface runs under the two historical basketball outlines.
  const mid = -5.46
  ground(mid - 8.54, 70.14, 17.08, 63.622, 0x538a73)
  for (const side of [-1, 1]) {
    const end = 102 + side * 25.158
    for (const radius of [4.339, 5.903]) {
      for (let j = 1; j <= 16; j++) {
        const point = (i: number) =>
          flat(
            mid + Math.cos((i * Math.PI) / 16) * radius,
            end + side * Math.sin((i * Math.PI) / 16) * radius,
            0.151,
          )
        k.detail.line(point(j - 1), point(j), 0.105, 0.012, ivory)
      }
      const u = mid + side * radius
      for (let j = 0; j < 12; j++)
        line(u, 76.842 + (50.316 * j) / 12, u, 76.842 + (50.316 * (j + 1)) / 12, 0.107, ivory, 0.151)
    }
  }
  line(mid - 5.9, 101.2, mid - 4.31, 101.2, 0.16, ivory, 0.151)
  // Four short courts with a net at the centre of each.
  ground(mid - 10.272, -123.169, 20.544, 33.612, 0x778d61)
  for (const j of [-1, 1])
    for (const t of [-1, 1]) {
      const u = mid + j * 4.314,
        v = -106.363 + t * 7.937
      for (const side of [-1, 1]) {
        for (const d of [3.05, 2.59]) line(u + side * d, v - 6.7, u + side * d, v + 6.7, 0.072, ivory)
        for (const s of [1.98, 5.944, 6.7])
          line(u - 3.05, v + side * s, u + 3.05, v + side * s, 0.077, ivory)
        line(u, v + side * 1.98, u, v + side * 6.7, 0.081, ivory)
        k.solid.cylinder(...flat(u + side * 3.26, v, 0.06), 0.055, 1.613, post, 7)
      }
      const net = (s: number, h: number) => flat(u + s * 3.26, v, h)
      k.net.quad(
        net(-1, 0.89),
        net(-1, 1.622),
        net(1, 1.622),
        net(1, 0.89),
        0x47403f,
        0.98,
        1,
        13,
        1.63,
      )
      k.solid.beam(net(-1, 1.628), net(1, 1.628), 0.047, ivory)
      k.obstacles.add('net', net(-1, 0), net(1, 0), 0.141, 0.064, 1.66)
    }
  fence(-15.849, -123.14, -15.849, -89.482, 3.142)
  for (const v of [-123.14, -89.482]) fence(-15.849, v, 4.84, v, 3.142)
  for (const v of [-123.14, -106.363]) fence(4.84, v, 4.84, v + 14.073, 3.142)
  ground(-8.413, -33.96, 9.36, 23.467, 0xb69f7c, 0.042)
  for (const v of [-29.05, -18.01]) {
    const [px, , pz] = flat(-3.53, v)
    exercise(k, px, pz, axis + (v < -20 ? Math.PI : 0))
  }
  function bench(u: number, v: number) {
    const pos = (i: number, j: number, h: number) => flat(u + i, v + j, h)
    for (const s of [-1, 1])
      k.solid.beam(pos(0, s * 0.723, 0), pos(0, s * 0.723, 0.52), 0.117, post, 0.438)
    for (let j = -1; j <= 1; j++) {
      k.solid.beam(pos(j * 0.167, -0.998, 0.526), pos(j * 0.167, 0.998, 0.526), 0.144, timber, 0.076)
      k.solid.beam(
        pos(-0.25, -0.997, 0.867 + j * 0.16),
        pos(-0.25, 0.997, 0.867 + j * 0.16),
        0.083,
        timber,
        0.139,
      )
    }
    for (const s of [-1, 1])
      k.solid.beam(pos(-0.259, s * 0.714, 0.36), pos(-0.259, s * 0.714, 1.09), 0.083, post)
    k.obstacles.add('bench', pos(0, -0.83, 0), pos(0, 0.83, 0), 0.644, -0.192, 1.157)
  }
  for (const v of [
    -99.72, -75.64, -57.05, -46.52, -27.15, -18.58, 2.5, 74.08, 86, 98.07, 110.02, 121.831,
  ])
    bench(5.94, v)
  for (let j = 0; j < 52; j++) {
    const v = -123.8 + 5 * j
    for (const s of [6.65, 9.234])
      k.detail.beam(flat(s, v, 0.019), flat(s, v + 4.987, 0.019), 0.134, 0x9a9287, 0.077)
  }
}
