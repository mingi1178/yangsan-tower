import * as T from 'three'
import outer from '../../data/overrides/outer-plans.json'
import human from '../../data/overrides/human-plans.json'
import beomeo from '../../data/overrides/beomeo-plans.json'
import sinju from '../../data/overrides/sinju-plans.json'
import seoksan from '../../data/overrides/seoksan-plans.json'
import wolri from '../../data/overrides/wolri-plans.json'
import jungbu from '../../data/overrides/jungbu-plans.json'
import cheong from '../../data/overrides/cheong-plans.json'
import yangju from '../../data/overrides/yangju-plans.json'
import type { Building, Point } from '../model'
import { local, random } from './batch'
import { patch, wallAt, type Kit, type Wall } from './buildingKit'
import { beomeoBays, beomeoWall } from './beomeo'
import { parkBuilding } from './nambu'
import { civilOffice } from './geumoro'
import { wolriEnd, wolriStore } from './wolri'
import { seoksanEnd, kumhoFrame } from './seoksan'
import { sinjuShops } from './sinjuShops'
import { sinjuWall, vivaEntry } from './sinju'
import { depot } from './icd'
import { beomgu } from './beomgu'
import { village } from './village'
import { lhParking } from './carPark'
import { brickNursery } from './nursery'
import { dongwon } from './dongwon'
import { doorPair, shopfront } from './commerce'
import type { Dwellings } from './dwellingGlass'

type Form = { theme: string; outline: (number | string)[][]; runs?: number[][][] }
type At = (u: number, h: number, v: number) => Point
const shapes: Record<string, Form> = {
  ...outer,
  ...human,
  ...beomeo,
  ...sinju,
  ...seoksan,
  ...wolri,
  ...yangju,
  ...cheong,
  ...jungbu,
}
const chalk = 0xf6f4ed,
  stone = 0xbab5ad,
  zinc = 0xa3aeb1,
  graphite = 0x51595a
const liveries: Record<string, number[]> = {
  // paint, low storeys, return, spandrels, trim and stair caps
  human: [0xf7f3e2, 0xcfc7b4, 0xeae2d0, 0xe4e5df, 0xac9a83, 0x985247],
  bora: [0xf8f6ec, 0xaaa4a0, 0xd7cabb, 0xece9e5, 0x5e5553, 0x807778],
  first: [0xf6f2e6, 0xa79282, 0xbeb0a5, 0xebe2d7, 0x80645b, 0x74737c],
  ever: [0xf3f1ec, 0x87827b, 0xc1ad95, 0xe5e2d9, 0x795948, 0x8c8a81],
  lynn: [0xf9f8f4, 0x888879, 0xc8d7d3, 0xc8dce0, 0x93a9a8, 0x80888f],
  noble: [0xf2f1ec, 0x9c9088, 0xc9b5a7, 0xd7d5d3, 0x454958, 0x53585d],
  viva: [0xf1eee6, 0xa57f6d, 0xacc3ca, 0xd9d8cf, 0x9b715e, 0x989493],
  terrace: [0xf8f7ef, 0x887c70, 0xcbbbab, 0xe2e1d7, 0xb55f39, 0x81878d],
  baek: [0xf8f6ed, 0x91857d, 0xd9cabc, 0xd8dfde, 0xcbb29e, 0x8c8480],
  ubora: [0xf4f2e9, 0x857572, 0xc2a9a7, 0xe2d9da, 0x845253, 0xaa6047],
  vista: [0xdedfdc, 0x565e6b, 0x4e5764, 0x72829c, 0x34486e, 0x697282],
  burnt: [0xf2f1eb, 0x9f8d80, 0xc69073, 0xd6d2cb, 0x8b6f61, 0x90959c],
  sienna: [0xf8f4ea, 0x9c8b83, 0xbf7351, 0xe5dfd6, 0x8f806f, 0x9b9995],
  geumo: [0xf7f5ef, 0x958576, 0xbcc4c9, 0xd3d6d7, 0x7e9568, 0x908d8f],
  kumho: [0xf8f3e8, 0xa18f82, 0xa49586, 0xd5cdc0, 0xa5543b, 0x8a8885],
  royalII: [0xf4f1e7, 0x82786b, 0xb7a893, 0xe0ddd4, 0xc7a15b, 0x83715c],
  yangwoo: [0xf1efea, 0x82756a, 0xbbbfc7, 0xd8d9da, 0xbf8268, 0xa7a6a8],
  kukdong: [0xf4f1ec, 0xd3c7ad, 0xdecdb4, 0xe5e3da, 0xb7bfba, 0x7d998a],
  sinwoo: [0xf5f2ea, 0x877267, 0xb99887, 0xf1ece6, 0x726963, 0xcd8057],
  mirage: [0xf6f2f2, 0xc49b98, 0xe1ced7, 0xe4e0e1, 0xb4969d, 0xb59c98],
  easy: [0xf4f3ee, 0xa28067, 0xb9aaa5, 0xe1dcdb, 0x715b4d, 0x838d8f],
  ssang: [0xf1efe6, 0xc29881, 0xddc2b1, 0xe3e6de, 0x967772, 0x835448],
  cheong: [0xfffaf3, 0xe8d9cb, 0xe3dfd6, 0xf0efec, 0x7a7775, 0xb16d54],
  yard: [0xf8f2dc, 0xdab399, 0xd4cec0, 0xe7dbc3, 0x9e927d, 0x985c47],
  jung: [0xf7f3e7, 0xd8c5ab, 0xdec193, 0xdee4e7, 0x9c6c56, 0x90624e],
  ipark: [0xf3ebe2, 0xafa192, 0xceb98e, 0xe1e9ed, 0xa26756, 0x866150],
  blue: [0xfaf9f5, 0xe8e5df, 0xf3f3ef, 0xedeae8, 0xc6d4d2, 0xa2473e],
}

