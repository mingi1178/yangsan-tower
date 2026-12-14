import type { Building } from '../model'
import { type Kit, type Wall, patch, steel, shade } from './buildingKit'
import { doorPair, rooftop } from './commerce'
import { diningWindow, serviceWindow } from './driveThrough'

const mocha = 0x403735,
  amber = 0xd4a375

// Long second-storey lounge above the turning driveway. All the window
// planes follow the actual returns, including the short diagonal end.
export function icCoffee(k: Kit, b: Building) {
  const plan = k.mass(b, 0xb2a397)
  const { top } = plan
  const slab = top - 5.52
  const { bar } = k
  function wood(f: Wall, y: number, h: number) {
    patch(k.solid, f, 0, f.w, y, h, 0.031, 0x88593d)
    const n = Math.round(f.w / 0.39)
    for (let i = 1; i < n; i++)
      patch(k.detail, f, (i * f.w) / n, (i * f.w) / n + 0.062, y, h, 0.047, 0x614531)
  }
  for (const f of plan.walls) {
    const { i, w, mid } = f
    const y = k.base(f)
    const lounge = [0, 1, 2, 6, 8, 9, 10, 11].includes(i)
    bar(f, mid, top + 0.109, -0.054, w + 0.12, 0.278, 0.237, mocha)
    if (lounge) {
      patch(k.solid, f, 0, w, slab - 0.51, top - 0.31, 0.036, mocha)
      const inset = [8, 10, 11].includes(i) ? 0.214 : 0.62
      diningWindow(k, f, inset, w - inset, slab + 0.44, top - 1.1, Math.max(3, Math.round(w / 1.88)))
      bar(f, mid, slab - 0.092, 0.117, w + 0.1, 0.159, 0.324, mocha)
    } else {
      for (let j = 0; j < w; j += 1.07)
        patch(k.detail, f, j, Math.min(j + 0.04, w), b.base, top, 0.007, 0x908479)
    }
    if (i === 11) {
      diningWindow(k, f, 0.32, w - 0.36, y + 0.15, slab - 1.33, 7)
      const u = w - 3.36
      doorPair(k, f, u, y + 0.16, 0.276, 2.53)
      bar(f, mid, slab - 0.927, 0.635, w + 0.03, 0.831, 1.502, mocha)
      patch(
        k.name('STARBUCKS', '', '#fffce6', 310, 48),
        f,
        u - 2.93,
        u + 2.93,
        slab - 1.263,
        slab - 0.57,
        1.411,
      )
      for (const c of [1.4, 4.05, 6.7, 9.35, 12.0])
        k.lights.box(...f.at(c, slab - 1.363, 0.95), 0.21, 0.053, 0.217, 0xffdda6, f.angle)
      k.entranceGlow(f, u, 4.36)
      k.solid.box(...f.at(0.47, y + 0.9, 2.12), 1.37, 2.08, 0.24, mocha, f.angle)
      patch(
        k.name('DRIVE  →', '#183d38', undefined, 177, 51),
        f,
        -0.19,
        1.13,
        y + 1.351,
        y + 1.79,
        2.251,
      )
      k.obstacles.add('sign', f.at(-0.16, y, 2.12), f.at(1.1, y, 2.12), 0.258, -0.1, 1.96)
    } else if (i === 10 || i === 12 || i === 1) {
      wood(f, b.base, slab - 0.41)
      if (i === 1) serviceWindow(k, f, mid, y, '받는 곳', mocha)
      else
        for (let j = 1.32; j < w; j += 2.63) {
          k.lights.box(...f.at(j, y + 1.57, 0.19), 0.132, 0.29, 0.177, 0xffd284, f.angle)
          bar(f, j, y + 1.741, 0.154, 0.18, 0.095, 0.27, mocha)
          k.pool((u, v) => f.at(j + u, y + 0.128, v + 0.73), 1.35, 1.61, amber, 0.32)
        }
    } else if (i === 0 || i === 2 || i === 8) {
      diningWindow(k, f, 0.53, w - 0.62, y + 0.59, slab - 1.02, Math.round(w / 1.75))
    } else if (i === 5) {
      wood(f, b.base, slab)
      serviceWindow(k, f, mid, y, '주문', shade)
    } else if (i === 9) {
      patch(k.solid, f, 0, w, b.base, slab - 0.18, 0.029, 0xb4aa9d)
      for (let j = 0; j <= 5; j++)
        bar(f, 0.4 + j * 1.25, (y + slab) * 0.5, 0.098, 0.089, slab - y, 0.205, steel)
    }
  }
  rooftop(k, plan, top, 5)
}
