import type { Building } from '../model'
import { patch, type Kit, type Wall } from './buildingKit'

const pearl = 0xeaeae9,
  blue = 0x213f9f,
  steel = 0x878f94,
  ink = 0x353942

function joints(k: Kit, f: Wall, y: number, h: number, step: number, depth: number, color: number) {
  for (let x = step; x < f.w - 0.22; x += step)
    patch(k.detail, f, x - 0.012, x + 0.012, y, h, depth, color)
  for (let v = h - 1; v > y; v -= 1) patch(k.detail, f, 0, f.w, v - 0.011, v + 0.011, depth, color)
}

// Projecting blue porch in the city expansion drawing. Use wall normals and
// measured spans rather than the winding start of the municipal polygon.
export function civilOffice(k: Kit, b: Building) {
  const { walls, top, angle, at } = k.mass(b, pearl)
  for (const f of walls) {
    const y = k.base(f),
      { w, mid } = f
    const front = Math.cos(f.angle - angle)
    k.bar(f, mid, top + 0.356, -0.046, w + 0.082, 0.107, 0.31, 0xb5bbc1)
    const marking = k.name('동면민원사무소', '', '#264589', 238, 43)
    const side = front < 0.96
    const porch = !side && w > 4.85 && w < 5.11
    const wing = !side && w > 9
    if (wing) patch(k.solid, f, w - 3.9, w - 1.34, b.base, top, 0.028, 0xe4caa9)
    joints(k, f, b.base, top, 1.28, 0.045, 0xafb7ba)
    const window = (u: number, span: number) => {
      const lo = top - 3.36,
        hi = top - 1.77
      k.windows(f, u - span / 2, u + span / 2, lo, hi, Math.ceil(span / 1.28), 0.112, pearl, 0x306686)
      k.bar(f, u, hi - 0.782, 0.129, span, 0.081, 0.12, pearl)
      k.bar(f, u, lo - 0.088, 0.1, span + 0.22, 0.117, 0.28, 0xcdd1d1)
    }
    if (porch) {
      // The entrance and the projecting laminated surround are separate.
      k.bay(f, 0.21, w - 0.21, y + 0.106, top - 1.37, 0.106, 'civil', 4)
      k.bar(f, mid, top - 1.04, 0.852, w + 0.063, 0.623, 1.79, blue)
      k.bar(f, mid, top - 1.35, 1.731, w, 0.105, 0.128, 0x5476d4)
      for (const x of [0.209, w - 0.209])
        k.bar(f, x, (y + top - 1.33) * 0.5, 0.864, 0.426, top - y - 1.25, 1.75, blue)
      for (const x of [1.27, mid, w - 1.27]) k.bar(f, x, y + 1.32, 0.145, 0.066, 2.45, 0.12, 0x8195a4)
      patch(k.solid, f, 0.21, w - 0.21, y + 0.939, y + 1.046, 0.203, 0x3c80c3)
      patch(
        k.name('민원실', '#22499f', '#f9fbff', 114, 38),
        f,
        mid - 0.79,
        mid + 0.79,
        top - 1.258,
        top - 0.858,
        1.767,
      )
      k.lights.box(...f.at(mid, top - 1.378, 0.984), 2.43, 0.066, 0.154, 0xfff6e4, f.angle)
      k.entranceGlow(f, mid, 2.95)
      k.bar(f, mid, y - 0.02, 1.32, w + 0.373, 0.288, 2.73, 0xb8babc)
      for (let j = 0; j < 6; j++)
        k.bar(f, mid - 0.618 + j * 0.247, y + 0.129, 1.441, 0.216, 0.022, 0.537, 0xd9a444)
      for (const u of [0.211, w - 0.211])
        k.obstacles.add('pier', f.at(u, y, 0.096), f.at(u, y, 1.538), 0.4, -0.18, 3.38)
    } else if (wing) {
      window(2.31, 3.63)
      window(w - 2.545, 2.37)
    } else if (!side && w > 5.11) {
      patch(marking, f, 0.63, w - 0.393, top - 0.756, top - 0.095, 0.087)
      patch(k.solid, f, 0.438, 1.542, b.base, top - 0.93, 0.078, 0xe0c7ac)
      patch(k.detail, f, 1.62, 2.28, y + 0.97, y + 1.88, 0.102, 0x355374)
    } else if (!side && w > 3 && f.at(mid, 0)[0] < at(13.45, 0, 6.94)[0]) {
      // Outdoor document kiosk immediately to the right of the door.
      window(1.51, 2.434)
      k.bar(f, 1.102, y + 1.231, 1.213, 1.53, 2.47, 2.37, 0xdddfe2)
      k.bar(f, 1.102, y + 2.501, 1.213, 1.67, 0.166, 2.54, blue)
      k.bay(f, 0.476, 1.736, y + 0.08, y + 2.04, 2.415, 'civil', 2)
      patch(
        k.name('무인민원발급기', '#203881', '#fff', 159, 32),
        f,
        0.381,
        1.833,
        y + 2.08,
        y + 2.38,
        2.436,
      )
      k.obstacles.add('pier', f.at(1.102, y, 0.69), f.at(1.102, y, 1.745), 1.4, -0.18, 2.6)
    } else if (!side) window(mid, 2.38)
    else if (w > 8 && front > -0.75) {
      patch(marking, f, mid - 2.46, mid + 2.46, top - 0.732, top - 0.054, 0.078)
      window(mid, 1.844)
    } else if (w > 14) for (const u of [3, 8.2, 13.6, 20.3, 24.1]) window(u, 2.71)
  }
  for (const u of [3, 6, 21])
    k.detail.box(...at(u, top + 0.376, 1.99), 1.43, 0.752, 1.23, 0xb0bdc0, angle)
}

