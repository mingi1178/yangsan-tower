import type { Building } from '../model'
import { type Kit, type Wall, patch, wallAt, steel, basalt, chalk, shade } from './buildingKit'
import { frame } from './architecturalKit'
import type { Plan } from './roofProfile'
import { clamp, random } from './batch'

// Short use classes, not current tenant or contact information. Separate
// panels on one atlas allow a row to follow the actual corners of a block.
const shops = [
  ['커피', '#4e382b'],
  ['부동산', '#335a79'],
  ['분식', '#b83a2c'],
  ['안경', '#258089'],
  ['편의점', '#435583'],
  ['미용실', '#443c3b'],
  ['약국', '#b03c31'],
  ['한식', '#674334'],
  ['베이커리', '#63503f'],
  ['마트', '#508560'],
  ['세탁', '#267489'],
  ['문구', '#d47734'],
  ['식당', '#753530'],
  ['정육', '#a64638'],
  ['의류', '#3a4964'],
  ['국수', '#39423e'],
]
const offices = [
  ['수학학원', '#275282'],
  ['법무사', '#4c5870'],
  ['독서실', '#28645a'],
  ['영어학원', '#b94d40'],
  ['내과', '#36638a'],
  ['치과', '#369095'],
  ['세무회계', '#545562'],
  ['필라테스', '#995877'],
  ['체육관', '#365390'],
  ['음악학원', '#413454'],
  ['사무실', '#485861'],
  ['소아과', '#55917f'],
]
const stone = [0xdbcfc1, 0xcbc3b1, 0xe0e0da, 0xdfdace, 0xb7b5ae, 0xe4e1d6]
const glass = [0x497080, 0x456275, 0x376a70, 0x3a526d, 0x577273, 0x365064]
const bands = [0x95867a, 0x848683, 0x6c767b, 0x806356, 0x909691, 0x606b72]

export function doorPair(k: Kit, f: Wall, x: number, y: number, out = 0.18, w = 2.52) {
  const { bar, detail } = k
  for (const s of [-1, 1]) {
    bar(f, x + s * w * 0.5, y + 1.32, out, 0.096, 2.64, 0.18, steel)
    patch(
      detail,
      f,
      x + (s < 0 ? -w * 0.5 : 0),
      x + (s < 0 ? 0 : w * 0.5),
      y + 0.063,
      y + 2.575,
      out + 0.022,
      0x244353,
      0.56,
      1.51,
    )
    bar(f, x + s * 0.182, y + 1.286, out + 0.117, 0.039, 0.727, 0.058, 0xd5d8d7)
  }
  bar(f, x, y + 1.299, out + 0.035, 0.059, 2.571, 0.138, steel)
  bar(f, x, y + 2.568, out + 0.017, w + 0.188, 0.168, 0.218, basalt)
  bar(f, x, y + 0.029, out + 0.153, w + 0.227, 0.108, 0.606, 0x939695)
}

export function awning(k: Kit, f: Wall, x: number, y: number, width: number, cloth: number) {
  const p = (u: number, v: number) => f.at(x + u * width * 0.5, y - 0.394 * v, 0.425 + v)
  k.detail.quad(p(-1, 0), p(-1, 1), p(1, 1), p(1, 0), cloth, 0.86, 1)
  for (const s of [-1, 1]) {
    k.detail.tri(p(s, 0), p(s, 1), f.at(x + s * width * 0.5, y - 0.394, 0.425), cloth)
  }
  patch(k.detail, f, x - width * 0.5, x + width * 0.5, y - 0.552, y - 0.375, 1.426, cloth)
  patch(k.detail, f, x - width * 0.5, x + width * 0.5, y - 0.524, y - 0.497, 1.431, chalk)
}

