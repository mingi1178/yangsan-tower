import site from '../../data/overrides/yard-okgok.json'
import { distribution } from './distribution'
import type { Building, XZ, Point } from '../model'
import { type Kit, type Wall, chalk, patch, shade, steel, wallAt } from './buildingKit'
import { board, canopy } from './geumoro'
import { doorPair, rooftop } from './commerce'
import { fuelRoof } from './sapnyangSite'

const navy = 0x143450,
  blue = 0x206abc,
  lemon = 0xfcd743

/** Both roofs have an open ground floor. Use the same local frame for
 * hardware, lane markings, the ground camera and the soffit. */
function forecourt(k: Kit, b: Building, wash: boolean) {
  const roof = fuelRoof(b)
  const { w, d, at, angle, walls } = k.mass(roof, wash ? shade : blue)
  const y = roof.base
  const floor = (u: number, v: number, dy = 0) => {
    const p = at(u, 0, v)
    p[1] = k.height(p[0], p[2]) + 0.137 + dy
    return p
  }
  k.solid.box(...at(w * 0.5, y + 0.057, d * 0.5), w, 0.13, d, 0xcad4d4, angle)
  for (const f of walls) {
    patch(k.detail, f, 0, f.w, y + 0.048, y + 0.145, 0.027, wash ? lemon : 0x28c3ae)
    if (f.w > 10) {
      board(
        k,
        f,
        wash ? ['셀프세차', '#203546', '#f9cf38'] : ['HD현대오일뱅크', '#206abc'],
        f.mid - 2.86,
        f.mid + 2.86,
        y + 0.175,
        0.608,
        0.069,
      )
    }
  }
  const count = wash ? 4 : 2
  const pitch = d / count
  for (let i = 0; i < count; i++) {
    const v = (i + 0.5) * pitch
    for (const u of [1.32, w - 1.32]) {
      k.lights.box(...at(u, y - 0.062, v), 0.31, 0.084, wash ? 1.1 : 2.35, 0xfff5dd, angle)
      k.pool((x, z) => floor(u + x, v + z, 0.049), wash ? 2.6 : 4, wash ? 2.1 : 4.3, 0xffedc2, 0.43)
    }
    if (wash) {
      const m = wallAt(at(0.15, 0, v - 0.56), at(0.15, 0, v + 0.56))
      board(k, m, [String(i + 1), '#e0b538', '#172736'], 0, 1.12, y - 0.497, 0.544, 0.224)
      k.detail.box(...at(0.27, y - 0.31, v), 0.29, 0.63, 1.191, shade, angle)
      // Screens stop short of the roof, with space above for the boom.
      k.detail.cylinder(...at(w * 0.5, y - 0.365, v), 0.062, 0.39, steel, 6)
      k.detail.beam(at(w * 0.5, y - 0.34, v), at(w * 0.54, y - 0.34, v - 1.74), 0.065, steel)
      const foot = floor(w * 0.54, v - 1.74)
      k.detail.beam(
        at(w * 0.54, y - 0.34, v - 1.74),
        at(w * 0.54, foot[1] + 1.14, v - 1.74),
        0.041,
        navy,
      )
      continue
    }
    const u = w / 2
    const p = floor(u, v)
    k.solid.box(...floor(u, v, 0.037), 1.18, 0.283, 4.2, 0x9faaa6, angle)
    k.obstacles.add('island', floor(u, v - 1.53), floor(u, v + 1.53), 1.22, -0.24, 2.41)
    k.obstacles.add('column', floor(u, v - 0.08), floor(u, v + 0.08), 0.571, -0.24, y - p[1])
    k.solid.box(...at(u, (p[1] + y) / 2, v), 0.53, y - p[1], 0.55, chalk, angle)
    k.detail.box(...floor(u, v, 0.985), 0.57, 1.75, 0.595, blue, angle)
    for (const sign of [-1, 1]) {
      const mid = v + 1.21 * sign
      k.solid.box(...floor(u, mid, 1.11), 0.86, 1.936, 1.213, chalk, angle)
      k.detail.box(...floor(u, mid, 1.41), 0.901, 0.66, 1.22, navy, angle)
      k.detail.box(...floor(u, mid, 1.49), 0.917, 0.247, 0.542, 0xa5c5bf, angle)
      k.detail.box(...floor(u, mid, 0.475), 0.92, 0.624, 1.25, blue, angle)
      for (const side of [-1, 1]) {
        const x = u + 0.438 * side
        k.detail.beam(floor(x, mid, 1.78), floor(x, mid + 0.55 * side, 0.643), 0.057, shade)
      }
      const end = floor(u, v + 1.82 * sign, 0.146)
      k.detail.cylinder(...end, 0.095, 1.027, lemon, 8)
      k.detail.cylinder(...floor(u, v + 1.82 * sign, 0.934), 0.098, 0.139, navy, 8)
    }
  }
  if (wash) {
    for (let i = 0; i <= count; i++) {
      const v = i * pitch
      for (const x of [0.085, w - 0.085]) {
        const h = floor(x, v)[1]
        k.solid.box(...at(x, (y + h - 0.282) * 0.5, v), 0.138, y - h + 0.282, 0.15, steel, angle)
        k.detail.box(...floor(x, v, 0.549), 0.159, 1.16, 0.163, lemon, angle)
      }
      k.solid.box(...floor(w / 2, v, 1.29), w - 0.135, 2.861, 0.086, 0x6996aa, angle)
      k.bar(
        wallAt(at(0, 0, v), at(w, 0, v)),
        w * 0.5,
        floor(w / 2, v)[1] + 1.042,
        0,
        w,
        0.148,
        0.124,
        chalk,
      )
      k.obstacles.add('wall', floor(0.12, v), floor(w - 0.12, v), 0.24, -0.43, 3.24)
      for (let j = 0; j < 8; j++)
        k.detail.line(floor(-j, v, 0.029), floor(-j - 1, v, 0.029), 0.105, 0, 0xe1cf79)
    }
    k.solid.box(...floor(w, d / 2, 1.44), 0.133, 3.51, d, 0x8ea9ae, angle)
    k.obstacles.add('wall', floor(w, 0), floor(w, d), 0.255, -0.67, 3.35)
  }
}

