import type { Building, Point, XZ } from '../model'
import { type Kit, type Wall, basalt, chalk, shade, steel, wallAt, patch } from './buildingKit'
import { doorPair } from './commerce'
import { rangePlan } from './graceSite'

const bronze = 0x543f3d,
  granite = 0x413738,
  mullion = 0xacbfcb,
  deep = 0x283a49,
  claret = 0x954330
type Survey = ReturnType<typeof rangePlan>

function curtain(
  k: Kit,
  f: Wall,
  l: number,
  r: number,
  y: number,
  h: number,
  cols: number,
  rows: number,
) {
  const { detail } = k
  const pitch = h / rows
  for (let i = 0; i < rows; i++) {
    const low = y + i * pitch
    patch(detail, f, l - 0.033, r + 0.033, low + 0.023, low + pitch - 0.033, 0.076, mullion)
    const cell = (r - l) / cols
    for (let j = 0; j < cols; j++) {
      const a = l + j * cell
      patch(
        k.glazing,
        f,
        a + 0.043,
        a + cell - 0.043,
        low + 0.064,
        low + pitch - 0.064,
        0.102,
        i % 2 ? 0x587990 : 0x476681,
        0.48,
        1.24,
      )
      // Narrow strips of warm ceiling light stay behind the outer grid.
      patch(
        k.occupied,
        f,
        a + 0.056,
        a + cell - 0.056,
        low + pitch * 0.828,
        low + pitch * 0.864,
        0.117,
        0x826e55,
      )
    }
    patch(detail, f, l, r, low + 0.052, low + 0.235, 0.112, deep)
    patch(detail, f, l, r, low + pitch * 0.348, low + pitch * 0.348 + 0.067, 0.137, mullion)
    patch(detail, f, l, r, low + pitch * 0.733, low + pitch * 0.733 + 0.036, 0.138, mullion)
  }
}

