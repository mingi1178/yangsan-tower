import type { Building, XZ } from '../model'
import { frame, railing } from './architecturalKit'
import { type Kit, shade, basalt, chalk, steel, patch } from './buildingKit'
import { shopfront, doorPair } from './commerce'

export function neoLeaders(k: Kit, b: Building) {
  const y = b.h - 46.85
  const { walls, at, angle } = k.mass({ ...b, h: y }, 0xb48064)
  const { bar, base, windows, detail, solid } = k
  const [x, , z] = at(0, 0, 0)
  const { box } = frame(solid, x, z, angle)
  for (const f of walls) {
    const floor = base(f)
    const mid = (floor + y) * 0.5
    if (f.w < 3) continue
    if ([0, 1, 7].includes(f.i)) {
      shopfront(k, b, f, floor, mid, 212 + f.i, f.i === 0)
      windows(
        f,
        0.242,
        f.w - 0.242,
        mid + 0.218,
        y - 1.257,
        Math.round(f.w / 1.347),
        0.157,
        0x6d7376,
        0x3b5965,
      )
      bar(f, f.mid, y - 0.662, 0.179, f.w, 1.128, 0.43, 0x96593f)
      const signs = ['약국', '부동산', '카페', '사무실', '약국', '안경']
      const colors = ['#b13d30', '#284472', '#4c372e', '#45535b', '#576657', '#3a7780']
      const m = Math.floor(f.w / 7.5)
      for (let j = 0; j < m; j++) {
        const start = ((j + 0.022) * f.w) / m
        const ix = (j + f.i) % signs.length
        patch(
          k.name(signs[ix], colors[ix], '#fffcde', 144, 32),
          f,
          start,
          start + f.w / m - 0.46,
          y - 1.128,
          y - 0.17,
          0.417,
        )
      }
    } else if (f.w > 7) {
      windows(f, 1.03, f.w - 0.94, mid + 0.684, y - 1.273, Math.floor(f.w / 1.84), 0.073)
    }
    bar(f, f.mid, y - 0.025, 0.224, f.w + 0.172, 0.301, 0.574, 0x767b7b)
  }
  const t = b.h
  const outline: XZ[] = [
    [3.1, 25.78],
    [3.1, 1.07],
    [47.17, 1.07],
    [47.17, 25.78],
  ]
  const ring: XZ[] = outline.map(([u, v]) => {
    const [x, , z] = at(u, 0, v)
    return [x, z]
  })
  const upper = k.mass({ ...b, rings: [ring], base: y - 0.081 }, 0xe7e5dd)
  // The striped gable faces Cheongun-ro. A recessed turquoise stack of
  // windows wraps around the white lettering pier on the long street side.
  for (const f of upper.walls) {
    const end = f.i % 2 === 0,
      n = end ? 5 : 9
    const floorH = (t - y - 1.63) / 15
    const pad = 0.714,
      step = (f.w - 2 * pad) / n
    const stack = f.i === 3 ? n - 2 : f.i === 1 ? 1 : 3
    const trim = f.i === 3 ? n - 1 : f.i === 1 ? 0 : 3
    if (end) patch(detail, f, pad + step * 3, pad + step * 4, y, t - 0.49, 0.054, 0xcac9c7)
    else patch(detail, f, pad + step * stack, pad + step * (stack + 1), y, t - 0.146, 0.065, 0x539696)
    for (let j = 0; j < 15; j++) {
      const v = y + j * floorH
      for (let i = 0; i < n; i++) {
        if (!end && i === trim) continue
        const left = pad + i * step
        const ridge = !end && i === stack
        const width = step * (i >= 3 && end ? 0.621 : ridge ? 0.992 : 0.84)
        const l = left + (step - width) / 2
        const top = v + floorH * 0.847
        windows(
          f,
          l,
          l + width,
          v + floorH * (ridge ? 0.02 : 0.359),
          top,
          width > 3.12 ? 3 : 2,
          0.135,
          ridge ? 0x3a777b : 0xb4b9bb,
          ridge ? 0x467d87 : 0x405566,
        )
        if (end) patch(detail, f, l, l + width, top - 0.387, top - 0.312, 0.15, 0xadc0c5)
        if ((i + 2 * j) % 4 === 0 || j === 14)
          bar(f, left + step * 0.5, v + 0.57, 0.151, 0.88, 0.478, 0.319, 0x9fa7ac)
      }
    }
    if (!end) {
      const a = pad + trim * step
      bar(f, a + step * 0.5, y + (t - y) / 2, 0.214, step, t - y, 0.62, chalk)
      const panel = k.art.panel(99, 137, (c) => {
        c.fillStyle = '#883f4d'
        c.beginPath()
        c.arc(49, 49, 35, 0, 2 * Math.PI)
        c.fill()
        c.fillStyle = '#f8ede2'
        c.font = 'bold 39px system-ui,sans-serif'
        c.fillText('N', 49, 50)
        c.font = 'bold 16px system-ui,sans-serif'
        c.fillStyle = '#3a505e'
        c.fillText('네오리더스', 49, 106, 95)
      })
      patch(panel, f, a + 0.209, a + step - 0.209, t - 8.933, t - 2.97, 0.575)
    }
    bar(f, f.mid, t - 0.35, 0.148, f.w + 0.1, 0.703, 0.45, 0xdddad1)
    if (f.i === 0) {
      const u = 5.86,
        lo = y + 3.07 * floorH,
        hi = y + 8.041 * floorH
      for (const s of [-1, 1]) {
        bar(f, u + s * 4.686, (lo + hi) / 2, 0.197, 0.446, hi - lo, 0.674, 0xab885b)
        bar(f, u, s < 0 ? lo : hi, 0.197, 9.785, 0.492, 0.674, 0xab885b)
      }
    }
  }
  // Open parapet above the narrow end.
  box(29.2, t + 1.142, 12.8, 25.7, 2.321, 8.44, 0xe2e2da)
  box(29.2, t + 2.343, 12.8, 26.032, 0.217, 8.775, 0xc4ccc8)
  box(5.342, t + 2.72, 16.62, 0.841, 0.965, 7.633, 0xe6e4db)
  for (const v of [13.073, 20.14]) box(5.342, t + 1.359, v, 0.847, 2.836, 0.568, 0xe6e4db)
  for (let i = 0; i < 6; i++) box(12.916 + i * 2.29, t + 0.63, 4.34, 1.684, 1.297, 1.224, steel)
}

