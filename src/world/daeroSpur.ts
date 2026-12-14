import type { Building, Point } from '../model'
import { type Kit, type Wall, chalk, steel, shade, basalt, patch, wallAt, sides } from './buildingKit'
import { doorPair, rooftop } from './commerce'
import spur from '../../data/overrides/yard-daero-spur.json'
import { distribution } from './distribution'
import { fuelRoof } from './sapnyangSite'
import { worksVolumes } from './spurSite'

const blue = 0x236399,
  iron = 0x444b51,
  rust = 0x9d442c,
  amber = 0xebac2b

function lpg(k: Kit, b: Building) {
  const roof = fuelRoof(b)
  const { at, w, d, angle, walls } = k.mass(roof)
  const { solid, detail } = k
  const floor = (u: number, v: number, h = 0) => {
    const p = at(u, 0, v)
    p[1] = k.height(p[0], p[2]) + 0.14 + h
    return p
  }
  const top = roof.base
  solid.quad(at(0, top, 0), at(w, top, 0), at(w, top, d), at(0, top, d), chalk)
  for (const f of walls) {
    patch(solid, f, 0, f.w, top + 0.087, b.h - 0.043, 0.055, blue)
    patch(detail, f, 0, f.w, top + 0.037, top + 0.095, 0.064, 0x78c0d5)
    const wide = f.w > 10
    const half = wide ? 3.35 : 0.918
    patch(
      k.name(wide ? '남양산충전소   LPG' : 'LPG', '#20598c', undefined, wide ? 318 : 81, 36),
      f,
      f.mid - half,
      f.mid + half,
      top + 0.119,
      b.h - 0.066,
      0.07,
    )
  }
  const v = d / 2
  for (const x of [w * 0.25, w * 0.75]) {
    const pos = floor(x, v)
    const h = top - pos[1]
    solid.box(...floor(x, v, 0.092), 4.78, 0.237, 1.31, 0xabaaa4, angle)
    for (const s of [-1, 1]) {
      const t = x + 1.43 * s
      solid.box(...floor(t, v, 1.23), 1.19, 2.05, 0.689, chalk, angle)
      solid.box(...floor(t, v, 2.2), 1.27, 0.19, 0.774, blue, angle)
      detail.box(...floor(x + 2.188 * s, v, 0.597), 0.132, 1.06, 1.15, amber, angle)
      for (const j of [-1, 1]) {
        const f = wallAt(floor(t - 0.59 * j, v + 0.36 * j), floor(t + 0.59 * j, v + 0.36 * j))
        const y = k.base(f)
        patch(detail, f, 0.04, 1.14, y + 0.39, y + 1.18, 0.009, blue)
        patch(detail, f, 0.067, 1.113, y + 1.4, y + 2.17, 0.011, iron)
        patch(detail, f, 0.2, 0.98, y + 1.793, y + 2.045, 0.019, 0x94d0c3)
        detail.beam(f.at(0.04, y + 1.98, 0.017), f.at(0.124, y + 0.54, 0.26), 0.056, shade)
      }
      k.lights.box(...at(x, top - 0.04, v + s * 2.35), 0.87, 0.12, 0.41, 0xf0fdff, angle)
      k.pool((i, j) => floor(x + i, v + s * 2.35 + j, 0.064), 5.16, 3.91, 0xfff4d2, 0.42)
      for (let i = -3; i <= 3; i++) {
        const a = x + i
        detail.line(
          floor(a - 0.5, v + s * 1.22, 0.041),
          floor(a + 0.5, v + s * 1.22, 0.041),
          0.124,
          0,
          chalk,
        )
      }
    }
    solid.box(...floor(x, v, h / 2), 0.62, h + 0.12, 0.62, chalk, angle)
    detail.box(...floor(x, v, h - 0.49), 0.68, 0.51, 0.68, blue, angle)
    k.obstacles.add('island', floor(x - 1.86, v), floor(x + 1.86, v), 1.307, -0.21, 2.34)
    k.obstacles.add('column', pos, floor(x + 0.04, v), 0.662, -0.14, h)
  }
}

