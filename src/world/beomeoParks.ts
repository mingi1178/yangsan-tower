import type { Point } from '../model'
import { TAU, random, wallAt } from './batch'
import type { Kit } from './buildingKit'
import { parkFrame } from './parkCourt'
import { parkSeat } from './parkSeats'
import { playSet } from './playSet'

const steel = 0xa1acad,
  dark = 0x405b5e

/** Paired tensile bays on the path outside the circular play area. The
 * six posts reach the local ground while the tension cables stay level. */
export function twinShade(k: Kit, x: number, z: number, deg: number) {
  const { p, flat } = parkFrame(k, x, z, deg)
  const top = Math.max(...[-5.29, 0, 5.29].map((i) => p(i, 0)[1])) + 2.625
  for (const i of [-5.29, 0, 5.29])
    for (const s of [-1, 1]) {
      const foot = p(i, 1.942 * s, -0.213)
      k.solid.cylinder(...foot, 0.083, top - foot[1] + 0.156, steel, 8)
      k.solid.cylinder(...foot, 0.178, 0.512, 0x83847e, 8, 0.157)
      k.obstacles.add(
        'canopy-post',
        p(i - 0.06, s * 1.942),
        p(i + 0.06, s * 1.942),
        0.166,
        -0.18,
        3.115,
      )
    }
  for (const side of [-1, 1]) {
    const base = side * 2.645
    for (const v of [-1.15, 0.99]) {
      const [cx, , cz] = p(base, v)
      parkSeat(k, cx, cz, deg + (v > 0 ? 180 : 0))
    }
    const peak = flat(base, 0, top + 1.269)
    const point = (i: number, t: number, r: number): Point => {
      const u = i < 2 ? 2 * t - 1 : i === 2 ? 1 : -1
      const v = i < 2 ? i * 2 - 1 : 2 * t - 1
      const bend = Math.sin(t * Math.PI)
      const w = 2.645 - (i < 2 ? 0 : 0.306 * bend)
      const d = 1.942 - (i < 2 ? 0.252 * bend : 0)
      return flat(base + u * r * w, v * d * r, top + 1.268 * Math.pow(1 - r, 1.59) - 0.213 * r * bend)
    }
    for (let i = 0; i < 4; i++) {
      for (let j = 0; j < 6; j++) {
        const a = (r: number) => point(i, j / 6, r),
          b = (r: number) => point(i, (j + 1) / 6, r)
        k.solid.tri(peak, a(0.19), b(0.19), 0xeae6d8)
        for (const [s, t] of [
          [0.19, 0.459],
          [0.459, 0.72],
          [0.72, 1],
        ])
          k.solid.quad(a(s), a(t), b(t), b(s), 0xf3f1e7)
        k.detail.beam(a(1), b(1), 0.044, steel)
        if (j === 0 && i >= 2)
          for (const edge of [0, 1]) k.detail.beam(peak, point(i, edge, 1), 0.045, steel)
      }
    }
    k.solid.beam(
      flat(base - 2.645, 1.942, top - 0.134),
      flat(base + 2.645, 1.942, top - 0.134),
      0.079,
      steel,
    )
    k.solid.beam(
      flat(base - 2.645, -1.942, top - 0.134),
      flat(base + 2.645, -1.942, top - 0.134),
      0.079,
      steel,
    )
  }
  k.obstacles.add(
    'shade',
    p(-4.82, 0),
    p(4.82, 0),
    3.663,
    top - k.height(x, z) - 0.27,
    top - k.height(x, z) + 1.26,
  )
}

