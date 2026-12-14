import type { Building } from '../model'
import { type Kit, patch, chalk, shade, steel, wallAt } from './buildingKit'
import { fuelRoof } from './sapnyangSite'

export function interchangeFuel(k: Kit, b: Building) {
  const canopy = fuelRoof(b)
  const { at, angle, walls, rows, d } = k.mass(canopy, 0xe9e6dd)
  const y = canopy.base
  const orange = 0xe04b22
  const floor = (x: number, v: number, h = 0) => {
    const p = at(x, 0, v)
    p[1] = k.height(p[0], p[2]) + 0.145 + h
    return p
  }
  const rect = (u: number, v: number, w: number, l: number, col: number, h = 0) => {
    k.detail.quad(
      floor(u - w / 2, v - l / 2, h),
      floor(u + w / 2, v - l / 2, h),
      floor(u + w / 2, v + l / 2, h),
      floor(u - w / 2, v + l / 2, h),
      col,
    )
  }
  rows([0, d], (a, b, l, r, e, f) =>
    k.solid.quad(at(l, y, a), at(r, y, b), at(f, y, b), at(e, y, a), chalk),
  )
  for (const f of walls) {
    patch(k.solid, f, 0, f.w, y + 0.07, y + 0.68, 0.031, orange)
    if (f.w < 10) continue
    const title = f.w > 16 ? '남양산IC주유소' : 'Namyangsan IC'
    patch(
      k.name(title, '#da4421', undefined, 301, 39),
      f,
      f.mid - 2.72,
      f.mid + 2.72,
      y + 0.065,
      y + 0.679,
      0.049,
    )
  }
  for (const [x, v] of [
    [3.34, 13.59],
    [10.14, 13.59],
    [16.94, 13.59],
    [21.27, 5.88],
  ]) {
    const foot = floor(x, v)
    const h = y - foot[1]
    k.solid.cylinder(...floor(x, v, -0.42), 0.412, h + 0.46, chalk, 12)
    k.detail.cylinder(...floor(x, v, h - 0.277), 0.458, 0.26, steel, 10)
    if (v < 8) {
      k.obstacles.add('column', foot, floor(x + 0.05, v), 0.85, -0.21, h)
      continue
    }
    k.solid.box(...floor(x, v, 0.086), 1.468, 0.246, 5.53, 0xaeaca6, angle)
    k.obstacles.add('island', floor(x, v - 2.19), floor(x, v + 2.19), 1.45, -0.29, 2.492)
    k.obstacles.add('column', foot, floor(x + 0.06, v), 0.85, -0.11, h)
    for (const j of [-1, 1]) {
      const pos = v + j * 1.593
      k.solid.box(...floor(x, pos, 1.286), 0.68, 2.16, 1.19, chalk, angle)
      k.solid.box(...floor(x, pos, 2.335), 0.722, 0.174, 1.261, orange, angle)
      for (const dir of [-1, 1]) {
        const face = wallAt(
          floor(x + 0.354 * dir, pos + 0.62 * dir),
          floor(x + 0.354 * dir, pos - 0.62 * dir),
        )
        const base = floor(x, pos)[1]
        patch(k.detail, face, 0.125, 1.101, base + 1.27, base + 2.07, 0.02, shade)
        patch(k.detail, face, 0.21, 1.02, base + 1.74, base + 1.96, 0.04, 0xa5cdba)
        patch(k.solid, face, 0.055, 1.186, base + 0.406, base + 0.879, 0.016, orange)
        k.detail.beam(
          face.at(0.05, base + 1.924, 0.037),
          face.at(0.072, base + 0.58, 0.282),
          0.049,
          shade,
        )
      }
    }
    if (x > 14) continue
    rect(x + 3.4, v, 4.875, 13.59, 0x538878)
    for (const u of [1.203, 3.4, 5.597]) rect(x + u, v, 0.125, 13.55, 0xe2b643, 0.019)
    for (const s of [-1, 1])
      k.lights.box(...at(x + 3.4, y - 0.051, v + s * 3.61), 0.64, 0.11, 0.82, 0xfffadd, angle)
    k.pool((u, z) => floor(x + 3.4 + u, v + z, 0.067), 4.45, 7.54, 0xffe4b7, 0.485)
  }
}