// Keep the shadowed recess and roof steel visible behind the two portals.
function works(k: Kit, b: Building) {
  const [upper, office, end, rear] = worksVolumes(b)
  const { at, w, d, angle } = k.mass(upper, 0xc9c6ba)
  const { solid, detail } = k
  for (const t of [office, end, rear]) {
    for (const f of sides(t))
      patch(solid, f, 0, f.w, b.base, upper.base, 0, t === rear ? iron : 0xc5c9c6, 0.49, 0.96)
  }
  const top = upper.base,
    back = d - 4.22
  solid.quad(at(0, top, 0), at(w, top, 0), at(w, top, d), at(0, top, d), 0x595950)
  const f = wallAt(at(w, 0, 0), at(0, 0, 0))
  const y = k.base(f)
  k.windows(f, w - 4.64, w - 1.97, y + 1.1, y + 2.6, 3)
  doorPair(k, f, w - 1.09, y, 0.103, 1.34)
  patch(solid, f, 0, w, top + 0.18, top + 0.74, 0.075, rust)
  const wall = wallAt(at(w, 0, back), at(0, 0, back))
  for (let j = 0; j < 7; j++)
    k.windows(wall, 0.79 + 2.8 * j, 2.36 + 2.8 * j, top - 1.5, top - 0.45, 2, 0.092, steel, 0x263748)
  for (const u of [5.26, 15.45, w - 0.33]) {
    const q = at(u, y, 0.12)
    solid.box(...at(u, (y + top) * 0.5 - 0.35, 0.12), 0.234, top - y + 0.726, 0.273, iron, angle)
    k.obstacles.add('column', q, at(u + 0.052, y, 0.12), 0.31, -0.77, top - y)
    for (const s of [-1, 1]) {
      if (u + s * 1.21 < 5 || u + s * 1.21 > w) continue
      detail.beam(at(u, top - 1.25, 0.12), at(u + s * 1.21, top, 0.12), 0.145, shade)
    }
  }
  for (const u of [10.25, 20.46]) {
    k.lights.box(...at(u, top - 0.085, 2.36), 2.34, 0.145, 0.181, 0xfff0d5, angle)
    k.entranceGlow(f, w - u, 4.4)
    solid.box(...at(u, top - 0.18, -0.26), 10.19, 0.417, 0.951, iron, angle)
  }
}

function outlet(k: Kit, b: Building) {
  const plan = k.mass(b, 0xddd7c9)
  const { walls, top } = plan
  const { bar, solid } = k
  for (const f of walls) {
    const face = f.i === b.finish!.front![0]
    const y = k.base(f)
    const pitch = (top - y - 0.48) / b.levels
    const n = Math.floor(f.w / 4.32)
    for (let i = 0; i < b.levels; i++) {
      const lo = y + pitch * i
      const wide = face && i === 0
      bar(f, f.mid, lo + 0.18, 0.143, f.w + 0.06, 0.44, 0.33, basalt)
      for (let j = 0; j < n; j++) {
        const a = (f.w * j) / n,
          q = (f.w * (j + 1)) / n
        if (wide) {
          k.bay(f, a + 0.16, q - 0.16, lo + 0.41, lo + pitch - 0.67, 0.109, 'studio', 3)
          if (j === 2) doorPair(k, f, (a + q) * 0.5, lo + 0.079, 0.229, 2.42)
        } else k.windows(f, a + 0.41, q - 0.41, lo + 0.99, lo + pitch - 1.08, 3, 0.095, 0x485256)
      }
    }
    if (face) {
      bar(f, f.mid, y + pitch - 0.17, 0.483, f.w, 0.97, 1.085, iron)
      patch(
        k.name('코스트아울렛', '#2f393e'),
        f,
        f.mid - 3.12,
        f.mid + 3.12,
        y + pitch - 0.59,
        y + pitch + 0.228,
        1.04,
      )
      k.entranceGlow(f, 12)
    }
    patch(solid, f, 0, f.w, top - 0.43, top, 0.024, iron)
  }
  rooftop(k, plan, top, 12)
}

