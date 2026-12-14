import { hasRecess } from './villaSite'
import { pilotiStorey } from './pilotiStorey'
import type { Building } from '../model'
import { type Kit, type Wall, patch, wallAt } from './buildingKit'
import { awning, doorPair } from './commerce'

const stone = [0xeadcc7, 0xd0cbc2, 0xf0e6d1, 0xb7ac9f, 0xdac4ab, 0xe7e4dc, 0xe4d7c8]
const iron = 0x41464b,
  trim = 0xf2f3ed,
  seal = 0x645e5c

// The front field is an actual point in the approach road. A short bevel
// at the corner of a plot should not inherit the shop or the stair lobby.
export function frontage(walls: Wall[], [x, z]: number[]) {
  const score = (f: Wall) => {
    const [u, , v] = f.at(f.mid, 0)
    const dx = x - u,
      dz = z - v,
      d = Math.max(0.01, Math.hypot(dx, dz))
    const cos = Math.cos(f.angle),
      sin = Math.sin(f.angle)
    return (
      ((cos * dz - sin * dx) / d) * 13 -
      0.48 * d +
      Math.min(14, f.w) * 0.26 -
      Math.max(0, 7 - f.w) * 1.52
    )
  }
  return walls.reduce((p, q) => (score(p) >= score(q) ? p : q))
}

function rail(k: Kit, f: Wall, mid: number, w: number, y: number, out: number) {
  for (const y0 of [y, y + 0.77]) k.bar(f, mid, y0, out, w + 0.12, 0.057, 0.067, 0xa3afaf)
  const count = Math.ceil(w / 0.24)
  for (let j = 0; j <= count; j++) {
    const x = mid + w * (j / count - 0.5)
    patch(k.detail, f, x - 0.019, x + 0.019, y, y + 0.77, out + 0.016, 0xadb7b9)
  }
}

function bakery(k: Kit, f: Wall, y: number, top: number) {
  const { bar, detail, windows } = k
  const { w } = f,
    step = (top - y - 4.21) / 2
  patch(k.brick, f, 0, w, y, top, 0.023, 0xefe4d2)
  patch(detail, f, 0, w, y, y + 4.21, 0.052, 0x714f41)
  bar(f, f.mid, y + 3.855, 0.21, w, 0.74, 0.46, 0x78594b)
  const door = w * 0.648
  for (const [l, r] of [
    [0.42, 5.1],
    [5.47, door - 1.67],
    [door + 1.66, w - 0.72],
  ]) {
    k.bay(f, l, r, y + 0.1, y + 3.41, 0.124, 'bakery', Math.round((r - l) / 1.56))
    awning(k, f, (l + r) * 0.5, y + 3.45, r - l + 0.14, 0xfffcf4)
    bar(f, (l + r) * 0.5, y + 0.175, 0.16, r - l, 0.13, 0.19, seal)
  }
  doorPair(k, f, door, y + 0.12, 0.314, 2.64)
  patch(detail, f, door - 1.43, door + 1.43, y + 2.8, y + 3.51, 0.32, 0x303438)
  patch(
    k.name('JACQUES', '', '#fff7e5', 255, 50),
    f,
    door - 1.7,
    door + 1.7,
    y + 3.524,
    y + 4.204,
    0.456,
  )
  for (let i = 0; i < 2; i++) {
    const s = y + 4.25 + i * step
    for (const [j, x] of [1.83, 5.57, 10.22, 15.19, 19.75].entries()) {
      const r = j === 0 || j === 4 ? 0.94 : 1.39
      const hood = i === 0 && (j === 1 || j === 2)
      const low = s + (hood ? 1.27 : 0.88),
        h = s + step - 0.99
      windows(f, x - r, x + r, low, h, 2, 0.155, iron, 0x64838b)
      if (!hood && j > 0 && j < 4) rail(k, f, x, r * 2, low, 0.28)
    }
  }
  const a = y + 5.39
  for (const t of [a, a + step - 2.04]) bar(f, 7.87, t, 0.236, 7.63, 0.193, 0.47, 0x70635b)
  for (const t of [4.1, 11.64]) bar(f, t, a + step * 0.5 - 1.02, 0.236, 0.145, step - 2, 0.47, 0x70635b)
  for (const t of [0.1, w - 0.1]) bar(f, t, (top + y) * 0.5, 0.14, 0.18, top - y, 0.26, 0xc6b8a7)
  k.entranceGlow(f, door)
}

