import type { Building } from '../model'
import { patch, wallAt, type Kit, type Wall } from './buildingKit'
import { local } from './batch'
import type { Dwellings } from './dwellingGlass'

const chalk = 0xf7f4ea,
  concrete = 0xc9c6c2,
  metal = 0x565553
const accents = [
  0x88a32e, 0xd8a53d, 0x4e7d98, 0x89a44b, 0xd5aa3d, 0x6a8fa0, 0x9fba39, 0x365974, 0xd5aa3d, 0x739085,
  0x95ab43,
]

// Each row of the short walls at Geumo 13-gil has a folded ribbon.
// Keep the number inside the third panel from the top. Heights vary by 19 floors.
function ribbon(k: Kit, b: Building, f: Wall, lo: number, num: string, floor: number) {
  const c = accents[Number(num) - 601],
    { w, mid } = f
  const top = b.h,
    bottom = lo + 1.08 * floor
  const rows = b.levels - 1,
    dy = (top - bottom) / rows
  patch(k.detail, f, 0, w, bottom, top - 0.1, 0.089, 0xe9e5df)
  for (let j = 0; j < rows; j++) {
    const y = bottom + j * dy
    const pt = (x: number, h: number) =>
      f.at(w * (0.083 + x * 0.834), y + dy * (0.123 + h * 0.734), 0.139)
    const fade = j > rows * 0.61
    const tint = fade ? 0xaba9a6 : c
    const dark = fade ? 0x9a9894 : 0x767574
    const edge = fade ? 0xb6afa8 : 0x918b86
    const a = pt(0, 0),
      p = pt(0, 1),
      q = pt(1, 1),
      d = pt(1, 0)
    const m = pt(0.393, 0),
      n = pt(0.644, 1),
      l = pt(0.185, 0.69),
      r = pt(0.805, 0.48)
    k.detail.tri(a, p, l, dark)
    k.detail.tri(p, n, l, tint)
    k.detail.tri(l, n, m, fade ? edge : 0x616069)
    k.detail.tri(a, l, m, edge)
    k.detail.tri(n, q, r, dark)
    k.detail.tri(r, q, d, edge)
    k.detail.tri(n, r, m, fade ? dark : 0x474a54)
    k.detail.tri(m, r, d, tint)
    if (j === rows - 3 || (rows > 16 && j === 4)) {
      const r = Math.min(1.87, w * 0.28)
      patch(
        k.name(num, '', '#fff9ed', 104, 52),
        f,
        mid - r,
        mid + r,
        y + dy * 0.19,
        y + dy * 0.81,
        0.178,
      )
    }
  }
  for (const s of [-1, 1]) {
    const x = mid + s * (mid - 0.369)
    k.bar(f, x, (top + bottom) / 2, 0.136, 0.28, top - bottom, 0.427, chalk)
    k.bar(f, x, top + 0.565, -0.478, 0.238, 1.17, 1.497, concrete)
  }
  k.bar(f, mid, top + 1.044, -0.13, w - 0.76, 0.087, 0.147, metal)
  k.bar(f, mid, top + 0.784, -0.13, w - 0.76, 0.071, 0.124, metal)
  for (let i = 0; i < 9; i++)
    k.bar(f, mid + ((i - 4) * (w - 0.76)) / 9, top + 0.7, -0.13, 0.045, 0.79, 0.048, concrete)
}

// Open concrete frames on the crown and box-like belts across the residential
// bays are a distinctive part of the view over the southern approaches.
export function kumhoFrame(k: Kit, f: Wall, h: number, lo: number, levels: number, end = false) {
  if (f.w < 5.34) return
  const { w, mid } = f,
    unit = (h - lo) / levels
  const width = w / Math.max(1, Math.round(w / 10.8))
  for (let i = 0; i < levels; i += 8) {
    if (i > levels - 4) break
    const y = h - i * unit
    k.bar(f, mid, y - 0.056, 0.37, w + 0.34, 0.541, 0.63, chalk)
    k.bar(f, mid, y - 0.346, 0.345, w + 0.283, 0.095, 0.618, 0xafaaa3)
  }
  const portal = (x: number, span: number, lift: number) => {
    for (const s of [-1, 1]) {
      k.bar(f, x + s * (span / 2 - 0.291), h + lift / 2, -0.11, 0.657, lift, 1.12, chalk)
      k.bar(f, x + s * (span / 2 - 0.291), h + lift / 2, -1.26, 0.448, lift, 1.22, concrete)
    }
    k.bar(f, x, h + lift, -0.633, span + 0.076, 0.82, 2.231, chalk)
    k.bar(f, x, h + lift + 0.446, -0.633, span + 0.21, 0.094, 2.339, concrete)
  }
  if (end) portal(w * 0.714, w * 0.471, 2.794)
  else if (w > 13.5) {
    const a = mid - width * 0.43
    portal(a, width, 2.24)
    if (w > 24) portal(a + width, width, 1.487)
    for (let x = width; x < w - 0.1; x += width)
      k.bar(f, x, (h + lo) * 0.5, 0.383, 0.561, h - lo, 0.572, chalk)
  }
}