export function spurFront(k: Kit, b: Building) {
  const { style, front } = b.finish!
  if (style === 'spur-lpg') return lpg(k, b)
  if (style === 'spur-works') return works(k, b)
  if (style === 'spur-outlet') return outlet(k, b)
  const small = style === 'spur-iron'
  const { walls, top } = k.mass(b, small ? 0xadb8bf : 0xc7d4da)
  for (const f of walls) {
    const y = k.base(f)
    k.bar(f, f.mid, top - 0.086, 0.088, f.w + 0.029, 0.159, 0.174, small ? iron : blue)
    for (let x = 0.21; x < f.w - 0.14; x += 0.535)
      patch(k.detail, f, x, x + 0.037, y + 0.47, top - 0.209, 0.028, steel)
    if (f.i !== front![0]) {
      const n = Math.ceil(f.w / 6.2)
      for (let j = 0; j < n; j++) {
        const x = (f.w * (j + 0.5)) / n
        k.windows(f, x - 1.35, x + 1.35, top - 2.11, top - 0.94, 3, 0.1, shade)
      }
    } else if (small) {
      k.shutter(f, f.mid, y, 4.53, 3.61)
      k.windows(f, 1.13, 2.56, top - 1.72, top - 0.64, 2)
      k.windows(f, f.w - 2.6, f.w - 1.12, top - 1.72, top - 0.64, 2)
    } else {
      k.shutter(f, 3.42, y, 4.28, 4.66)
      k.shutter(f, 9.14, y, 4.28, 4.66)
      doorPair(k, f, f.w - 2.67, y, 0.218, 2.29)
      k.windows(f, f.w - 4.49, f.w - 0.94, y + 3.47, y + 4.72, 3)
      patch(k.name('태평양에프에스', '#244776'), f, 1.18, 9.32, y + 5.72, y + 7.14, 0.139)
      k.bar(f, f.mid, y + 5.12, 1.48, f.w, 0.272, 3.04, blue)
      for (const x of [0.47, 6.27, 11.93, f.w - 0.47])
        k.detail.beam(f.at(x, y + 5.96, 0.104), f.at(x, y + 5.19, 2.74), 0.063, iron)
      k.entranceGlow(f, f.w - 2.7)
    }
  }
}

