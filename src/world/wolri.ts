import type { Building } from '../model'
import { local } from './batch'
import { patch, wallAt, type Kit, type Wall } from './buildingKit'

const cream = 0xf7f4ec,
  peach = 0xd79776
const frame = 0xb1a899

/** Recessed, vertically ribbed end panels facing the approach from Gyeseok-ro
 * and Seokgeumsan-ro. The small low-rise at Wolri has a separate paint scheme. */
export function wolriEnd(k: Kit, b: Building, f: Wall, theme: string, num: string, lo: number) {
  if (theme !== 'sinwoo' && theme !== 'kukdong' && theme !== 'mirage') return false
  const { w, mid } = f,
    h = b.h,
    unit = (h - lo) / b.levels
  const stencil = (text: string, x: number, y: number, span: number, colour: string, ratio = 0.45) => {
    patch(
      k.name(text, '', colour, 143, 60),
      f,
      x - span * 0.5,
      x + span * 0.5,
      y - span * ratio * 0.5,
      y + span * ratio * 0.5,
      0.232,
    )
  }
  if (theme === 'sinwoo') {
    const plinth = lo + unit * 2
    patch(k.solid, f, 0, w, plinth, h, 0.107, 0xf4f1ec)
    patch(k.detail, f, 0, w, plinth, plinth + unit * 1.04, 0.146, 0xe5dfda)
    patch(k.solid, f, w * 0.699, w, h - unit * 1.52, h, 0.134, 0xf4c391)
    patch(k.solid, f, w * 0.699, w, plinth, h - unit * 1.52, 0.135, 0xd4cfae)
    k.bar(f, mid, h + 0.033, -0.061, w + 0.174, 0.637, 0.607, peach)
    for (let i = 0; i < 6; i++) {
      const y = h - i * unit
      patch(k.detail, f, 0, w, y - 0.019, y + 0.016, 0.149, frame)
    }
    for (let i = 0; i < Math.ceil(w / 1.09); i++) {
      const x = i * 1.09
      patch(k.detail, f, x, x + 0.025, lo, plinth, 0.119, 0x726059)
    }
    const x = w * 0.363,
      ink = '#373e48'
    stencil('SHINWOO', x, h - unit * 0.687, w * 0.524, ink, 0.21)
    stencil('SEOKSAN', x, h - unit * 1.134, w * 0.524, ink, 0.21)
    stencil(num, x, h - unit * 2.182, w * 0.279, ink, 0.397)
    k.bar(f, mid, plinth + 0.032, 0.131, w + 0.018, 0.103, 0.28, 0x6a5a4b)
    for (let j = 0; j < 9; j++) {
      const y = lo + 0.59 * j
      patch(k.detail, f, 0, w, y - 0.018, y + 0.021, 0.146, 0xc2a992)
    }
    if (num === '102' && Math.cos(f.angle) > 0.93) {
      const w0 = 3.257
      const y = k.base(f, w - w0 * 0.5)
      const shed = 0x8f8c80
      k.bar(f, w - 0.344, y + 1.154, 1.17, 1.173, 2.754, 2.405, shed)
      k.bar(f, w - 1.652, y + 1.096, 1.158, 3.61, 2.616, 2.316, 0xb2b1a6)
      k.bar(f, w - 1.421, y + 2.57, 1.495, 4.46, 0.402, 3.107, 0x584f47)
      for (let j = 0; j < 2; j++) {
        const x = w - 2.632 + 1.423 * j
        k.bar(f, x, y + 0.901, 2.362, 1.402, 2.007, 0.077, 0x9ea8a7)
        k.windows(f, x - 0.617, x + 0.617, y + 1.191, y + 1.876, 2, 2.44, 0x6a8380)
      }
      k.obstacles.add('shed', f.at(w - 3.43, y, 1.19), f.at(w + 0.31, y, 1.19), 2.48, -0.412, 2.76)
      const a = w - 3.924,
        b = 0.472,
        v = 2.588
      const point = (u: number, h: number) => {
        const p = f.at(u, 0, v)
        p[1] = k.height(p[0], p[2]) + h
        return p
      }
      const n = Math.ceil((a - b) / 0.166)
      for (let i = 0; i <= n; i++) {
        const x = b + ((a - b) * i) / n
        k.detail.beam(point(x, -0.052), point(x, i % 6 ? 0.816 : 0.978), i % 6 ? 0.029 : 0.057, cream)
      }
      for (const h of [0.21, 0.717]) k.detail.beam(point(a, h), point(b, h), 0.044, cream)
      k.obstacles.add('fence', point(a, 0), point(b, 0), 0.092, -0.08, 0.924)
    }
    // Four petals in negative space on the orange band.
    for (let j = 0; j < 4; j++) {
      const t = j * Math.PI * 0.5
      const point = (a: number, r: number) =>
        f.at(w * 0.847 + Math.sin(t + a) * r, h - unit * 1.68 + Math.cos(t + a) * r, 0.172)
      k.detail.quad(point(0, 0.18), point(-0.368, 0.98), point(0, 1.719), point(0.368, 0.98), cream)
    }
    return true
  }
  const mirage = theme === 'mirage'
  const base = lo + unit * (mirage ? 4.2 : 5.46)
  const tone = mirage ? 0xd3acb2 : 0xdcc6b2
  patch(k.solid, f, 0.03, w - 0.03, lo, base, 0.094, tone)
  patch(k.solid, f, 0.03, w - 0.03, base, h - 0.119, 0.113, mirage ? 0xeee8e8 : 0xf2eee3)
  if (mirage) {
    const r = w * 0.343
    patch(k.detail, f, mid - r, mid + r, h - 7.71, h - 1.02, 0.14, 0xb49868)
    stencil('일동', mid, h - 3.048, w * 0.513, '#fff5da', 0.422)
    stencil('MIRAGE', mid, h - 5.673, w * 0.486, '#fff5da', 0.28)
    for (let i = 0; i < 5; i++) {
      const y = base + i * unit * 0.801,
        x = mid + Math.sin(i * 1.138) * w * 0.184
      patch(k.detail, f, x - 0.086, x + 0.086, y, y + unit, 0.15, 0xc1848d)
      if (i > 0)
        k.detail.quad(
          f.at(x, y, 0.164),
          f.at(x + 0.965, y + 1.364, 0.164),
          f.at(x + 1.796, y + 1.528, 0.164),
          f.at(x + 0.88, y + 0.311, 0.164),
          i % 2 ? 0xc7bd7e : 0xe2b98e,
        )
    }
    stencil(num, mid, base - 3.567, w * 0.427, '#f9f3ea')
    for (const s of [-1, 1])
      k.bar(f, mid + s * (mid - 0.257), (h + lo) * 0.5, 0.137, 0.44, h - lo, 0.395, 0xf2eaef)
  } else {
    stencil('KUKDONG', mid, h - unit * 1.58, w * 0.724, '#4c6172', 0.244)
    stencil(num, mid, h - unit * 3.934, w * 0.373, '#516171')
    stencil(num, mid, base - 3.16, w * 0.379, '#596575')
    k.bar(f, mid, h + 0.188, -1.51, w + 0.329, 0.622, 3.427, 0xe5ddc9)
  }
  for (let i = 0; i < b.levels; i++) {
    const y = lo + i * unit
    patch(k.detail, f, 0.01, w - 0.01, y - 0.032, y + 0.038, 0.141, y < base ? 0xb99e97 : 0xe3dfd5)
  }
  const ribs = Math.floor(w / 0.23)
  for (let j = 1; j < ribs; j++) {
    const x = (j * w) / ribs
    patch(k.detail, f, x - 0.021, x + 0.021, lo, base, 0.129, mirage ? 0xc19ea7 : 0xc3b09e)
    patch(k.detail, f, x - 0.02, x + 0.02, base, h - 0.143, 0.13, mirage ? 0xe2dad9 : 0xe0dcd1)
  }
  return true
}