type Banner = [string, string, string?, import('./shopGlass').ShopRoom?]
export type Shop = { base: number; ground: Banner[]; upper: Banner[] }
export const geumoShops: Record<string, Shop> = {
  seoksan: {
    base: 0x8b8e91,
    ground: [
      ['하삼동 커피', '#5c4037'],
      ['소중한약국', '#f4f1ed', '#af233d'],
      ['이삭 토스트', '#bd2838'],
      ['하이오커피', '#17365a'],
    ],
    upper: [
      ['척 한의원', '#f7f3ec', '#574b39'],
      ['필라테스 영', '#282833'],
      ['음악학원', '#d5dce8', '#355584'],
      ['에이플러스 수학과학', '#3a4664', '#ffda85'],
    ],
  },
  geumjin: {
    base: 0xc2b7a6,
    ground: [['이마트 에브리데이', '#f9cb36', '#342d28']],
    upper: [
      ['책나무 독서학원', '#126850'],
      ['수학노리', '#e84d3d'],
      ['예화음악학원', '#455074'],
      ['우주에서온 영어', '#426fb2'],
    ],
  },
  jy: {
    base: 0x706f6c,
    ground: [
      ['조이약국', '#f5f5ef', '#c41b32'],
      ['PARIS BAGUETTE', '#143b63'],
      ['한우촌', '#9f2a2d'],
    ],
    upper: [
      ['더 제이 핏', '#212533', '#ffe5b4'],
      ['해동검도 · 합기도', '#a9332f'],
      ['JY', '#465056'],
    ],
  },
  gmart: {
    base: 0x908477,
    ground: [['G mart', '#f1eee6', '#267976']],
    upper: [['더원 합기도 · 주짓수', '#31333a', '#f3d18c']],
  },
  wise: {
    base: 0x6d8898,
    ground: [
      ['새싹약국', '#fdf7ee', '#ce252c'],
      ['빽다방', '#f3d439', '#142b69'],
      ['별이네 수산', '#217098'],
    ],
    upper: [
      ['점프점프', '#4273b4'],
      ['KSE 영수학원', '#1a334a'],
      ['와이즈 에듀타워', '#ece7e1', '#243344'],
    ],
  },
}

