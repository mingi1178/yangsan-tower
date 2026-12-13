import type { Building } from '../model'
import { doorPair } from './commerce'
import { patch, wallAt, type Kit, type Wall } from './buildingKit'

// 112 beside Ssangyong 104, viewed from the southeast on the estate path.
export function brickNursery(k: Kit, f: Wall, y: number, top: number) {
  k.bar(f, f.mid, top - 0.048, 0.401, f.w + 0.634, 0.274, 1.17, 0xeee6cf)
  k.bar(f, f.mid, top + 0.095, 0.403, f.w + 0.651, 0.134, 1.203, 0x815048)
  const len = Math.floor(f.w / 3.37),
    step = f.w / len
  const ink = 0x364343
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < len; i++) {
      const u = step * (i + 0.492),
        wide = i < 3 || i === len - 1
      const h = y + (j + 0.54) * (top - y) * 0.5,
        a = wide ? 0.79 : 0.426,
        v = wide ? 1.045 : 0.507
      k.bar(f, u, h, 0.069, a * 2 + 0.152, v * 2 + 0.168, 0.128, 0x3b3027)
      k.windows(f, u - a, u + a, h - v, h + v, wide ? 2 : 1, 0.146, ink, 0x2b474d)
      k.bar(f, u, h - v - 0.083, 0.164, a * 2 + 0.253, 0.118, 0.228, 0x61372a)
      if (wide) k.bar(f, u, h - v * 0.46, 0.227, a * 2, 0.061, 0.093, ink)
    }
  const title = '쌍용어린이집'
  for (let i = 0; i < title.length; i++) {
    const x = 2.42 + i * 1.103
    patch(
      k.name(
        title[i],
        '',
        ['#eb9bb6', '#f69955', '#92c383', '#79ace0', '#c395d7', '#dda76d'][i],
        63,
        68,
      ),
      f,
      x - 0.537,
      x + 0.537,
      y + (top - y) * 0.5 - 0.526,
      y + (top - y) * 0.5 + 0.589,
      0.151,
    )
  }
  const n = Math.ceil(f.w / 3.72)
  for (let i = 0; i < n; i++) {
    const u = ((i + 0.5) * f.w) / n
    k.bar(f, u, y + 0.417, 2.755, f.w / n + 0.023, 1.027, 0.36, 0x91533c)
    k.bar(f, u, y + 0.968, 2.755, f.w / n + 0.052, 0.137, 0.48, 0xd3c5b1)
    if (i % 2 === 0) k.bar(f, u, y + 0.683, 2.09, f.w / n - 0.28, 1.056, 0.743, 0x53653e)
  }
  k.obstacles.add('fence', f.at(0, y, 2.755), f.at(f.w, y, 2.755), 0.493, -0.08, 1.044)
}

