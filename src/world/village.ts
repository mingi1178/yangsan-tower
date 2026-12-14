import type { Building } from '../model'
import { patch, type Kit, type Wall } from './buildingKit'
import { doorPair } from './commerce'

const concrete = 0x958f84,
  enamel = 0xe0e1dd,
  iron = 0x484e50
const plaster = [0xd7bda1, 0xf3ead6, 0xdac8ac, 0xded7cc, 0xb6876a, 0xebe7d9]
const trim = [0x764136, 0x38675c, 0x355975, 0x66544b, 0x4b5350]

// The cadastral floor count is known. Window sizes, gate details and the
// composition of each terrace are inferences, not a survey of private homes.
export function village(k: Kit, b: Building) {
  const { style, front, rise } = b.finish!
  const store = style === 'lane-store',
    shed = style === 'lane-shed'
  const hash = Array.from(b.id).reduce((h, c) => (31 * h + c.charCodeAt(0)) >>> 0, 17)
  const color = trim[hash % trim.length],
    wall = shed ? 0xb8bfbb : plaster[hash % plaster.length]
  const { walls, top, w, d, at, inside, angle } = k.mass(b, wall)
  const { bar, solid, detail } = k
  const gate = walls[front![0]]
  function shutter(f: Wall, mid: number, width: number, y: number) {
    const h = Math.min(3.68, top - y - 0.33)
    patch(solid, f, mid - width / 2, mid + width / 2, y, h + y, 0.084, 0x889094)
    for (const s of [-1, 1]) bar(f, mid + (s * width) / 2, y + h / 2, 0.089, 0.13, h, 0.21, iron)
    bar(f, mid, y + h, 0.134, width + 0.28, 0.29, 0.328, color)
    for (let a = 0.15; a < h - 0.15; a += 0.216)
      patch(detail, f, mid - width / 2, mid + width / 2, y + a, y + a + 0.032, 0.098, 0x535a5e)
  }
  for (const f of walls) {
    const face = f === gate
    const ground = k.base(f)
    patch(solid, f, 0, f.w, b.base, ground + 0.338, 0.012, concrete)
    bar(f, f.mid, top - 0.144, 0.043, f.w + 0.043, 0.223, 0.147, shed ? iron : enamel)
    if (f.w < 1.85) continue
    if (shed) {
      if (face) {
        const n = Math.max(1, Math.round(f.w / 8.1))
        for (let i = 0; i < n; i++) {
          const u = (f.w * (i + 0.5)) / n
          shutter(f, u, Math.min(f.w / n - 0.58, 4.61), k.base(f, u))
        }
      } else if (f.w > 4.2) {
        const n = Math.ceil(f.w / 5.8)
        for (let i = 0; i < n; i++) {
          const m = (f.w * (i + 0.5)) / n
          k.windows(f, m - 1.17, m + 1.17, top - 1.54, top - 0.64, 3, 0.072, iron)
        }
      }
      continue
    }
    if (f.w > 3.9) {
      const l = f.at(0.26, 0, 0.138)
      const y = k.height(l[0], l[2])
      detail.cylinder(l[0], y + 0.061, l[2], 0.061, top - y - 0.077, 0xa0aaac, 6)
    }
    for (let i = 0; i < b.levels; i++) {
      const step = (top - ground) / b.levels
      const y = ground + i * step
      if (i > 0) bar(f, f.mid, y, 0.046, f.w, 0.198, 0.23, color)
      if (face && i === 0 && store) {
        const x = f.mid
        doorPair(k, f, x, ground, 0.125, 2.16)
        for (const [a, z] of [
          [0.28, x - 1.21],
          [x + 1.21, f.w - 0.28],
        ]) {
          if (z - a < 0.74) continue
          k.bay(f, a, z, ground + 0.23, ground + 2.57, 0.122, Math.ceil((z - a) / 1.47), hash % 6)
          bar(f, (a + z) / 2, ground + 1.93, 0.166, z - a, 0.092, 0.093, enamel)
        }
        bar(f, x, y + 2.92, 0.21, f.w - 0.12, 0.6, 0.508, color)
        k.entranceGlow(f, x, 3)
        continue
      }
      const n = Math.max(1, Math.round(f.w / (face ? 3.72 : 4.46)))
      const cell = f.w / n
      const door = hash % n
      for (let j = 0; j < n; j++) {
        const u = cell * (j + 0.5)
        if (face && i === 0 && j === door) {
          const floor = k.base(f, u)
          bar(f, u, floor + 1.147, 0.072, 1.329, 2.345, 0.157, iron)
          bar(f, u, floor + 1.117, 0.116, 1.163, 2.199, 0.105, color)
          k.windows(f, u - 0.394, u + 0.394, floor + 1.038, floor + 2.074, 2, 0.219, iron, 0x355160)
          bar(f, u + 0.437, floor + 0.99, 0.24, 0.056, 0.254, 0.106, 0xb1afa4)
          bar(f, u, floor + 0.038, 0.137, 1.572, 0.182, 0.421, concrete)
          bar(f, u, floor + 2.421, 0.317, Math.min(cell, 2.32), 0.16, 0.677, iron)
          bar(f, u, floor + 2.498, 0.323, Math.min(cell, 2.37), 0.052, 0.696, color)
          if (hash % 3 !== 1)
            k.pool(
              (l, v) => {
                const p = f.at(u + l, 0, 1.46 + v)
                p[1] = k.height(p[0], p[2]) + 0.163
                return p
              },
              1.826,
              1.383,
              0xffc68a,
              0.235,
            )
          patch(k.lights, f, u - 0.137, u + 0.137, floor + 2.15, floor + 2.24, 0.184, 0xffdb9a)
          continue
        }
        const span = Math.min(cell - 0.71, face ? 2.639 : (j + hash) % 3 === 1 ? 1.119 : 1.847)
        const a = y + (i === 1 && face ? 0.41 : span < 1.3 ? 1.307 : 0.81),
          hi = y + Math.min(step - 0.514, 2.44)
        k.windows(f, u - span / 2, u + span / 2, a, hi, span > 2.08 ? 3 : 2, 0.079, iron)
        bar(f, u, a - 0.068, 0.102, span + 0.23, 0.133, 0.184, enamel)
        if (!face) continue
        bar(f, u, hi + 0.098, 0.147, span + 0.32, 0.108, 0.296, color)
        if (i > 0) {
          bar(f, u, y + 1.157, 0.263, span + 0.23, 0.048, 0.049, iron)
          for (let s = 0; s <= 10; s++)
            bar(f, u + (s / 10 - 0.5) * (span + 0.176), y + 0.719, 0.262, 0.034, 0.89, 0.046, iron)
        }
      }
    }
  }
  if (rise || shed || d < 4.22 || w < 4.65) return
  // Keep the stair cap/tank fully inside the possibly concave terrace.
  const v = d * 0.408
  const fit = inside(v - 1.347, v + 1.347).find(([a, q]) => q - a > 4.6)
  if (!fit) return
  const x = fit[0] + 1.933
  if (b.levels > 1) {
    solid.box(...at(x, top + 0.963, v), 2.774, 1.974, 2.657, wall, angle)
    solid.box(...at(x, top + 2.026, v), 3.061, 0.176, 2.951, enamel, angle)
    detail.box(...at(x, top + 1.24, v + 1.36), 1.238, 0.545, 0.063, iron, angle)
  } else if (hash % 3 !== 1) {
    solid.box(...at(x, top + 0.195, v), 1.669, 0.381, 1.604, concrete, angle)
    solid.cylinder(...at(x, top + 0.36, v), 0.652, 1.069, hash % 2 ? 0x456d8a : 0x71a18f, 12)
    detail.cylinder(...at(x, top + 1.407, v), 0.69, 0.17, 0xe5e2d4, 12, 0.342)
    for (const y of [0.557, 1.226]) detail.cylinder(...at(x, top + y, v), 0.678, 0.035, 0xb5bfbb, 12)
  }
}
