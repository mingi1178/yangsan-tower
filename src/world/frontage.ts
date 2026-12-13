import type { Building, XZ } from '../model'
import { Batch, local } from './batch'

const stationLot = '955220105'
export function podium(b: Building): Building {
  return b.id === stationLot ? { ...b, levels: 4, h: 14.85 } : b
}

/** The registered outline is the dark podium, not the pale upper tower.
 * Both share one map ID. Count the footprint once in the source inventory. */
export function volumes(b: Building): Building[] {
  if (b.parts?.length) return b.parts.map((part) => ({ ...b, ...part, parts: undefined }))
  if (b.id === '471840293') {
    // The low pool hall shares the east wall of the three-storey block.
    const [a, b0, c, d, e, f] = b.rings[0]
    const joint: XZ = [b0[0] + f[0] - a[0], b0[1] + f[1] - a[1]]
    return [
      { ...b, rings: [[a, b0, joint, f]] },
      { ...b, rings: [[joint, c, d, e]], h: 11.27, levels: 1 },
    ]
  }
  if (b.id !== stationLot) return [b]
  const lower = podium(b)
  const ring: XZ[] = [
    [-523.69, 123.87],
    [-502.52, 125.98],
    [-502.2, 123.66],
    [-484.42, 125.39],
    [-489.95, 169.31],
    [-493.31, 171.95],
    [-527.55, 168.44],
  ]
  return [
    lower,
    {
      ...b,
      id: 'namyangsan-upper',
      base: lower.h - 0.095,
      levels: b.levels - lower.levels,
      rings: [ring],
    },
  ]
}
export function paleBlock(b: Building) {
  return b.id === 'namyangsan-upper' || b.id === '955220104'
}
export function stationBays(b: Building, trim: Batch, i: number, angle: number, w: number) {
  const [x, z] = b.rings[0][i],
    h = b.h - b.base
  const bar = (u: number, y: number, l: number, v: number, d: number, c: number, k = 0.13) =>
    trim.box(...local(x, y, z, angle, u, -k), l, v, d, c, angle)
  const lower = b.id === stationLot
  const pale = b.id === 'namyangsan-upper'
  const mid = b.base + h * 0.5,
    stone = pale ? 0xf8f5f0 : 0xb4b6b2
  if (lower) {
    for (let j = 0; j <= 4; j++) bar(w * 0.5, b.base + (h * j) / 4, w + 0.17, 0.704, 0.46, 0x374543)
    if (w > 13) for (let j = 1; j <= 3; j++) bar((w * j) / 4, mid, 0.29, h, 0.35, 0x27363a)
    return
  }
  bar(w / 2, b.h + 0.32, w + 0.16, 0.84, 0.32, stone)
  if (w < 9) return
  for (const j of [0, 1]) {
    const u = j ? w - 1.47 : 1.21
    bar(u, mid, 1.72, h, 0.47, stone)
    bar(u + 1.06, mid, 0.27, h, 0.31, 0x7e8783)
  }
  const n = Math.floor(w / 11)
  for (let j = 1; j < n; j++) bar((w * j) / n, mid, 0.46, h, 0.44, pale ? 0xe5e3d8 : 0x88939a)
  if (pale && w > 28) {
    const c = w * 0.762
    bar(c, mid, 5.47, h, 0.28, 0xc1b7a6)
    for (let j = 0; j < b.levels; j++)
      bar(c - 0.93, b.base + (h * (j + 0.54)) / b.levels, 0.914, 1.35, 0.147, 0x506367, 0.303)
  }
  if (w > 27) {
    bar(w * 0.3, b.h + 1.3, 6.35, 2.84, 4.88, 0xc6c7c1, -4.54)
    for (let j = 0; j < 3; j++) bar(w * 0.51 + j * 2.62, b.h + 0.65, 2.16, 1.44, 2.89, 0xabadaa, -3.48)
  }
}