function restaurants(k: Kit, f: Wall, y: number, top: number, style: string) {
  const { w, mid } = f,
    { bar, windows, detail } = k
  const seom = style === 'bg-seom',
    sushi = style === 'bg-sushi',
    tang = style === 'bg-tang'
  const dark = sushi ? 0x293443 : 0x514a47
  const step = (top - y - 3.59) / 2
  if (seom) {
    patch(k.brick, f, 0, w, y + 3.61, top, 0.063, 0x9f7e72)
    for (const x of [w * 0.198, w * 0.8])
      patch(detail, f, x - 1.24, x + 1.24, y + 3.6, top, 0.096, 0xbab5ad)
    bar(f, mid, y + 3.51, 0.13, w + 0.042, 0.164, 0.28, iron)
    k.bay(f, 0.67, w - 0.67, y + 0.16, y + 2.83, 0.112, 'dining', 8)
    patch(detail, f, 0.68, w - 0.68, y + 0.11, y + 1.34, 0.135, 0x418d50, 0.52, 1.42)
    doorPair(k, f, mid, y + 0.07, 0.18, 1.84)
    for (let i = 1; i < 8; i++) {
      const u = 0.67 + ((w - 1.34) * i) / 8
      patch(detail, f, u - 0.028, u + 0.028, y + 0.13, y + 1.35, 0.151, iron)
    }
    bar(f, mid, y + 3.134, 0.191, w - 1.19, 0.735, 0.36, trim)
    patch(
      k.name('섬진강재첩국', '#f5efe6', '#2b5843', 360, 49),
      f,
      0.712,
      w - 0.712,
      y + 2.786,
      y + 3.48,
      0.38,
    )
    const blade = wallAt(f.at(w - 0.177, y, 0.122), f.at(w - 0.177, y, 0.87))
    bar(f, w - 0.177, y + 6.18, 0.495, 0.166, 3.99, 0.757, 0x295441)
    for (const [j, c] of [...'섬진강재첩국'].entries())
      patch(
        k.name(c, '', '#f8f2dd', 47, 45),
        blade,
        0.08,
        0.66,
        y + 7.373 - j * 0.623,
        y + 7.97 - j * 0.623,
        0.097,
      )
  } else if (sushi) {
    bar(f, mid, y + (top - y + 3.59) / 2, 0.122, 5.29, top - y - 3.59, 0.27, dark)
    doorPair(k, f, mid, y + 0.094, 0.137, 2.39)
    windows(f, 0.66, 3.72, y + 0.813, y + 2.71, 3, 0.19, trim)
    windows(f, w - 3.41, w - 0.72, y + 1.84, y + 2.52, 3, 0.12, trim)
    bar(f, mid, y + 3.19, 0.36, 5.29, 1.03, 0.73, 0x392f29)
    patch(
      k.name('해정   일식', '#302720', '#ffba45', 224, 45),
      f,
      mid - 2.55,
      mid + 2.55,
      y + 2.711,
      y + 3.66,
      0.738,
    )
    const plate = f.at(mid + 1.054, y + 4.123, 0.492)
    k.solid.box(...plate, 1.12, 0.76, 0.517, 0xd9d9d4, f.angle)
    for (let i = 0; i < 8; i++)
      patch(
        detail,
        f,
        mid + 0.638,
        mid + 1.22,
        y + 3.84 + i * 0.071,
        y + 3.878 + i * 0.071,
        0.756,
        iron,
      )
  } else {
    for (const x of [w * 0.234, w * 0.759]) {
      patch(detail, f, x - 1.645, x + 1.645, y + 3.985, top - 0.59, 0.048, 0x9eafb2)
      k.bay(f, x - 2.48, x + 2.48, y + 0.2, y + 2.804, 0.126, 'dining', 4)
      patch(detail, f, x - 2.464, x + 2.464, y + 0.18, y + 0.954, 0.158, 0xa85a32)
    }
    doorPair(k, f, mid, y + 0.079, 0.21, 2.093)
    bar(f, mid, y + 3.158, 0.279, w - 0.673, 0.834, 0.554, 0x544139)
    patch(
      k.name('본 가 어 탕     양산점', '#50352d', '#ffecd1', 358, 49),
      f,
      mid - 4,
      mid + 4,
      y + 2.777,
      y + 3.539,
      0.57,
    )
  }
  for (let j = 0; j < 2; j++) {
    const s = y + 3.64 + j * step
    const pane = (x: number, width: number, l: number, h: number, out: number, glass: number) => {
      windows(f, x - width * 0.5, x + width * 0.5, s + l, s + h, width > 1.1 ? 3 : 1, out, trim, glass)
      bar(f, x, s + h + 0.111, out - 0.02, width + 0.26, 0.111, 0.244, 0xc2bab4)
    }
    if (sushi) {
      pane(mid, 3.1, 0.46, step - 0.46, 0.31, 0x536675)
      rail(k, f, mid, 3.23, s + 0.445, 0.49)
      for (const t of [-1, 1]) pane(mid + t * w * 0.36, 0.61, 0.53, step - 0.48, 0.151, 0x79929b)
    } else {
      for (const x of [w * 0.222, w * 0.778])
        pane(x, tang ? 2.86 : 2.36, tang ? 0.32 : 0.958, step - 0.72, 0.181, tang ? 0x6598aa : 0x354f5b)
      if (tang) {
        pane(mid, 2.27, 1.046, step - 0.58, 0.149, 0x3c525e)
        rail(k, f, mid, 2.42, s + 0.83, 0.314)
      }
    }
  }
  k.entranceGlow(f, mid)
}

