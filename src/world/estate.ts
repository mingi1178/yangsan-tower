import * as T from 'three'
import plans from '../../data/overrides/modern-plans.json'
import type { Building, Point } from '../model'
import { local, random } from './batch'
import { patch, wallAt, type Kit, type Wall } from './buildingKit'
import { doorPair, shopfront } from './commerce'
import type { Dwellings } from './dwellingGlass'

const white = 0xf7f8f4,
  stainless = 0xb4bdc1,
  dark = 0x4e585c

// The two southern estates share the same street axis. The lift enclosures,
// balcony stacks and high-level portals follow the local wing, including
// secondary axes on the split towers.
type Plan = { outline: (number | string)[][]; cores: number[][] }
type At = (u: number, y: number, v: number) => Point

function machinery(k: Kit, b: Building, plan: Plan, at: At) {
  const h = b.h
  for (const [x, z, angle, w, d, rise] of plan.cores) {
    const a = b.home!.axis + (angle * Math.PI) / 180
    const [e, , s] = at(x, h, z)
    const pos = (u: number, y: number, v: number) => local(e, h + y, s, a, u, v)
    const box = (
      u: number,
      y: number,
      v: number,
      width: number,
      height: number,
      depth: number,
      c: number,
    ) => k.solid.box(...pos(u, y, v), width, height, depth, c, a)
    box(0, rise / 2, 0, w, rise, d, white)
    box(0, rise + 0.086, 0, w + 0.21, 0.185, d + 0.19, 0xe3e8e5)
    for (const side of [-1, 1]) {
      box(0, rise - 0.51, side * (d / 2 + 0.025), w * 0.531, 0.61, 0.084, dark)
      box(side * (w / 2 - 0.051), rise + 0.235, 0, 0.131, 0.27, d, white)
      box(0, rise + 0.23, side * (d / 2 - 0.05), w, 0.27, 0.128, white)
    }
    if (rise > 2) {
      box(0, rise + 0.202, 0.22, w * 0.474, 0.481, d * 0.319, 0xadb8b6)
      for (const s of [-1, 1]) {
        box(w * s * 0.121, rise + 0.44, 0.22, w * 0.188, 0.054, d * 0.233, 0x647478)
        k.detail.cylinder(...pos(w * s * 0.121, rise + 0.462, 0.22), 0.362, 0.053, 0x4a5d62, 8)
      }
      k.detail.cylinder(...pos(w * 0.41, rise + 0.18, -d * 0.37), 0.048, 2.67, stainless, 6)
      k.obstacles.add('roof', pos(-w / 2, 0, 0), pos(w / 2, 0, 0), d, -0.141, rise + 0.55)
    }
  }
}

function threshold(k: Kit, f: Wall, number: string, eg: boolean) {
  const y = k.base(f),
    x = f.mid,
    w = Math.min(f.w + 0.43, 4.68)
  const c = eg ? 0x647586 : 0x6c6154
  k.bar(f, x, y + 0.017, 1.22, w + 0.31, 0.178, 2.5, 0xb9b8ae)
  k.bar(f, x, y - 0.067, 2.59, w + 0.53, 0.172, 0.461, 0x867e77)
  patch(k.detail, f, x - w / 2, x + w / 2, y, y + 3.06, 0.164, 0x252e34)
  const entry = Math.min(2.65, w - 0.55)
  doorPair(k, f, x, y + 0.106, 0.251, entry)
  k.bay(f, x - entry / 2 + 0.067, x + entry / 2 - 0.067, y + 0.191, y + 2.607, 0.284, 'lobby', 2)
  const side = x - entry * 0.5 - 0.19
  k.bar(f, side, y + 1.431, 0.236, 0.191, 0.372, 0.148, 0x808381)
  patch(k.detail, f, side - 0.082, side + 0.082, y + 1.401, y + 1.58, 0.334, 0x19303b)
  k.lights.box(...f.at(side, y + 1.326, 0.33), 0.109, 0.034, 0.025, 0x91deb3, f.angle)
  for (const s of [-1, 1])
    k.bar(f, x + s * entry * 0.25, y + 1.16, 0.298, entry * 0.48, 0.063, 0.015, 0xbec8c8)
  for (const s of [-1, 1]) {
    k.bar(f, x + s * (w * 0.5 - 0.12), y + 1.52, 0.874, 0.272, 3.08, 1.848, c)
    k.bar(f, x + s * (w * 0.5 - 0.12), y + 1.52, 1.817, 0.253, 3.08, 0.107, eg ? stainless : 0xcbaf89)
  }
  k.bar(f, x, y + 3.089, 1.144, w + 0.4, 0.532, 2.466, c)
  k.bar(f, x, y + 3.41, 1.144, w + 0.46, 0.121, 2.487, stainless)
  patch(
    k.name(number + '동', '', '#fcf8ec', 90, 35),
    f,
    x - 0.734,
    x + 0.734,
    y + 2.889,
    y + 3.294,
    2.407,
  )
  k.lights.box(...f.at(x, y + 2.804, 1.61), w * 0.674, 0.055, 0.187, 0xffecce, f.angle)
  k.entranceGlow(f, x, 3.3)
  k.obstacles.add('canopy', f.at(x - w / 2, y, 1.23), f.at(x + w / 2, y, 1.23), 2.45, 2.81, 3.476)
}