export function showroom(k: Kit, b: Building) {
  const { walls, top, angle, at } = k.mass(b, 0x4d4f54)
  const front = walls[3]
  const y = k.base(front),
    left = 4.453
  const { solid, bar, windows, detail } = k
  for (const f of walls) {
    if (f.i === 3) continue
    for (let i = 0; i < f.w; i += 1.274) patch(detail, f, i, i + 0.042, y, top, 0.052, 0x30363b)
    bar(f, f.mid, top - 0.132, 0.116, f.w, 0.4, 0.356, 0xb5b9b9)
  }
  windows(front, 0.075, front.w - 0.075, y + 0.081, top - 0.231, 16, 0.142, 0x242a37, 0x293242)
  bar(front, front.mid, y + 3.511, 0.628, front.w, 0.195, 1.32, 0x303541)
  const landing = y + 0.707
  k.entranceGlow(front, front.mid)
  doorPair(k, front, front.mid, landing, 0.198, 2.61)
  k.bay(front, 0.104, front.mid - 1.388, landing, y + 3.296, 0.185, 4, 8)
  k.bay(front, front.mid + 1.388, front.w - 0.104, landing, y + 3.296, 0.185, 4, 8)
  bar(front, front.mid, y + 0.127, 0.159, front.w, 1.148, 0.582, basalt)
  for (let i = 0; i < 4; i++)
    bar(
      front,
      front.mid,
      y + 0.638 - i * 0.186,
      0.64 + 0.34 * i,
      4.28,
      0.196,
      i ? 0.367 : 0.949,
      0xababaa,
    )
  for (const s of [-1, 1]) {
    const x = front.mid + s * 2.16
    railing(detail, front.at(x, landing, 0.44), front.at(x, y, 1.85), 0.911, 0.724)
    bar(front, front.mid + s * 6.601, y + 0.081, 1.005, 7.8, 0.556, 1.143, 0x8e9086)
    bar(front, front.mid + s * 6.601, y + 0.542, 1.005, 7.64, 0.423, 1.01, 0x47552e)
  }
  const banner = k.name('양산 견본주택', '#52464b', '#fff1d3', 211, 34)
  patch(banner, front, front.mid - 1.472, front.mid + 1.472, y + 3.437, y + 3.986, 0.694)
  const floor = y + 3.212
  for (const s of [-1, 1]) {
    const l = s < 0 ? 0 : front.mid + 1.385,
      r = s < 0 ? front.mid - 1.385 : front.w
    const c = (l + r) / 2
    const outer = s < 0 ? l : r,
      inner = s < 0 ? r : l
    const pt = (u: number, t: number, v = 0.622) => front.at(u, t, v)
    // Alternating triangular cutouts, leaving the dark apartment showroom
    // glazing visible behind the two folded white skins.
    for (let j = 0; j < 3; j++) {
      const low = floor + 2.443 * j,
        high = low + 2.443
      const ascending = j === 1
      const a = ascending ? inner : outer,
        q = ascending ? outer : inner
      solid.tri(pt(a, low), pt(q, low), pt(q, high), 0xe4e6e3)
      solid.tri(pt(a, low), pt(a, high - 1.382), pt(q, high), 0xe4e6e3)
      solid.quad(
        pt(a, high - 1.382),
        pt(a, high - 1.382, 0.237),
        pt(q, high, 0.237),
        pt(q, high),
        0x8e9393,
      )
    }
    const lo = floor + 7.329,
      hi = top - 0.164
    solid.quad(pt(l, lo), pt(l, hi), pt(r, hi), pt(r, lo), 0xebede9)
    solid.tri(pt(l, hi), pt(c, top + 1.248), pt(r, hi), 0xebede9)
    solid.quad(
      pt(inner, floor),
      pt(inner, hi),
      pt(inner, hi, -0.116),
      pt(inner, floor, -0.116),
      0xb3b7b8,
    )
    for (const u of [l, r]) {
      solid.quad(pt(u, hi), pt(c, top + 1.248), pt(c, top + 1.248, -left), pt(u, hi, -left), 0xbfcdd3)
      solid.beam(pt(u, hi), pt(c, top + 1.248), 0.122, steel)
    }
    if (s < 0) {
      patch(
        k.name('두산위브더제니스', '', '#3e5269', 269, 37),
        front,
        l + 0.18,
        r - 0.18,
        hi - 1.445,
        hi - 0.092,
        0.712,
      )
      patch(
        k.name('양산', '', '#93664e', 82, 38),
        front,
        c - 1.075,
        c + 1.075,
        hi - 2.503,
        hi - 1.581,
        0.742,
      )
    } else {
      patch(
        k.name('견본주택', '#ac4076', '#fff', 174, 55),
        front,
        l + 0.241,
        r - 0.241,
        lo + 0.425,
        hi + 0.044,
        0.714,
      )
    }
  }
  const [x, , z] = at(0, 0, 0)
  const { box } = frame(solid, x, z, angle)
  for (let i = 0; i < 12; i++) box(18.41, top + 0.104, 0.729 + i * 1.929, 26.62, 0.127, 0.086, 0x79abcf)
  const rear = walls[1],
    base = k.base(rear)
  const land = base + 5.043
  bar(rear, rear.mid, land, 0.718, 5.106, 0.258, 1.45, steel)
  windows(rear, rear.mid - 1.065, rear.mid + 1.065, land, land + 2.582, 2, 0.126)
  for (const s of [-1, 1]) {
    const u = rear.mid + s * 2.427
    for (let j = 0; j < 26; j++) {
      bar(rear, u + (0.5 + j) * 0.263 * s, land - 0.19 * (j + 1), 0.879, 0.307, 0.131, 1.206, basalt)
    }
    const p = rear.at(u, land, 1.452),
      q = rear.at(u + s * 6.845, base, 1.452)
    railing(detail, p, q, 1.106, 1.38)
    solid.beam(rear.at(u, land - 0.284, 1.437), q, 0.091, steel, 0.196)
  }
}