// One sloping fabric panel and an edge return. The side arms sit on
// the wall instead of resting on a flat, painted shop sign.
export function canopy(k: Kit, f: Wall, l: number, r: number, y: number, shade: number, reach = 1.21) {
  const a = (x: number, v: number) => f.at(x, y - (v - 0.15) * 0.318, v)
  k.detail.quad(a(l, 0.146), a(r, 0.146), a(r, reach), a(l, reach), shade)
  const low = y - (reach - 0.15) * 0.318
  patch(k.solid, f, l, r, low - 0.183, low + 0.01, reach, shade)
  for (const u of [l + 0.057, r - 0.057]) {
    k.detail.beam(f.at(u, y - 0.87, 0.096), a(u, reach), 0.052, ink)
    k.detail.beam(a(u, 0.154), a(u, reach), 0.047, steel)
  }
}

export function board(
  k: Kit,
  f: Wall,
  legend: Banner,
  l: number,
  r: number,
  y: number,
  h: number,
  out = 0.285,
) {
  const w = r - l
  if (w < 0.45) return
  const [title, bg, fg] = legend
  k.bar(f, (l + r) / 2, y + h * 0.5, out * 0.48, w + 0.052, h + 0.065, out, 0x504c49)
  const height = Math.max(29, Math.min(55, Math.round((243 * h) / w)))
  patch(
    k.name(title, bg, fg, Math.min(324, Math.round((height * w) / h)), height),
    f,
    l,
    r,
    y,
    y + h,
    out + 0.021,
  )
}

function fruitMarket(k: Kit, f: Wall, y: number, top: number) {
  const { w } = f
  const wall = 0x8b7f73
  patch(k.solid, f, 0.004, w - 0.004, y + 3.49, top + 0.08, 0.147, wall)
  joints(k, f, y + 3.56, top + 0.04, 3.2, 0.171, 0x5e564f)
  k.bay(f, 0.17, 2.7, y + 0.083, y + 3.71, 0.19, 'lobby', 2)
  k.bay(f, 2.87, w - 0.22, y + 0.103, y + 3.63, 0.218, 3, 9)
  for (const u of [0.142, 2.79, w - 0.16]) k.bar(f, u, y + 1.893, 0.19, 0.204, 3.79, 0.32, ink)
  board(k, f, ['THE ONE', '#e4ab42', '#151515'], 0.115, 2.8, y + 3.167, 0.65)
  patch(k.name('G mart', '', '#f8f9f9', 172, 49), f, 1.256, 5.684, top - 1.731, top - 0.328, 0.277)
  patch(
    k.name('더원 합기도', '#57514a', '#ffffff', 186, 42),
    f,
    7.781,
    13.625,
    top - 1.714,
    top - 0.338,
    0.285,
  )
  board(k, f, ['주짓수', '#494745', '#faba35'], 2.285, 5.46, top - 3.438, 1.186)
  board(k, f, ['합기도', '#77342d', '#fff2df'], 7.75, 11.75, top - 3.45, 1.205)
  board(k, f, ['더원 합기도 · 주짓수', '#333336', '#ffda98'], 4.05, 13.868, top - 4.69, 0.891)
  board(k, f, ['G mart     석산점', '#333131'], 2.907, w - 0.051, y + 3.607, 0.945)
  canopy(k, f, 2.665, w - 0.038, y + 3.78, 0x4b9bc4, 1.796)
  k.lights.box(...f.at(w * 0.573, y + 3.043, 0.96), w * 0.725, 0.045, 0.125, 0xfff8e3, f.angle)
  k.entranceGlow(f, w * 0.512, 6.28, 0xffde9e)
  // Paired trolley rails, slatted crates and rows of produce in the spill
  // area. Keep the shop entrance, walking strip and hydrant bay open.
  const colors = [0xed9b2b, 0xa5b84d, 0xb34126, 0xcfdb8b, 0xd9331e]
  for (const [x, n] of [
    [3.39, 3],
    [10.354, 5],
  ]) {
    const left = x - 0.366,
      end = x + 0.798 * (n - 1) + 0.344
    k.bar(f, (left + end) / 2, y + 0.257, 1.314, end - left, 0.423, 1.035, 0x435346)
    for (let j = 0; j < n; j++) {
      const u = x + j * 0.798,
        h = y + 0.616 + (j % 2) * 0.174
      k.bar(f, u, (y + 0.44 + h) * 0.5, 1.284, 0.76, h - y - 0.374, 0.999, j % 2 ? 0xc39553 : 0xbba078)
      for (let a = 0; a < 3; a++) k.bar(f, u, h - 0.046 - a * 0.091, 1.79, 0.74, 0.022, 0.011, 0x625039)
      for (let m = 0; m < 4; m++)
        k.detail.box(
          ...f.at(u + ((m % 2) - 0.5) * 0.32, h + 0.075, 1.047 + Math.floor(m / 2) * 0.483),
          0.304,
          0.121,
          0.458,
          colors[(j + n) % 5],
          f.angle,
        )
    }
    k.obstacles.add('stand', f.at(left + 0.174, y, 1.264), f.at(end - 0.174, y, 1.264), 0.991, 0, 0.93)
  }
  for (const z of [0.64, 1.65]) {
    for (const h of [0.19, 0.64, 0.93])
      k.detail.beam(f.at(5.42, y + h, z), f.at(6.57, y + h, z), 0.036, 0x218461)
    for (let u = 5.42; u < 6.631; u += 0.224)
      k.detail.beam(f.at(u, y + 0.097, z), f.at(u, y + 0.936, z), 0.026, steel)
  }
}