export function stoneWall(k: Kit, x: number, z: number, deg: number) {
  const { p, a } = parkFrame(k, x, z, deg)
  const tones = [0x928674, 0x766e61, 0xa2927b, 0xb4a486, 0x978c7c, 0x71706a, 0x826852]
  const rnd = random(Math.abs(Math.round(x * 35 + z * 211)))
  for (let i = -3; i <= 3; i++) {
    k.solid.box(...p(i * 1.026, 0, 0.309), 1.028, 0.833, 0.436, 0x665f54, a)
    k.solid.box(...p(i * 1.026, 0, 0.803), 1.018, 0.121, 0.694, 0xb0a38e, a)
  }
  for (let j = 0; j < 5; j++) {
    let left = -3.58
    while (left < 3.579) {
      let w = 0.261 + rnd() * 0.387
      if (left + w > 3.39) w = 3.58 - left
      k.detail.box(
        ...p(left + w * 0.5, 0, 0.088 + j * 0.145),
        w - 0.014,
        0.135,
        0.516 + 0.087 * rnd(),
        tones[(rnd() * tones.length) | 0],
        a + 0.087 * (rnd() - 0.5),
      )
      left += w
    }
  }
  // Shrubs on the inner side of each stone run stop before both walks.
  for (let i = -6; i <= 6; i++) {
    const u = i * 0.493
    const v = -0.81 + rnd() * 0.119
    const h = 0.743 + rnd() * 0.536
    k.solid.cylinder(...p(u, v, -0.104), 0.365, h * 0.84, 0x435b32, 7, 0.481)
    for (const j of [-1, 1]) {
      const shade = [0x547139, 0x4d7337, 0x4a6f36, 0x6a8638][((i * i) % 3) + (j > 0 ? 1 : 0)]
      k.detail.cylinder(
        ...p(u + 0.116 * j, v + 0.113 * j, h * 0.61),
        0.439,
        0.234 + h * 0.175,
        shade,
        7,
        0.179,
      )
      if (i % 3 === 0)
        k.detail.cylinder(
          ...p(u + 0.136 * j, v + 0.152 * j, h * 0.808 + 0.179),
          0.041,
          0.079,
          j > 0 ? 0xebc7a8 : 0xda9a76,
          6,
          0.122,
        )
    }
  }
  k.obstacles.add('hedge', p(-3, -0.82), p(3, -0.82), 0.96, -0.18, 1.25)
  k.obstacles.add('stone-wall', p(-3.32, 0), p(3.32, 0), 0.693, -0.18, 0.877)
}

/** The listed cascade and stand are visible as a single curved outline.
 * There is no verified water schedule, so show the dry spillway. */
export function cascade(k: Kit, x: number, z: number, deg: number) {
  const { p, a, flat } = parkFrame(k, x, z, deg)
  const y = p(0, 0)[1]
  k.detail.grid(11, 8, 0xb5a996, (u, v) => [p((u - 0.5) * 13.46, (v - 0.5) * 8.76, 0.065), 1])
  const on = (i: number, j: number, h: number) => {
    const u = (i - 9) * 0.627
    return flat(u, 1.078 - 0.064 * u * u + j, y + h)
  }
  for (let i = 0; i < 18; i++) {
    function riser(v: number, w: number, h: number, floor: number, light: number, side: number) {
      const l = on(i, v, h),
        r = on(i + 1, v, h),
        b = on(i + 1, v + w, h),
        d = on(i, v + w, h)
      k.solid.quad(l, d, b, r, light)
      k.solid.quad(d, on(i, v + w, floor), on(i + 1, v + w, floor), b, side)
      for (const j of [i, i + 1])
        if (j === 0 || j === 18)
          k.solid.quad(on(j, v, floor), on(j, v, h), on(j, v + w, h), on(j, v + w, floor), side)
    }
    riser(-2.91, 1.04, 1.394, -0.218, 0xbac0b7, 0x7b807b)
    k.solid.quad(
      on(i, -2.91, -0.15),
      on(i, -2.91, 1.394),
      on(i + 1, -2.91, 1.394),
      on(i + 1, -2.91, -0.15),
      0x89897c,
    )
    for (let j = 0; j < 4; j++) {
      const h = 1.128 - j * 0.237,
        v = -1.87 + 0.486 * j
      const spill = i >= 5 && i <= 12
      riser(v, 0.486, h, -0.119, spill ? 0x627888 : 0xb3aca0, spill ? 0x3e545d : 0x857f75)
      k.detail.beam(
        on(i, v + 0.395, h + 0.013),
        on(i + 1, v + 0.395, h + 0.013),
        0.022,
        spill ? 0xb8c5c3 : 0x79776c,
      )
    }
    riser(0.074, 1.927, 0.123, -0.12, 0x779095, 0x626c6c)
    riser(2.001, 0.304, 0.309, -0.12, 0xb2b0a7, 0x68675f)
    k.detail.line(on(i, 1.681, 0.139), on(i + 1, 1.681, 0.139), 0.129, 0, 0x565b58)
    k.detail.beam(on(i, 1.62, 0.15), on(i, 1.74, 0.15), 0.022, steel)
    if (i % 3 === 0) k.obstacles.add('stand', on(i, -1.36, 0), on(i + 3, -1.36, 0), 3.28, -0.15, 1.405)
  }
  for (let i = 5; i < 13; i++) {
    const at = (h: number) => flat((i - 8.5) * 0.627, -0.907 - 0.064 * ((i - 8.5) * 0.627) ** 2, y + h)
    k.detail.box(...at(1.23), 0.407, 0.081, 0.17, dark, a)
    k.detail.box(...at(1.199), 0.475, 0.023, 0.241, steel, a)
  }
}