function reception(k: Kit, p: Survey) {
  const { at, arc, ground: y, angle, walls } = p
  const { solid, bar } = k
  const side = (a: XZ, c: XZ) => wallAt(at(c[0], 0, c[1]), at(a[0], 0, a[1]))
  const drum = (r: number, h: number, d: number, c: number) =>
    solid.cylinder(...at(-3.3, h, -21.23), r, d, c, 30)
  drum(4.95, -0.91, 9.64, bronze)
  drum(6.4, 8.72, 11.75, granite)
  drum(6.23, 20.479, 0.032, 0x56866e)
  for (const base of [9.5, 14.44]) drum(6.445, base, 0.164, deep)
  for (let i = 6; i < 30; i++) {
    const outer = side(arc(i, 6.4), arc(i + 1, 6.4))
    curtain(k, outer, 0, outer.w, y + 9.71, 9.734, 1, 2)
    bar(outer, 0, y + 20.025, 0.017, 0.034, 0.99, 0.029, shade)
    const lower = side(arc(i, 4.95), arc(i + 1, 4.95))
    if (i < 21) curtain(k, lower, 0, lower.w, y + 0.42, 3.48, 1, 1)
    if ([11, 12, 13].includes(i)) k.windows(lower, 0.126, lower.w - 0.125, y + 6.65, y + 7.17, 1)
  }

  // Vertical seam joints and a single inset glass curtain, with a recessed
  // strip of stair windows between it and the projecting drum.
  for (const [j, a] of walls.entries()) {
    const f = side(a, walls[(j + 1) % walls.length])
    patch(solid, f, 0, f.w, y - 0.93, y + 20.23, 0.001, bronze, 0.61, 1.07)
    if (j === 1) continue
    for (let i = 1; i < 13; i++)
      patch(k.detail, f, 0, f.w, y + 1.551 * i, y + 1.551 * i + 0.033, 0.027, granite)
    for (let i = 1.22; i < f.w; i += 1.22)
      patch(k.detail, f, i - 0.017, i + 0.017, y + 0.13, y + 20.13, 0.026, granite)
    if (j === 3) {
      curtain(k, f, 4.7, 25.75, y + 4.48, 13.86, 11, 3)
      curtain(k, f, 26.62, f.w - 0.34, y + 0.315, 19.32, 2, 4)
      curtain(k, f, 3.24, 24.54, y + 0.26, 4.07, 12, 1)
      const m = 14.85
      doorPair(k, f, m, y + 0.002, 0.252, 3.44)
      for (const s of [-1, 1]) {
        bar(f, m + s * 4.142, y + 4.057, 1.36, 0.61, 8.27, 2.96, granite)
        bar(f, m + s * 4.142, y + 8.261, 1.36, 0.62, 0.189, 2.96, steel)
        bar(f, m + s * 3.92, y + 0.191, 1.155, 0.771, 0.419, 2.73, shade)
        k.obstacles.add(
          'wall',
          f.at(m + s * 4.142, y, 0.27),
          f.at(m + s * 4.142, y, 2.51),
          0.656,
          -0.721,
          8.39,
        )
      }
      bar(f, m, y + 4.783, 1.622, 11.49, 1.17, 3.57, deep)
      bar(f, m, y + 8.19, 1.36, 8.75, 0.34, 2.98, mullion)
      patch(
        k.name('그레이스골프클럽', '#233440', '#eaeae2', 279, 42),
        f,
        m - 3.074,
        m + 3.074,
        y + 4.33,
        y + 5.206,
        3.444,
      )
      for (const u of [-2.86, 0, 2.86])
        k.lights.box(...f.at(m + u, y + 4.167, 1.925), 0.42, 0.101, 0.31, 0xffedce, f.angle)
      k.entranceGlow(f, m, 6)
      bar(f, m, y - 0.082, 1.58, 7.71, 0.246, 3.004, basalt)
      for (let i = 0; i < 3; i++)
        bar(f, m, y - 0.324 - i * 0.092, 3.226 + 0.3 * i, 7.74, 0.538, 0.32, basalt)
    } else if (j === 4 || j === 5) {
      for (let i = 0; i < 4; i++)
        k.windows(f, 0.52, f.w - 0.49, y + 2.18 + i * 4.58, y + 3.76 + i * 4.58, 2, 0.11, steel, deep)
    } else if (j === 2) curtain(k, f, 1.39, 8.91, y + 1.16, 16.93, 5, 4)
  }
  solid.box(...at(-2.22, 20.156, 3.4), 11.552, 0.599, 31.71, 0xccc6bc, angle)
  solid.box(...at(-2.22, 20.447, 3.4), 11.07, 0.062, 31.12, 0x628d7c, angle)
  solid.box(...at(0.6, 20.152, -16.3), 5.1, 0.52, 11.31, bronze, angle)
  for (let j = 0; j < 3; j++) {
    const u = 2.81 + j * 1.747
    solid.box(...at(-3.27, 20.923, u), 1.21, 0.873, 1.39, mullion, angle)
    k.detail.cylinder(...at(-3.27, 21.358, u), 0.43, 0.052, shade, 10)
  }
}