export function shopfront(
  k: Kit,
  b: Building,
  f: Wall,
  lower: number,
  ceiling: number,
  seed: number,
  main: boolean,
) {
  const span = f.w - 0.49
  if (span < 3.2) return
  const num = Math.max(1, Math.round(span / 6.36))
  const unit = span / num
  const { bar, base, windows, detail } = k
  const lintel = ceiling - clamp((ceiling - lower) * 0.254, 0.66, 1.175)
  const centerIndex = Math.floor(num / 2)
  const style = b.finish!.style
  const hotel = style === 'hotel'
  const lane = style === 'lane'
  const frame = hotel ? 0x584f45 : 0x757e7e
  for (let i = 0; i < num; i++) {
    const x = (i + 0.5) * unit + 0.245
    const foot = base(f, x)
    const width = unit - 0.21
    const l = x - width / 2,
      r = x + width / 2
    const doorway = main && i === centerIndex
    const garage = main && i === 0 && num > 2 && (style === 'carpark' || hotel)
    if (garage) {
      const top = lintel - 0.096
      patch(k.solid, f, l, r, foot - 0.212, top, 0.115, 0x1b252b)
      patch(
        k.name('P   주차장', '#315885', '#fff', 138, 38),
        f,
        l + 0.08,
        r - 0.08,
        top + 0.092,
        ceiling - 0.097,
        0.295,
      )
      for (const s of [-1, 1]) {
        const a = x + s * (width / 2 - 0.171)
        bar(f, a, foot + 0.491, 0.193, 0.193, 1.189, 0.239, 0xf3be44)
        for (const j of [0.325, 0.841])
          patch(detail, f, a - 0.101, a + 0.101, foot + j, foot + j + 0.221, 0.318, 0x283039)
      }
      continue
    }
    const low = Math.min(foot + 0.156, lintel - 1.83)
    windows(
      f,
      l,
      r,
      low,
      lintel,
      Math.max(2, Math.round(width / 1.35)),
      0.136,
      frame,
      doorway ? 0x244052 : 0x41606a,
    )
    if (!(doorway || hotel)) k.bay(f, l, r, low, lintel, 0.15, seed + i, Math.round(width / 1.41))
    patch(detail, f, l, r, low - 0.47, low, 0.11, basalt)
    const divider = lintel - 0.487
    patch(detail, f, l, r, divider, divider + 0.071, 0.16, steel)
    if ((doorway || (i + seed) % 3 === 0) && width > 3.55 && lintel > foot + 2.53)
      doorPair(k, f, doorway ? x : x + 0.14 * width, foot, 0.203, doorway ? 2.48 : 1.792)
    if (doorway) k.entranceGlow(f, x, Math.min(6, width))
    const text = doorway && b.name ? b.name : shops[(i * 7 + seed) % shops.length][0]
    const bg = doorway ? '#384454' : shops[(i * 7 + seed) % shops.length][1]
    const col = doorway ? shade : parseInt(bg.slice(1), 16)
    bar(f, x, lintel - 0.01, 0.285, width + 0.086, 0.124, 0.578, 0x4e555c)
    patch(
      (i + seed) % 4 ? k.lights : detail,
      f,
      l,
      r,
      lintel + 0.036,
      ceiling - 0.093,
      0.334,
      col,
      0.94,
    )
    const boardW = Math.min(width - 0.17, (ceiling - lintel) * Math.min(9, text.length * 1.19 + 1.25))
    if (boardW > 0.75)
      patch(
        k.name(text, '', '#fefbf2', doorway ? 222 : 122, 36),
        f,
        x - boardW / 2,
        x + boardW / 2,
        lintel + 0.073,
        ceiling - 0.107,
        0.351,
      )
    if ((seed + i) % 5 === 3 && !doorway && lintel - foot > 2.95)
      awning(k, f, x, lintel - 0.012, width - 0.178, col)
    bar(
      f,
      l - 0.113,
      (ceiling + foot) * 0.5,
      0.123,
      0.232,
      ceiling - foot + 0.45,
      0.457,
      lane ? 0xc7bfb4 : 0xadaea9,
    )
    if ((i + seed) % 3 === 1) {
      // A slim fluorescent strip inside the recess.
      k.lights.quad(
        f.at(l + 0.32, lintel - 0.081, 0.523),
        f.at(r - 0.31, lintel - 0.081, 0.523),
        f.at(r - 0.31, lintel - 0.081, 0.393),
        f.at(l + 0.32, lintel - 0.081, 0.393),
        0xfff0d3,
      )
    }
  }
  bar(f, f.mid, ceiling, 0.24, f.w + 0.1, 0.219, 0.572, 0xb6b4a9)
}

function blade(k: Kit, f: Wall, x: number, y: number, h: number, seed: number) {
  const [text, color] = offices[seed % offices.length]
  if (h < 2.36) return
  k.bar(f, x, y + h / 2, 0.739, 0.195, h, 0.859, 0x637079)
  const print = k.art.panel(36, 148, (c) => {
    c.fillStyle = color
    c.fillRect(0, 0, 36, 148)
    c.fillStyle = '#f4f6ea'
    c.font = 'bold 26px system-ui, sans-serif'
    for (let j = 0; j < text.length; j++)
      c.fillText(text[j], 18, 74 + (j - (text.length - 1) / 2) * 30, 33)
  })
  for (const s of [-1, 1]) {
    const w = wallAt(f.at(x + s * 0.11, 0, 0.741 + s * 0.426), f.at(x + s * 0.11, 0, 0.741 - s * 0.426))
    patch(print, w, 0.02, w.w - 0.02, y + 0.052, y + h - 0.052, 0.001)
  }
  for (const v of [y + 0.43, y + h - 0.481]) k.bar(f, x, v, 0.184, 0.104, 0.11, 0.54, basalt)
}

