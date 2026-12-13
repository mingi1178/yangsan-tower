import type { Building } from '../model'
import type { Dwellings } from './dwellingGlass'
import { patch, type Kit, type Wall, type Labelling } from './buildingKit'

const white = 0xf6f3ea
const murals = new WeakMap<Kit, Labelling>()

// The lettering and rising stroke on the end walls are part of the paint,
// so the mural is shared across blocks even when the floor counts differ.
function viva(k: Kit) {
  const saved = murals.get(k)
  if (saved) return saved
  const panel = k.paint().panel(152, 414, (c) => {
    c.fillStyle = '#e9e4da'
    c.fillRect(0, 0, 152, 414)
    for (let y = 0; y < 414; y += 18)
      for (let x = 0; x < 152; x += 19) {
        c.fillStyle = ['#e1ddd3', '#e9e4da', '#eeebe2', '#e8e4df'][
          (x * 3 + y * y + Math.floor(y / 36)) % 4
        ]
        c.fillRect(x, y, 19, 18)
      }
    c.strokeStyle = '#a2c3cc'
    c.lineWidth = 15
    c.beginPath()
    c.moveTo(-8, 209)
    c.lineTo(39, 290)
    c.lineTo(162, 123)
    c.stroke()
    c.font = '700 32px system-ui'
    c.fillStyle = '#9cbcc1'
    c.fillText('F A M I L Y', 77, 331, 141)
    c.fillStyle = '#bc8174'
    c.fillText('V i v a', 49, 174, 104)
  })
  murals.set(k, panel)
  return panel
}

export function vivaEntry(k: Kit, f: Wall, y: number, w: number, num: string) {
  const cap = 0xb0917e,
    stone = 0xd9c9b6
  const u = f.mid,
    r = w * 0.55
  const top = y + 4.76
  const v = 2.45
  // The gabled porch has a separate bay to the right of the sliding doors.
  k.bar(f, u, y + 1.392, 2.198, 0.379, 2.83, 0.505, 0xa37762)
  const post = u + r - 0.32
  for (const x of [u, post, u - r + 0.32]) {
    for (const h of [0.48, 1.92])
      k.bar(f, x, y + h, 2.213, x === u ? 0.403 : 0.498, 0.127, 0.516, 0x454448)
    k.obstacles.add('column', f.at(x, y, x === u ? 1.93 : 0.18), f.at(x, y, v), 0.472, -0.08, 2.79)
  }
  const a = f.at(u + 0.16, y + 0.948, 2.248),
    b = f.at(post - 0.18, y + 0.674, 2.248)
  k.solid.quad(f.at(u + 0.16, y, 2.248), a, b, f.at(post - 0.18, y, 2.248), 0xbcb4aa, 0.77, 1.12)
  k.solid.beam(a, b, 0.121, 0x777974, 0.088)
  for (const z of [0.48, 2.248])
    k.detail.beam(f.at(u + 0.16, y + 1.151, z), f.at(post - 0.18, y + 0.88, z), 0.05, 0x656160)
  k.obstacles.add('porch', f.at(u, y, 2.248), f.at(post, y, 2.248), 0.22, -0.08, 1.173)
  k.bar(f, u - w * 0.24, y + 1.154, 0.39, w * 0.351, 0.079, 0.036, 0xc7c7c4)
  patch(
    k.name('Viva', '', '#f5f4e9', 94, 37),
    f,
    u - w * 0.397,
    u - w * 0.249,
    y + 1.37,
    y + 1.615,
    0.41,
  )
  for (const s of [-1, 1]) {
    k.bar(f, u + s * (r - 0.32), y + 1.55, 1.331, 0.48, 3.11, 2.156, cap)
    k.bar(f, u + s * (r - 0.32), y + 2.902, 2.225, 0.491, 0.354, 0.509, stone)
    const col = u + s * 0.914
    patch(
      k.name(s < 0 ? '1' : '2', '', '#976938', 40, 35),
      f,
      col - 0.163,
      col + 0.163,
      y + 3.438,
      y + 3.696,
      2.493,
    )
    k.solid.tri(f.at(u, top, v), f.at(u + s * r, y + 3.137, v), f.at(u, y + 3.137, v), stone)
    k.solid.quad(
      f.at(u, top, 0.24),
      f.at(u, top, v),
      f.at(u + s * r, y + 3.137, v),
      f.at(u + s * r, y + 3.137, 0.24),
      cap,
    )
    k.solid.beam(f.at(u, top, v), f.at(u + s * r, y + 3.137, v), 0.264, cap, 0.335)
  }
  for (const s of [-1, 1]) {
    const x = u + s * (r - 0.32)
    for (let i = 1; i < 6; i++)
      patch(k.detail, f, x - 0.24, x + 0.24, y + 0.51 * i, y + 0.51 * i + 0.014, 2.42, 0x736561)
    const b = u + s * (r + 0.27)
    k.bar(f, b, y + 1.87, 0.15, 0.653, 0.849, 0.118, 0x746052)
    patch(k.detail, f, b - 0.28, b + 0.28, y + 1.503, y + 2.228, 0.216, 0xe2d7c9)
    for (let j = 0; j < 7; j++)
      patch(
        k.detail,
        f,
        b - 0.217,
        b + 0.191,
        y + 1.563 + j * 0.07,
        y + 1.588 + j * 0.07,
        0.22,
        0x62666a,
      )
    patch(k.detail, f, b - 0.234, b + 0.23, y + 2.082, y + 2.177, 0.22, s < 0 ? 0x4d726b : 0x416498)
  }
  for (const a of [-1, 0, 1]) {
    const x = u + a * 0.783
    patch(
      k.detail,
      f,
      x - 0.009,
      x + 0.009,
      y + 3.144,
      y + 4.544 - Math.abs(a) * 0.446,
      2.458,
      0xae9b84,
    )
  }
  k.bar(f, u, top - 0.178, 2.57, 0.53, 0.61, 0.249, stone)
  patch(k.name(num, '', '#8a602c', 91, 38), f, u - 0.57, u + 0.57, y + 3.382, y + 3.784, 2.48)
  k.obstacles.add('canopy', f.at(u - r, y, 1.303), f.at(u + r, y, 1.303), 2.36, 3.2, 4.81)
}

