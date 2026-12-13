import * as T from 'three'
import yangju from '../../data/overrides/yangju-plans.json'
import type { Building, Point } from '../model'
import { local, random } from './batch'
import { patch, wallAt, type Kit, type Wall } from './buildingKit'
import { dongwon } from './dongwon'
import { doorPair, shopfront } from './commerce'
import type { Dwellings } from './dwellingGlass'

type Form = { theme: string; outline: (number | string)[][]; runs?: number[][][] }
type At = (u: number, h: number, v: number) => Point
const shapes: Record<string, Form> = yangju
const chalk = 0xf6f4ed,
  stone = 0xbab5ad,
  zinc = 0xa3aeb1,
  graphite = 0x51595a
const liveries: Record<string, number[]> = {
  // paint, low storeys, return, spandrels, trim and stair caps
  easy: [0xf4f3ee, 0xa28067, 0xb9aaa5, 0xe1dcdb, 0x715b4d, 0x838d8f],
  blue: [0xfaf9f5, 0xe8e5df, 0xf3f3ef, 0xedeae8, 0xc6d4d2, 0xa2473e],
}

// Eave pairs can turn together at a kink or cross the main ridge at a
// projecting winter garden. Cover the join with a small folded metal cap.
function pitched(k: Kit, at: At, sections: number[][], eave: number, color: number, wall: number) {
  const run = sections.map(([x, z, u, v]) => {
    const rise = Math.min(2.52, 0.191 * Math.hypot(x - u, z - v))
    return [at(x, eave, z), at((x + u) / 2, eave + rise, (z + v) / 2), at(u, eave, v)]
  })
  for (let j = 1; j < run.length; j++) {
    const a = run[j - 1],
      b = run[j]
    for (let side = 0; side < 2; side++)
      k.solid.quad(a[side], a[side + 1], b[side + 1], b[side], color, 0.79, 1.14)
    k.solid.beam(a[1], b[1], 0.289, color, 0.296)
    for (const t of [0, 2]) k.solid.beam(a[t], b[t], 0.237, color, 0.412)
  }
  for (const [a, r, b] of [run[0], run.at(-1)!]) {
    k.solid.tri(a, r, b, wall)
    k.solid.beam(a, r, 0.239, color)
    k.solid.beam(r, b, 0.239, color)
  }
}

function landing(
  k: Kit,
  g: Dwellings,
  b: Building,
  f: Wall,
  lo: number,
  dong: string,
  colors: number[],
  rand: () => number,
  roof: boolean,
) {
  const y = k.base(f),
    floor = (b.h - lo) / b.levels
  const [coat, base, flank, band, trim, ridge] = colors
  const w = Math.min(f.w + 0.41, 4.58),
    u = f.mid
  const entrance = Math.min(w - 0.584, 2.69)
  const top = b.h + (roof ? 3.46 : 3.11)
  k.bar(f, u, (top + lo) * 0.5, -0.032, f.w - 0.092, top - lo, 0.275, flank)
  k.bar(f, u, (top + b.h) * 0.5, -3.08, f.w, top - b.h + 0.1, 6.19, coat)
  k.bar(f, u, top + 0.083, -3.11, f.w + 0.24, 0.235, 6.46, ridge)
  k.bar(f, u, top - 0.593, 0.156, f.w * 0.594, 0.637, 0.16, graphite)
  k.bar(f, u, top - 0.589, -6.231, f.w * 0.602, 0.571, 0.147, zinc)
  if (roof) {
    const h = top + 0.11
    for (const s of [-1, 1]) {
      const x = u + s * (f.mid + 0.16)
      k.solid.quad(
        f.at(x, h, 0.226),
        f.at(u, h + 0.925, 0.226),
        f.at(u, h + 0.925, -6.37),
        f.at(x, h, -6.37),
        ridge,
      )
      k.solid.tri(f.at(x, h, 0.224), f.at(u, h + 0.925, 0.224), f.at(u, h, 0.224), band)
      k.solid.tri(f.at(x, h, -6.36), f.at(u, h + 0.925, -6.36), f.at(u, h, -6.36), band)
    }
  } else {
    k.bar(f, u, top + 0.387, -3.09, f.w * 0.73, 0.446, 4.76, 0xb7bdba)
    k.bar(f, u, top + 0.852, -2.943, 2.9, 0.639, 2.736, 0x858e8e)
    k.bar(f, u, top + 1.183, -2.943, 3.11, 0.14, 2.86, 0xb8bfbb)
  }
  k.obstacles.add(
    'roof',
    f.at(0.049, b.h, -3.11),
    f.at(f.w - 0.049, b.h, -3.11),
    6.298,
    -0.11,
    top - b.h + 1.23,
  )
  const r = Math.min(f.mid - 0.128, 1.854)
  g.stack(f, u - r, u + r, 0.184, lo + floor, b.h, b.levels - 1, band, 'stairs', rand)
  for (const s of [-1, 1]) {
    k.bar(f, u + s * r, (lo + b.h) * 0.5, 0.136, 0.169, b.h - lo, 0.396, coat)
    k.bar(f, u + s * (w * 0.5 - 0.123), y + 1.382, 0.884, 0.29, 2.89, 1.946, base)
  }
  k.bar(f, u, y - 0.029, 1.186, w + 0.4, 0.243, 2.65, stone)
  k.bar(f, u, y + 2.964, 1.03, w + 0.33, 0.446, 2.385, trim)
  k.bar(f, u, y + 3.239, 1.03, w + 0.47, 0.116, 2.54, stone)
  doorPair(k, f, u, y + 0.091, 0.205, entrance)
  k.bay(f, u - entrance * 0.5 + 0.07, u + entrance * 0.5 - 0.07, y + 0.19, y + 2.6, 0.243, 'lobby', 2)
  patch(
    k.name(dong + '동', '', '#f8f3de', 98, 37),
    f,
    u - 0.636,
    u + 0.636,
    y + 2.768,
    y + 3.156,
    2.242,
  )
  k.lights.box(...f.at(u, y + 2.726, 1.67), w * 0.57, 0.055, 0.107, 0xffebce, f.angle)
  k.entranceGlow(f, u, 2.47)
  k.obstacles.add('canopy', f.at(u - w / 2, y, 1.03), f.at(u + w / 2, y, 1.03), 2.462, 2.72, 3.34)
}