// Eave pairs can turn together at a kink or cross the main ridge at a
// projecting winter garden. Cover the join with a small folded metal cap.
function pitched(
  k: Kit,
  at: At,
  sections: number[][],
  eave: number,
  color: number,
  wall: number,
  hip = false,
) {
  const run = sections.map(([x, z, u, v]) => {
    const rise = Math.min(2.52, 0.191 * Math.hypot(x - u, z - v))
    return [at(x, eave, z), at((x + u) / 2, eave + rise, (z + v) / 2), at(u, eave, v)]
  })
  if (hip)
    for (const [a, b] of [
      [run[0], run[1]],
      [run.at(-1)!, run.at(-2)!],
    ]) {
      const dx = b[1][0] - a[1][0],
        dz = b[1][2] - a[1][2]
      const q = Math.min(0.175, 4.14 / Math.hypot(dx, dz))
      a[1][0] += dx * q
      a[1][2] += dz * q
    }
  for (let j = 1; j < run.length; j++) {
    const a = run[j - 1],
      b = run[j]
    for (let side = 0; side < 2; side++)
      k.solid.quad(a[side], a[side + 1], b[side + 1], b[side], color, 0.79, 1.14)
    k.solid.beam(a[1], b[1], 0.289, color, 0.296)
    for (const t of [0, 2]) k.solid.beam(a[t], b[t], 0.237, color, 0.412)
  }
  for (const [a, r, b] of [run[0], run.at(-1)!]) {
    k.solid.tri(a, r, b, hip ? color : wall)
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
  const { theme } = shapes[b.home!.key]
  const stepped = ['cheong', 'ssang', 'ipark', 'jung', 'human'].includes(theme)
  const top = b.h + (roof ? 3.46 : 3.11)
  k.bar(f, u, (top + lo) * 0.5, -0.032, f.w - 0.092, top - lo, 0.275, flank)
  k.bar(f, u, (top + b.h) * 0.5, -3.08, f.w, top - b.h + 0.1, 6.19, coat)
  k.bar(f, u, top + 0.083, -3.11, f.w + 0.24, 0.235, 6.46, ridge)
  k.bar(f, u, top - 0.593, 0.156, f.w * 0.594, 0.637, 0.16, graphite)
  k.bar(f, u, top - 0.589, -6.231, f.w * 0.602, 0.571, 0.147, zinc)
  if (roof && !stepped) {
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
  } else if (stepped) {
    // Raised square stair lantern with shallow tile cap.
    const offset = theme === 'ssang' ? 0.628 : 0.312
    k.bar(f, u, top - 0.017, 0.24, f.w + 0.471, 0.286, 0.354, ridge)
    for (const s of [-1, 1]) {
      const a = u + s * (f.w * 0.5 + 0.173)
      k.solid.quad(
        f.at(a, top + 0.157, 0.365),
        f.at(u, top + 0.51, 0.365),
        f.at(u, top + 0.51, -6.47),
        f.at(a, top + 0.157, -6.47),
        ridge,
      )
      k.solid.tri(
        f.at(a, top + 0.157, 0.365),
        f.at(u, top + 0.51, 0.365),
        f.at(u, top + 0.157, 0.365),
        ridge,
      )
      k.solid.tri(
        f.at(a, top + 0.157, -6.47),
        f.at(u, top + 0.51, -6.47),
        f.at(u, top + 0.157, -6.47),
        ridge,
      )
      k.bar(f, u + s * (f.w * 0.5 - 0.21), (top + lo) * 0.5, 0.118, 0.352, top - lo, offset, coat)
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
  const r = Math.min(f.mid - 0.128, stepped ? 1.39 : 1.854)
  g.stack(f, u - r, u + r, 0.184, lo + floor, b.h, b.levels - 1, band, 'stairs', rand)
  for (const s of [-1, 1]) {
    k.bar(f, u + s * r, (lo + b.h) * 0.5, 0.136, 0.169, b.h - lo, 0.396, coat)
    k.bar(f, u + s * (w * 0.5 - 0.123), y + 1.382, 0.884, 0.29, 2.89, 1.946, base)
  }
  k.bar(f, u, y - 0.029, 1.186, w + 0.4, 0.243, 2.65, stone)
  k.bar(f, u, y + 2.964, 1.03, w + 0.33, 0.446, 2.385, trim)
  k.bar(f, u, y + 3.239, 1.03, w + 0.47, 0.116, 2.54, stone)
  if (theme === 'sinwoo') {
    for (const side of [-1, 1])
      k.bar(f, u + side * (r + 0.036), (y + top) / 2, 0.318, 0.223, top - y, 0.174, 0x9f7c69)
    k.bar(f, u, top + 0.097, -0.357, f.w + 0.34, 0.29, 1.14, 0xb89c8f)
    k.bar(f, u, y + 2.91, 0.942, w + 0.329, 0.762, 2.473, 0x665953)
  }
  if (theme === 'viva') vivaEntry(k, f, y, w, dong)
  if (theme === 'lynn') {
    k.bar(f, u, top + 0.48, -2.88, f.w + 2.42, 0.429, 8.404, 0xf8f6ed)
    k.bar(f, u, top + 0.72, -2.88, f.w + 2.56, 0.126, 8.51, 0xb9bbac)
    for (const s of [-1, 1])
      k.bar(f, u + s * (f.mid - 0.47), (lo + top) * 0.5, 0.211, 0.653, top - lo, 0.386, 0xd5d1c3)
  }
  if (theme === 'cheong') {
    // Exposed central window column and pitched entrance hood.
    const accent = [0xb1b59b, 0xb8aba6, 0xd0c192, 0x9c978e][Number(dong) % 4]
    for (const s of [-1, 1]) {
      const side = u + s * (r + 0.549)
      const center = lo + floor * (b.levels - 0.5) * 0.5 + floor
      k.bar(f, side, center, 0.188, 0.84, (b.levels - 1) * floor, 0.137, accent)
      for (const depth of [0.334, 2.282])
        k.detail.beam(
          f.at(u, y + 4.405, depth),
          f.at(u + s * 2.4, y + 3.317, depth),
          0.121,
          trim,
          0.187,
        )
      k.solid.quad(
        f.at(u, y + 4.447, 2.39),
        f.at(u, y + 4.447, 0.025),
        f.at(u + s * 2.46, y + 3.362, 0.025),
        f.at(u + s * 2.46, y + 3.362, 2.39),
        0x777d78,
      )
      k.solid.beam(f.at(side, y + 3.38, 2.23), f.at(side, y + 3.38, 0.33), 0.118, 0x626663)
    }
  }
  const door = theme === 'viva' ? u - w * 0.24 : u
  const span = theme === 'viva' ? w * 0.352 : entrance
  doorPair(k, f, door, y + 0.091, 0.205, span)
  k.bay(f, door - span * 0.5 + 0.07, door + span * 0.5 - 0.07, y + 0.19, y + 2.6, 0.243, 'lobby', 2)
  if (theme !== 'viva')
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
  const { theme } = shapes[b.home!.key]
  const easy = theme === 'easy',
    lower = theme === 'ssang' ? 4 : 2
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
    g.stack(f, mid - r, mid + r, off, lo, lo + unit * lower, lower, base, kind, rand)
    g.stack(f, mid - r, mid + r, off, lo + unit * lower, h, levels - lower, col, kind, rand)
    if (front || !small) {
      const col2 = a % 3 === 0 && (easy || theme === 'jung' || theme === 'ipark') ? flank : coat
      if ((theme === 'ipark' || theme === 'jung') && !front && a % 2 === 0) {
        const palette = [0x98bbc8, 0xd19c63, 0xc9a474, 0xa7baca]
        k.bar(f, mid - r + 0.245, (h + lo) * 0.5, 0.206, 0.723, h - lo, 0.282, flank)
        for (let j = 1; j < levels; j++) {
          const y = lo + (j + 0.113) * unit
          const index = Math.floor((j + 3 * (a % 5)) / 3) % palette.length
          patch(
            k.detail,
            f,
            mid - r + 0.604,
            mid + r - 0.15,
            y - unit * 0.166,
            y + unit * 0.173,
            0.305,
            palette[index],
          )
        }
      }
      k.bar(f, mid - r - 0.063, (h + lo) * 0.5, 0.173, a % 3 === 0 ? 0.243 : 0.148, h - lo, 0.445, col2)
    }
  }
  if (front) {
    // Continuous slab noses, one strip per storey along every straight run.
    for (let i = 1; i <= levels; i++) {
      const y = lo + i * unit
      patch(k.detail, f, 0.018, w - 0.018, y - 0.095, y + 0.051, 0.398, i <= lower ? base : coat)
      if (w > 12)
        patch(k.detail, f, 0.018, w - 0.018, y - 0.157, y - 0.094, 0.378, i <= lower ? base : flank)
    }
    k.bar(f, w - 0.082, (lo + h) * 0.5, 0.178, 0.154, h - lo, 0.435, coat)
  }
}

export function homeOutline(home: NonNullable<Building['home']>) {
  const {
    key,
    axis,
    origin: [x, z],
  } = home
  return shapes[key].outline.map(([u, v]) => local(x, 0, z, axis, +u, +v))
}

export function districtBlock(k: Kit, g: Dwellings, b: Building) {
  const {
    key,
    axis,
    origin: [x, z],
  } = b.home!
  const { theme, outline, runs } = shapes[key],
    west = [
      'bora',
      'first',
      'ever',
      'lynn',
      'terrace',
      'vista',
      'ubora',
      'viva',
      'noble',
      'burnt',
      'sienna',
      'geumo',
      'kumho',
      'royalII',
      'yangwoo',
    ].includes(theme),
    colors = liveries[theme]
  const [coat, base, flank, band, trim, ridge] = colors
  const at: At = (u, y, v) => local(x, y, z, axis, u, v)
  const t = homeOutline(b.home!)
  const h = b.h,
    lo = t.map(([x, , z]) => k.height(x, z)).sort((a, b) => a - b)[Math.floor(t.length * 0.5)] + 0.049
  const floor = (h - lo) / b.levels
  const num = b.name.match(/(\d+)동(?: |$)/)?.[1] || ''
  const rand = random((Number(num) || 0) * 647 + Math.round(x * 133 + z * 483))
  const lid = (i: number): Point => [t[i][0], h + 0.031, t[i][2]]
  for (const [a, q, r] of T.ShapeUtils.triangulateShape(
    t.map(([u, , v]) => new T.Vector2(u, v)),
    [],
  ))
    k.solid.tri(lid(a), lid(r), lid(q), runs ? ridge : 0x809592)
  if (runs) for (const run of runs) pitched(k, at, run, h + 0.206, ridge, coat, theme === 'human')
  for (const [i, p] of t.entries()) {
    const f = wallAt(t[(i + 1) % t.length], p),
      { mid, w } = f
    const role = String(outline[i][2] || '')
    const skirt =
      theme === 'bora' && (role === 'wide' || role === 'back') && w > 8 ? lo + floor : b.base
    patch(k.solid, f, 0, w, skirt, h + 0.155, 0, coat, 0.68, 1.058)
    const plinth = lo + (theme === 'ssang' ? 4 : 2) * floor
    patch(k.detail, f, 0, w, skirt, plinth, 0.048, base)
    k.bar(f, mid, h + 0.164, -0.011, w + 0.086, runs ? 0.229 : 0.554, 0.246, runs ? ridge : chalk)
    if (theme === 'human' && role === 'wide' && w > 28) {
      // A dark panel bank follows the south roof pitch on the straight bars.
      const width = Math.min(15, Math.floor((w - 13) * 0.49))
      const x = 6.25
      for (let u = 0; u < width; u++)
        for (let j = 0; j < 3; j++) {
          const pt = (a: number, d: number) => f.at(x + u + a, h + 0.443 + d * 0.382, -d)
          k.solid.quad(
            pt(0, j * 1.28 + 0.64),
            pt(0, j * 1.28 + 1.85),
            pt(0.94, j * 1.28 + 1.85),
            pt(0.94, j * 1.28 + 0.64),
            0x495764,
          )
        }
    }
    if (role === 'stair') {
      landing(k, g, b, f, lo, num, colors, rand, !!runs)
    } else if (role === 'end') {
      if (wolriEnd(k, b, f, theme, num, lo)) continue
      if (seoksanEnd(k, g, b, f, theme, num, lo, rand)) continue
      if (sinjuWall(k, g, b, f, theme, num, lo, rand)) continue
      if (west && beomeoWall(k, g, b, f, theme, num, lo, rand)) continue
      const span = Math.min(3.68, w * 0.305)
      patch(k.detail, f, 0, w * 0.192, plinth, h - 0.12, 0.09, flank)
      patch(k.detail, f, w * 0.833, w, plinth, h - 0.12, 0.09, band)
      const sign = k.name(num, '', '#454243', 107, 51)
      if (theme === 'human') {
        // Cream party walls. Only the last four balconies wrap the end.
        const r = 1.16
        const x = i === outline.length - 1 ? r : w - r
        patch(k.detail, f, 0, w, plinth, h - 0.11, 0.107, coat)
        g.stack(f, x - r + 0.075, x + r - 0.07, 0.195, h - 4 * floor, h, 4, band, 'balcony', rand)
        for (let j = 0; j <= 4; j++) k.bar(f, x, h - j * floor - 0.02, 0.217, r * 2, 0.185, 0.44, coat)
        patch(
          k.name('Humansia', '', '#456178', 171, 54),
          f,
          mid - 2.54,
          mid + 2.54,
          h - 8.23,
          h - 6.67,
          0.157,
        )
        patch(sign, f, mid - 1.27, mid + 1.27, h - 9.61, h - 8.37, 0.153)
      } else if (theme === 'ipark' || theme === 'jung') {
        const c = theme === 'ipark' ? 0xbeb09e : 0xded5c0
        patch(k.detail, f, 0.01, w - 0.01, lo + 2 * floor, h - 0.2, 0.101, c)
        patch(k.detail, f, 0.01, w - 0.01, h - 12.62, h - 10.34, 0.117, 0x96baca)
        patch(k.detail, f, 0.01, w - 0.01, h - 15.56, h - 12.62, 0.118, 0xe2aa74)
        patch(k.detail, f, 0.01, w - 0.01, h - 10.39, h - 8.04, 0.119, 0xeee8dd)
        patch(
          k.name(num, '', '#fff4e1', 108, 52),
          f,
          mid - 2.48,
          mid + 2.48,
          h - 14.53,
          h - 12.13,
          0.141,
        )
        patch(
          k.name('I PARK', '', '#604b4e', 138, 47),
          f,
          mid - 2.69,
          mid + 2.69,
          h - 6.47,
          h - 4.5,
          0.14,
        )
        patch(k.detail, f, mid - 0.638, mid + 0.638, h - 4.47, h - 3.425, 0.121, 0xad4a46)
      } else if (theme === 'ssang') {
        patch(
          k.name('쌍용', '', '#223358', 119, 62),
          f,
          mid - 2.81,
          mid + 2.81,
          h - 6.16,
          h - 3.33,
          0.146,
        )
        patch(k.name(num, '', '#223358', 102, 52), f, mid - 1.53, mid + 1.53, h - 7.87, h - 6.29, 0.137)
      } else patch(sign, f, mid - span * 0.47, mid + span * 0.47, h - 5.063, h - 3.512, 0.126)
      patch(k.detail, f, 0.02, w - 0.02, h - 2.79, h - 2.41, 0.099, trim)
      if (theme === 'blue' || theme === 'ssang' || theme === 'cheong') {
        for (let j = 1; j < b.levels; j++)
          patch(k.detail, f, 0, w, lo + j * floor - 0.018, lo + j * floor + 0.018, 0.104, 0xcfcfc9)
      }
      if (['easy', 'blue', 'ipark', 'jung'].includes(theme))
        patch(sign, f, mid - 1.33, mid + 1.33, lo + 2 * floor + 0.41, lo + 2 * floor + 1.62, 0.11)
    } else if (w > 1.65 && (role || w > 4.28)) {
      if (west) {
        beomeoBays(k, g, b, f, theme, role, lo, colors, rand)
        if (theme === 'kumho' && (role === 'wide' || role === 'back')) kumhoFrame(k, f, h, lo, b.levels)
      } else windows(k, g, b, f, lo, role || 'service', colors, rand)
    }
  }
}

export function neighbourhoodWing(k: Kit, b: Building) {
  if (b.finish!.style.startsWith('icd-')) return depot(k, b)
  if (b.finish!.style.startsWith('bg-')) return beomgu(k, b)
  if (b.finish!.style.startsWith('lane-')) return village(k, b)
  if (b.finish!.style.startsWith('sinju-')) return sinjuShops(k, b)
  if (b.finish!.style.startsWith('park-')) return parkBuilding(k, b)
  if (b.finish!.style === 'office') return civilOffice(k, b)
  if (['gaeum', 'bays'].includes(b.finish!.style)) return wolriStore(k, b)
  if (b.finish!.style === 'parking') return lhParking(k, b)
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
    if (brick) {
      if (b.id === '490441194' && f.w > 22) {
        brickNursery(k, f, y, top)
        continue
      }
    }
    if (b.id === '494956688' && f === door) {
      const y0 = y + h - 0.43
      k.bar(f, f.mid, y0, 0.259, 9.91, 1.062, 0.173, 0xf2eaca)
      patch(
        k.name('시립휴먼시아어린이집', '', '#2e6145', 272, 37),
        f,
        f.mid - 4.259,
        f.mid + 4.259,
        y0 - 0.433,
        y0 + 0.433,
        0.364,
      )
    }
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
  if (guard || style === 'shed' || b.finish!.rise) return
  const x = w * 0.51,
    z = d * 0.531
  if (brick || store) {
    k.solid.box(...at(x, top + 1.133, z), 4.87, 2.27, 4.211, shell, angle)
    k.solid.box(...at(x, top + 2.354, z), 5.17, 0.172, 4.456, zinc, angle)
  }
  for (let j = 0; j < 3; j++)
    k.solid.box(...at(x + 3.115, top + 0.395, z + 1 - j * 1.119), 0.878, 0.814, 0.821, zinc, angle)
}