/** Narrow play court on the contour. A graded apron meets the street on
 * all sides while the shock-absorbing mat under the slides stays level. */
export function playTerrace(k: Kit, x: number, z: number, deg: number) {
  const { p, flat } = parkFrame(k, x, z, deg)
  const y = p(0, 0, 0.138)[1]
  const at = (u: number, v: number, dy: number) => {
    const apron = Math.max(0, (Math.abs(u) - 2.5) / 5.8, (Math.abs(v) - 5.5) / 1.9)
    const ground = p(u, v, 0.074)
    // On the uphill side the mat lies on the slope.
    ground[1] = Math.max(ground[1], y + apron * (ground[1] - y)) + dy
    return ground
  }
  const point = (i: number, j: number) => at((i - 0.5) * 16.6, (j - 0.5) * 14.8, 0)
  const N = 24
  k.detail.grid(N, N, 0x619c94, (i, j) => [point(i, j), 0.928 + 0.079 * Math.sin(8 * i + 2 * j)])
  for (const s of [-1, 1]) {
    const mark = (i: number, r: number) =>
      at(s * (4.8 + Math.cos((i * TAU) / 36) * 1.86 * r), 3.81 * Math.sin((i * TAU) / 36) * r, 0.019)
    for (let i = 0; i < 36; i++)
      for (const [l, r, col] of [
        [0.257, 0.324, 0x9dbda1],
        [0.75, 0.824, 0xe0cf98],
        [0.852, 0.92, 0x87baa1],
      ])
        k.detail.quad(mark(i, l), mark(i, r), mark(i + 1, r), mark(i + 1, l), col)
  }
  for (let i = 0; i < N; i++) {
    for (const s of [-1, 1]) {
      const edge = (j: number, depth: number) => at(s * 8.29, (j / N - 0.5) * 14.8, depth)
      k.detail.quad(edge(i, 0), edge(i + 1, 0), edge(i + 1, -0.19), edge(i, -0.19), 0x8a887d)
    }
  }
  playSet(k, wallAt(flat(0, 0, 0), flat(0, 1, 0)), 0, y + 0.007, 0)
}