const sides: Banner[] = [
  ['석산프라자', '#343940'],
  ['더 클랑 음악', '#775069'],
  ['던킨', '#f6ede4', '#bb344e'],
  ['담 꾹', '#5a4137'],
]
export function streetFacade(
  k: Kit,
  f: Wall,
  top: number,
  profile: Shop,
  levels: number,
  signs: Banner[],
  corner: boolean,
  repeatSign = true,
) {
  const { w, mid } = f,
    y = k.base(f)
  const shop = 4.51,
    step = (top - shop - y) / (levels - 1)
  const spec = profile === geumoShops.seoksan
  const frame = spec ? 0x696968 : 0xcbd0ce
  const width = w / signs.length
  for (let i = 0; i < signs.length; i++) {
    const l = i * width + 0.175,
      r = l + width - 0.35,
      n = Math.max(3, Math.round(width / 1.56))
    k.bay(
      f,
      l,
      r,
      y + 0.116,
      y + shop - 1.17,
      0.134,
      signs[i][3] ?? 1 + ((i + Math.round(w + 3 * f.angle + 37)) % 6),
      n,
    )
    for (let j = 0; j <= n; j++)
      k.bar(f, l + ((r - l) * j) / n, y + 1.679, 0.161, 0.084, 3.314, 0.114, frame)
    k.bar(f, (l + r) * 0.5, y + 2.62, 0.156, width, 0.074, 0.116, frame)
    k.bar(f, (l + r) * 0.5, y + 0.036, 0.287, width, 0.156, 0.672, 0xbbbbb6)
    board(k, f, signs[i], l - 0.101, r + 0.105, y + shop - 1.085, 0.967)
    if (!corner && (i % 2 === 0 || width > 9.2))
      canopy(k, f, l - 0.08, r + 0.08, y + shop - 1.124, i === 0 ? 0x344c62 : 0xaa3630)
    if (width > 4.32) {
      k.lights.box(
        ...f.at((l + r) / 2, y + shop - 1.287, 0.241),
        width * 0.72,
        0.06,
        0.146,
        0xffffde,
        f.angle,
      )
      k.entranceGlow(f, (l + r) / 2, Math.min(5.5, width * 0.713))
    }
  }
  const columns = Math.max(2, Math.round(w / 4.088))
  const pitch = w / columns
  for (let j = 1; j < levels; j++) {
    const h = y + shop + (j - 1) * step
    const cap = h + step
    for (let c = 0; c < columns; c++) {
      const l = c * pitch + 0.215,
        r = (c + 1) * pitch - 0.215
      k.windows(
        f,
        l,
        r,
        h + 0.21,
        cap - 1.086,
        Math.round(pitch / 1.57),
        0.111,
        frame,
        spec ? 0x3e5262 : 0x44687b,
      )
      patch(k.detail, f, l, r, h + 0.86, h + 0.944, 0.161, frame)
    }
    patch(k.solid, f, 0.022, w - 0.022, cap - 1.021, cap - 0.033, 0.064, spec ? 0xb3aea4 : profile.base)
    k.bar(f, mid, cap + 0.036, 0.121, w, 0.121, 0.338, frame)
    const name = profile.upper[j - 1]
    if (!name) continue
    const size = corner ? w - 0.41 : Math.min(11.6, w - 0.825)
    const x = corner ? mid : j % 2 === 0 ? w - size * 0.5 - 0.485 : 0.485 + size * 0.5
    board(k, f, name, x - size / 2, x + size / 2, cap - 1.177, 1.131)
    if (!corner && w > 20 && repeatSign) {
      const a = j % 2 === 0 ? 0.412 : w - 7.762
      board(k, f, profile.upper[j % profile.upper.length], a, a + 7.05, cap - 1.047, 0.926)
    }
  }
  if (corner && spec) {
    const y0 = top - 2.7 * step
    for (const [j, c] of ['#333b52', '#e4bf52', '#4a4650', '#fdf7ea', '#2c3048'].entries()) {
      const alt = j % 2 === 0 ? '#f3f1db' : '#252b3e'
      board(
        k,
        f,
        [j === 0 ? '석산프라자' : profile.upper[4 - j][0], c, alt],
        0.42,
        w - 0.42,
        y0 + (4 - j) * 1.18,
        1.139,
        0.402,
      )
    }
  }
  k.bar(f, mid, top + 0.32, 0.059, w + 0.113, 0.147, 0.307, ink)
}