const names: Record<string, string> = {
  '범구6길 10': '전주식당',
  '한끼대접 양산점': '한끼대접',
  JJ빌: '이수디자인',
  샤인빌: '양산마늘보쌈',
  '범구4길 1': '초목',
  '이마트24 R양산범구점': '이마트24',
  '도미노피자 양산물금점': '도미노피자',
}
function laneShops(k: Kit, b: Building, f: Wall, y: number, top: number) {
  const { w, mid } = f
  const { bar, detail, windows } = k
  const style = b.finish!.style
  if (style === 'bg-work') {
    k.shutter(f, w * 0.361, y + 0.081, w * 0.526, 3.05, true)
    const x = w * 0.823
    k.bay(f, x - w * 0.13, x + w * 0.13, y + 0.114, y + 2.86, 0.106, 'civil', 3)
    doorPair(k, f, x, y + 0.148, 0.16, 1.76)
    bar(f, mid, y + 3.533, 0.177, w - 0.21, 0.691, 0.466, 0x284968)
    patch(
      k.name(b.name, '', '#f1ece3', 193, 38),
      f,
      mid - 2.09,
      mid + 2.09,
      y + 3.226,
      y + 3.841,
      0.425,
    )
    return false
  }
  const dining = style === 'bg-dining'
  const cut = dining ? w : Math.min(w * 0.448, 8.3)
  const l = 0.22,
    r = cut - 0.22
  k.bay(f, l, r, y + 0.14, y + 2.92, 0.111, dining ? 'dining' : 3, Math.round((r - l) / 1.55))
  const x = dining ? mid * 0.931 : w * 0.186
  doorPair(k, f, x, y + 0.09, 0.188, 1.806)
  if (dining) {
    const lower = y + 3.636
    const unit = (top - lower) / 2
    patch(detail, f, 0, w, y + 2.914, lower + unit, 0.06, 0x766a63)
    patch(k.brick, f, 0, w, lower + unit, top, 0.063, 0xc3ab94)
    for (const a of [0.38, w - 0.38]) bar(f, a, y + 1.669, 0.165, 0.664, 3.34, 0.37, 0x594f49)
    bar(f, mid, y + 3.264, 0.309, w + 0.132, 0.83, 0.634, 0x5d5046)
    patch(
      k.name('통 영 다 찌', '#241f1c', '#fdd478', 265, 52),
      f,
      mid - 2.72,
      mid + 2.72,
      y + 2.872,
      y + 3.685,
      0.638,
    )
    for (const [i, u] of [0.204, 0.5, 0.796].entries()) {
      const x = w * u
      for (let j = 0; j < 2; j++) {
        const s = lower + unit * j
        const r = j === 0 && i === 1 ? 1.496 : j === 1 && i === 0 ? 0.634 : 1.08
        const a = i === 1 && j === 1 ? 1.073 : 0.564
        windows(f, x - r, x + r, s + a, s + unit - 0.672, 2, 0.127, iron, 0x3a515a)
        if (i !== 1 || !j) rail(k, f, x, 2 * r + 0.112, s + a, 0.279)
        bar(f, x, s + unit - 0.575, 0.181, 2 * r + 0.26, 0.126, 0.354, iron)
      }
    }
    windows(f, mid - 0.658, mid + 0.658, top + 0.122, top + 1.072, 2, 0.131, iron, 0x385367)
    for (const off of [-1, 1])
      k.solid.beam(
        f.at(mid, top + 1.894, 0.072),
        f.at(mid + off * mid, top + 0.116, 0.072),
        0.181,
        0x453933,
      )
    // Short painted apron at the narrow lane and a kerb-side blade sign.
    for (let i = 0; i <= 4; i++) {
      const u = mid + (i - 2) * 2.496
      const p = (v: number) => {
        const q = f.at(u, 0, v)
        q[1] = k.height(q[0], q[2]) + 0.077
        return q
      }
      detail.line(p(0.684), p(3.752), 0.098, 0, 0xf2ecdd)
    }
  } else {
    const cover = 0x494350
    bar(f, cut / 2, y + 3.29, 0.228, cut, 0.847, 0.503, cover)
    patch(
      k.name('CU   범어원룸점', '', '#edffe1', 292, 57),
      f,
      cut / 2 - 2.291,
      cut / 2 + 2.291,
      y + 2.917,
      y + 3.713,
      0.493,
    )
    bar(f, cut / 2, y + 2.952, 0.439, cut, 0.128, 0.108, 0x88b82d)
    k.bay(f, cut + 0.233, w - 0.236, y + 0.078, y + 2.868, 0.124, 'civil', 6)
    bar(f, (w + cut) / 2, y + 3.205, 0.134, w - cut, 0.746, 0.342, 0x59514f)
    doorPair(k, f, cut + 1.96, y + 0.083, 0.182, 2.251)
  }
  k.entranceGlow(f, x)
  return dining
}