export function redCourt(k: Kit, x: number, z: number, deg: number) {
  const { a, p, flat } = parkFrame(k, x, z, deg)
  const base = p(0, 0, 0.091)[1]
  // Continuous rounded end caps enclose a pale climbing bay and a red slide bay.
  const across = (u: number, v: number) => {
    const r = Math.max(0, (Math.abs(u) - 11.79) / 5.111)
    const width = (5.16 - 0.88 * Math.cos(0.265 * u)) * Math.sqrt(Math.max(0, 1 - r * r))
    return -0.479 * Math.sin(u * 0.24) + v * width
  }
  const at = (i: number, j: number, h = 0) => {
    const u = i * 16.86
    return flat(u, across(u, j), base + h)
  }
  for (let i = -36; i < 36; i++) {
    const x = i / 36,
      v = (i + 1) / 36
    for (const s of [-1, 1]) {
      const slab = (r: number, q: number, c: number, h = 0) =>
        k.detail.quad(at(x, r * s, h), at(x, q * s, h), at(v, q * s, h), at(v, r * s, h), c)
      slab(0, 0.72, 0xc25d49)
      slab(0.72, 0.939, 0xb0473a)
      slab(0.939, 0.969, 0xe0bf81)
      slab(0.969, 1, 0x9b4330)
    }
  }
  const center = -9.745
  const ring = (i: number, rx: number, rz: number) =>
    flat(center + rx * Math.cos((i * TAU) / 40), 0.44 + rz * Math.sin((i * TAU) / 40), base + 0.012)
  for (let i = 0; i < 40; i++)
    k.detail.tri(ring(0, 0, 0), ring(i + 1, 4.857, 4.49), ring(i, 4.857, 4.49), 0xd49a58)
  playSet(k, wallAt(flat(0, 0, 0), flat(1, 0, 0)), 6.01, base + 0.004, -0.45)
  const y = base + 0.021
  const tower = (j: number, s: number): Point =>
    flat(
      center + s * 2.376 * Math.cos((j * TAU) / 6),
      0.446 + s * 2.376 * Math.sin((j * TAU) / 6),
      y + 2.851 * (1 - Math.pow(s, 0.75)),
    )
  k.solid.cylinder(...flat(center, 0.446, y - 0.108), 0.093, 3.213, 0x196999, 9, 0.069)
  for (let i = 0; i < 6; i++) {
    const foot = tower(i, 1)
    k.solid.cylinder(...foot, 0.118, 0.16, 0xe99d2b, 8)
    for (let j = 0; j < 7; j++) {
      const v = j / 7,
        r = (j + 1) / 7
      k.detail.beam(tower(i, v), tower(i, r), 0.052, 0x1d6296)
      if (j < 6) {
        k.detail.beam(tower(i, r), tower(i + 1, r), 0.033, 0x99403e)
        const midpoint = (t: number): Point => {
          const [x, y, z] = tower(i, t),
            q = tower(i + 1, t)
          return [(x + q[0]) * 0.5, y, (z + q[2]) * 0.5]
        }
        k.detail.beam(midpoint(v), midpoint(r), 0.037, 0x9e392a)
      }
    }
  }
  k.solid.box(...flat(center, 0.446, y + 3.169), 0.253, 0.196, 0.253, 0xe9a340, a)
  k.obstacles.disc('climber', p(center, 0.446), 2.23, -0.16, 3.163)
}