export function spurYards(k: Kit) {
  distribution(k, [
    [571.3, 460.41],
    [569.52, 493.15],
    [566.88, 531.75],
    [564.08, 564.42],
    [561.88, 591.2],
    [560.28, 625.41],
  ])
  const site = (x: number, z: number, h = 0): Point => [x, k.height(x, z) + h, z]
  for (const [x, z, deg] of spur.deliveries) {
    const a = (deg * Math.PI) / 180
    const p = (i: number) => site(x + i * Math.cos(a), z + i * Math.sin(a))
    k.obstacles.add('van', p(-2.36), p(2.36), 2.2, -0.18, 3.08)
  }
  // Palletised goods and metal bundles keep clear of the swept paths in
  // front of both open bays. A single low obstacle per stack is sufficient.
  for (const [x, z, a, n] of [
    [627.2, 496.8, -0.35, 3],
    [635.6, 520.4, 0.99, 4],
    [581.8, 564.6, -0.18, 2],
    [575.2, 558.8, -0.18, 3],
    [682.56, 534.13, 0.08, 3],
    [665.3, 521.1, 0.13, 4],
    [663.24, 517.74, 0.13, 2],
    [706.2, 534.78, 0.13, 2],
    [577.1, 583.11, 1.36, 3],
  ]) {
    const y = k.height(x, z) + 0.11
    const p = (l: number, h: number): Point => [x + l * Math.cos(a), y + h, z + l * Math.sin(a)]
    const ironwork = x < 630 && z > 540
    const w = ironwork ? 4.5 : 2.83
    for (let i = 0; i < n; i++) {
      const low = i * 0.513
      for (const j of [-0.34, 0, 0.34])
        k.detail.box(...p(j * w, low + 0.052), 0.132, 0.144, 1.34, 0xaa8358, a)
      k.solid.box(
        ...p(0, low + 0.304),
        w,
        0.376,
        1.278,
        ironwork ? [iron, basalt, 0x9b6345][i % 3] : [0xc7b798, 0x95937c, 0xcabfa4][i % 3],
        a,
      )
      for (const j of [-0.235, 0.235])
        k.detail.box(...p(j * w, low + 0.304), 0.051, 0.39, 1.294, shade, a)
    }
    k.obstacles.add('stock', p(0.61 - w / 2, 0), p(w / 2 - 0.61, 0), 1.333, -0.219, n * 0.524)
  }
  const arm = site(653.36, 495.95)
  const pole = (h: number, d = 0) => site(arm[0], arm[2] - d, h)
  k.solid.cylinder(...pole(-0.37), 0.109, 7.69, 0x295749, 8, 0.067)
  k.solid.beam(pole(6.85), pole(7.71, 1.69), 0.079, 0x295749)
  k.solid.box(...pole(7.73, 1.91), 0.333, 0.19, 0.83, 0x2a5f4e)
  k.lights.box(...pole(7.625, 1.92), 0.272, 0.035, 0.678, 0xffedc7)
  k.pool((i, j) => site(arm[0] + i, arm[2] - 2.13 + j, 0.179), 5.58, 4.7, 0xffdea2, 0.37)
  k.obstacles.add('pole', arm, pole(0, 0.036), 0.272, -0.32, 7.34)
  const fence = (a: Point, b: Point, h: number, screen = false) => {
    const f = wallAt(a, b)
    const n = Math.ceil(f.w / 2.77)
    for (let i = 0; i < n; i++) {
      const u = ((i + 0.5) * f.w) / n
      const y = k.base(f, u)
      k.bar(
        f,
        u,
        y + h * 0.5 - 0.17,
        0,
        f.w / n + 0.01,
        h + 0.34,
        screen ? 0.119 : 0.445,
        screen ? 0x8797a2 : basalt,
      )
      k.bar(f, u, y + h, 0.01, f.w / n + 0.018, 0.096, screen ? 0.186 : 0.564, screen ? blue : steel)
      if (screen) {
        k.bar(f, u, y + h * 0.5, 0.073, 0.11, h, 0.126, shade)
        for (let j = 1; j < 8; j++) {
          const t = ((i + j / 8) * f.w) / n
          patch(k.detail, f, t - 0.017, t + 0.017, y, y + h - 0.02, 0.067, 0x666e76)
        }
      }
      if (!screen) k.bar(f, u, y + h * 0.45, 0, 0.033, h, 0.46, iron)
    }
    k.obstacles.add('fence', a, b, screen ? 0.168 : 0.466, -0.54, h + 0.08)
  }
  fence(site(640.5, 483), site(660.73, 489.87), 2.45, true)
  fence(site(667.98, 492.09), site(682.44, 490.6), 2.54, true)
  fence(site(682.44, 490.6), site(689.88, 484.63), 2.54, true)
  fence(site(644.34, 493.61), site(652.81, 496.19), 0.74)
  fence(site(653.95, 496.57), site(666.24, 500.7), 0.74)
  fence(site(563.96, 538.4), site(562.1, 561.31), 0.98)
  fence(site(562.1, 561.31), site(568.79, 565.44), 0.92)
  fence(site(568.79, 565.44), site(577.26, 564.28), 2.12, true)
  fence(site(572.3, 578.71), site(562.58, 581.27), 0.56)
  fence(site(562.58, 581.27), site(562.05, 590.04), 0.57)
  const banner = (f: Wall, text: string, fg: string, h: number) => {
    const y = k.base(f)
    k.bar(f, f.mid, y + h * 0.48, 0, f.w, h * 1.12, 0.24, basalt)
    patch(k.name(text, '#313a47', fg, 299, 42), f, 0, f.w, y + h * 0.29, y + h * 1.13, 0.134)
    k.obstacles.add('sign', f.at(0, y), f.at(f.w, y), 0.273, -0.23, h * 1.13)
  }
  banner(wallAt(site(572.3, 578.71), site(574.61, 591.2)), '대형정비  용성  조인트', '#fae3c3', 1.635)
  banner(
    wallAt(site(686.11, 501.31), site(681.55, 500.29)),
    '←   20m   태평양에프에스',
    '#fff1c3',
    1.18,
  )
}
