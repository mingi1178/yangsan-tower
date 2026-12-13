import type { Building } from '../model'
import { type Kit, patch, wallAt, steel, chalk, shade } from './buildingKit'
import { board } from './geumoro'
import { frontagePlan, fuelRoof } from './sapnyangSite'

const sun = 0xfdd842,
  pine = 0x118154,
  grey = 0x989e9b

function canopy(k: Kit, b: Building) {
  const { at, angle, hall } = frontagePlan(b)
  const roof = fuelRoof(hall)
  const { walls, rows, d, at: vertex } = k.mass(roof, 0xe9e5ce)
  const y = roof.base
  // Under the open canopy the soffit must follow the curved outline,
  // including the short arm over the back office.
  const bottom = (x: number, v: number) => vertex(x, y, v)
  rows([0, d], (a, b, l, r, e, f) =>
    k.solid.quad(bottom(l, a), bottom(r, b), bottom(f, b), bottom(e, a), 0xe1e0ce),
  )
  for (const wall of walls) {
    patch(k.detail, wall, 0, wall.w, y + 0.046, y + 0.137, 0.024, pine)
    if (wall.i > 3 && wall.i < 7) patch(k.detail, wall, 0, wall.w, y + 0.117, b.h - 0.071, 0.033, sun)
    if (wall.i === 7 || wall.i === 3 || wall.i === 0) {
      const { w } = wall
      patch(k.detail, wall, 0, w, y + 0.134, b.h - 0.036, 0.024, sun)
      const end = Math.min(5.06, w * 0.566)
      const right = wall.i === 7 ? w - 0.224 : end + 0.248
      board(
        k,
        wall,
        [wall.i === 0 ? 'Self' : 'S-OIL', '#147249'],
        right - end,
        right,
        y + 0.108,
        0.822,
        0.123,
      )
    }
  }
  const surface = (u: number, v: number, h = 0) => {
    const p = at(u, 0, v)
    p[1] = k.height(p[0], p[2]) + 0.157 + h
    return p
  }
  const floor = (u: number, v: number, r: number, d: number, color: number) => {
    for (let j = 0; j < 10; j++) {
      const z = v + ((d - v) * j) / 10,
        next = v + ((d - v) * (j + 1)) / 10
      for (let x = u; x < r; x += 1.96) {
        const e = Math.min(r, x + 1.96)
        k.detail.quad(surface(x, z), surface(x, next), surface(e, next), surface(e, z), color)
      }
    }
  }
  floor(-7.51, -14.97, 8.616, 13.851, 0x8da298)
  floor(8.616, -13.84, 12.231, 12.404, 0x9d9f94)
  for (const u of [-6.077, -1.684, 2.115, 6.738]) {
    for (let v = -11; v < 13; v += 3)
      k.detail.line(surface(u, v, 0.028), surface(u, v + 2.93, 0.028), 0.105, 0, 0xe2c449)
  }
  for (const u of [-3.671, 3.841]) {
    for (const v of [-4.577, 5.843]) {
      const y0 = surface(u, v)[1]
      const p = (x: number, h: number, z: number) => at(u + x, y0 + h, v + z)
      // Mark each pump at driver eye level and on a suspended,
      // double-sided wayfinding panel below the leading edge.
      const row = v < 0 ? 1 : 3
      const n = row + (u > 0 ? 1 : 0)
      const hanging = y - 1.094
      for (const dx of [-1.115, 1.115])
        k.detail.cylinder(...at(u + dx, hanging + 0.253, v), 0.029, 0.846, steel, 6)
      k.detail.box(...at(u, hanging, v), 2.747, 0.639, 0.282, pine, angle)
      for (const side of [-1, 1]) {
        const a = side * 1.363
        const w = wallAt(at(u - a, 0, v), at(u + a, 0, v))
        patch(
          k.name(`${n}   셀프주유`, '#14764a', '#fffbd1', 173, 37),
          w,
          0.013,
          w.w - 0.013,
          hanging - 0.282,
          hanging + 0.29,
          0.162,
        )
        k.lights.box(...at(u, hanging - 0.305, v + side * 0.186), 2.707, 0.038, 0.058, 0xffeda4, angle)
      }
      k.solid.box(...p(0, 0.073, 0), 4.453, 0.217, 1.66, grey, angle)
      k.solid.cylinder(...p(0, 0.045, 0), 0.248, y - y0 - 0.01, 0xd4d6d5, 9)
      k.detail.cylinder(...p(0, 0.177, 0), 0.262, 1.478, pine, 9)
      k.obstacles.add('island', p(-1.42, 0, 0), p(1.42, 0, 0), 1.782, -0.32, 2.73)
      k.obstacles.add('column', p(-0.036, 0, 0), p(0.036, 0, 0), 0.54, -0.12, y - y0)
      for (const s of [-1, 1]) {
        const a = s * 1.129
        k.solid.box(...p(a, 1.082, 0), 1.097, 1.865, 0.938, sun, angle)
        k.detail.box(...p(a, 1.469, 0), 1.123, 0.847, 0.758, 0x333b3f, angle)
        k.detail.box(...p(a, 1.561, 0), 1.156, 0.279, 0.543, 0xa6c2b4, angle)
        k.detail.box(...p(a, 1.313, 0), 1.161, 0.104, 0.407, 0x6b8991, angle)
        k.detail.box(...p(a, 2.065, 0), 1.26, 0.196, 1.03, pine, angle)
        for (const j of [-1, 1]) {
          const dx = a + s * 0.342
          k.detail.beam(p(dx, 1.833, j * 0.449), p(dx + s * 0.214, 1.624, j * 0.641), 0.051, 0x272730)
          k.detail.beam(
            p(dx + s * 0.214, 1.624, j * 0.641),
            p(dx + s * 0.115, 0.624, j * 0.632),
            0.05,
            0x252629,
          )
          k.detail.beam(p(dx + s * 0.115, 0.624, j * 0.632), p(dx, 0.453, j * 0.525), 0.05, 0x212325)
          k.detail.beam(p(dx, 0.453, j * 0.525), p(dx, 1.281, j * 0.478), 0.045, 0x29292c)
          k.detail.cylinder(...p(1.934 * s, 0.163, j * 0.563), 0.065, 0.723, 0xe0b03e, 6)
        }
        const f = wallAt(p(1.717 * s, 0, s * 0.48), p(1.717 * s, 0, -s * 0.48))
        patch(k.name('Self', '#117854', '#ffffff', 92, 32), f, 0, 0.96, y0 + 1.959, y0 + 2.251, 0.067)
      }
    }
  }
  // Double line LED panel seen between the two pump islands.
  const panel = wallAt(at(-0.79, 0, -3.831), at(0.79, 0, -3.831))
  k.bar(panel, 0.79, y - 2.323, 0, 1.584, 0.781, 0.185, 0x323335)
  for (const u of [-0.615, 0.615])
    k.detail.cylinder(...at(u, y - 2.044, -3.831), 0.027, 2.046, steel, 5)
  for (const [i, text] of ['셀프 주유', '세차 이용 안내'].entries())
    patch(
      k.name(text, '#292d2c', '#ff6b48', 157, 32),
      panel,
      0.066,
      1.517,
      y - 2.63 + 0.33 * i,
      y - 2.34 + 0.33 * i,
      0.102,
    )
  for (const u of [-5.74, -0.11, 5.398])
    for (const v of [-6.381, -1.752, 2.853, 7.35]) {
      k.detail.cylinder(...at(u, y - 0.127, v), 0.19, 0.137, 0x7f807f, 8)
      k.lights.cylinder(...at(u, y - 0.143, v), 0.157, 0.045, 0xfffada, 8)
      k.pool((x, z) => surface(u + x, v + z, 0.052), 3.951, 3.618, 0xf5ffe2, 0.238)
    }
  // The photographed east kerb carries two utility boxes, a price pylon,
  // a short red hydrant and a low stainless parking hoop.
  const f = wallAt(surface(11.636, -4.947), surface(11.636, -6.375))
  const h = k.base(f) + 0.134
  k.bar(f, f.mid, h + 1.218, 0, f.w, 2.451, 0.245, sun)
  patch(k.name('S-OIL', '#146f53', '#ffffff', 112, 37), f, 0.05, 1.379, h + 1.797, h + 2.282, 0.13)
  patch(k.name('휘발유', '#ffcc41', '#27463a', 112, 39), f, 0.057, 1.379, h + 1.202, h + 1.75, 0.13)
  patch(k.name('경 유', '#20885a', '#ffffff', 112, 39), f, 0.057, 1.379, h + 0.611, h + 1.196, 0.13)
  k.obstacles.add('pylon', f.at(0.13, h), f.at(1.297, h), 0.368, -0.21, 2.54)
  for (const v of [-1.78, 0.48]) {
    k.solid.box(...surface(11.38, v, 0.639), 0.837, 1.34, 1.831, 0xbcbab3, angle)
    k.detail.box(...surface(11.38, v, 1.325), 0.934, 0.106, 1.887, grey, angle)
    for (const j of [-0.421, 0.421]) {
      k.detail.box(...surface(11.807, v + j, 0.715), 0.036, 1.132, 0.793, 0xcac9c1, angle)
      k.detail.box(...surface(11.833, v + j, 0.86), 0.048, 0.058, 0.128, 0xe8af37, angle)
    }
    k.obstacles.add(
      'cabinet',
      surface(11.38, v - 0.508),
      surface(11.38, v + 0.508),
      0.897,
      -0.158,
      1.432,
    )
  }
  k.detail.cylinder(...surface(11.739, -7.518), 0.094, 0.563, 0xc9332a, 8)
  k.detail.cylinder(...surface(11.739, -7.518, 0.554), 0.127, 0.083, 0xd73227, 8, 0.048)
  k.detail.beam(
    surface(11.739, -7.313, 0.325),
    surface(11.739, -7.722, 0.325),
    0.118,
    0xb3281f,
    0.118,
    true,
  )
  for (const v of [2.452, 3.171])
    k.detail.beam(surface(11.878, v, 0), surface(11.878, v, 0.472), 0.058, steel)
  k.detail.beam(surface(11.878, 2.452, 0.47), surface(11.878, 3.171, 0.47), 0.063, steel)
}