function studio(k: Kit, f: Wall, y: number, top: number) {
  const pitch = f.w / 4
  for (let i = 0; i < 4; i++) {
    const a = i * pitch + 0.286
    const bottom = k.base(f, a + pitch * 0.5) + 0.125
    k.bay(f, a, a + pitch - 0.536, bottom, top - 1.534, 0.073, 'civil', i === 1 ? 2 : 3)
    k.bar(f, a - 0.231, top - 2.05, 0.048, 0.13, 3.74, 0.202, chalk)
  }
  doorPair(k, f, pitch * 1.5, k.base(f, pitch * 1.5) + 0.133, 0.154, 2.36)
  k.bar(f, f.mid, top - 0.718, 0.07, f.w + 0.04, 1.486, 0.211, 0xf4f4f1)
  patch(
    k.name('고래  인테리어', '#f4f4f1', '#18212b', 194, 38),
    f,
    f.w - 5.85,
    f.w - 0.778,
    top - 1.161,
    top - 0.32,
    0.189,
  )
  k.entranceGlow(f, f.mid, 4.8, 0xffe9cc)
  for (let i = 0; i < 5; i++) {
    const a = f.at(0.48 + 3.631 * i, y, 1.23)
    a[1] = k.height(a[0], a[2])
    k.detail.cylinder(a[0], a[1] - 0.095, a[2], 0.047, 1.02, shade, 7)
  }
}