function tees(k: Kit, p: Survey) {
  const { tee, at, ground: y } = p
  const { solid, detail, bar } = k
  const P = (i: number, h: number) => at(tee[i][0], h, tee[i][1])
  for (const [j] of tee.entries()) {
    const f = wallAt(P((j + 1) % tee.length, 0), P(j, 0))
    if (j !== 1 && j !== 2) {
      patch(solid, f, 0, f.w, y - 1.1, y + 19.35, 0, bronze)
      if (j !== 5)
        for (let i = 0; i < 4; i++)
          k.windows(
            f,
            0.89,
            f.w - 0.89,
            y + 1.45 + i * 4.78,
            y + 3.07 + i * 4.78,
            Math.ceil(f.w / 3.27),
          )
      continue
    }
    const n = j === 1 ? 14 : 11
    const pitch = f.w / n
    patch(solid, f, 0, f.w, y - 0.32, y + 19.34, -6.32, shade, 0.314, 0.724)
    for (let i = 0; i < 4; i++) {
      const base = y + i * 4.78
      for (let l = 0; l < n; l++) {
        const u = (l + 0.5) * pitch
        bar(f, u, base + 0.032, -2.08, pitch - 0.059, 0.097, 3.59, l % 2 === 0 ? 0x3c8660 : 0x508658)
        bar(f, u, base + 0.116, -1.21, 1.83, 0.089, 1.43, 0x3d7255)
        if (l % 3 !== 1) {
          patch(
            (i + l) % 4 === 0 ? k.occupied : k.glazing,
            f,
            l * pitch + 0.183,
            (l + 1) * pitch - 0.174,
            base + 0.42,
            base + 2.94,
            -6.22,
            0x456171,
          )
        }
        if (l % 2 === 0)
          k.lights.box(...f.at(u, base + 4.393, -3.18), 1.81, 0.082, 0.118, 0xfff2ce, f.angle)
        const s = l * pitch
        if (l > 0) {
          detail.beam(f.at(s, base + 0.05, -0.56), f.at(s, base + 1.038, -0.56), 0.039, steel)
          detail.beam(f.at(s, base + 0.07, -3.05), f.at(s, base + 1.038, -3.05), 0.039, steel)
          detail.beam(f.at(s, base + 1.038, -0.56), f.at(s, base + 1.038, -3.05), 0.049, steel)
          detail.quad(
            f.at(s, base + 0.18, -0.56),
            f.at(s, base + 0.984, -0.56),
            f.at(s, base + 0.984, -3.05),
            f.at(s, base + 0.18, -3.05),
            0x416f65,
          )
        }
      }
      bar(f, f.mid, base + 0.32, -0.04, f.w, 0.482, 0.146, 0x273b37)
      k.net.quad(
        f.at(0, base + 0.42, -0.064),
        f.at(0, base + 1.224, -0.064),
        f.at(f.w, base + 1.224, -0.064),
        f.at(f.w, base + 0.42, -0.064),
        0x408373,
        1,
        1,
        n,
        1,
      )
      detail.beam(f.at(0, base + 1.224, -0.064), f.at(f.w, base + 1.224, -0.064), 0.053, steel)
    }
    for (let i = 0; i <= n; i += 2) bar(f, pitch * i, y + 9.27, -0.22, 0.225, 19.84, 0.298, deep)
    bar(f, f.mid, y + 18.84, 0.07, f.w, 0.36, 0.192, claret)
  }

  // Mitred slab joints. Rectangular slabs would poke out of the corner
  // where the southern line turns outward.
  for (let i = 0; i <= 4; i++) {
    const top = 4.78 * i
    for (const [a, b, c, d] of [
      [0, 1, 2, 5],
      [5, 2, 3, 4],
    ]) {
      solid.quad(P(a, top), P(b, top), P(c, top), P(d, top), i === 4 ? claret : 0x59635f)
      solid.quad(P(a, top - 0.253), P(b, top - 0.253), P(c, top - 0.253), P(d, top - 0.253), 0x5c6264)
      solid.quad(P(b, top - 0.253), P(b, top), P(c, top), P(c, top - 0.253), i === 4 ? claret : steel)
    }
  }
}

