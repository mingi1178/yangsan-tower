import type { Building, Point } from '../model'
import { local, pick, random } from './batch'
import { wallAt, patch, type Kit } from './buildingKit'
import plans from '../../data/overrides/13-human.json'

/** Two wings meet at a mitre. Both elevations look into a ventilated deck.
 * Keep the open ramps separate from the flat slabs and their parapets.
 * All distances use the same local grid as the surveyed polygon. */
export function lhParking(k: Kit, b: Building) {
  const [x, z] = plans['490344063'].pad
  const concrete = 0xd8d8cd,
    cream = 0xf0efdf,
    shade = 0x444a49,
    metal = 0x747e80
  const axis = b.finish!.axis
  const height = plans['490344063'].height
  const rise = height / b.levels,
    lo = b.h - height
  const rnd = random(490344063)
  for (const right of [false, true]) {
    const angle = axis - (right ? (43.6 * Math.PI) / 180 : 0)
    const origin = local(x, 0, z, axis, right ? 65.15 : 3.86, -0.33)
    const at = (u: number, y: number, v: number): Point => local(origin[0], y, origin[2], angle, u, v)
    const depth = 19.7,
      w = right ? 61 : 61.29
    const cx = right ? 61 : 24.14,
      r = right ? 8.88 : 12.45,
      arc = right ? 24 : 16
    const inner = r - 5.32
    const ring = (i: number, y: number, radius: number) =>
      at(cx - Math.cos((i * Math.PI) / 16) * radius, y, -Math.sin((i * Math.PI) / 16) * radius)
    const slab = (y: number) =>
      [
        at(0, y, 0),
        at(w, y, 0),
        at(right ? w : w + 7.88, y, depth),
        at(right ? -7.88 : 0, y, depth),
      ] as const
    for (let i = 0; i <= arc; i += 4) {
      for (const d of [inner + 0.21, r - 0.21]) {
        k.solid.cylinder(
          ...ring(i, b.base, d),
          0.354,
          b.h - rise + (rise * i) / arc - b.base + 0.235,
          concrete,
          8,
        )
      }
    }
    for (let j = 0; j <= b.levels; j++) {
      const y = lo + j * rise,
        roof = j === b.levels
      // Straight through aisles, the triangular corner is shared at the fold.
      k.solid.quad(...slab(y), roof ? 0x858781 : 0x535954)
      if (j) k.solid.quad(...slab(y - 0.24), 0x686961)
      const [a, q, u, v] = slab(y)
      const starts = at(cx - r, y, 0),
        ends = at(cx - inner, y, 0)
      const from = at(cx + inner, y, 0),
        until = at(cx + r, y, 0)
      const segments = [
        [a, starts],
        [u, v],
      ]
      if (right) segments.push([ends, q], [q, at(w, y, inner)], [at(w, y, r), u])
      else segments.push([ends, from], [until, q], [v, a])
      // Let vehicles turn onto the level landings instead of running a rail
      // across the mouths of the ramps or the ground-floor entry.
      if (!j) {
        segments[0][1] = at(4, y, 0)
        segments.push([at(10.87, y, 0), starts])
      }
      for (const [l, t] of segments) {
        k.solid.line(l, t, 0.34, 0.32, concrete)
        const high = (p: Point, h: number): Point => [p[0], p[1] + h, p[2]]
        k.solid.line(high(l, 0.35), high(t, 0.35), 0.22, 0.52, roof ? cream : 0xbabcb4)
        k.detail.line(high(l, 1.07), high(t, 1.07), 0.093, 0.081, metal)
      }
      if (!roof) {
        // A half-turn gains one storey. The east ramp extends another quarter
        // turn around the short end, leaving a circular well open to the sky.
        for (let i = 0; i < arc; i++) {
          const a = y + (rise * i) / arc,
            c = y + (rise * (i + 1)) / arc
          k.solid.quad(
            ring(i, a, r),
            ring(i, a, inner),
            ring(i + 1, c, inner),
            ring(i + 1, c, r),
            0x777974,
          )
          k.solid.quad(
            ring(i, a - 0.247, r),
            ring(i, a - 0.247, inner),
            ring(i + 1, c - 0.247, inner),
            ring(i + 1, c - 0.247, r),
            shade,
          )
          for (const d of [inner, r]) {
            if (!j)
              k.solid.quad(
                ring(i, b.base, d),
                ring(i, a - 0.338, d),
                ring(i + 1, c - 0.338, d),
                ring(i + 1, b.base, d),
                d === r ? concrete : shade,
              )
            k.solid.quad(
              ring(i, a - 0.34, d),
              ring(i, a + 1.06, d),
              ring(i + 1, c + 1.06, d),
              ring(i + 1, c - 0.34, d),
              d === r ? cream : concrete,
            )
            k.solid.line(ring(i, a + 1.06, d), ring(i + 1, c + 1.06, d), 0.245, 0.112, metal)
          }
        }
        for (let i = 0; i <= 8; i++) {
          const s = (w * i) / 8
          if (Math.abs(cx - s) > r + 1.3)
            for (const v of [1.28, depth - 1.28])
              k.lights.box(...at(s, y + rise - 0.64, v), 1.91, 0.127, 0.151, 0xfff1d1, angle)
        }
      }
      for (const north of [true, false]) {
        const v = north ? 3.09 : depth - 3.09
        for (let i = 0; i < 22; i++) {
          const u = 1.63 + 2.691 * i
          if (
            north &&
            ((!j && u < 12.05) ||
              (Math.abs(u - cx) < r + 1.15 && Math.abs(u - cx) > inner - 1.31) ||
              (right && u > 52.13))
          )
            continue
          if (north && right && Math.abs(u - 34) < 4.7) continue
          if (!north && ((right && u > 53) || (!right && u < 13))) continue
          if (roof) {
            for (const s of [-1, 1])
              k.detail.box(...at(u + s * 1.3455, y + 0.026, v), 0.108, 0.026, 5.11, cream, angle)
            k.detail.box(
              ...at(u, y + 0.026, v + (north ? 1 : -1) * 2.56),
              2.69,
              0.026,
              0.113,
              cream,
              angle,
            )
            k.detail.box(
              ...at(u, y + 0.083, v + (north ? -1 : 1) * 1.89),
              1.58,
              0.156,
              0.132,
              metal,
              angle,
            )
          }
          if (rnd() > (roof ? 0.078 : 0.46)) continue
          const color = pick([0xf0eee3, 0x6c7982, 0x363e47, 0xbcbcb9, 0x4e5d66, 0xdad9d5], rnd())
          k.detail.box(...at(u, y + 0.657, v), 1.84, 0.917, 4.53, color, angle)
          k.detail.box(...at(u, y + 1.224, v), 1.67, 0.461, 2.74, 0x394850, angle)
          k.detail.box(...at(u, y + 1.473, v), 1.64, 0.123, 2.28, color, angle)
        }
      }
    }
    // Outside columns, lighting and the two stair exits with a tile cap.
    for (const v of [0.13, depth - 0.13])
      for (let j = 0; j <= 8; j++) {
        const u = (w * j) / 8
        if (v < 1 && (Math.abs(cx - u) < r - 0.1 || j === 1)) continue
        k.solid.box(...at(u, (b.base + b.h) / 2, v), 0.67, b.h - b.base, 0.578, cream, angle)
        k.solid.box(...at(u, b.h + 0.52, v), 0.36, 1.11, 0.39, concrete, angle)
      }
    const e = right ? 34 : 8.32,
      v = right ? 3.74 : depth - 3.48
    k.solid.box(
      ...at(e, (b.base + b.h + 3.51) * 0.5, v),
      6.93,
      b.h + 3.51 - b.base,
      7.64,
      0xdecab3,
      angle,
    )
    const f = wallAt(at(e + 3.471, 0, v - 3.84), at(e - 3.471, 0, v - 3.84))
    for (let j = 0; j < b.levels; j++)
      k.windows(f, 1.14, 5.8, lo + 0.83 + j * rise, lo + 2.76 + j * rise, 4, 0.067, concrete, 0x536366)
    patch(k.name('P', '#305885', '#f5fbe8', 68, 76), f, 2.46, 4.48, b.h + 0.61, b.h + 2.84, 0.152)
    for (const s of [-1, 1]) {
      const a = at(e - 3.76, b.h + 3.62, v + s * 4.06),
        q = at(e + 3.76, b.h + 3.62, v + s * 4.06)
      const m = at(e - 3.76, b.h + 4.49, v),
        n = at(e + 3.76, b.h + 4.49, v)
      k.solid.quad(a, q, n, m, 0x965540)
      k.solid.tri(a, m, at(e - 3.76, b.h + 3.51, v), cream)
      k.solid.tri(q, n, at(e + 3.76, b.h + 3.51, v), cream)
    }
    k.obstacles.add('roof', at(e - 3.63, b.h, v), at(e + 3.63, b.h, v), 7.92, -0.11, 4.51)
    // Close any gap between the lower deck and the sampled floodplain.
    const a = slab(lo + 0.01),
      q = slab(b.base)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      k.solid.quad(a[i], a[j], q[j], q[i], shade)
    }
  }
}