function gableEnd(
  k: Kit,
  g: Dwellings,
  b: Building,
  f: Wall,
  lo: number,
  eg: boolean,
  num: string,
  accent: number,
  rand: () => number,
) {
  const { w, mid, at } = f,
    h = b.h,
    n = b.levels,
    unit = (h - lo) / n
  if (eg) {
    const t = w * 0.18
    // The exposed service core has a slot of small windows between two
    // full-height blue fins. The elevator screen hides the plant above.
    k.bar(f, t, (h + lo) * 0.5, 0.182, t * 2, h - lo, 0.462, accent)
    k.bar(f, w - 0.593, (h + lo) * 0.5, 0.129, 1.216, h - lo, 0.37, 0xb5c3d2)
    k.bar(f, mid, h + 0.809, -0.51, w, 1.91, 1.29, white)
    g.stack(f, w * 0.07, w * 0.29, 0.444, lo + unit * 2, h - unit, n - 3, 0x7c9ec3, 'service', rand)
    for (let j = 2; j < n; j++) {
      const y = lo + (j + 0.278) * unit
      patch(k.detail, f, t * 0.97, t * 1.727, y, y + 0.46, 0.482, 0x6388af)
      if (j % 2 === 0) patch(k.detail, f, w * 0.39, w * 0.706, y + 0.35, y + 0.397, 0.071, 0xc2c6c5)
    }
    patch(k.name('EG', '#f5f6f2', '#415780', 82, 53), f, w * 0.412, w * 0.77, h - 8.65, h - 6.24, 0.128)
    patch(k.name(num, '', '#414e57', 88, 41), f, w * 0.426, w * 0.751, h - 10.56, h - 8.96, 0.133)
    return
  }
  const trim = 0xe6dfd5
  const d = w * 0.339
  // Recessed painted panels in the end wall. Each pale diagonal is
  // aligned to a storey line, independent of the sun direction.
  patch(k.detail, f, mid - d, mid + d, lo + unit * 2, h - 6.75, 0.051, 0xcfc9bf)
  for (let j = 2; j < n - 2; j++) {
    const y = lo + j * unit
    if (y + unit > h - 6.7) continue
    const color = j < Math.round(n * 0.57) ? accent : 0xb6ada5
    const l = mid - d + 0.26,
      r = mid + d - 0.26
    patch(k.detail, f, l, r, y + 0.22, y + unit - 0.24, 0.078, color)
    const p = l + (r - l) * 0.426
    k.detail.quad(
      at(l, y + 0.18, 0.106),
      at(l, y + unit - 0.17, 0.106),
      at(p, y + unit - 0.17, 0.106),
      at(p + unit * 0.69, y + 0.18, 0.106),
      trim,
    )
    k.bar(f, mid, y, 0.022, 2 * d, 0.33, 0.326, white)
  }
  for (const s of [-1, 1]) k.bar(f, mid + s * d, (lo + h) * 0.5, 0.044, 0.21, h - lo, 0.36, white)
  patch(
    k.name('UBORA', '', '#625b53', 146, 42),
    f,
    mid - 2.606,
    mid + 2.606,
    h - 5.02,
    h - 3.478,
    0.128,
  )
  patch(
    k.name(num, '#75675c', '#f7f5ec', 117, 54),
    f,
    mid - 1.844,
    mid + 1.844,
    lo + unit * 5.1,
    lo + unit * 5.83,
    0.19,
  )
}