export function wolriFence(k: Kit) {
  // The white mesh fence in front of Sinwoo 101 follows the lane grade.
  const p = (v: number) => local(622, 0, 834, (7.9 * Math.PI) / 180, -9.2, v)
  const f = wallAt(p(31.1), p(7.22))
  const pt = (u: number, h: number) => {
    const v = f.at(u, 0)
    v[1] = k.height(v[0], v[2]) + h
    return v
  }
  for (let i = 0; i <= 10; i++) {
    const u = (i * f.w) / 10
    k.detail.beam(pt(u, -0.08), pt(u, 1.243), 0.067, cream)
    if (!i) continue
    const a = ((i - 1) * f.w) / 10
    k.obstacles.add('fence', pt(a, 0), pt(u, 0), 0.156, -0.11, 1.27)
    k.solid.beam(pt(a, 0.068), pt(u, 0.068), 0.254, 0x969794, 0.245)
    for (const h of [0.291, 0.823, 1.138]) k.detail.beam(pt(a, h), pt(u, h), 0.047, cream)
    for (let j = 1; j < 12; j++) {
      const v = a + ((u - a) * j) / 12
      k.detail.beam(pt(v, 0.211), pt(v, 1.121), 0.026, cream)
    }
  }
}

const dark = 0x373135,
  walnut = 0x75412f
