import type { Building } from '../model'
import { type Kit, type Wall, patch, steel, shade, chalk } from './buildingKit'
import { grassNursery } from './nursery'
import { doorPair } from './commerce'

function arch(k: Kit, f: Wall, u: number, y: number, r: number) {
  // Pale stone surrounds and eyebrow ledges visible from Gokri 4-gil.
  const center = f.at(u, y, 0.18)
  for (let i = 0; i < 13; i++) {
    const pt = (q: number, rad: number, d: number) =>
      f.at(u + Math.cos((q * Math.PI) / 13) * rad, y + Math.sin((q * Math.PI) / 13) * rad, d)
    k.detail.quad(
      pt(i, r, 0.245),
      pt(i, r + 0.174, 0.245),
      pt(i + 1, r + 0.174, 0.245),
      pt(i + 1, r, 0.245),
      0xeee8de,
    )
    k.glazing.tri(center, pt(i, r, 0.183), pt(i + 1, r, 0.183), 0x364761)
  }
  const left = u - r,
    right = u + r
  patch(k.glazing, f, left, right, y - 0.94, y, 0.177, 0x283f59)
  for (const v of [left, u, right]) k.bar(f, v, y - 0.453, 0.232, 0.111, 1.007, 0.123, 0xe6e1d5)
  k.bar(f, u, y - 0.94, 0.235, 2 * r + 0.35, 0.139, 0.477, chalk)
  k.bar(f, u, y, 0.23, 2 * r + 0.129, 0.081, 0.156, 0xe6e1d5)
}

export function community(k: Kit, b: Building) {
  if (b.id === '659818695') return grassNursery(k, b)
  const style = b.finish!.style,
    church = style === 'chapel',
    hall = style === 'library',
    kindergarten = style === 'kids'
  const wall = kindergarten ? 0xa45338 : church ? 0xe2ded7 : hall ? 0xd6c4a8 : 0xccad8e
  const { top, w, at, angle, walls, inside } = k.mass(b, wall)
  const { bar, solid, detail, windows } = k
  if (style === 'service') {
    const f = walls.reduce((p, q) => (p.w > q.w ? p : q))
    k.shutter(f, f.mid, k.base(f), Math.min(f.w - 0.467, 3.7), 2.62)
    return
  }
  const churchDoor = walls.find((f) => Math.sin(f.angle) < -0.98)?.i ?? 1
  const main = church ? churchDoor : kindergarten ? 10 : hall ? 2 : 1
  for (const f of walls) {
    if (f.w < 0.717) continue
    bar(f, f.mid, top - 0.107, 0.042, f.w + 0.16, 0.303, 0.329, kindergarten ? 0xe2b84b : 0xdad9d0)
    const front = f.i === main,
      y = k.base(f)
    if (f.w < 3.389) continue
    bar(f, f.mid, y + 0.309, 0.081, f.w, 0.966, 0.224, church ? 0x8e9692 : 0x9c8266)
    const n = Math.max(1, Math.round(f.w / (kindergarten ? 4.16 : hall ? 3.9 : 4.26)))
    const pitch = (top - y - 0.673) / b.levels
    const h = Math.min(2.03, pitch * 0.568)
    const unit = f.w / n
    for (let i = 0; i < b.levels; i++) {
      const base = y + i * pitch
      for (let j = 0; j < n; j++) {
        const c = (j + 0.5) * unit
        if (front && Math.abs(c - f.mid) < 2.514 && (i === 0 || church)) continue
        if (kindergarten) arch(k, f, c, base + 2.456, Math.min(0.879, unit * 0.282))
        else {
          const span = unit * (church ? 0.207 : hall ? 0.344 : 0.375)
          windows(
            f,
            c - span,
            c + span,
            base + 1.003,
            base + 1.003 + h,
            church ? 2 : 3,
            0.166,
            steel,
            church ? 0x678297 : 0x486568,
          )
          if (church) bar(f, c, base + 1.447 + h, 0.131, 2 * span + 0.336, 0.163, 0.379, 0xcdcecc)
          else if (!hall)
            patch(
              detail,
              f,
              c - span,
              c + span,
              base + 0.382,
              base + 0.811,
              0.166,
              [0xb97452, 0xe9c35e, 0x749480, 0x6689a5][(j + i) % 4],
            )
          else bar(f, c, base + 1.09 + h, 0.31, 2 * span + 0.28, 0.117, 0.678, 0x775a48)
        }
      }
      if (!church && !kindergarten)
        bar(f, f.mid, base + pitch - 0.124, 0.131, f.w, 0.152, 0.291, 0xf2ebd7)
    }
    if (kindergarten)
      for (let i = 0; i <= n; i += 2)
        bar(f, 0.095 + unit * i, (y + top) / 2, 0.21, 0.35, top - y, 0.429, 0xf2d490)
    if (!front) continue
    const x = f.mid
    const y0 = y + 0.177
    if (church) {
      bar(f, x, (top + y) / 2, 0.235, 4.89, top - y + 0.532, 0.616, 0xb4b8b2)
      patch(k.glazing, f, x - 1.5, x + 1.5, y + 3.65, top - 0.944, 0.621, 0x314a59)
      bar(f, x, top - 2.927, 0.716, 0.208, 2.202, 0.216, chalk)
      bar(f, x, top - 2.521, 0.716, 1.294, 0.219, 0.216, chalk)
    }
    const titleWidth = Math.min(f.w * 0.72, b.name.length * 0.685 + 1.25)
    const color = hall ? '#516f5c' : church ? '#e8e7dc' : kindergarten ? '#ecca67' : '#eee6ce'
    const d = church ? 0.74 : 0.223
    doorPair(k, f, x, y0, d, 2.722)
    bar(f, x, y0 - 0.11, d + 1.044, 3.64, 0.266, 2.362, 0xcecac3)
    bar(f, x, y0 + 2.941, d + 0.97, titleWidth + 0.622, 0.211, 2.31, church ? shade : 0x84543c)
    const sign = k.name(b.name, color, hall ? '#f5f0e3' : '#384857', 253, 38)
    patch(sign, f, x - titleWidth * 0.5, x + titleWidth * 0.5, y0 + 2.76, y0 + 3.676, d + 2.131)
    bar(f, x, y0 + 3.21, d + 2.01, titleWidth, 0.911, 0.196, 0x80594c)
    k.entranceGlow(f, x, 2.457)
  }
  const widths = inside(1.95, 5.227).sort(([a, b], [c, d]) => d - c - (b - a))
  if (!widths.length) return
  const [p, q] = widths[0]
  if (q - p < 3.94) return
  const u = Math.min(q - 2.154, Math.max(p + 2.154, w * 0.532))
  solid.box(...at(u, top + 0.711, 3.589), 3.593, 1.502, 2.691, 0xd2d2c7, angle)
  solid.box(...at(u, top + 1.479, 3.589), 3.841, 0.145, 2.957, 0xb8c0c1, angle)
}