export function seoksanEnd(
  k: Kit,
  g: Dwellings,
  b: Building,
  f: Wall,
  theme: string,
  num: string,
  lo: number,
  rand: () => number,
) {
  const { w, mid } = f,
    h = b.h,
    unit = (h - lo) / b.levels
  const marker = (title: string, y: number, ink = '#464648', bg = '', width = 0.664) => {
    const a = Math.min(4.19, w * width * 0.5)
    patch(k.name(title, bg, ink, 178, 54), f, mid - a, mid + a, y - a * 0.304, y + a * 0.304, 0.256)
  }
  const number = (x: number, y: number, ink = '#39363a') => {
    const r = Math.min(1.715, w * 0.201)
    patch(k.name(num, '', ink, 99, 49), f, x - r, x + r, y - r * 0.46, y + r * 0.46, 0.269)
  }
  const base = lo + unit * 2
  if (theme === 'geumo') {
    ribbon(k, b, f, lo, num, unit)
    return true
  }
  if (theme === 'burnt' || theme === 'sienna') {
    const two = theme === 'sienna',
      crown = h - unit * (two ? 3.1 : 1.4)
    const accent = two ? 0xbc6a45 : 0xc98a67
    patch(k.solid, f, 0.058, w - 0.058, base, crown, 0.089, accent)
    patch(k.detail, f, 0.068, w - 0.068, crown, h - 0.11, 0.119, two ? 0xe5e4e3 : 0xd1bcae)
    if (two) {
      patch(k.detail, f, w * 0.718, w * 0.854, crown, h - 0.11, 0.141, 0xd6d2c9)
      patch(k.detail, f, w * 0.681, w * 0.724, base + unit * 7, crown - 4.721, 0.14, 0xdeac82)
      patch(k.detail, f, w * 0.183, w * 0.226, base, base + 5.44 * unit, 0.14, 0xd89c76)
      marker('e편한세상', h - 3.848, '#fdf4db', '#a84729', 0.488)
      number(mid, crown - 2.147, '#fff8e8')
      number(mid, base + 1.56, '#fff8e8')
    } else {
      patch(k.detail, f, 0, w * 0.139, base, h - 0.12, 0.153, 0xe6dccf)
      patch(k.detail, f, w * 0.976, w, base, h - 0.12, 0.157, chalk)
      number(mid, h - 6.376, '#fff9ed')
    }
    for (let i = 2; i < b.levels; i++) {
      const y = lo + unit * i
      patch(
        k.detail,
        f,
        0.017,
        w - 0.017,
        y - 0.041,
        y + 0.038,
        0.174,
        i > b.levels - (two ? 4 : 2) ? 0xd0c9bb : 0xd8a988,
      )
    }
    return true
  }
  if (theme === 'kumho') {
    const c = Number(num) % 2 ? 0xae4835 : 0xd7983d
    patch(k.solid, f, 0, w, base, h, 0.105, 0xb3a99e)
    const pivot = w * 0.684
    for (const s of [-1, 1]) {
      const x = pivot + s * w * 0.177
      k.bar(f, x, (h + lo) * 0.5, 0.196, w * 0.083, h - lo, 0.226, chalk)
    }
    patch(k.detail, f, pivot - w * 0.128, pivot + w * 0.129, base, h, 0.141, 0x8f796c)
    for (let i = 0; i < b.levels - 5; i += 8)
      patch(
        k.detail,
        f,
        pivot - w * 0.028,
        pivot + w * 0.111,
        h - (i + 6.25) * unit,
        h - (i + 0.343) * unit,
        0.194,
        c,
      )
    for (const a of [0.168, 0.388, 0.929]) {
      const x = w * a,
        r = Math.min(1.1, w * 0.063)
      g.stack(f, x - r, x + r, 0.179, base, h, b.levels - 2, 0xb2a494, 'service', rand)
    }
    kumhoFrame(k, f, h, lo, b.levels, true)
    number(w * 0.279, lo + unit * 1.43)
    return true
  }
  if (theme === 'royalII') {
    patch(k.solid, f, 0, w, base, h, 0.105, 0xa49786)
    patch(k.detail, f, w * 0.087, w * 0.913, h - 11.49, h - 0.03, 0.137, 0xe6e2da)
    for (const s of [-1, 1])
      k.bar(f, mid + s * (mid - 0.296), (h + base) / 2, 0.134, 0.562, h - base, 0.229, 0xd3cbbb)
    for (let i = 0; i < 3; i++)
      patch(
        k.detail,
        f,
        0.666,
        w - 0.666,
        h - 13.686 - i * unit,
        h - 12.835 - i * unit,
        0.19,
        i === 0 ? 0xe4b552 : 0x958878,
      )
    marker('동 원', h - 5.85, '#5c5250', '', 0.531)
    number(mid, h - 8.36)
    k.bar(f, mid, h + 0.562, -0.5, w + 1.741, 0.545, 3.51, 0x8c755a)
    k.bar(f, mid, h + 0.865, -0.5, w + 1.88, 0.132, 3.65, concrete)
    return true
  }
  if (theme === 'yangwoo') {
    patch(k.solid, f, 0, w, base, h, 0.096, 0xe7e4dd)
    patch(k.detail, f, 0, w * 0.229, base, h, 0.133, 0x9fa1ac)
    patch(k.detail, f, w * 0.881, w, base, h, 0.135, 0xb4b0ac)
    for (let i = 3; i < b.levels; i += 7)
      patch(
        k.detail,
        f,
        w * 0.229,
        w * 0.88,
        h - unit * i - 0.476,
        h - unit * i + 0.171,
        0.162,
        0xd49d7d,
      )
    k.bar(f, mid, h + 0.56, -1.268, w * 0.712, 1.81, 2.971, 0xb7b3b4)
    marker('양우내안애', h - 4.43, '#435784')
    number(mid, h - 6.75)
    number(mid, lo + unit * 1.351)
    return true
  }
  return false
}