function retail(k: Kit, b: Building, f: Wall, y: number, seed: number) {
  const { bar, detail } = k,
    { w, mid } = f
  const { style } = b.finish!
  const pizza = style === 'bg-pizza',
    shop = style === 'bg-shop24'
  const clr = [0x814435, 0x354958, 0x486153, 0x994637, 0x61362c, 0x504138]
  const color = pizza ? 0x143e62 : shop ? 0xffcf4b : clr[seed % clr.length]
  const width = Math.min(w - 0.53, 18),
    left = mid - width * 0.5,
    right = mid + width * 0.5
  const door = mid + Math.min(1.65, 0.074 * width)
  k.bay(
    f,
    left,
    right,
    y + 0.119,
    y + 2.91,
    0.103,
    shop ? 2 : pizza ? 'dining' : seed,
    Math.round(width / 1.43),
  )
  bar(f, mid, y + 3.212, 0.207, width + 0.32, 0.752, 0.399, color)
  if (shop) bar(f, mid, y + 2.906, 0.376, width + 0.35, 0.114, 0.253, 0x484544)
  const label = names[b.name] ?? (/^범구/.test(b.name) ? '' : b.name)
  const extent = Math.min(width / 2 - 0.14, label.length * 0.412 + 0.465)
  if (label)
    patch(
      k.name(label, '', shop ? '#31313a' : '#fff7e5', label.length * 53 + 45, 56),
      f,
      mid - extent,
      mid + extent,
      y + 2.881,
      y + 3.564,
      0.426,
    )
  if (!shop && !pizza && seed % 4 === 1) awning(k, f, mid, y + 2.852, width - 0.33, color)
  if (pizza) {
    bar(f, mid + 0.826, y + 6.63, 0.092, 1.433, 6, 0.228, 0x4e4540)
    for (const off of [0, 0.32, 0.64, 0.96, 1.28])
      patch(detail, f, mid + 0.175 + off, mid + 0.233 + off, y + 3.57, y + 9.59, 0.224, iron)
  }
  doorPair(k, f, door, y + 0.088, 0.177, Math.min(2.46, width * 0.37))
  k.entranceGlow(f, door)
}

// A compact rooftop stair cover is fitted between the setbacks of the actual
// plan; do not put a box across the light well or next door's terrace.
function cover(k: Kit, p: ReturnType<Kit['mass']>, seed: number) {
  const { at, inside, d, angle, top } = p
  const v = d * (0.42 + (seed % 4) * 0.069)
  const span = inside(v - 1.493, v + 1.493).find(([a, c]) => c - a > 4.5)
  if (!span) return
  const [a, c] = span
  const u = a + 2.18 + (c - a - 4.4) * (0.24 + 0.235 * (seed % 3))
  k.solid.box(...at(u, top + 0.91, v), 3.45, 1.886, 2.966, 0xc8c4ba, angle)
  k.solid.box(...at(u, top + 1.93, v), 3.78, 0.22, 3.21, 0x62716e, angle)
  const face = wallAt(at(u - 1.707, 0, v + 1.483), at(u + 1.707, 0, v + 1.483))
  patch(k.detail, face, 1.9, 2.86, top, top + 1.727, 0.072, 0x535b59)
  k.windows(face, 0.38, 1.477, top + 0.964, top + 1.49, 2, 0.098, trim)
}