function outfield(k: Kit, p: Survey) {
  const { at, net } = p
  const { solid, detail } = k
  const posts = net.map(([u, v], i) => {
    const base = at(u, 0, v)
    base[1] = k.height(base[0], base[2])
    const top = i === 0 || i === net.length - 1 ? 21.45 : Math.min(42, 22.12 + u * 0.312)
    const head = at(u, top, v)
    const height = head[1] - base[1]
    const point = (h: number): Point => [base[0], base[1] + h, base[2]]
    k.obstacles.add('range-post', base, [base[0] + 0.044, base[1], base[2]], 0.77, -0.34, height)
    if (i % 2 === 1) {
      const sign = i > net.length / 2 ? -1 : 1
      const light = point(height - 0.72)
      light[2] += sign * 0.363
      solid.box(...light, 1.326, 0.537, 0.421, shade, p.angle)
      light[2] += sign * 0.216
      k.lights.box(...light, 1.17, 0.413, 0.035, 0xfff4db, p.angle)
    }
    solid.cylinder(...point(-0.39), 0.281, height + 0.51, 0x427563, 8, 0.148)
    solid.cylinder(...point(-0.61), 0.536, 1.47, 0x838a80, 8)
    for (let h = 4.1; h < height; h += 4.1) detail.cylinder(...point(h), 0.296, 0.14, steel, 7)
    return { u, v, base, head }
  })
  for (let j = 1; j < posts.length; j++) {
    const a = posts[j - 1],
      b = posts[j]
    const point = (t: number, f: number): Point => {
      const q = at(a.u + (b.u - a.u) * t, 0, a.v + (b.v - a.v) * t)
      const high = a.head[1] * (1 - t) + b.head[1] * t - 4.96 * t * (1 - t)
      const low = k.height(q[0], q[2]) - 0.27
      q[1] = low + (high - low) * f
      return q
    }
    const n = Math.ceil(Math.hypot(a.u - b.u, a.v - b.v) / 2.44)
    for (let i = 0; i < n; i++) {
      const s = i / n,
        t = (i + 1) / n
      k.net.quad(point(s, 0), point(s, 1), point(t, 1), point(t, 0), 0x419770, 1, 1, 2, 22)
      for (const f of [0.51, 1])
        detail.beam(point(s, f), point(t, f), f === 1 ? 0.071 : 0.039, 0x567969)
      k.obstacles.add(
        'range-net',
        point(s, 0),
        point(t, 0),
        0.127,
        -0.13,
        Math.max(a.head[1] - a.base[1], b.head[1] - b.base[1]),
      )
    }
  }
  // Fit the overlap of the eight beams to the surveyed narrowing net.
  // Keep a soft edge and preserve the green tint of the artificial turf.
  const outline = [...net, [13.35, 15.97]]
  const lamps = net.filter((_, i) => i % 2 === 1).map(([u, v]) => [u * 0.91 + 6, v * 0.39 + 5])
  k.glow.grid(57, 27, 0x94cbb2, (s, t) => {
    const u = 13.36 + (145.985 - 13.36) * s
    const ends: number[] = []
    for (const [j, [x, z]] of outline.entries()) {
      const [a, b] = outline[(j + 1) % outline.length]
      if (x > u !== a > u) ends.push(z + ((b - z) * (u - x)) / (a - x))
    }
    const lo = Math.min(...ends),
      hi = Math.max(...ends)
    const v = lo + t * (hi - lo)
    const q = at(u, 0, v)
    q[1] = k.height(q[0], q[2]) + 0.211
    let intensity = 0.041
    for (const [x, z] of lamps)
      intensity += 0.136 * Math.exp(-(((x - u) / 22) ** 2 + ((z - v) / 19) ** 2))
    const edge = Math.min(1, 6 * s, 6 * (1 - s), 7 * t, 7 * (1 - t))
    return [q, intensity * edge]
  })
  // Tie the long sides together. Both ends use the same sag curve as the
  // side screens, so there is no sliver of sky along the suspension wire.
  function span(i: number, t: number, s: number): Point {
    const side = (j: number, d: number) =>
      posts[j].head.map(
        (a, k) => a + (posts[j + d].head[k] - a) * t - (k === 1 ? 4.96 * t * (1 - t) : 0),
      )
    const a = side(i, 1),
      b = side(posts.length - 1 - i, -1)
    return [
      a[0] + (b[0] - a[0]) * s,
      a[1] + (b[1] - a[1]) * s - (i === 0 ? 3.65 : 10.44) * s * (1 - s),
      a[2] + (b[2] - a[2]) * s,
    ]
  }
  for (let i = 0; i < 7; i++) {
    for (let j = 0; j < 5; j++) {
      for (let h = 0; h < 6; h++) {
        const q = (a: number, b: number) => span(i, (j + a) / 5, (h + b) / 6)
        k.net.quad(q(0, 0), q(0, 1), q(1, 1), q(1, 0), 0x62a588, 0.95, 1, 6, 2)
        if (j === 0) detail.beam(q(0, 0), q(0, 1), 0.06, shade)
        if (h === 3) detail.beam(q(0, 0), q(1, 0), 0.057, shade)
      }
    }
  }
  for (let i = 0; i < 6; i++) {
    const a = span(6, 1, i / 6),
      b = span(6, 1, (i + 1) / 6)
    const z = (t: number): Point => {
      const p = posts[t <= 0.5 ? 7 : 9].head,
        q = posts[8].head
      return p.map((v, k) => v + (q[k] - v) * (1 - 2 * Math.abs(t - 0.5))) as Point
    }
    k.net.quad(a, b, z((i + 1) / 6), z(i / 6), 0x62a588, 1, 1, 4, 5)
  }
  for (const [u, v, r, tone] of [
    [45, -5, 3.45, 0xcf5b43],
    [71, 26, 4.29, 0xe4bf47],
    [99, 7, 4.73, 0x3485aa],
    [128, 21, 5.12, 0xe2ded5],
  ]) {
    const target = (i: number, radius: number, h: number): Point => {
      const a = (i * Math.PI) / 16,
        q = at(u + Math.cos(a) * radius, 0, v + Math.sin(a) * radius)
      q[1] = k.height(q[0], q[2]) + h
      return q
    }
    for (let i = 0; i < 32; i++) {
      const q = (j: number, a: number) => target(j, a, 0.156)
      detail.quad(q(i, r - 0.36), q(i, r), q(i + 1, r), q(i + 1, r - 0.36), chalk)
      detail.quad(q(i, r - 0.36), q(i, r - 1.08), q(i + 1, r - 1.08), q(i + 1, r - 0.36), tone)
      detail.tri(q(i, 0.95), q(i + 1, 0.95), q(0, 0), chalk)
    }
    const a = target(0, 0, 0.01),
      b = target(0, 0, 1.896)
    detail.beam(a, b, 0.047, chalk)
    detail.tri(b, target(0, 0.9, 1.76), target(0, 0, 1.42), tone)
  }
}

