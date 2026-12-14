import type { Point, XZ } from '../model'
import { type Kit, shade, steel } from './buildingKit'

/** A row along the kerb. The axis is the bisector at bends so adjacent
 * spans meet at the same insulator, including the lower cable. */
export function distribution(k: Kit, line: XZ[]) {
  const runs = line.map(([x, z], i) => {
    const a = line[Math.max(0, i - 1)],
      b = line[Math.min(line.length - 1, i + 1)]
    const az = Math.atan2(b[1] - a[1], b[0] - a[0]) + Math.PI / 2
    const y = k.height(x, z)
    const p = (u: number, h: number): Point => [x + u * Math.cos(az), y + h, z + u * Math.sin(az)]
    k.solid.cylinder(...p(0, -0.28), 0.182, 11.82, 0xaba89e, 9, 0.121)
    k.obstacles.add('electric-pole', p(-0.04, 0), p(0.04, 0), 0.429, -0.3, 11.55)
    k.detail.cylinder(...p(0, 0.22), 0.19, 1.327, 0x333b42, 8)
    for (const h of [0.29, 0.72, 1.16]) k.detail.cylinder(...p(0, h), 0.194, 0.177, 0xf4bc46, 8)
    k.detail.box(...p(0.02, 8.71), 0.53, 0.89, 0.359, steel, az)
    for (const h of [9.63, 10.84]) {
      k.detail.box(...p(0, h), 2.56, 0.11, 0.149, shade, az)
      for (const s of [-1, 1]) k.detail.beam(p(0.08 * s, h - 0.64), p(0.949 * s, h), 0.046, shade)
    }
    return [-1.12, -0.44, 1.12, 0.49, 0.891].map((u, i) => {
      const h = i < 3 ? 10.84 : 9.63
      k.detail.cylinder(...p(u, h), 0.051, 0.352, shade, 6)
      for (const t of [0.139, 0.232]) k.detail.cylinder(...p(u, h + t), 0.089, 0.074, 0xb5cbc7, 7)
      return p(u, h + 0.331)
    })
  })
  for (let i = 1; i < runs.length; i++) {
    const end = runs[i]
    for (let j = 0; j < end.length; j++) {
      const a = runs[i - 1][j],
        b = end[j]
      const drop = 0.00112 * Math.hypot(b[0] - a[0], b[2] - a[2]) ** 2
      const mid = (t: number): Point => [
        a[0] + t * (b[0] - a[0]),
        a[1] + t * (b[1] - a[1]) - 4 * drop * t * (1 - t),
        a[2] + t * (b[2] - a[2]),
      ]
      for (let n = 0; n < 8; n++)
        k.detail.beam(mid(n / 8), mid((n + 1) / 8), j === 4 ? 0.052 : 0.033, 0x303937)
    }
  }
}