export function rooftop(k: Kit, plan: Plan, top: number, seed: number) {
  const { at, angle, w, d, inside } = plan
  const [x, , z] = at(0, 0, 0)
  const { box } = frame(k.solid, x, z, angle)
  const h = 2.212 + (seed % 6) * 0.21
  const dep = Math.min(7.45, d * 0.283)
  const z0 = d * (seed % 2 === 0 ? 0.318 : 0.674)
  const spans = inside(z0 - dep * 0.5, z0 + dep * 0.5)
  const [a, b] = spans.sort(([u, v], [x, y]) => y - x - (v - u))[0] ?? [0, 0]
  const breadth = Math.min(13.77, (b - a) * 0.425)
  if (breadth < 3.55) return
  const cx = a + (b - a) * (0.368 + (seed % 4) * 0.087)
  box(cx, top + h / 2, z0, breadth, h, dep, 0xb3b1a9)
  box(cx, top + h + 0.07, z0, breadth + 0.32, 0.158, dep + 0.24, seed % 3 ? 0xced0cb : 0x588779)
  box(cx, top + 1.061, z0 + dep * 0.5, breadth * 0.212, 2.12, 0.18, 0x6c7479)
  const u = w * 0.08
  const z1 = d * (seed % 2 === 0 ? 0.727 : 0.294)
  for (const [lo, hi] of inside(z1 - 1.3, z1 + 1.3)) {
    const n = Math.min(5, Math.floor((hi - lo - u * 1.61) / 2.4))
    for (let j = 0; j < n; j++) {
      const x = lo + Math.max(u, 1.22) + j * 2.248
      box(x, top + 0.627, z1, 1.945, 1.241, 1.139, 0x939993)
      k.detail.cylinder(...at(x, top + 1.257, z1), 0.464, 0.066, basalt, 8)
    }
  }
}