export function geumoFront(k: Kit, b: Building) {
  const key = b.finish!.style,
    profile = geumoShops[key]
  const { angle, walls, at, w, d, top } = k.mass(b, profile.base)
  for (const f of walls) {
    const towards = Math.cos(f.angle - angle),
      along = Math.sin(f.angle - angle)
    if (towards > 0.961) {
      if (key === 'gmart') fruitMarket(k, f, k.base(f), top)
      else streetFacade(k, f, top, profile, b.levels, profile.ground, false)
      continue
    }
    if ((key === 'seoksan' && along > 0.45) || (key === 'wise' && along < -0.39)) {
      const end = towards > 0.39,
        wide = f.w > 15
      const boards = key === 'wise' ? profile.ground : sides
      streetFacade(k, f, top, profile, b.levels, wide ? boards : [boards[end ? 0 : 1]], !wide)
      continue
    }
    const y = k.base(f),
      pid = towards < -0.82
    if (f.w < 3.18) continue
    if (pid && f.w > 7) {
      k.shutter(f, f.mid, y, 3.8, 3.106)
      k.bar(f, f.mid, y + 3.329, 0.47, 4.421, 0.274, 1.112, steel)
    }
    for (let j = 1; j < b.levels; j++) {
      const h = y + ((top - y) * j) / b.levels
      patch(k.detail, f, 0, f.w, h - 0.044, h + 0.046, 0.062, 0x54565a)
      for (let x = 1.65; x < f.w - 1; x += pid ? 4.36 : 8.225)
        k.windows(f, x - 0.985, x + 0.985, h + 0.926, h + 2.564, 2)
    }
    if (f.w > 6) {
      k.bar(f, 0.73, top - 1.894, 0.147, 0.223, 4.358, 0.284, 0x939592)
      k.bar(f, 0.73, (top + y - 4.018) / 2, 0.137, 0.113, top - y - 3.856, 0.133, steel)
    }
  }
  // Keep the stairhead over the occupied part of the L, clear of the chamfers.
  const x = key === 'seoksan' ? 8.37 : w * 0.358,
    z = key === 'seoksan' ? 9.2 : d * 0.267
  if (key !== 'gmart') {
    k.solid.box(...at(x, top + 1.268, z), 5.71, 2.57, 4.125, 0x93938e, angle)
    k.solid.box(...at(x, top + 2.627, z), 5.912, 0.167, 4.271, 0xf2f2ea, angle)
  }
  for (let j = 0; j < 4; j++) {
    const u = x - 2 + j * 1.456,
      v = z + 3.516
    k.detail.box(...at(u, top + 0.459, v), 1.126, 0.818, 0.794, pearl, angle)
    k.detail.cylinder(...at(u, top + 0.885, v), 0.312, 0.057, ink, 8)
  }
}