export function electricStore(k: Kit, b: Building) {
  const { top, walls, at, angle } = k.mass(b, 0xe7e8e6)
  const { solid, detail, base, windows, bar } = k
  const [x, , z] = at(0, 0, 0)
  const { box } = frame(solid, x, z, angle)
  for (const f of walls) {
    const ground = base(f)
    const lo = ground + 5.981
    const exposed = f.i === 0 || f.i === 3 || f.i === 4
    if (exposed) {
      windows(
        f,
        0.031,
        f.w - 0.031,
        ground + 0.081,
        lo,
        Math.max(3, Math.ceil(f.w / 1.44)),
        0.201,
        0x485962,
        0x315467,
      )
      const a = f.i === 0 ? 3.31 : 0.055,
        b = f.i === 3 ? f.w - 3.34 : f.w - 0.055
      k.bay(f, a, b, ground + 0.092, lo - 0.05, 0.225, 6, Math.round((b - a) / 1.394))
      bar(f, f.mid, lo - 1.846, 0.229, f.w, 0.136, 0.236, shade)
    }
    for (let j = 0; j < f.w; j += 2.01)
      patch(detail, f, j, j + 0.039, exposed ? lo : ground, top, 0.026, 0xb6bab9)
    for (let j = lo; j < top; j += 2.179) patch(detail, f, 0, f.w, j, j + 0.042, 0.026, 0xbec0bd)
    if (f.i === 4) continue
    if (exposed) {
      bar(f, f.mid, lo + 0.056, 0.279, f.w + 0.129, 0.312, 0.776, 0xd4d6d3)
      // The lower shop fronts taper away from the projecting white skin.
      const s = f.i === 0 ? 1 : -1
      const l = s === 1 ? 0 : f.w
      const p = (u: number, y: number, v = 0.469) => f.at(l + s * u, y, v)
      solid.quad(p(0, ground - 0.188), p(0, lo), p(6.454, lo), p(3.148, ground - 0.188), 0xe7e8e4)
      solid.quad(
        p(3.148, ground - 0.188),
        p(6.454, lo),
        p(6.454, lo, -0.032),
        p(3.148, ground - 0.188, -0.032),
        0xb1b6b8,
      )
      if (f.i === 3) {
        doorPair(k, f, f.mid + 0.431, ground, 0.26, 3.89)
        k.entranceGlow(f, f.mid + 0.431, 7.4, 0xffecd9)
      }
      if (f.i === 0) {
        patch(k.name('LG전자', '', '#493e45', 191, 53), f, 8.61, 15.69, lo + 6.215, lo + 8.079, 0.126)
        bar(f, 5.403, lo + 8.624, 0.243, 6.847, 18.47, 0.361, 0x96c6db)
        patch(
          k.name('가전 전시', '#84b8ce', '#194d64', 134, 46),
          f,
          2.318,
          8.597,
          lo + 10.623,
          lo + 13.054,
          0.479,
        )
      } else {
        patch(
          k.name("Life's Good", '', '#bdc0bf', 326, 67),
          f,
          1.224,
          15.683,
          lo + 0.679,
          lo + 4.563,
          0.143,
        )
        patch(
          k.name('LG전자   BEST SHOP', '', '#373740', 212, 40),
          f,
          f.w - 6.307,
          f.w - 0.323,
          lo - 1.539,
          lo - 0.393,
          0.552,
        )
        patch(
          k.name('LG전자   서비스센터', '', '#403c3d', 212, 40),
          f,
          f.w - 5.724,
          f.w - 0.323,
          lo - 2.809,
          lo - 1.768,
          0.552,
        )
      }
    } else if (f.w > 8) {
      for (let i = 0; i < 4; i++) {
        const h = lo + 1.574 + i * 4.734
        windows(f, f.mid - 1.941, f.mid + 1.941, h, h + 1.325, 3)
      }
      if (f.i === 2) k.shutter(f, f.mid, ground, 5.62, 3.51)
    }
  }
  box(12.3, top + 1.47, 6.05, 11.8, 3.08, 8.077, 0x939794)
  box(12.3, top + 3.09, 6.05, 12.11, 0.202, 8.484, 0xe6e6e0)
  for (let i = 0; i < 6; i++) box(21.89 + i * 2.23, top + 0.78, 6.413, 1.68, 1.573, 2.37, 0xb3b5b3)
}
