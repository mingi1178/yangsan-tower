import type { Building, Point } from '../model'
import { Batch, lerp, random } from './batch'
import type { Obstacles } from './collision'

const white = 0xe5e8e7,
  cap = 0xc6cdd1,
  zinc = 0x7f9099,
  tint = 0x2a4352

/** Way 659270498 is slightly skew. Keep all four wall lines and map the
 * measurements in the oblique view onto them by bilinear interpolation. */
export function annex(b: Batch, building: Building, obs: Obstacles) {
  const [a, c, d, e] = building.rings[0]
  const { h, base } = building,
    rand = random(498)
  const at = (u: number, v: number, y: number): Point => [
    lerp(lerp(a[0], c[0], v / 59), lerp(e[0], d[0], v / 59), u / 34),
    y,
    lerp(lerp(a[1], c[1], v / 59), lerp(e[1], d[1], v / 59), u / 34),
  ]
  const line = (
    x: number,
    z: number,
    u: number,
    v: number,
    y: number,
    w: number,
    dy: number,
    col: number,
  ) => {
    b.beam(at(x, z, y), at(u, v, y), w, col, dy, true)
  }
  const slab = (x: number, z: number, u: number, v: number, y: number, col: number) => {
    b.quad(at(x, z, y), at(u, z, y), at(u, v, y), at(x, v, y), col)
  }
  const column = (x: number, z: number, y: number, top: number, w: number, col: number) => {
    b.beam(at(x, z, y), at(x, z, top), w, col, w, true)
  }
  const enclosure = (
    x: number,
    z: number,
    u: number,
    v: number,
    y: number,
    top: number,
    col: number,
    roof: number,
  ) => {
    for (const i of [x, u]) line(i, z, i, v, (top + y) * 0.5, 0.2, top - y, col)
    for (const j of [z, v]) line(x, j, u, j, (top + y) * 0.5, 0.2, top - y, col)
    slab(x, z, u, v, top, roof)
  }
  enclosure(0.05, 0.05, 33.95, 58.95, base, h, 0xd7dede, 0x6e9186)
  for (const u of [0, 34]) {
    const s = u === 0 ? -1 : 1
    for (const y of [0.64, 4.55, h - 0.32, h + 0.25]) {
      line(u, 0, u, 59, y, 0.46, 0.49, y < 1 ? 0x969fa0 : white)
    }
    for (let j = 0; j < 13; j++) {
      const v = j * 4.52 + 0.26
      line(u, v, u, v + 4.5, 6.87, 0.27, 3.79, j % 7 === 1 ? 0xc8d2d6 : white)
      if (j % 5 === 3 || (u === 34 && j === 0)) continue
      for (const y of [2.67, 6.88]) {
        const w = u === 34 ? 2.79 : j > 9 ? 0.93 : 1.67
        line(
          u + s * 0.14,
          v + 2.18 - w / 2,
          u + s * 0.14,
          v + 2.18 + w / 2,
          y,
          0.126,
          u === 0 ? 2.45 : 1.49,
          tint,
        )
        line(
          u + s * 0.24,
          v + 2.18 - w / 2,
          u + s * 0.24,
          v + 2.18 + w / 2,
          y - 0.47,
          0.055,
          0.066,
          cap,
        )
        column(u + s * 0.22, v + 2.18, y - 0.72, y + 0.72, 0.064, cap)
      }
    }
    for (let j = 0; j < 9; j++)
      line(u + s * 0.143, 0, u + s * 0.143, 58.8, j * 1.08, 0.017, 0.027, 0xbbc5c8)
  }
  for (const v of [0, 59]) {
    const s = v === 0 ? -1 : 1
    line(0, v, 34, v, h + 0.39, 0.59, 0.91, white)
    line(0, v, 34, v, h + 0.9, 0.68, 0.137, zinc)
    for (let j = 1; j < 24; j++) column(j * 1.41, v + 0.14 * s, 0.24, h - 0.29, 0.035, cap)
    for (let j = 0; j < 11; j++)
      line(0, v + s * 0.136, 34, v + s * 0.136, j * 0.84, 0.031, 0.034, 0xa8b8bd)
    for (const u of v === 0 ? [4.1, 10, 16, 21, 25] : [4.15, 10.77, 17.21, 19.7, 26.23, 30.38]) {
      const width = v === 0 ? 3.2 : u === 19.7 ? 0.59 : 1.36
      line(u, v + s * 0.214, u + width, v + s * 0.214, 4.77, 0.148, 5.2, tint)
      for (let i = 0; i < 3; i++)
        line(u, v + s * 0.31, u + width, v + s * 0.31, 3.08 + i * 1.55, 0.064, 0.089, cap)
      for (const x of [u - 0.08, u + width + 0.08]) column(x, v + s * 0.306, 1.97, 7.53, 0.147, white)
    }
  }
  // Elevated link to the main process building at the near end.
  for (const u of [26.04, 30.6]) {
    line(u, -8.5, u, 0.25, 6.93, 0.197, 3.38, 0x456675)
    for (let i = 0; i < 6; i++) column(u, -8.01 + i * 1.53, 5.31, 8.52, 0.125, cap)
    line(u, -8.43, u, 0.21, 5.44, 0.31, 0.39, zinc)
  }
  line(28.32, -8.24, 28.32, 0.25, 8.72, 5, 0.33, white)
  obs.add('annex-connection', at(28.32, -8.5, 5.23), at(28.32, 0, 5.23), 5, -0.16, 3.77)

  // Framed roof garden between the three strips of opaque cladding.
  enclosure(0.23, 0.3, 33.74, 5.8, h, h + 1.23, white, white)
  enclosure(30.88, 5.82, 33.76, 39.16, h, h + 1.08, white, white)
  enclosure(0.15, 5.82, 2.26, 38.89, h, h + 0.88, white, white)
  slab(5.6, 12.2, 28.15, 28.74, h + 0.06, 0xaa816b)
  for (let j = 0; j < 23; j++)
    line(5.6, 12.4 + 0.721 * j, 28.19, 12.4 + 0.721 * j, h + 0.081, 0.025, 0.035, 0x705d56)
  for (const u of [4.52, 29.07]) {
    line(u, 12.61, u, 28.28, h + 0.34, 1.52, 0.64, 0x768384)
    for (let j = 0; j < 24; j++) {
      const [x, y, z] = at(u, 12.91 + j * 0.642, h + 0.61)
      b.cylinder(x, y, z, 0.536, 0.32 + rand() * 0.58, j % 4 === 1 ? 0x677e33 : 0x476539, 6, 0.41)
    }
  }
  // The dark canopy reads as distinct framed bays from the air.
  for (let i = 0; i < 9; i++) {
    const x = 2.68 + i * 2.76
    slab(x, 6.46, x + 2.66, 12.09, h + 2.43, 0x263944)
    for (const u of [x, x + 2.71]) {
      line(u, 6.21, u, 12.33, h + 2.48, 0.188, 0.21, white)
      for (const v of [6.37, 12.17]) column(u, v, h, h + 2.49, 0.115, white)
    }
  }
  for (const u of [2.35, 26.84]) {
    enclosure(u, 23.92, u + 3.71, 28.72, h, h + 2.68, white, cap)
    line(u + 0.42, 28.85, u + 2.43, 28.85, h + 1.09, 0.156, 2.22, tint)
  }
  for (let i = 0; i < 6; i++) {
    const [x, y, z] = at(7.91 + i * 1.72, 35, h)
    b.box(x, y + 0.63, z, 1.41, 1.19, 2.04, 0xb6bcb9, 0.894)
    b.cylinder(x, y + 1.23, z, 0.57, 0.085, 0x586369, 12)
  }
  // Shallow long roof with a folded white fascia facing the road.
  enclosure(0.1, 39.2, 33.88, 58.84, h, h + 1.29, white, 0xc5cdd0)
  for (let i = 0; i < 40; i++)
    line(0.24 + i * 0.85, 39.34, 0.24 + i * 0.85, 58.86, h + 1.32, 0.053, 0.072, 0xe1e4e3)
  for (const v of [39.2, 54.75, 58.84]) line(-0.18, v, 34.14, v, h + 1.45, 0.43, 0.344, white)
  line(0.41, 56.86, 33.88, 56.86, h + 1.42, 3.65, 0.21, white)
  obs.add('annex-roof', at(0, 49, h + 1.15), at(34, 49, h + 1.15), 19.95, -1, 1.06)
  obs.add('annex-shade', at(2.55, 9.25, h + 1), at(28, 9.25, h + 1), 6.16, -0.57, 1.78)
}