function windows(
  k: Kit,
  g: Dwellings,
  b: Building,
  f: Wall,
  lo: number,
  role: string,
  colors: number[],
  rand: () => number,
) {
  const front = role === 'wide' || role === 'front',
    w = f.w,
    h = b.h,
    levels = b.levels
  const unit = (h - lo) / levels,
    [coat, base, flank, band] = colors
  const easy = b.home!.key.startsWith('ye')
  const n = Math.max(1, Math.round(w / (front ? (easy ? 4.86 : 4.36) : 3.67))),
    width = w / n
  for (let a = 0; a < n; a++) {
    const mid = (a + 0.5) * width
    const deep = front ? a % 2 === 0 || a === n - 1 : false
    const outer = !front && (a === 0 || a === n - 1)
    const small = role === 'service' || width < 2.76
    const kind = small ? 'service' : front ? (deep ? 'balcony' : 'living') : outer ? 'kitchen' : 'room'
    const off = deep ? 0.329 : front ? 0.19 : outer ? 0.126 : 0.208
    const col = front ? (deep ? coat : band) : small || outer ? band : coat
    const r = (width - 0.127) * 0.5
    g.stack(f, mid - r, mid + r, off, lo, lo + unit * 2, 2, base, kind, rand)
    g.stack(f, mid - r, mid + r, off, lo + unit * 2, h, levels - 2, col, kind, rand)
    if (front || !small) {
      const col2 = a % 3 === 0 && easy ? flank : coat
      k.bar(f, mid - r - 0.063, (h + lo) * 0.5, 0.173, a % 3 === 0 ? 0.243 : 0.148, h - lo, 0.445, col2)
    }
  }
  if (front) {
    // Continuous slab noses, one strip per storey along every straight run.
    for (let i = 1; i <= levels; i++) {
      const y = lo + i * unit
      patch(k.detail, f, 0.018, w - 0.018, y - 0.095, y + 0.051, 0.398, i <= 2 ? base : coat)
      if (w > 12)
        patch(k.detail, f, 0.018, w - 0.018, y - 0.157, y - 0.094, 0.378, i <= 2 ? base : flank)
    }
    k.bar(f, w - 0.082, (lo + h) * 0.5, 0.178, 0.154, h - lo, 0.435, coat)
  }
}