export function ivyGate(k: Kit) {
  // Rectified axis of the lane between 608 and 609. +v faces the road.
  const p = (u: number) => local(203, 0, 804, (5.7 * Math.PI) / 180, 28 + u, 135.1)
  const f = wallAt(p(-9.22), p(9.22))
  const { mid, w } = f,
    y = k.base(f),
    slate = 0x383a3f
  const base = (u: number, v: number) => {
    const pt = f.at(u, y, v)
    pt[1] = k.height(pt[0], pt[2])
    return pt
  }
  for (const s of [-1, 1]) {
    const x = mid + s * (mid - 1.176)
    k.bar(f, x, y + 2.836, 0, 2.352, 6.66, 3.819, slate)
    k.bar(f, x - s * 0.79, y + 2.785, 0.16, 0.925, 6.501, 4.01, concrete)
    k.bar(f, x - s * 0.052, y + 2.778, 1.933, 1.972, 6.482, 0.139, 0x535254)
    for (let j = 0; j < 7; j++) k.bar(f, x - s * 0.052, y + 0.898 * j, 2.006, 1.953, 0.02, 0.018, slate)
    k.obstacles.add('column', base(x, -1.93), base(x, 2.148), 2.57, -0.43, 6.623)
  }
  k.bar(f, mid, y + 5.79, 0, w, 1.446, 3.852, slate)
  k.bar(f, mid, y + 5.592, -0.17, w - 2.432, 1.289, 4.311, concrete)
  k.bar(f, mid, y + 5.156, 0.29, w - 2.217, 0.094, 3.899, metal)
  patch(
    k.name('U BORA  IVY PARK 6', '', '#fff5de', 352, 43),
    f,
    mid - 0.345,
    mid + 6.523,
    y + 5.352,
    y + 6.213,
    2.236,
  )
  k.bar(f, mid, y + 5.802, 1.994, w - 0.13, 1.044, 0.089, slate)
  k.bar(f, mid, y + 5.72, 2.084, w - 1.608, 0.792, 0.129, concrete)
  for (let i = 0; i < 9; i++)
    k.bar(f, 1.071 + 2.04 * i, y + 5.721, 2.154, 0.018, 0.797, 0.012, 0x827e77)
  for (const s of [-1, 1]) {
    const x = mid + s * (mid - 1.166)
    k.bar(f, x - s * 0.17, y + 2.65, 2.088, 1.747, 5.57, 0.12, concrete)
    k.bar(f, x + s * 0.435, y + 2.828, 2.166, 0.042, 5.032, 0.071, 0x8d8c89)
    k.bar(f, x - s * 1.074, y + 2.483, 2.124, 0.377, 5.097, 0.19, slate)
    for (let i = 0; i < 6; i++)
      k.bar(f, x - s * 0.167, y + 0.9 * i, 2.167, 1.74, 0.018, 0.021, 0x998e86)
    // Stone kerbs and tiled shoulders follow the grade into the forecourt.
    const pt = (u: number, v: number, h = 0.055) => {
      const p = base(mid + s * u, v)
      p[1] += h
      return p
    }
    for (let j = -12; j < 7; j++) {
      const a = j * 1.52,
        b = a + 1.498
      k.detail.quad(pt(4.14, a), pt(4.14, b), pt(6.769, b), pt(6.769, a), j % 2 ? 0xbdaea3 : 0xad9d90)
      k.detail.beam(pt(4.028, a, 0.077), pt(4.028, b, 0.077), 0.153, 0xcccac2, 0.24)
      k.detail.quad(
        pt(3.78, a, 0.038),
        pt(3.78, b, 0.038),
        pt(3.647, b, 0.038),
        pt(3.647, a, 0.038),
        chalk,
      )
      k.detail.quad(
        pt(0.021, a, 0.04),
        pt(0.021, b, 0.04),
        pt(0.074, b, 0.04),
        pt(0.074, a, 0.04),
        0xffc859,
      )
    }
  }
  for (let j = -2; j <= 2; j++)
    k.lights.box(...f.at(mid + j * 2.08, y + 4.937, 0.896), 0.292, 0.045, 0.282, 0xfff3d9, f.angle)
  k.obstacles.add('canopy', base(0.1, 0), base(w - 0.1, 0), 4.266, 4.893, 6.521)
}