function forecourt(k: Kit, p: Survey) {
  const { at, angle } = p
  const { detail, solid } = k
  const foot = (u: number, v: number, dh = 0.13) => {
    const q = at(u, 0, v)
    q[1] = k.height(q[0], q[2]) + dh
    return q
  }
  for (const [x, start, end] of [
    [-12.42, -23.58, -1.3],
    [-12.42, 9.27, 19.73],
    [-18.34, -21.1, 23.2],
    [-25.47, -22.3, 24.17],
    [-35.55, -19.2, 4.66],
  ]) {
    for (let v = start; v < end; v += 1.27)
      detail.beam(foot(x, v, 0.062), foot(x, Math.min(end, v + 1.265), 0.062), 0.197, 0xb4b2aa, 0.19)
  }
  for (let i = 0; i < 8; i++) {
    const v = 0.125 + i * 1.063
    detail.line(foot(-17.15, v, 0.151), foot(-12.68, v, 0.151), 0.427, 0, chalk)
  }
  for (const [u, v, s] of [
    [-14.81, -16.82, 1],
    [-30.36, -10.54, -1],
    [-14.88, 23.44, 1],
  ]) {
    const a = (x: number, z: number) => foot(u + x, v + s * z, 0.156)
    detail.line(a(0, -1.59), a(0, 0.61), 0.292, 0, chalk)
    detail.tri(a(-0.64, 0.43), a(0, 1.69), a(0.64, 0.43), chalk)
  }
  for (const [u, v] of [
    [-12.14, -11.34],
    [-12.14, 16.52],
    [-25.84, -15.32],
    [-25.84, 16.44],
    [-35.86, -18.43],
  ]) {
    solid.cylinder(...foot(u, v, -0.29), 0.094, 5.31, granite, 8, 0.065)
    detail.cylinder(...foot(u, v, 4.98), 0.544, 0.101, shade, 12, 0.276)
    k.lights.cylinder(...foot(u, v, 4.867), 0.386, 0.116, 0xffedc2, 12)
    k.pool((x, z) => foot(u + x, v + z, 0.178), 4.81, 4.797, 0xffe6b1, 0.36)
    k.obstacles.add('pole', foot(u, v), foot(u, v + 0.06), 0.236, -0.3, 5.31)
    if (u > -17) {
      solid.box(...foot(u + 0.92, v, 0.211), 1.38, 0.49, 3.23, 0x777463, angle)
      for (let i = -2; i <= 2; i++) {
        const a = v + i * 0.517
        solid.cylinder(...foot(u + 0.93, a, 0.46), 0.51, 0.682, 0x3d6337, 7, 0.39)
      }
    }
  }
}

export function graceClub(k: Kit, b: Building) {
  const plan = rangePlan(b)
  reception(k, plan)
  tees(k, plan)
  outfield(k, plan)
  forecourt(k, plan)
}