export function sinjuWall(
  k: Kit,
  g: Dwellings,
  b: Building,
  f: Wall,
  theme: string,
  num: string,
  lo: number,
  rnd: () => number,
) {
  const { w, mid: u } = f
  const h = b.h,
    floor = (h - lo) / b.levels
  const number = (y: number, color = '#444849', offset = 0.26) => {
    const r = Math.min(1.75, w * 0.19)
    patch(k.name(num, '', color, 96, 48), f, u - r, u + r, y - 0.72, y + 0.72, offset)
  }
  if (theme === 'terrace') {
    const base = lo + floor * 1.45,
      end = h - 2.7 * floor
    patch(k.solid, f, 0, w, base, end, 0.08, 0xbf653c)
    for (let i = 2; i < b.levels - 2; i++) {
      const y = lo + i * floor
      const tone = i % 3 === 1 ? white : 0xe9a561
      patch(k.detail, f, 0, w, y - 0.13, y + 0.22, 0.124, tone)
      patch(k.detail, f, 0, w, y + 0.235, y + 0.328, 0.11, 0x9d4c2c)
    }
    const d = w * 0.254
    k.bar(f, u, (base + end) / 2, 0.109, 2 * d, end - base, 0.137, 0xa55132)
    patch(k.detail, f, u - d, u + d, end, h - 0.18, 0.21, 0xdacfc4)
    const r = Math.min(w * 0.34, 3.75)
    patch(
      k.name('e편한세상', '#a45032', '#fdf2d7', 163, 52),
      f,
      u - r,
      u + r,
      h - 5.63,
      h - 3.42,
      0.278,
    )
    number(lo + floor * 4.53, '#fff9e6')
    return true
  }
  if (theme === 'viva') {
    const base = lo + 3.33 * floor
    patch(viva(k), f, 0, w, base, h - 5.57, 0.13)
    for (const s of [-1, 1]) {
      const x = u + s * (u - w * 0.104)
      for (let i = 0; i < 3; i++)
        k.bar(f, x, h - i * 2.49 - 0.76, 0.201, w * 0.197, 0.471, 0.689, 0x827775)
      k.solid.tri(
        f.at(u, h + 1.42, 0.19),
        f.at(u + s * w * 0.319, h + 0.08, 0.19),
        f.at(u, h - 0.22, 0.19),
        white,
      )
      k.solid.beam(
        f.at(u, h + 1.42, 0.19),
        f.at(u + s * w * 0.319, h + 0.08, 0.19),
        0.162,
        0xc6c0b3,
        0.51,
      )
    }
    patch(
      k.name('Viva FAMILY', '', '#347589', 171, 43),
      f,
      u - w * 0.313,
      u + w * 0.313,
      h - 3.72,
      h - 2.016,
      0.247,
    )
    number(h - 5.28, '#9f7348')
    return true
  }
  if (theme === 'noble') {
    patch(k.solid, f, w * 0.146, w * 0.854, lo + floor * 2.25, h - 0.18, 0.122, 0xc8b6a9)
    patch(k.solid, f, w * 0.016, w * 0.984, h - 5.44, h + 0.031, 0.173, 0x484b58)
    k.bar(f, u, h + 0.24, -0.565, w + 0.367, 0.471, 2.78, 0x505456)
    patch(
      k.name('NOBLELAND', '', '#f3eddd', 190, 41),
      f,
      u - w * 0.39,
      u + w * 0.39,
      h - 3.114,
      h - 1.58,
      0.199,
    )
    number(h - 8.374)
    return true
  }
  if (theme === 'vista') {
    const front = 0x364c69,
      edge = 0x5b646e
    patch(k.solid, f, 0, w, lo + 0.037, h, 0.094, front)
    for (const s of [-1, 1]) {
      const x = u + s * w * 0.247
      g.stack(f, x - 0.88, x + 0.88, 0.143, lo, h, b.levels, front, 'service', rnd)
      k.bar(f, u + s * (u - 0.351), (h + lo) * 0.5, 0.16, 0.592, h - lo, 0.531, edge)
    }
    k.bar(f, u, h + 0.43, -0.139, w + 1.848, 0.718, 2.739, edge)
    k.bar(f, u, h - 1.28, 0.21, w + 0.606, 0.197, 0.568, 0x92a1ad)
    patch(k.name('VISTA', '', '#f3eee0', 109, 36), f, u - 2.17, u + 2.17, h - 6.815, h - 5.22, 0.302)
    number(h - 8.98, '#f8f0dd', 0.39)
    return true
  }
  if (theme === 'ubora') {
    patch(k.solid, f, w * 0.128, w * 0.81, lo + 2.3 * floor, h - 6.426, 0.1, 0xcfbfbd)
    for (const s of [-1, 0, 1])
      k.bar(f, u + w * s * 0.205, h - 2.094, 0.155, 0.387, 4.69, 0.384, 0x84594d)
    k.bar(f, u, h + 0.28, -0.537, w + 0.71, 0.29, 2.718, 0xa85c4c)
    patch(
      k.name('U B O R A', '', '#84363c', 145, 42),
      f,
      u - 2.64,
      u + 2.64,
      h - 7.924,
      h - 6.395,
      0.223,
    )
    number(h - 9.538)
    return true
  }
  if (theme === 'baek') {
    const r = w * 0.199
    patch(k.solid, f, u - r, u + r, lo + 2 * floor, h - 0.22, 0.094, 0xe1d4c6)
    for (const s of [-1, 1])
      k.bar(f, u + s * (u - 0.245), (h + lo) * 0.5, 0.138, 0.471, h - lo, 0.372, white)
    patch(
      k.name('효성백년가약', '', '#756458', 153, 42),
      f,
      u - w * 0.329,
      u + w * 0.329,
      h - 4.28,
      h - 2.73,
      0.16,
    )
    number(h - 5.93)
    return true
  }
  return false
}
