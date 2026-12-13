import { patch, type Wall, type Kit } from './buildingKit'
import type { Dwellings } from './dwellingGlass'
import type { Building } from '../model'

const ivory = 0xf2f1e9,
  stone = 0xd2cab9,
  shadow = 0x494749
const woven = new WeakMap<Kit, ReturnType<Kit['art']['panel']>>()
/** Geometric paintwork on the short return at Firstville. One panel
 * shared by every storey count, without lines of individually drawn boxes. */
function screen(k: Kit) {
  const old = woven.get(k)
  if (old) return old
  const panel = k.paint().panel(154, 472, (c) => {
    c.fillStyle = '#eeeada'
    c.fillRect(0, 0, 154, 472)
    for (let x = 51; x < 106; x += 4) {
      c.fillStyle = x % 3 ? '#c3b498' : '#b5ab96'
      c.fillRect(x, 0, 2, 472)
    }
    for (const u of [0, 105])
      for (let j = 0; j < 10; j++) {
        const v = j * 48
        c.fillStyle = ['#b89b73', '#9b997d', '#cdc3ab', '#d5c6a8'][j % 4]
        c.fillRect(u + 2, v + 1, 45, 45)
        c.strokeStyle = '#f3f4e6'
        c.lineWidth = 2.1
        for (const d of [7, 13]) c.strokeRect(u + d, v + d, 48 - 2 * d, 48 - 2 * d)
        for (const a of [0, 1]) {
          c.strokeRect(u + 6 + 11 * a, v + 5, 4, 38)
          c.strokeRect(u + 33 + 9 * a, v + 5, 3, 37)
        }
      }
  })
  woven.set(k, panel)
  return panel
}

export function beomeoWall(
  k: Kit,
  g: Dwellings,
  b: Building,
  f: Wall,
  theme: string,
  num: string,
  lo: number,
  random: () => number,
) {
  const { w, mid } = f,
    h = b.h,
    step = (h - lo) / b.levels
  if (theme === 'first' && w >= 7.1) {
    const palisade = h - 2.86
    patch(screen(k), f, 0.16, w - 0.16, lo + 0.34, palisade, 0.125)
    patch(k.detail, f, 0, w, palisade - 0.15, h + 0.12, 0.14, shadow)
    const r = w * 0.239
    for (let i = 0; i <= 3; i++)
      k.bar(f, mid, h - 2.64 + i * 0.992, 0.384, w + 0.271, 0.224, 0.92, stone)
    k.bar(f, mid, h - 0.944, 0.806, 2 * r, 3.33, 0.646, 0x343437)
    for (let j = -3; j <= 3; j++) {
      const rise = 1.217 - 0.164 * Math.abs(j)
      k.bar(f, mid + j * r * 0.21, h - 0.961 + 0.5 * rise, 1.15, 0.104, rise, 0.079, ivory)
    }
    patch(
      k.name('FIRSTVILL', '', '#fbf2d9', 113, 27),
      f,
      mid - r + 0.19,
      mid + r - 0.19,
      h - 2.248,
      h - 1.19,
      1.18,
    )
    const a = Math.min(2.89, w * 0.32)
    patch(
      k.name(num, '#f5ecd5', '#344352', 88, 43),
      f,
      mid - a * 0.6,
      mid + a * 0.6,
      h - 6.16,
      h - 4.53,
      0.175,
    )
    patch(k.name('우   남', '', '#4e4440', 114, 55), f, mid - a, mid + a, h - 9.11, h - 6.92, 0.169)
    for (const s of [-1, 1])
      k.bar(f, mid + s * (mid - 0.141), (h + lo) * 0.5, 0.133, 0.308, h - lo, 0.34, ivory)
    return true
  }
  if (theme === 'ever' && w >= 4.06) {
    // Slim blue-grey recess, small punched openings and a stepped crown.
    const strip = Math.min(2.28, w * 0.285)
    const l = w * 0.12
    const x = w - strip * 0.56
    patch(k.detail, f, 0, w, lo, h, 0.123, 0xe2e3e3)
    k.bar(f, x, (h + lo) / 2, 0.24, strip, h - lo, 0.32, 0x747682)
    g.stack(f, x - strip * 0.411, x + strip * 0.411, 0.421, lo, h, b.levels, 0xbec2c6, 'stairs', random)
    if (w > 5.32)
      g.stack(f, l, l + Math.min(2.35, w * 0.28), 0.15, lo, h, b.levels, 0xeaebed, 'service', random)
    k.bar(f, mid, h + 0.44, -1.1, w, 1.48, 2.56, ivory)
    for (let i = 0; i < 3; i++) k.bar(f, mid, h + 1.41 - i * step, 0.39, w + 0.59, 0.354, 1.15, ivory)
    patch(
      k.name(num, '#faf8e8', '#3a3837', 89, 44),
      f,
      mid - 1.368,
      mid + 1.368,
      h - 3.24,
      h - 1.83,
      0.442,
    )
    return true
  }
  if (theme === 'bora' || theme === 'lynn') {
    const bora = theme === 'bora'
    const color = bora ? 0x584b4b : 0xe5dfd6
    const x = w - 0.984
    patch(k.detail, f, 0.044, w - 0.04, lo, h, 0.117, bora ? 0xd0bfb2 : 0xd8d3cf)
    if (w > 5.06) {
      k.bar(f, x, (lo + h) / 2, 0.199, 1.88, h - lo, 0.222, bora ? 0x574a4b : 0x72899a)
      g.stack(
        f,
        x - 0.78,
        x + 0.78,
        0.331,
        lo,
        h,
        b.levels,
        0xd7d7d5,
        bora ? 'service' : 'room',
        random,
      )
    }
    k.bar(f, mid, h + 0.269, -1.07, w + 0.71, 0.37, 3.56, ivory)
    k.bar(f, mid, h - 0.44, 0.144, w + 0.13, 0.093, 0.31, color)
    const labelX = w > 5.06 ? mid - 1 : mid
    if (w > 4.5) {
      const half = Math.min(2.05, labelX - 0.21)
      patch(
        k.name(num, '', bora ? '#432e29' : '#374851', 82, 42),
        f,
        labelX - half * 0.63,
        labelX + half * 0.63,
        h - 7.25,
        h - 6.02,
        0.181,
      )
      patch(
        k.name(bora ? 'UBORA' : 'LYNN', '', bora ? '#653e34' : '#2c647d', 131, 44),
        f,
        labelX - half,
        labelX + half,
        h - 5.84,
        h - 4.45,
        0.181,
      )
    }
    for (let i = 1; i < b.levels; i++)
      patch(k.detail, f, 0.01, w - 0.01, lo + i * step - 0.053, lo + i * step + 0.053, 0.136, ivory)
    return true
  }
  return false
}

