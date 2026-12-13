import type { Building } from '../model'
import { patch, wallAt, type Kit } from './buildingKit'
import { doorPair } from './commerce'
import { playSet } from './playSet'

// 41 Yangju-ro. The short side is on the main road. The longer west
// elevation, gate and small enclosed play area face the estate street.
export function dongwon(k: Kit, b: Building) {
  const sun = 0xeacb60,
    panel = 0xb8a595,
    join = 0x958576,
    aluminium = 0xc0c7c8
  const { at, angle, w, d, top, walls } = k.mass(b, sun)
  const f = wallAt(at(0, 0, 0), at(0, 0, d)),
    y = k.base(f)
  const p = (u: number, h: number, v: number) => f.at(u, y + h, v)
  const box = (u: number, h: number, v: number, a: number, t: number, c: number, col: number) =>
    k.bar(f, u, y + h, v, a, t, c, col)
  const windowColor = 0x426a78
  for (const wall of walls) {
    if (Math.sin(wall.angle - angle) > 0.98) continue
    const along = wall.w
    k.bar(wall, wall.mid, top, 0.032, along + 0.17, 0.37, 0.346, 0xaaa291)
    const bays = Math.round(along / 6.1)
    for (let i = 0; i < bays; i++) {
      const step = along / bays,
        u = step * (i + 0.5)
      k.bar(wall, u, y + 3.835, 0.051, step - 0.029, 7.82, 0.18, panel)
      for (let j = 0; j < 4; j++) {
        const wide = (j + i) % 3 !== 1
        const h = y + j * 4.44 + 1.095
        const size = step * (wide ? 0.371 : 0.182)
        k.windows(
          wall,
          u - size,
          u + size,
          h,
          h + (wide ? 1.75 : 2.16),
          wide ? 4 : 2,
          0.198,
          aluminium,
          windowColor,
        )
        if (j < 2) k.bar(wall, u, h - 0.095, 0.172, 2 * size + 0.157, 0.198, 0.432, aluminium)
      }
    }
  }
  for (const [l, r, n, depth] of [
    [0.033, 9.64, 2, 1.034],
    [14.26, d - 0.031, 3, 0.89],
  ]) {
    const h = n * 4.234 + 0.39
    box((l + r) / 2, h * 0.5, depth * 0.5, r - l, h, depth, join)
    const cols = Math.ceil((r - l) / 1.55),
      rows = n * 3
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++)
        patch(
          k.detail,
          f,
          l + ((r - l) * i) / cols + 0.019,
          l + ((r - l) * (i + 1)) / cols - 0.019,
          y + (j * h) / rows + 0.022,
          y + ((j + 1) * h) / rows - 0.018,
          depth + 0.023,
          (i + 3 * j) % 7 !== 2 ? panel : 0xbda996,
        )
    box((l + r) / 2, h + 0.059, depth * 0.53, r - l + 0.14, 0.147, depth + 0.18, aluminium)
    for (let i = 0; i < n; i++) {
      if (i === 0 && l < 5) continue
      const a = l < 5 ? l + 4.03 : l + 1.46,
        e = r - 0.818
      k.windows(
        f,
        a,
        e,
        y + i * 4.26 + 1.239,
        y + i * 4.26 + 2.942,
        l < 5 ? 4 : 6,
        depth + 0.148,
        aluminium,
        windowColor,
      )
      box((a + e) / 2, i * 4.26 + 1.16, depth + 0.142, e - a + 0.13, 0.134, 0.315, aluminium)
    }
  }
  for (const t of [1.7, 5.52, 9.56, 14.11])
    k.windows(f, 9.73, 14.18, y + t, y + t + 1.56, 4, 0.132, aluminium, windowColor)
  k.windows(f, 2.77, 8.8, y + 10.14, y + 12.11, 4, 0.18, aluminium, windowColor)
  box(5.86, 14.23, 0.402, 5.16, 3.697, 1.36, sun)
  k.windows(f, 11.92, 12.58, y + 12.367, y + 14.03, 1, 0.135, aluminium, windowColor)
  for (const x of [2.48, 13.758, 21.74])
    k.detail.cylinder(...p(x, -0.07, 1.234), 0.073, 15.47, aluminium, 6)
  box(5.545, 1.68, 1.117, 5.74, 3.46, 0.17, 0x343c3d)
  k.windows(f, 2.856, 8.066, y + 0.182, y + 3.268, 5, 1.237, aluminium, 0x315361)
  doorPair(k, f, 5.313, y + 0.058, 1.368, 2.468)
  k.bay(f, 4.106, 6.515, y + 0.126, y + 2.589, 1.403, 'lobby', 2)
  // Red hipped canopy and its two square timber piers.
  for (const s of [-1, 1]) box(5.37 + s * 2.202, 1.556, 3.132, 0.176, 3.268, 0.192, 0x6f4630)
  const cap = (u: number, t: number) =>
    p(5.37 + u * (2.92 - 1.48 * t), 3.363 + t * 0.757, 3.85 - t * 1.47)
  k.solid.quad(cap(-1, 0), cap(1, 0), cap(1, 1), cap(-1, 1), 0xbf5b39)
  for (const sign of [-1, 1]) {
    const end = p(5.37 + 2.92 * sign, 3.363, 0.92)
    k.solid.tri(end, cap(sign, 0), cap(sign, 1), 0xb65538)
    k.solid.tri(end, cap(sign, 1), p(5.37 + sign * 1.44, 4.12, 0.86), 0xa74f34)
  }
  k.solid.quad(p(3.93, 4.12, 0.86), p(6.81, 4.12, 0.86), cap(1, 1), cap(-1, 1), 0xac5031)
  for (let j = 0; j <= 32; j++)
    k.detail.beam(cap(j / 16 - 1, 0), cap(j / 16 - 1, 1), 0.066, 0xa44228, 0.078)
  k.bar(f, 5.37, y + 3.339, 2.42, 5.94, 0.155, 3.017, 0x844635)
  k.entranceGlow(f, 5.37, 3.95)
  k.obstacles.add('canopy', p(2.45, 0, 2.42), p(8.29, 0, 2.42), 3.01, 3.21, 4.12)
  box(12.97, -0.095, 2.8, 11.66, 0.323, 3.07, 0x78915a)
  box(5.29, -0.082, 2.8, 3.64, 0.282, 3.14, 0xbe8a61)
  box(5.29, 0.091, 1.609, 3.65, 0.084, 1.056, 0xc8baab)
  playSet(k, f, 13.08, y + 0.073, 2.544)
  const fence = 0x745441
  for (const [a, e] of [
    [0.17, 3.51],
    [7.14, d - 0.064],
  ]) {
    const n = Math.ceil((e - a) / 0.124)
    for (let i = 0; i < n; i++)
      box(a + ((i + 0.5) * (e - a)) / n, 0.451, 4.34, 0.093, 1.396, 0.076, fence)
    for (const t of [0.288, 0.923]) box((a + e) / 2, t, 4.298, e - a, 0.102, 0.104, fence)
    k.obstacles.add('fence', p(a, 0, 4.34), p(e, 0, 4.34), 0.14, -0.06, 1.21)
  }
  for (const u of [0.147, 3.48, 7.129, 10.4, 13.7, 17, 20.28, d - 0.06])
    box(u, 0.51, 4.36, 0.139, 1.445, 0.138, 0xffe9d9)
  for (const u of [0.143, d - 0.064]) {
    box(u, 0.487, 2.648, 0.082, 1.29, 3.44, fence)
    k.obstacles.add('fence', p(u, 0, 0.926), p(u, 0, 4.34), 0.14, -0.12, 1.19)
  }
  k.solid.box(...at(w * 0.59, top + 0.84, d * 0.58), 5.24, 1.692, 4.328, panel, angle)
  k.solid.box(...at(w * 0.59, top + 1.708, d * 0.58), 5.457, 0.128, 4.551, aluminium, angle)
}