// The north wing is taller and set back from the curved ground floor.
export function grassNursery(k: Kit, b: Building) {
  const { at, angle, w, top, walls } = k.mass({ ...b, h: b.h - 3.29 }, 0xcfc1ac)
  const f = walls[6],
    x = f.mid,
    y = k.base(f)
  const metal = 0x667270,
    terracotta = 0xb0785d
  for (const wall of walls) {
    if (wall.i === 6 || wall.w < 2.79) continue
    const n = Math.max(1, Math.round(wall.w / 3.69))
    for (let j = 0; j < n; j++) {
      const u = (wall.w * (j + 0.5)) / n,
        r = (wall.w * 0.322) / n
      if (wall.i === 7 && !j) {
        doorPair(k, wall, u, y + 0.071, 0.192, Math.min(2.29, r * 2))
        k.bar(wall, u, y + 2.77, 0.48, r * 2 + 0.38, 0.159, 1.167, metal)
      } else {
        k.windows(wall, u - r, u + r, y + 1.36, y + 3.54, 2, 0.181, metal, 0x41555e)
        k.bar(wall, u, y + 1.26, 0.17, r * 2 + 0.36, 0.198, 0.333, terracotta)
      }
    }
  }
  const cx = w * 0.444,
    half = 5.696,
    z = 4.684
  k.solid.box(...at(cx, (top + b.h) / 2, z), half * 2, b.h - top, 6.048, 0xede4cf, angle)
  k.solid.box(...at(cx, b.h + 0.076, z), half * 2 + 0.16, 0.25, 6.232, metal, angle)
  const wing = wallAt(at(cx - half, 0, z + 3.024), at(cx + half, 0, z + 3.024))
  for (let i = 0; i < 4; i++)
    k.windows(wing, 0.42 + 2.73 * i, 2.52 + 2.73 * i, top + 0.74, top + 2.45, 2, 0.131, metal, 0x507179)
  for (let i = 0; i < 2; i++)
    k.solid.box(...at(cx + 0.8 + i * 1.58, b.h + 0.571, z - 0.93), 1.21, 0.773, 0.895, 0xb0b4b5, angle)
  const tiles = ['#bf544a', '#c59993', '#90a2bc', '#67a968', '#549996', '#5a78b8', '#a572a7']
  // Paint a continuous landscape across seven panes of unequal yaw.
  const picture = (index: number) =>
    k.art.panel(78, 136, (c) => {
      c.translate(-index * 78, 0)
      c.fillStyle = '#9cc4ca'
      c.fillRect(0, 0, 546, 136)
      const disc = (x: number, y: number, r: number, color: string) => {
        c.fillStyle = color
        c.beginPath()
        c.arc(x, y, r, 0, Math.PI * 2)
        c.fill()
      }
      for (let i = 0; i < 18; i++)
        disc(i * 31 + 12, 82 + 15 * Math.sin(0.69 * i), 46 + 10 * Math.cos(i * 0.68), '#efefe8')
      for (let i = 0; i < 14; i++)
        disc(i * 49, 189 + 12 * Math.sin(0.7 * i), 91, i % 2 ? '#8dbd5a' : '#72a865')
      for (let i = 0; i < 43; i++)
        disc(i * 13 + 6, 119 + 9 * Math.sin(i * 13), 2.83, i % 3 === 1 ? '#fdec8f' : '#efb799')
      disc(114, 58, 15, '#ffc95d')
      for (let i = 0; i < 8; i++) {
        const x = 291 + 24 * i,
          y = 48 + 7 * Math.sin(i * 0.59)
        c.strokeStyle = ['#3d8ea8', '#f1ac46', '#5c924e', '#e87453'][i % 4]
        c.lineWidth = 4
        c.beginPath()
        c.moveTo(x - 6, y - 3)
        c.lineTo(x, y + 4)
        c.lineTo(x + 7, y - 5)
        c.stroke()
      }
      for (const [u, v] of [
        [37, 102],
        [214, 95],
        [511, 113],
      ]) {
        c.fillStyle = '#916744'
        c.fillRect(u - 2, v - 9, 4, 18)
        disc(u, v - 13, 11, '#64ab70')
      }
    })
  const murals = Array.from({ length: 7 }, (_, i) => picture(i))
  for (const s of [-1, 1])
    for (let i = 0; i < 2; i++) {
      const u = x + s * (4.786 + 3.03 * i)
      k.bar(f, u, y + 2.318, 0.099, 2.51, 2.452, 0.239, terracotta)
      k.windows(f, u - 1.064, u + 1.064, y + 1.272, y + 3.397, 2, 0.259, metal, 0x374d55)
      patch(murals[(s + 1) * 2 + i], f, u - 1.032, u + 1.032, y + 1.318, y + 2.32, 0.321)
    }
  const bay = (u: number, h: number) => f.at(x + u, h, 0.427 + 0.727 * (1 - (u / 3.383) ** 2))
  for (let i = 0; i < 7; i++) {
    const l = (i - 3.5) * 0.963,
      r = l + 0.963
    const panel = wallAt(bay(l, 0), bay(r, 0))
    patch(k.solid, panel, -0.01, panel.w + 0.01, y - 0.183, top + 0.824, 0, 0xb6a998)
    patch(k.glazing, panel, 0.018, panel.w - 0.018, y + 1.024, y + 3.881, 0.048, 0x375359)
    patch(murals[i], panel, 0.029, panel.w - 0.029, y + 1.062, y + 2.776, 0.075)
    k.bar(panel, panel.mid, top + 0.817, -0.542, panel.w + 0.062, 0.091, 1.226, metal)
    patch(
      k.name('금잔디어린이집'[i], tiles[i], '#fffdee', 55, 56),
      panel,
      0.084,
      panel.w - 0.084,
      top - 0.271,
      top + 0.588,
      0.089,
    )
    k.bar(panel, 0.018, y + 2.467, 0.051, 0.058, 2.927, 0.084, metal)
  }
  for (const s of [-1, 1]) {
    const u = 3.37 * s
    k.solid.beam(f.at(x + u, (top + y) / 2, 0), bay(u, (top + y) / 2), 0.133, 0xc2b19d, top - y + 0.41)
    for (let i = 0; i < 4; i++) {
      const p = f.at(x + s * (3.937 + i * 1.282), y - 0.209, 0.954)
      k.detail.cylinder(...p, 0.621, 0.976 + 0.096 * (i % 2), i % 2 ? 0x697343 : 0x5a6c3e, 9, 0.606)
    }
  }
  const post = (j: number, h: number) => f.at(x + (j - 2) * 3.928, y + h, 1.947)
  for (let i = 0; i < 5; i++) {
    const p = post(i, 0.04)
    k.detail.box(...p, 0.45, 0.085, 0.45, 0x5e5246, f.angle)
    k.detail.cylinder(...p, 0.207, 0.82, 0xe06c36, 9, 0.066)
    k.detail.cylinder(...post(i, 0.52), 0.139, 0.15, 0xf6e5cd, 9, 0.118)
    if (i === 4) continue
    const chain = (j: number) =>
      f.at(x + (i - 2 + j / 10) * 3.928, y + 0.726 - 0.422 * Math.sin((Math.PI * j) / 10), 1.947)
    for (let j = 1; j <= 10; j++) k.detail.beam(chain(j - 1), chain(j), 0.021, 0x928476, 0.026)
  }
  k.obstacles.add('fence', post(0, 0), post(4, 0), 0.35, -0.14, 0.847)
  k.obstacles.add('canopy', bay(-3.263, y), bay(3.263, y), 1.332, -0.2, top - y + 0.89)
}