function facade(
  k: Kit,
  g: Dwellings,
  b: Building,
  f: Wall,
  role: string,
  lo: number,
  rand: () => number,
  eg: boolean,
  accent: number,
) {
  const { w } = f,
    h = b.h
  const front = role === 'wide' || role === 'balcony' || role === 'corner'
  const full = front || role === 'back'
  const homes = Math.max(1, Math.round(w / (front ? 13.31 : 11.24)))
  const columns = front ? 4 : eg ? 3 : 4
  const span = w / homes
  const c = eg ? 0xf8f9ff : 0xf2eee7
  const grey = eg ? 0xb9c6d5 : 0xc3bcb0
  const base = eg ? 0x728190 : 0x8a8580
  const unit = (h - lo) / b.levels
  const randSeed = Number(b.id.slice(-4))
  for (let i = 0; i < homes; i++) {
    const l = span * i
    const cols = full && span > 9.31 ? columns : Math.max(2, Math.round(span / 3.3))
    const width = span / cols
    const mirror = i % 2 === 1
    for (let j = 0; j < cols; j++) {
      const pos = mirror ? cols - j - 1 : j
      const a = l + width * j + 0.057,
        r = l + width * (j + 1) - 0.057
      const service = !front && (pos === 1 || width < 2.51)
      const band = pos === (eg ? 0 : 1)
      const deep = front ? pos === 1 || pos === 2 : pos === 0
      const out = deep ? 0.31 : 0.12
      const marked = !eg && (front ? pos === 1 : j === 0) && span > 7.65
      const tint = band ? (eg ? (front ? 0xe7edf0 : 0xadc2d7) : grey) : service ? grey : c
      const type = front
        ? pos === 3
          ? 'room'
          : 'picture'
        : service
          ? 'service'
          : eg
            ? 'room'
            : 'kitchen'
      // Independent ground floor finish without stretching the upper floors.
      g.stack(f, a, r, out, lo, lo + 2 * unit, 2, base, type, rand)
      const n = marked ? 4 + ((randSeed + i) % 4) : 0
      if (marked) {
        g.stack(f, a, r, out, lo + unit * 2, h - unit * n, b.levels - 2 - n, tint, type, rand)
        g.stack(f, a, r, out, h - unit * n, h, n, accent, type, rand)
      } else g.stack(f, a, r, out, lo + 2 * unit, h, b.levels - 2, tint, type, rand)
      if (deep || band) {
        const col = band ? (eg ? accent : 0xe4dacf) : c
        const t = band ? 0.168 : 0.118
        for (const u of [a, r]) {
          k.bar(f, u, (h + lo) * 0.5, 0.187, t, h - lo, 0.55, col)
        }
      }
      if (marked) {
        const bottom = lo + unit * (2 + ((randSeed + i) % 5))
        const high = Math.min(h - unit, bottom + unit * (8 + ((i + randSeed) % 7)))
        const axis = role === 'side' || j === 0 ? accent : 0xb3a9a0
        for (const u of [a + 0.042, r - 0.042])
          k.bar(f, u, (high + bottom) * 0.5, 0.47, 0.254, high - bottom, 0.182, axis)
        for (const y of [high, bottom]) k.bar(f, (a + r) * 0.5, y, 0.47, width, 0.412, 0.182, axis)
        for (const u of [a + 0.062, r - 0.062])
          k.bar(f, u, h - (unit * n) / 2, 0.407, 0.192, unit * n, 0.219, accent)
        for (let j = 0; j <= n; j++)
          k.bar(f, (a + r) / 2, h - unit * j, 0.392, width, 0.257, 0.199, accent)
      }
    }
    if (front) {
      const top = h + 1.336 + (i % 2) * 0.53
      const gap = 0.331
      // White portal extends above the roof. The rear screen gives it depth
      // from above without filling the entire opening with a white slab.
      for (const u of [l + gap, l + span - gap])
        k.bar(f, u, h + 0.41, -0.56, 0.414, 2 * (top - h - 0.41), 1.89, c)
      k.bar(f, l + span * 0.5, top, -0.546, span - 0.109, 0.253, 1.905, c)
      k.bar(f, l + span * 0.5, h + 0.528, -1.283, span - 0.64, 1.42, 0.27, 0x8b969a)
      for (const u of [l + gap, l + span - gap]) k.bar(f, u, h - 3.219, 0.339, 0.284, 6.53, 0.27, c)
    } else if (w > 8.9) {
      for (let j = 0; j < 2; j++) {
        const x = l + span * (j ? 0.781 : 0.28)
        k.bar(f, x, h + 0.541, -1.6, 1.216, 1.15, 1.44, 0xd2d5d4)
        k.bar(f, x, h + 1.163, -1.6, 1.33, 0.134, 1.61, white)
      }
    }
  }
}