/** Two shallow faceted roofs face the central tree on Beomgu 1-gil. */
export function shadedArc(k: Kit, x: number, z: number, deg: number) {
  const { p, a, flat } = parkFrame(k, x, z, deg)
  const y = p(0, 0)[1]
  const curve = (u: number) => 0.026 * u * u
  for (const j of [-1, 0, 1]) {
    const u = j * 4.41
    for (const v of [-1.32, 0.92]) {
      const r = curve(u) + v
      const base = p(u, r, -0.143)
      const top = flat(u, r, y + 2.558)
      k.solid.beam(base, top, 0.179, 0x605952)
      k.detail.cylinder(...base, 0.21, 0.473, 0x9e9f94, 9, 0.17)
      k.obstacles.add('shelter-post', p(u - 0.04, r), p(u + 0.04, r), 0.215, -0.2, 2.584)
    }
    k.solid.beam(
      flat(u, curve(u) - 1.72, y + 2.434),
      flat(u, curve(u) + 1.244, y + 2.434),
      0.164,
      0x7e776a,
    )
  }
  for (const i of [-1, 1]) {
    const at = (u: number, v: number, h: number) => flat(u, curve(u) + v, y + h)
    const s = i * 2.38
    const [bx, , bz] = p(s, -0.809)
    parkSeat(k, bx, bz, deg + i * 7.1)
    for (let j = 0; j < 10; j++) {
      const l = i * j * 0.492,
        b = l + i * 0.492
      for (const v of [-1.317, 0.935]) k.solid.beam(at(l, v, 2.565), at(b, v, 2.565), 0.114, 0x797264)
      k.solid.quad(
        at(l, -1.74, 2.651),
        at(l, 1.19, 2.651),
        at(b, 1.19, 2.651),
        at(b, -1.74, 2.651),
        0xaca999,
      )
      k.detail.box(...at((l + b) / 2, -0.274, 2.739), 0.214, 0.121, 2.949, 0xc9c6b7, a + 0.052 * l)
      for (const v of [-1.724, 1.2]) k.solid.beam(at(l, v, 2.66), at(b, v, 2.66), 0.174, 0xa9a492)
    }
    k.obstacles.add('canopy', p(s - 1.91, 0), p(s + 1.91, 0), 2.724, 2.34, 2.843)
  }
}

/** Concentric rows of flush granite flags. Both squares follow a crossfall.
 * Keep the planting well or central inlay separate from the path surface. */
export function roundStone(k: Kit, x: number, z: number, r: number, inner: number) {
  const { p } = parkFrame(k, x, z, 0)
  const rnd = random(21038)
  const n = 64,
    rows = Math.ceil((r - inner) / 1.1)
  const at = (i: number, w: number) =>
    p(Math.cos((i * TAU) / n) * w, Math.sin((i * TAU) / n) * w, 0.091)
  const band = (i: number, l: number, d: number, c: number) =>
    k.detail.quad(at(i, l), at(i, d), at(i + 1, d), at(i + 1, l), c)
  for (let i = 0; i < n; i++) {
    const width = (r - inner - 0.35) / rows
    for (let j = 0; j < rows; j++) {
      const l = inner + j * width
      const tint = [0x9a968d, 0x9c9891, 0xa09c97, 0xa3a099][Math.floor(rnd() * 4)]
      band(i, l, l + width - 0.021, tint)
      band(i, l + width - 0.021, l + width, 0x807b73)
    }
    band(i, r - 0.35, r - 0.25, 0x736c5e)
    band(i, r - 0.25, r + 0.024, 0xcabba1)
  }
}

/** The aerial shows a pale field and a dark round edging. The offset
 * arcs inside it are a decorative reconstruction, not text or a seal. */
export function stoneInlay(k: Kit, x: number, z: number, r: number) {
  const { p } = parkFrame(k, x, z, 27.5)
  const at = (j: number, w: number, off = 0, h = 0.096) =>
    p(off + w * Math.cos((TAU * j) / 48), w * Math.sin((TAU * j) / 48), h)
  for (let j = 0; j < 48; j++) {
    k.detail.tri(p(0, 0, 0.096), at(j, r * 0.49), at(j + 1, r * 0.49), 0xd4c9b7)
    for (const [a, b, col] of [
      [0.49, 0.834, 0xccc1aa],
      [0.834, 0.928, 0x5e594e],
      [0.928, 1, 0xcabc98],
    ])
      k.detail.quad(at(j, a * r), at(j, b * r), at(j + 1, b * r), at(j + 1, a * r), col)
  }
  for (const s of [-1, 1])
    for (let j = -14; j < 14; j++) {
      const a = j + (s > 0 ? 22 : -2)
      const mark = (i: number, w: number) => at(i, w, s * 0.816, 0.119)
      k.detail.quad(mark(a, 0.521), mark(a, 0.705), mark(a + 1, 0.705), mark(a + 1, 0.521), 0x635e54)
    }
}