export function daero(k: Kit, b: Building) {
  const key = b.finish!.style
  const wash = key === 'east-bays'
  if (wash || key === 'east-pumps') return forecourt(k, b, wash)
  const office = key === 'east-office',
    store = key === 'east-studio',
    work = key === 'east-work',
    washroom = key === 'east-wash'
  const plan = k.mass(b, store ? 0xf4f4f1 : work ? 0xbabdb9 : chalk)
  const { top, walls } = plan
  for (const f of walls) {
    const front = Math.sin(f.angle) > 0.95,
      y = k.base(f)
    const { w, mid } = f
    k.bar(f, mid, top - 0.056, 0.036, w + 0.075, 0.143, 0.173, store ? steel : shade)
    if (work) {
      if (Math.cos(f.angle) > 0.96) {
        k.shutter(f, w * 0.34, y, 6, 4.67, true)
        k.windows(f, w - 5.1, w - 0.78, y + 1.079, y + 2.72, 3)
      }
      k.windows(f, 0.9, w - 0.9, top - 2.34, top - 1.14, Math.floor(w / 2))
    } else if (office) {
      k.bar(f, mid, top - 3.63, 0.116, w, 0.25, 0.27, blue)
      k.windows(f, 0.79, w - 0.79, top - 2.871, top - 0.949, Math.ceil(w / 2))
      if (front) {
        k.bay(f, 0.62, w - 0.62, y + 0.12, top - 4.93, 0.092, 'civil', 9)
        doorPair(k, f, mid, y + 0.11)
        board(k, f, ['행복가득주유소', '#f4f5ee', '#1e426d'], mid - 3.26, mid + 3.26, top - 4.77, 0.93)
        k.entranceGlow(f, mid)
      } else k.windows(f, 1.44, w - 1.44, y + 1.07, y + 2.45, 3)
    } else if (front) {
      if (store) studio(k, f, y, top)
      else {
        k.bay(f, 0.375, w - 0.375, y + 0.162, top - 1.278, 0.116, washroom ? 'civil' : 1, 5)
        doorPair(k, f, mid, y + 0.12, 0.183, 2.02)
        if (washroom)
          board(k, f, ['카워시180', '#29323a', '#e8cd4c'], 0.34, w - 0.34, top - 1.158, 0.984)
        else canopy(k, f, 0.3, w - 0.31, top - 1.18, 0x4e786b, 1.052)
      }
    } else if (w > 5.9) k.windows(f, 1, w - 1, top - 2.389, top - 1.459, Math.floor(w / 1.879))
  }
  if (office) rooftop(k, plan, b.h, 79)
}

/** Front fence ends before the gas station driveway. */
export function daeroWalk(k: Kit) {
  const poles: XZ[] = [
    [975.9, -727.2],
    [971.56, -706.47],
    [968.47, -677.25],
    [967.57, -655.7],
    [967.59, -626.38],
    [968.22, -603.9],
  ]
  distribution(k, poles)
  const p = (x: number, z: number, h: number): Point => [x, k.height(x, z) + h, z]
  for (const [x, z] of site.pines) {
    k.detail.box(...p(x, z, 0.058), 1.122, 0.145, 1.18, 0x614e39)
    for (const s of [-1, 1]) {
      k.detail.box(...p(x + 0.575 * s, z, 0.109), 0.086, 0.14, 1.27, steel)
      k.detail.box(...p(x, z + 0.615 * s, 0.109), 1.119, 0.14, 0.085, steel)
    }
  }
  const xz = (z: number) => 970.06 - 0.145 * (z + 700)
  for (let i = 0; i < 8; i++) {
    const z = -712.24 + 2.36 * i,
      q = z + 2.36
    const at = (j: number, y: number) => p(xz(j) - 0.23, j, y)
    for (const h of [0.34, 0.977]) k.detail.beam(at(z, h), at(q, h), 0.062, shade)
    k.detail.cylinder(...at(z, 0), 0.057, 1.104, shade, 7)
    for (let j = 1; j <= 10; j++)
      k.detail.cylinder(...at(z + 0.236 * j, 0.313), 0.019, 0.67, shade, 4, 0.019, false)
    k.detail.beam(at(z, 0.197), at(q, 0.197), 0.43, 0x536835, 0.39)
    k.obstacles.add('fence', at(z, 0), at(q, 0), 0.122, -0.21, 1.063)
  }
}