export function modernBlock(k: Kit, g: Dwellings, b: Building) {
  const {
    key,
    axis,
    origin: [x, z],
  } = b.home!
  const plan: Plan = plans[key as keyof typeof plans]
  const at: At = (u, y, v) => local(x, y, z, axis, u, v)
  const ring = plan.outline.map(([u, v]) => at(+u, 0, +v))
  const num = b.name.match(/(\d+)동$/)![1],
    eg = b.estate === 'eg'
  const h = b.h,
    rand = random(Number(b.id))
  const lo =
    ring.map((p) => k.height(p[0], p[2])).sort((a, b) => a - b)[Math.floor(ring.length / 2)] + 0.044
  const accent = eg
    ? [0x5e87c1, 0x5287c2, 0x5082c6][+num % 3]
    : [0xc37a59, 0xcd8850, 0x9caf53, 0x459488, 0x748f96, 0xbb9053, 0x59929e][(+num - 501 + 1) % 7]
  const points = ring.map(([x, , z]) => new T.Vector2(x, z))
  const roof = (j: number): Point => [ring[j][0], h, ring[j][2]]
  for (const [a, q, d] of T.ShapeUtils.triangulateShape(points, []))
    k.solid.tri(roof(a), roof(d), roof(q), eg ? 0xdfe4e4 : 0xd6d6ce)
  machinery(k, b, plan, at)
  for (const [i, p] of ring.entries()) {
    const f = wallAt(ring[(i + 1) % ring.length], p)
    const role = String(plan.outline[i][2] || '')
    const { w, mid } = f
    const col = eg ? 0xf8fafb : 0xeee8dc
    patch(k.solid, f, 0, w, b.base, h, 0, col, 0.68, 1.031)
    patch(k.detail, f, 0, w, b.base, lo + (2 * (h - lo)) / b.levels, 0.052, eg ? 0x748695 : 0x8e8276)
    k.bar(f, mid, h + 0.285, -0.031, w + 0.142, 0.681, 0.246, col)
    if (role === 'end') gableEnd(k, g, b, f, lo, eg, num, accent, rand)
    else if (role === 'stair') {
      const t = eg ? 0x859ab6 : 0x9a948c
      const floor = (h - lo) / b.levels
      k.bar(f, mid, (h + lo) * 0.5, 0.042, w - 0.078, h - lo, 0.163, t)
      g.stack(f, mid - 1.31, mid + 1.31, 0.177, lo + floor * 2, h, b.levels - 2, t, 'stairs', rand)
      threshold(k, f, num, eg)
    } else if (role && w > 3.31) facade(k, g, b, f, role, lo, rand, eg, accent)
    else if (!role && w > 1.39) {
      const floor = (h - lo) / b.levels
      const cover = eg ? (w < 2.9 ? accent : 0xe6edf1) : 0xd0c8bc
      patch(k.detail, f, 0.024, w - 0.024, lo + 2 * floor, h - 0.37, 0.079, cover)
      if (w > 3.88) {
        const t = eg ? (w > 5.86 ? 0x748eb6 : 0x98aec6) : 0xbdb2a8
        const x = w * (eg ? 0.312 : 0.5),
          r = Math.min(w * 0.214, 1.315)
        g.stack(f, x - r, x + r, 0.162, lo + 2 * floor, h, b.levels - 2, t, 'service', rand)
        for (const u of [x - r, x + r])
          k.bar(f, u, (h + lo) * 0.5, 0.092, 0.136, h - lo, 0.272, eg ? accent : white)
      }
    }
  }
}