export function districtBlock(k: Kit, g: Dwellings, b: Building) {
  const {
    key,
    axis,
    origin: [x, z],
  } = b.home!
  const { theme, outline, runs } = shapes[key],
    colors = liveries[theme]
  const [coat, base, flank, band, trim, ridge] = colors
  const at: At = (u, y, v) => local(x, y, z, axis, u, v)
  const t = outline.map(([u, v]) => at(+u, 0, +v))
  const h = b.h,
    lo = t.map(([x, , z]) => k.height(x, z)).sort((a, b) => a - b)[Math.floor(t.length * 0.5)] + 0.049
  const floor = (h - lo) / b.levels
  const num = b.name.match(/(\d+)동$/)?.[1] || ''
  const rand = random((Number(num) || 0) * 647 + Math.round(x * 133 + z * 483))
  const lid = (i: number): Point => [t[i][0], h + 0.031, t[i][2]]
  for (const [a, q, r] of T.ShapeUtils.triangulateShape(
    t.map(([u, , v]) => new T.Vector2(u, v)),
    [],
  ))
    k.solid.tri(lid(a), lid(r), lid(q), runs ? ridge : 0x809592)
  if (runs) for (const run of runs) pitched(k, at, run, h + 0.206, ridge, coat)
  for (const [i, p] of t.entries()) {
    const f = wallAt(t[(i + 1) % t.length], p),
      { mid, w } = f
    const role = String(outline[i][2] || '')
    patch(k.solid, f, 0, w, b.base, h + 0.155, 0, coat, 0.68, 1.058)
    patch(k.detail, f, 0, w, b.base, lo + 2 * floor, 0.048, base)
    k.bar(f, mid, h + 0.164, -0.011, w + 0.086, runs ? 0.229 : 0.554, 0.246, runs ? ridge : chalk)
    if (role === 'stair') {
      landing(k, g, b, f, lo, num, colors, rand, !!runs)
    } else if (role === 'end') {
      const span = Math.min(3.68, w * 0.305)
      patch(k.detail, f, 0, w * 0.192, lo + 2 * floor, h - 0.12, 0.09, flank)
      patch(k.detail, f, w * 0.833, w, lo + 2 * floor, h - 0.12, 0.09, band)
      const sign = k.name(num, '', '#454243', 107, 51)
      patch(sign, f, mid - span * 0.47, mid + span * 0.47, h - 5.063, h - 3.512, 0.126)
      patch(k.detail, f, 0.02, w - 0.02, h - 2.79, h - 2.41, 0.099, trim)
      if (theme === 'blue') {
        for (let j = 1; j < b.levels; j++)
          patch(k.detail, f, 0, w, lo + j * floor - 0.018, lo + j * floor + 0.018, 0.104, 0xcfcfc9)
      }
      if (theme === 'easy' || theme === 'blue')
        patch(sign, f, mid - 1.33, mid + 1.33, lo + 2 * floor + 0.41, lo + 2 * floor + 1.62, 0.11)
    } else if (w > 1.65 && (role || w > 4.28)) {
      windows(k, g, b, f, lo, role || 'service', colors, rand)
    }
  }
}

export function neighbourhoodWing(k: Kit, b: Building) {
  if (b.finish!.style === 'dongwon') return dongwon(k, b)
  const { style } = b.finish!,
    brick = style === 'brick',
    store = style === 'store',
    guard = style === 'guard'
  const shell = brick ? 0x995344 : store ? 0xab9583 : guard ? 0xe2ddd4 : 0xc09d88
  const { walls, at, w, d, angle, top } = k.mass(b, shell)
  const priority = (f: Wall) => f.w * (0.157 + Math.cos(f.angle - angle))
  const door = walls.reduce((a, f) => (priority(f) > priority(a) ? f : a))
  for (const [i, f] of walls.entries()) {
    const y = k.base(f),
      h = (top - y) / b.levels
    const front = Math.cos(f.angle - angle) > 0.53
    k.bar(f, f.mid, top, 0.01, f.w + 0.16, 0.228, 0.284, brick ? 0xb16b5b : chalk)
    k.bar(f, f.mid, y + 0.28, 0.032, f.w, 0.712, 0.135, 0x797674)
    if (style === 'shed') {
      k.bar(f, f.mid, top + 0.041, 0.061, f.w + 0.2, 0.242, 0.325, 0x8b4941)
      if (f.w > 7) k.shutter(f, f.mid, y + 0.05, 4.72, 2.41)
      continue
    }
    if (f.w < 2.36) continue
    const active = store && (front || f === door) && f.w > 4.75
    if (active) shopfront(k, b, f, y, y + h, 8 + i, true)
    const n = Math.max(1, Math.round(f.w / (brick ? 5.01 : 4.21))),
      step = f.w / n
    for (let j = active ? 1 : 0; j < b.levels; j++) {
      const bottom = y + h * j
      if (j) k.bar(f, f.mid, bottom + 0.058, 0.061, f.w + 0.054, 0.132, 0.189, brick ? 0xe3d1ba : stone)
      for (let q = 0; q < n; q++) {
        const u = (q + 0.5) * step
        if (f === door && q === Math.floor(n / 2) && !j) {
          doorPair(k, f, u, y + 0.068, 0.161, Math.min(2.56, step - 0.324))
          k.bar(f, u, y + 2.844, 0.783, Math.min(step, 3.42), 0.231, 1.77, graphite)
          k.entranceGlow(f, u, 2.31)
        } else {
          const r = Math.min(2.04, step * (guard ? 0.423 : brick ? 0.231 : 0.341))
          k.windows(
            f,
            u - r,
            u + r,
            bottom + (brick ? 1.324 : 0.884),
            bottom + h - (brick ? 1.253 : 0.515),
            guard ? 3 : 2,
            0.115,
            stone,
            0x435766,
          )
          k.bar(
            f,
            u,
            bottom + (brick ? 1.244 : 0.796),
            0.148,
            2 * r + 0.199,
            0.14,
            0.361,
            brick ? 0xdbcdb8 : stone,
          )
        }
      }
    }
  }
  if (guard || style === 'shed') return
  const x = w * 0.51,
    z = d * 0.531
  if (brick || store) {
    k.solid.box(...at(x, top + 1.133, z), 4.87, 2.27, 4.211, shell, angle)
    k.solid.box(...at(x, top + 2.354, z), 5.17, 0.172, 4.456, zinc, angle)
  }
  for (let j = 0; j < 3; j++)
    k.solid.box(...at(x + 3.115, top + 0.395, z + 1 - j * 1.119), 0.878, 0.814, 0.821, zinc, angle)
}