export function commerce(k: Kit, b: Building) {
  const { style, front = [] } = b.finish!
  const seed = Array.from(b.id).reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 12)
  const rng = random(seed)
  const idx = seed % 6
  const green = style === 'green',
    parking = style === 'carpark',
    hotel = style === 'hotel'
  const grouped = style === 'colonnade' || style === 'strip' || style === 'glass' || green
  const metal = style === 'digital'
  const wall = green ? 0xddd0a7 : metal ? 0xf1f2ed : stone[idx]
  const ledge = green ? 0xbcaa7e : parking ? 0x956847 : metal ? steel : bands[idx]
  const tint = green ? 0x346b61 : hotel ? 0x335367 : glass[idx]
  const plan = k.mass(b, wall)
  const { top, walls } = plan
  const { windows, base, bar, detail } = k
  const levelCount = b.levels
  for (const f of walls) {
    if (f.w < 1.55) continue
    const ground = base(f),
      h = top - ground
    const main = f.i === front[0],
      visible = front.includes(f.i)
    const first =
      ground +
      (levelCount === 1 ? h - 0.19 : clamp((h / levelCount) * 1.23, 3.48, Math.min(5.193, h * 0.61)))
    const last = top - (main && levelCount > 2 ? 1.031 : 0.53)
    const pitch = (last - first) / Math.max(1, levelCount - 1)
    if (visible && f.w > 4.5 && first - ground > 2.8)
      shopfront(k, b, f, ground, first, seed + f.i, main)
    else if (f.w > 5) {
      patch(detail, f, 0, f.w, ground - 0.61, ground + 0.672, 0.04, basalt)
      if (f.w > 12 && first > ground + 3.157) {
        windows(
          f,
          0.74,
          f.w - 0.687,
          ground + 1.048,
          ground + 2.35,
          Math.round(f.w / 1.672),
          0.106,
          basalt,
          tint,
        )
      }
    }
    if (levelCount === 1 || f.w < 2.7 || pitch < 1.412) continue
    const modules = Math.max(1, Math.round(f.w / (hotel ? 3.33 : 7.13)))
    const pad = green ? 0.35 : style === 'glass' ? 0.077 : parking ? 0.434 : 0.64
    const step = (f.w - 2 * pad) / modules
    for (let j = 0; j < levelCount - 1; j++) {
      const lo = first + j * pitch,
        hi = lo + pitch
      if (parking) {
        patch(k.glazing, f, pad, f.w - pad, lo + 0.211, hi - 0.348, 0.118, 0x27404d, 0.36, 0.924)
        patch(detail, f, pad, f.w - pad, lo + 0.482, lo + 0.548, 0.156, steel)
        bar(f, f.mid, hi - 0.23, 0.102, f.w + 0.11, 0.693, 0.354, ledge)
      } else if ((visible && grouped) || (visible && style === 'mall')) {
        const skirt = clamp(pitch * (style === 'glass' ? 0.132 : 0.26), 0.297, 1.17)
        const dark = style === 'strip' || style === 'mall'
        const sill = lo + 0.16
        windows(
          f,
          pad,
          f.w - pad,
          sill,
          hi - skirt,
          Math.max(2, Math.floor((f.w - pad * 2) / 1.48)),
          0.122,
          dark ? 0x696c6e : steel,
          tint,
        )
        patch(detail, f, pad, f.w - pad, hi - skirt - 0.527, hi - skirt - 0.461, 0.158, steel)
        if (!green) bar(f, f.mid, hi - skirt / 2, 0.097, f.w, skirt - 0.069, 0.301, ledge)
        if ((j < 2 || style === 'mall' || green) && step > 3 && f.w > 9) {
          for (let i = 0; i < modules; i++) {
            if (rng() < (j < 2 ? 0.377 : 0.723)) continue
            const [text, color] = offices[(seed + j * 3 + i) % offices.length]
            const l = pad + i * step + 0.187
            const sh = clamp(skirt * 1.154, 0.677, 1.34)
            patch(
              k.name(text, color, '#fff', 169, 36),
              f,
              l,
              l + step - 0.374,
              hi - sh - 0.074,
              hi - 0.014,
              0.314,
            )
          }
        }
      } else if (metal) {
        for (let i = 0; i < modules; i++) {
          const a = pad + i * step
          patch(detail, f, a, a + 0.043, lo, hi, 0.062, steel)
        }
        patch(detail, f, 0, f.w, hi - 0.067, hi, 0.075, steel)
      } else if (hotel || f.w < 8 || style === 'lane') {
        for (let i = 0; i < modules; i++) {
          const u = pad + step * i
          const left = hotel ? 0.249 : 0.133
          windows(
            f,
            u + left * step,
            u + (1 - left) * step,
            lo + 0.288 * pitch,
            lo + 0.829 * pitch,
            hotel ? 2 : 3,
            0.112,
            basalt,
            tint,
          )
        }
        patch(detail, f, 0, f.w, hi - 0.115, hi, 0.061, ledge)
      } else {
        if (f.w > 6.15)
          windows(
            f,
            1.14,
            f.w - 1.14,
            lo + 0.253 * pitch,
            hi - 0.208 * pitch,
            Math.round(f.w / 2.11),
            0.106,
            steel,
            tint,
          )
        patch(detail, f, 0, f.w, hi - 0.263, hi, 0.062, ledge)
      }
    }
    const hh = last - first
    if (green && visible) {
      const n = Math.round(f.w / 1.436)
      for (let i = 0; i <= n; i++)
        bar(f, pad + (i * (f.w - 2 * pad)) / n, first + hh / 2, 0.191, 0.196, hh, 0.367, 0x9baa94)
    }
    if (visible && (style === 'colonnade' || green || parking || style === 'mall'))
      for (let i = 0; i <= modules; i++)
        bar(f, pad + i * step, first + hh / 2, 0.118, parking ? 0.286 : 0.466, hh, 0.472, wall)
    bar(f, f.mid, top - 0.218, 0.165, f.w + 0.135, 0.423, 0.454, metal ? wall : ledge)
    if (visible && f.w > 16 && levelCount > 2 && !parking && !metal && pitch > 2.8 && !hotel)
      blade(k, f, 0.77, first + 0.92, Math.min(4.519, hh - 1.33), seed + f.i)
    if (main && b.name && f.w > 6.38) {
      const l = Math.min(f.w - 1.5, Math.max(6.3, 1.379 * b.name.length))
      const x = f.w - l * 0.5 - 0.516
      const hh = clamp(pitch * 0.338, 0.893, 1.345)
      bar(
        f,
        x,
        top - hh * 0.5 - 0.134,
        0.262,
        l + 0.254,
        hh + 0.046,
        0.384,
        green ? 0xc8b891 : 0x434f59,
      )
      patch(
        k.name(b.name, '', green ? '#252e32' : '#fefcf0', 247, 32),
        f,
        x - l / 2,
        x + l / 2,
        top - hh - 0.125,
        top - 0.128,
        0.487,
      )
    }
  }
  if (levelCount > 1) rooftop(k, plan, top, seed)
}