// The four street strips are one storey. Keep the taller learning centre
// and the two rooflights off the same shopfront treatment.
export function southernFacilities(k: Kit, b: Building) {
  const style = b.finish!.style,
    shop = style === 'store',
    learning = style === 'learning'
  const sunken = style === 'sunken',
    play = style === 'daycare'
  const exterior = shop ? 0x80746c : learning ? 0xa66148 : play ? 0xe7c594 : 0xb6ada0
  const { at, w, d, walls, top, angle } = k.mass(b, exterior)
  const score = (f: Wall) => f.w * (0.14 + Math.cos(f.angle - angle + (shop ? 0 : Math.PI / 2)))
  const entry = walls.reduce((a, f) => (score(f) > score(a) ? f : a))
  const fill = play ? [0xefb254, 0x7ba1ad, 0xcd7050, 0xa2b86d] : [0xd1b483, 0xb08056]
  for (const [i, f] of walls.entries()) {
    const base = k.base(f),
      h = (top - base) / b.levels
    const face = f === entry,
      small = f.w < 4.14
    k.bar(f, f.mid, top - 0.05, 0.041, f.w + 0.28, 0.326, 0.402, shop ? dark : white)
    k.bar(f, f.mid, base + 0.196, 0.048, f.w, 0.552, 0.173, dark)
    if (small) continue
    if (shop && face) {
      shopfront(k, b, f, base, top, Math.round(w), true)
      k.bar(f, f.mid, top - 0.186, 0.34, f.w + 0.15, 0.114, 0.831, stainless)
      for (let j = 0.45; j < f.w - 0.2; j += 2.05)
        k.lights.box(...f.at(j, top - 0.264, 0.576), 1.07, 0.036, 0.129, 0xffedce, f.angle)
      continue
    }
    const n = Math.max(1, Math.round(f.w / (shop ? 5.9 : 3.8))),
      step = f.w / n
    const fin = learning && Math.sin(f.angle - angle + 1.01) > 0.49
    if (fin) {
      k.bar(f, f.mid, base + h * 1.48, 0.33, f.w + 0.13, h * 1.041, 0.996, 0xe0e1dc)
      for (let j = 0.16; j < f.w; j += 0.497)
        patch(k.detail, f, j, j + 0.027, base + h, top - 0.083, 0.86, stainless)
    }
    for (let floor = 0; floor < b.levels; floor++) {
      const y = base + h * floor,
        upper = fin && floor === 1
      for (let q = 0; q < n; q++) {
        const x = (q + 0.5) * step,
          door = face && q === Math.floor(n * 0.5) && !floor && !sunken
        const accent = fill[(i + q) % fill.length]
        if (door) {
          doorPair(k, f, x, y + 0.067, 0.193, 2.51)
          const cap = y + 2.915
          k.bar(f, x, cap, 0.763, 3.6, 0.33, 1.962, dark)
          const label = learning ? '학 습 관' : play ? '어린이집' : '경 로 당'
          patch(k.name(label, '', '#ffead1', 128, 32), f, x - 1, x + 1, cap - 0.15, cap + 0.15, 1.769)
          k.entranceGlow(f, x, 3.3)
        } else if (shop && (q + i) % 2) {
          k.shutter(f, x, base + 0.06, 2.45, 2.79)
        } else {
          const size = step * (sunken ? 0.413 : shop ? 0.26 : upper ? 0.197 : learning ? 0.229 : 0.353)
          const lo = shop ? 1.37 : sunken ? 0.41 : upper ? 1.04 : 0.846
          const hi = shop ? 2.71 : sunken ? h - 0.42 : learning ? h - 0.936 : h - 0.76
          const outset = upper ? 0.902 : 0.128
          k.windows(
            f,
            x - size,
            x + size,
            y + lo,
            y + hi,
            sunken ? 4 : shop ? 3 : 2,
            outset,
            learning ? dark : white,
            sunken ? 0x42626a : 0x385463,
          )
          k.bar(
            f,
            x,
            y + lo - 0.084,
            outset,
            2 * size + 0.175,
            0.137,
            0.336,
            upper ? stainless : shop ? dark : accent,
          )
          if (play) k.bar(f, x, y + hi + 0.128, 0.294, 2 * size + 0.275, 0.187, 0.788, accent)
        }
      }
    }
  }
  const roofBox = (u: number, y: number, v: number, x: number, dy: number, z: number, c: number) =>
    k.solid.box(...at(u, top + y, v), x, dy, z, c, angle)
  if (sunken) {
    const rows = d > 11 ? 4 : 2
    for (let i = 0; i < rows; i++) {
      const v = d / 2 + (i - (rows - 1) / 2) * 2.56
      roofBox(w / 2, 0.171, v, w * 0.684, 0.452, 1.81, stainless)
      for (let j = -4; j <= 4; j++)
        roofBox(w / 2 + j * w * 0.073, 0.405, v, w * 0.068, 0.08, 1.688, 0x637b86)
    }
  } else {
    if (learning) {
      roofBox(w * 0.324, 1.152, d * 0.36, 5.88, 2.341, 4.01, 0x9e6a51)
      roofBox(w * 0.324, 2.394, d * 0.36, 6.01, 0.133, 4.22, 0xebe9dd)
    }
    const count = shop ? Math.round(w / 6.45) : 3
    for (let i = 0; i < count; i++) {
      const x = shop ? ((i + 0.46) * w) / count : w * 0.5 + (i - 1) * 1.33
      roofBox(x, 0.373, d * 0.527, 0.912, 0.803, 0.886, 0xb2b5ac)
      k.detail.cylinder(...at(x, top + 0.782, d * 0.527), 0.329, 0.06, 0x445459, 12)
    }
  }
}