// Wolri-gil 7 has a projecting timber entry between two plaster window bays.
// The shop front and lamp brackets face the south end of the lane.
export function wolriStore(k: Kit, b: Building) {
  const restaurant = b.finish!.style === 'gaeum'
  const { walls, angle, top } = k.mass(b, restaurant ? 0xe4d8c4 : 0xddd5c6)
  const f = walls.reduce((a, t) => (Math.cos(t.angle - angle) > Math.cos(a.angle - angle) ? t : a))
  const { w, mid: u } = f,
    y = k.base(f) + (restaurant ? 0.152 : 0)
  for (const a of walls) {
    const bottom = k.base(a)
    k.bar(a, a.mid, top + 0.017, 0, a.w + 0.185, 0.176, 0.24, restaurant ? dark : 0x9e563b)
    k.bar(a, a.mid, bottom + 0.109, 0.045, a.w, 0.49, 0.123, 0x8d897f)
    if (a === f) continue
    if (restaurant) {
      for (let i = 0; i < 3; i++) {
        const x = (a.w * (i + 0.5)) / 3
        k.windows(a, x - 0.756, x + 0.756, top - 2.407, top - 1.09, 2, 0.098, dark, 0x405364)
        if (i !== 1)
          k.windows(a, x - 0.917, x + 0.917, bottom + 0.976, bottom + 2.411, 2, 0.098, dark, 0x33404a)
      }
      k.bar(a, a.w - 0.352, (bottom + top) * 0.5, 0.126, 0.732, top - bottom, 0.375, 0x776758)
    } else if (a.w > 16) {
      for (let j = 0; j < 6; j++)
        k.windows(
          a,
          (j * a.w) / 6 + 0.54,
          ((j + 1) * a.w) / 6 - 0.54,
          top - 1.45,
          top - 0.547,
          3,
          0.11,
          frame,
        )
    }
  }
  if (!restaurant) {
    const step = w / 5
    k.bar(f, u, top - 0.34, 0.176, w + 0.136, 0.618, 0.446, 0x8d5144)
    for (let i = 0; i < 5; i++) {
      const x = (i + 0.5) * step,
        y = k.base(f, x)
      k.bar(f, x - step * 0.5 + 0.17, (top + y) * 0.5, 0.179, 0.326, top - y, 0.407, 0xd2c4a7)
      k.shutter(f, x, y + 0.034, step - 0.66, Math.min(3.185, top - y - 1))
      k.bar(f, x, top - 0.912, 0.368, step - 0.412, 0.353, 0.995, i % 2 ? 0xa3745e : 0xc7b180)
    }
    return
  }
  const center = y + 3.79
  k.bar(f, u, center, 0.153, 4.557, 7.106, 0.441, walnut)
  for (let i = 0; i < 38; i++) {
    const x = u - 2.189 + i * 0.118
    patch(k.detail, f, x, x + 0.021, y + 0.225, y + 7.263, 0.381, 0x573528)
  }
  for (const s of [-1, 1]) {
    const x = u + s * 4.147
    for (let i = 0; i < 2; i++) {
      const low = y + (i ? 4.676 : 1.207),
        h = i ? 1.765 : 1.564
      k.windows(f, x - 1.067, x + 1.067, low, low + h, 2, 0.128, dark, 0x355069)
      if (!i) k.bay(f, x - 0.988, x + 0.988, low + 0.066, low + h - 0.073, 0.149, 3, 2)
      k.bar(f, x, low + h * 0.64, 0.174, 2.171, 0.081, 0.125, dark)
      k.bar(f, x, low - 0.065, 0.119, 2.31, 0.142, 0.383, 0x655a4e)
    }
    for (const j of [-1, 1]) {
      const a = x + j * 1.199
      k.bar(f, a, y + 3.248, 0.227, 0.166, 0.18, 0.531, dark)
      k.bar(f, a, y + 3.162, 0.487, 0.263, 0.169, 0.27, dark)
      k.pool(
        (u, v) => f.at(a + u * (1 - v * 0.288), y + 2.67 + v, 0.077),
        0.856,
        1.592,
        0xffd194,
        0.174,
      )
      k.lights.box(...f.at(a, y + 3.063, 0.487), 0.172, 0.049, 0.185, 0xffe7b9, f.angle)
    }
    const l = u + s * 0.57
    k.bar(f, l, y + 1.69, 0.426, 1.104, 2.561, 0.147, 0xba722e)
    k.bar(f, l, y + 2.075, 0.509, 0.589, 0.735, 0.075, dark)
    k.bay(f, l - 0.244, l + 0.244, y + 1.785, y + 2.388, 0.557, 'lobby', 1)
    k.bar(f, u + 0.126 * s, y + 1.612, 0.628, 0.039, 0.63, 0.062, cream)
    k.bar(f, u + s * 1.571, y + 1.382, 0.437, 0.491, 1.341, 0.162, 0x372e29)
    for (let j = 0; j < 6; j++)
      k.bar(f, u + s * 1.571, y + 1.07 + 0.122 * j, 0.537, 0.322, 0.021, 0.02, 0xd0b48c)
  }
  for (let i = 0; i < 3; i++) {
    const rise = 0.161 * (i + 1)
    k.bar(
      f,
      u,
      y + rise / 2 - 0.223,
      0.028 + (2.066 - i * 0.381) / 2,
      4.194,
      rise + 0.446,
      2.066 - i * 0.381,
      walnut,
    )
    k.bar(f, u, y + rise, 2.087 - i * 0.38, 4.269, 0.048, 0.088, 0xa16743)
  }
  k.windows(f, u - 1.182, u + 1.182, y + 4.371, y + 5.026, 3, 0.422, dark, 0x46494b)
  k.solid.quad(
    f.at(u - 2.498, y + 3.962, 0.36),
    f.at(u + 2.498, y + 3.962, 0.36),
    f.at(u + 2.498, y + 3.331, 1.788),
    f.at(u - 2.498, y + 3.331, 1.788),
    0x493326,
  )
  k.bar(f, u, y + 3.28, 1.779, 5.019, 0.126, 0.077, 0x422e22)
  k.bar(f, u, y + 6.133, 0.484, 4.424, 1.231, 0.193, dark)
  patch(
    k.name('가 음 당', '', '#fff4df', 171, 62),
    f,
    u - 1.457,
    u + 1.457,
    y + 5.646,
    y + 6.618,
    0.602,
  )
  k.lights.box(...f.at(u, y + 3.119, 0.792), 2.74, 0.055, 0.139, 0xffdfa9, f.angle)
  k.pool((du, v) => f.at(u + du, y + 2.235 + v, 0.535), 2.563, 2.155, 0xffb962, 0.169)
  k.pool((du, v) => f.at(u + du, y + 0.497, 0.84 + v), 2.087, 0.579, 0xffd298, 0.187)
  k.entranceGlow(f, u, 3.21)
  k.obstacles.add('canopy', f.at(u - 2.461, y, 0.892), f.at(u + 2.461, y, 0.892), 1.88, 3.118, 3.984)
  k.obstacles.add('steps', f.at(u - 2.1, y, 0.939), f.at(u + 2.1, y, 0.939), 1.91, -0.219, 0.477)
}