export function beomgu(k: Kit, b: Building) {
  const { style, front, rise } = b.finish!
  const seed = [...b.id].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7)
  const villa = style === 'bg-villa',
    pizza = style === 'bg-pizza'
  const color =
    style === 'bg-jacques'
      ? 0xebdfcd
      : style === 'bg-sushi'
        ? 0xbfbdb5
        : pizza
          ? 0xd4bea8
          : stone[seed % stone.length]
  const garage = hasRecess(b) ? pilotiStorey(k, b, seed) : null
  const p = k.mass(garage?.upper ?? b, color)
  const { top, walls } = p
  const gate = garage ? walls[garage.edge] : frontage(walls, front!)
  for (const f of walls) {
    const { w, mid } = f,
      main = gate === f
    const y = k.base(f)
    if (!garage) patch(k.detail, f, 0, w, b.base, y + 0.336, 0.034, 0x9b958e)
    if (garage && w >= 4.82) {
      const a = f.at(0.242, 0, 0.121)
      const v = k.height(a[0], a[2])
      k.detail.cylinder(a[0], garage.soffit, a[2], 0.056, top - garage.soffit, 0x8a8d88, 6)
      if (main || w > 9) {
        const m = main ? 0.782 : w - 0.883
        k.bar(f, m, v + 1.27, 0.134, 0.399, 0.61, 0.221, 0x7a807f)
        patch(k.detail, f, m - 0.163, m + 0.163, v + 1.276, v + 1.476, 0.249, 0x3d4849)
        for (const i of [0.363, 0.612]) k.bar(f, m, v + i, 0.133, 0.066, 0.502, 0.063, 0x848480)
      }
    }
    if (!rise) {
      k.bar(f, mid, top + 0.083, 0.001, w + 0.04, 0.237, 0.18, 0xc9c8bf)
      patch(k.detail, f, 0, w, top - 0.223, top - 0.104, 0.06, seal)
    }
    if (w < 2.43) continue
    if (main && !garage) {
      if (style === 'bg-jacques') {
        bakery(k, f, y, top)
        continue
      }
      if (['bg-seom', 'bg-tang', 'bg-sushi'].includes(style)) {
        restaurants(k, f, y, top, style)
        continue
      }
      if (['bg-work', 'bg-cu', 'bg-dining'].includes(style)) {
        if (laneShops(k, b, f, y, top)) continue
      } else if (!villa) retail(k, b, f, y, seed)
      if (pizza) continue
      if (villa) {
        k.bay(f, mid - 1.788, mid + 1.788, y + 0.1, y + 2.891, 0.095, 'lobby', 3)
        doorPair(k, f, mid, y + 0.082, 0.133, 1.648)
        k.bar(f, mid, y + 2.966, 0.466, 3.94, 0.26, 1.21, iron)
      }
    }
    const step = (top - y - 3.61) / Math.max(1, b.levels - 1)
    const count = Math.max(1, Math.round(w / (main ? 4.307 : 4.888)))
    const width = w / count
    if (main) {
      for (let j = 0; j < count; j++)
        if ((seed + j) % 3 === 0)
          patch(
            k.detail,
            f,
            (j + 0.086) * width,
            (j + 0.914) * width,
            y + 3.65,
            top - 0.263,
            0.041,
            [0x937165, 0x9c978b, 0x788381, 0xb99d7c][seed % 4],
          )
    }
    for (let i = main || garage ? 1 : 0; i < b.levels; i++) {
      const at = i === 0 ? y : y + 3.61 + step * (i - 1),
        h = i === 0 ? 3.61 : step
      for (let j = 0; j < count; j++) {
        if (!main && i === 0 && (j + seed) % 3 === 0) continue
        const x = (j + 0.5) * width
        const big = main || (seed + j) % 3 === 0
        const r = Math.min(big ? 1.294 : 0.838, width * 0.312)
        const lo = at + (big ? 0.214 : 0.407) * h,
          hi = at + h * 0.799
        k.windows(
          f,
          x - r,
          x + r,
          lo,
          hi,
          big ? 3 : 2,
          0.12,
          (seed + j) % 3 ? trim : iron,
          (seed + j) % 2 ? 0x475f6b : 0x516b72,
        )
        if (main && j === seed % count) rail(k, f, x, 2 * r + 0.083, lo, 0.258)
      }
    }
  }
  if (!rise) cover(k, p, seed)
}