function pilotis(k: Kit, b: Building, f: Wall, y: number) {
  const { mid, w } = f
  const th = 0.557
  const stone = 0x716d68
  const back = -1.59
  patch(k.solid, f, 0, w, b.base, y, back, 0x454446)
  k.bar(f, mid, y - 0.143, back * 0.43, w + 0.061, 0.338, 2.16, stone)
  k.bar(f, mid, y + 0.124, 0.394, w + 0.042, 0.518, 0.212, 0x595755)
  const n = Math.floor(w / 4.68) + 1
  for (let j = 0; j <= n; j++) {
    const u = th * 0.5 + ((w - th) * j) / n
    k.bar(f, u, (b.base + y) / 2, -0.227, th, y - b.base, 1.072, 0x767575)
    if (j === 0 || j === n)
      k.bar(f, u, (b.base + y) / 2, -1.164, th - 0.012, y - b.base, 0.955, 0x645d5a)
    if (j >= n) continue
    const x = u + (w - th) / (2 * n),
      half = (w - th) / (2 * n) - 0.46
    const base = k.base(f, x)
    if (j % 3 === 1) {
      k.windows(f, x - half, x + half, base + 0.12, y - 0.41, 3, back + 0.04, 0x6d6c69, 0x203537)
      k.bay(f, x - half, x + half, base + 0.23, y - 0.55, back + 0.143, 'lobby', 2)
      k.lights.box(...f.at(x, y - 0.351, -0.616), 0.861, 0.081, 0.15, 0xffdda8, f.angle)
    } else {
      k.bar(f, x, base + 0.992, back + 0.054, 2 * half, 0.442, 0.12, 0x535457)
      for (let i = 0; i < 5; i++)
        k.bar(f, x, base + 0.862 + 0.078 * i, back + 0.14, 1.74 * half, 0.021, 0.065, 0x333536)
    }
  }
}