function wash(k: Kit, b: Building) {
  const { hall, at, angle } = frontagePlan(b)
  const { walls } = k.mass(hall, 0xb9bdb7)
  for (const [index, x] of [
    [2, -0.477],
    [4, -0.321],
  ]) {
    const f = walls[index],
      base = k.base(f)
    if (f.w < 3) continue
    const a = 0.428,
      z = f.w - 0.397
    patch(k.detail, f, a, z, base + 0.024, b.h - 0.859, 0.043, 0x283033)
    for (const u of [a, z]) {
      k.bar(f, u, base + 1.861, 0.247, 0.293, 3.721, 0.526, sun)
      k.bar(f, u, base + 1.981, 0.522, 0.147, 3.206, 0.035, 0x1d685f)
    }
    board(k, f, ['자동세차', '#167754'], a - 0.056, z + 0.056, b.h - 0.899, 0.822, 0.292)
    k.lights.box(...f.at(f.mid, b.h - 1.054, 0.176), f.w - 0.996, 0.052, 0.073, 0xfff4d7, f.angle)
    for (const u of [a + 0.616, z - 0.616])
      k.bar(f, u, base + 1.653, 0.164, 0.51, 3.22, 0.154, 0x4e6671)
    k.solid.box(...at(x, b.h + 0.263, index === 2 ? 3 : -3), 2.814, 0.483, 1.573, grey, angle)
  }
  const f = walls[0]
  board(k, f, ['세 차 장', '#f9ca37', '#176348'], 1.25, f.w - 1.19, b.h - 1.208, 0.96)
  // Paving shadow, metal returns and fluted lower wall on the forecourt.
  const y = k.base(f)
  k.bar(f, f.mid, y + 0.339, 0.095, f.w, 0.692, 0.167, 0x797e7a)
  k.bar(f, f.mid, b.h + 0.029, 0.02, f.w + 0.243, 0.182, 0.246, 0xebeadf)
  for (let j = 0.1; j < f.w; j += 0.486) k.bar(f, j, y + 1.518, 0.06, 0.035, 1.726, 0.091, 0x999f9c)
  for (const u of [5.317, 6.176]) k.bar(f, u, y + 1.418, 0.086, 0.794, 1.557, 0.088, 0x40535d)
  k.windows(f, 0.882, 3.933, b.h - 2.676, b.h - 1.441, 3, 0.094, chalk)
}
function office(k: Kit, b: Building) {
  const { hall } = frontagePlan(b)
  const { walls } = k.mass(hall, 0xe4dfd6)
  const f = walls[1],
    y = k.base(f)
  k.bay(f, 0.248, 6.7, y + 0.176, y + 3.073, 0.095, 'civil', 5)
  k.bay(f, 10.572, f.w - 0.21, y + 0.176, y + 3.073, 0.095, 2, 5)
  for (const u of [0.19, 6.85, 10.441, f.w - 0.152])
    k.bar(f, u, y + 1.716, 0.196, 0.21, 3.391, 0.342, shade)
  for (const j of [0, 1]) {
    const l = 0.637 + j * f.mid
    k.windows(f, l, l + 7.332, b.h - 3.164, b.h - 1.382, 6)
  }
  board(k, f, ['유니콘에너지', '#f8d23d', '#164b39'], 0.233, 6.7, y + 3.223, 0.971)
  board(k, f, ['S-OIL', '#127752'], 10.52, f.w - 0.231, y + 3.223, 0.971)
}
export function fuel(k: Kit, b: Building) {
  if (b.finish!.style === 'oil') canopy(k, b)
  else if (b.finish!.style === 'oil-office') office(k, b)
  else wash(k, b)
}