export function beomeoBays(
  k: Kit,
  g: Dwellings,
  b: Building,
  f: Wall,
  theme: string,
  role: string,
  lo: number,
  colors: number[],
  rnd: () => number,
) {
  const [paint, plinth, flank, band, trim] = colors
  const { w } = f,
    h = b.h,
    floor = (h - lo) / b.levels
  const picture = role === 'wide' || role === 'front'
  const bora = theme === 'bora',
    ever = theme === 'ever',
    lynn = theme === 'lynn'
  const accent = lynn
    ? [0xafc6c8, 0x939f87, 0xd1ac9d, 0x95b8c1][Number(b.name.match(/(\d+)동$/)?.[1]) % 4]
    : flank
  const cut = lo + floor * (ever ? 2 : 3)
  const count = Math.max(1, Math.round(w / (picture ? (bora ? 3.77 : 4.19) : 3.61)))
  const gallery = bora && (role === 'wide' || role === 'back') && w > 8
  if (gallery) pilotis(k, b, f, lo + floor)
  const dx = w / count
  for (let i = 0; i < count; i++) {
    const reveal = i === 0 || i === count - 1,
      odd = i % 2 > 0
    const tall = picture && (bora || ever || reveal || odd)
    const family = tall
      ? bora || lynn
        ? 'picture'
        : odd
          ? 'balcony'
          : 'living'
      : odd
        ? 'room'
        : 'kitchen'
    let fill = reveal ? (bora ? flank : band) : odd ? (ever ? band : accent) : paint
    if (theme === 'geumo' && !picture && i === 1) fill = b.name.endsWith('8동') ? 0x81a4c3 : 0xa6b746
    if (theme === 'sienna' || theme === 'burnt') {
      fill = !picture && i === 1 && !reveal ? flank : reveal ? band : paint
    }
    if (theme === 'kumho' && !odd && i > 0) fill = i % 4 === 2 ? 0x8a8076 : 0xb56b46
    if (theme === 'royalII' && tall && odd) fill = 0xbca57d
    const u = (i + 0.5) * dx,
      grid = Math.min(0.71, dx * (tall ? 0.089 : 0.136)),
      r = dx * 0.5 - grid
    const depth = tall ? (reveal ? 0.43 : 0.328) : 0.101
    const bottom = ever ? 2 : 3
    g.stack(
      f,
      u - r,
      u + r,
      depth,
      gallery ? lo + floor : lo,
      cut,
      bottom - (gallery ? 1 : 0),
      plinth,
      family,
      rnd,
    )
    g.stack(f, u - r, u + r, depth, cut, h, b.levels - bottom, fill, family, rnd)
    const col = ever
      ? reveal
        ? 0x9297a4
        : paint
      : bora && reveal
        ? trim
        : lynn && odd
          ? accent
          : paint
    k.bar(
      f,
      u + dx * 0.5 - grid * 0.5,
      (h + cut) * 0.5,
      depth * 0.55,
      grid + 0.117,
      h - cut,
      depth + 0.183,
      col,
    )
    if (!i) k.bar(f, grid * 0.5, (h + cut) * 0.5, depth * 0.52, grid + 0.11, h - cut, depth + 0.16, col)
    if (tall && reveal) k.bar(f, u - r, (h + cut) * 0.5, depth, 0.132, h - cut, 0.205, ivory)
  }
  if (ever) {
    for (const s of [-1, 1]) {
      const u = f.mid + s * (f.mid - 0.38)
      k.bar(f, u, h - floor * 1.62, 0.288, 0.438, floor * 4.31, 0.822, paint)
    }
    for (let j = 0; j < 3; j++)
      k.bar(f, f.mid, h - j * floor + 0.082, 0.412, w + 0.227, 0.285, 0.594, paint)
  } else if (lynn && role === 'side') k.bar(f, f.mid, h + 0.273, -0.267, w + 0.36, 0.211, 2.11, ivory)
  else if (picture) {
    k.bar(f, f.mid, cut - 0.086, 0.272, w + 0.072, 0.283, 0.62, plinth)
    k.bar(f, f.mid, h + 0.217, 0.227, w + 0.095, 0.208, 0.603, paint)
  }
}
