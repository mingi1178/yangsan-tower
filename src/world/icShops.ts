import type { Building } from '../model'
import { type Kit, type Wall, patch, chalk, steel, shade } from './buildingKit'
import { doorPair, rooftop } from './commerce'
import { board, type Shop } from './geumoro'
import { icCoffee } from './icCoffee'
import { interchangeFuel } from './icGas'
import type { Plan } from './roofProfile'

const grey = 0x93989a,
  blue = 0x234258,
  dark = '#29292b',
  cream = '#f7f4ec'
type Panel = Shop['upper'][number]
function lower(k: Kit, f: Wall, labels: Panel[], h: number) {
  const pitch = f.w / labels.length,
    y = k.base(f)
  for (const [i, sign] of labels.entries()) {
    const l = i * pitch + 0.14,
      r = (i + 1) * pitch - 0.14
    k.bay(f, l, r, y + 0.256, y + h - 0.87, 0.104, sign[3] ?? 'studio', Math.ceil(pitch / 1.95))
    const u = (l + r) / 2
    if (pitch > 4.34) doorPair(k, f, u, y + 0.13, 0.208, 2.18)
    k.bar(f, u, y + 0.089, 0.217, pitch - 0.23, 0.204, 0.583, grey)
    board(k, f, sign, l, r, y + h - 0.84, 0.894)
    k.entranceGlow(f, u, 3.6)
  }
}
function solarArray(k: Kit, plan: Plan, y: number) {
  const { at, angle, inside, d } = plan
  for (let i = 0; i < 3; i++) {
    const v = d * (0.3 + i * 0.167)
    const [l, r] = inside(v - 1.49, v + 1.49).sort(([a, b], [c, d]) => d - c - (b - a))[0] ?? [0, 0]
    const count = Math.floor((r - l - 1.9) / 1.34)
    for (let j = 0; j < count; j++) {
      const x = (r + l) / 2 + (j + 0.5 - count / 2) * 1.34
      const corner = (s: number, t: number) => at(x + s * 0.631, y + 0.992 - 0.386 * t, v + 1.294 * t)
      k.detail.quad(corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1), 0x263954)
      k.detail.beam(corner(-1, 0), corner(1, 0), 0.047, steel)
      if (j % 3 === 0) k.detail.box(...at(x, y + 0.605, v - 0.97), 0.087, 1.24, 0.123, grey, angle)
    }
  }
}

function flagship(k: Kit, b: Building, key: string) {
  const hike = key === 'hike',
    teal = key === 'essa'
  const plan = k.mass(b, hike ? 0xadaea8 : teal ? 0x1b4050 : 0xe4e2dd)
  const { walls, angle, top } = plan
  const { bar } = k
  for (const f of walls) {
    const { w, mid } = f,
      y = k.base(f),
      west = Math.sin(f.angle - angle) > 0.96,
      north = Math.cos(f.angle - angle) < -0.96
    bar(f, mid, top + 0.136, 0, w + 0.096, 0.338, 0.275, teal ? shade : steel)
    if (teal) {
      // Standing seams run from the plinth to the coping. Keep a single
      // recessed viewing strip across the frontage and a separate door.
      for (let i = 0.29; i < w; i += 0.58)
        bar(f, i, (top + b.base) * 0.5, 0.087, 0.061, top - b.base, 0.159, 0x132e38)
      if (west) {
        const l = 1.42,
          r = w - 2.13
        patch(k.solid, f, l - 0.31, r + 0.31, y + 2.91, y + 6.12, 0.212, 0x172c33)
        k.bay(f, l, r, y + 3.1, y + 5.95, 0.27, 'lobby', 9)
        for (let i = 0; i <= 9; i++)
          bar(f, l + ((r - l) * i) / 9, y + 4.5, 0.305, 0.109, 3.06, 0.139, 0x22323c)
        const word = k.name('ESSA', '#153747', '#eff8f7', 223, 62)
        patch(word, f, w - 6.94, w - 0.79, top - 2.74, top - 0.88, 0.231)
      } else if (north) {
        const l = w * 0.47
        bar(f, l / 2, (y + top) / 2, 0.574, l, top - y, 1.213, 0x214e5d)
        for (let i = 0.18; i < l; i += 0.51)
          bar(f, i, (y + top) / 2, 1.186, 0.061, top - y, 0.16, 0x183845)
        patch(k.name('ESSA', '#204b5b', cream, 163, 44), f, 1, l - 1, top - 4.73, top - 2.53, 1.314)
        k.bay(f, l + 0.53, w - 1.1, y + 0.18, y + 4.7, 0.231, 'lobby', 5)
        doorPair(k, f, (l + w) / 2, y + 0.12, 0.418, 2.56)
        bar(f, (l + w) / 2, y + 4.58, 0.843, w - l, 0.237, 1.784, shade)
        k.entranceGlow(f, (l + w) / 2)
        const art = k.paint().panel(224, 193, (c) => {
          c.fillStyle = '#c1cdcd'
          c.fillRect(0, 0, 224, 193)
          c.fillStyle = '#d9c5ad'
          c.fillRect(0, 121, 224, 72)
          c.fillStyle = '#385359'
          c.fillRect(18, 17, 66, 96)
          c.fillStyle = '#a1b2ad'
          c.fillRect(26, 24, 50, 84)
          c.fillStyle = '#223639'
          c.fillRect(34, 136, 158, 13)
          c.fillStyle = '#9c6849'
          c.fillRect(24, 86, 174, 51)
          for (const i of [0, 1, 2]) {
            c.fillStyle = '#c79262'
            c.fillRect(38 + i * 50, 79, 49, 33)
            c.fillStyle = '#efbd84'
            c.fillRect(38 + i * 50, 111, 49, 14)
          }
          c.fillStyle = '#25464b'
          c.font = 'bold 19px sans-serif'
          c.fillText('ESSA', 157, 38)
        })
        patch(art, f, w - 7.3, w - 0.65, top - 6.52, top - 0.78, 0.241)
        for (let j = 0; j < 4; j++)
          bar(f, w - 1.3 - j * 1.79, top - 0.41, 0.414, 0.325, 0.109, 0.943, steel)
      }
      continue
    }
    const front = west || (!hike && Math.sin(f.angle - angle) < -0.96)
    if (!front) {
      for (let j = 1; j < b.levels; j++)
        k.windows(f, w - 4.7, w - 1.3, y + 1.04 + j * 4.18, y + 3.02 + j * 4.18, 3)
      continue
    }
    if (hike) {
      const gate = w * 0.54
      for (let u = 0; u < w; u += 1.184) patch(k.detail, f, u, u + 0.027, y, top, 0.033, 0x787870)
      for (let v = y + 0.822; v < top; v += 0.822)
        patch(k.detail, f, 0, w, v, v + 0.02, 0.034, 0x717672)
      lower(
        k,
        f,
        [
          ['OUTDOOR', '#ffce4b', dark],
          ['KOLON SPORT', cream, dark],
        ],
        4.74,
      )
      patch(k.solid, f, gate - 1.37, gate + 1.37, y + 0.112, top - 0.17, 0.315, shade)
      for (let j = 0; j < 3; j++)
        k.windows(
          f,
          gate - 1.15,
          gate + 1.15,
          y + 0.32 + j * 4.3,
          y + 4.39 + j * 4.3,
          2,
          0.378,
          shade,
          blue,
        )
      k.windows(f, 0.391, gate - 1.52, y + 5.19, y + 7.86, 5)
      k.windows(f, gate + 1.53, w - 0.26, y + 5.19, y + 7.86, 4)
      for (const u of [0.37, w - 0.38]) bar(f, u, (top + y) / 2, 0.214, 0.538, top - y, 0.652, 0x454649)
      // Raised relief above the display windows, distinct from the fascia.
      for (const u of [w - 5.04, w - 3.42]) {
        bar(f, u, top - 2.14, 0.112, 0.114, 2.37, 0.154, shade)
        for (const j of [0, 0.493, 0.986]) {
          for (const side of [-1, 1])
            k.solid.beam(
              f.at(u, top - 1.1 - j, 0.142),
              f.at(u + 0.72 * side, top - 1.71 - j, 0.142),
              0.136,
              shade,
            )
        }
      }
    } else {
      patch(k.solid, f, 0.46, w - 0.46, y + 0.14, top - 0.74, 0.104, 0x3b4248)
      for (const h of [0.47, 5.19]) {
        k.bay(f, 0.84, w - 0.84, y + h, y + h + 3.48, 0.167, 'lobby', 8)
        for (let j = 0; j <= 8; j++)
          bar(f, 0.84 + ((w - 1.68) * j) / 8, y + h + 1.65, 0.211, 0.086, 3.66, 0.163, shade)
      }
      bar(f, mid, y + 4.49, 0.41, w - 0.74, 1.085, 0.925, 0xe1dfd9)
      patch(
        k.name('PLANTLANCE', '#ece9df', '#303733'),
        f,
        mid - 3.74,
        mid + 3.74,
        y + 4.012,
        y + 4.98,
        0.887,
      )
      doorPair(k, f, mid, y + 0.16, 0.318)
      k.entranceGlow(f, mid)
    }
  }
  if (hike) solarArray(k, plan, top)
  else rooftop(k, plan, top, 3)
}

export function icShops(k: Kit, b: Building) {
  const key = b.finish!.style.slice(3)
  if (key === 'star') return icCoffee(k, b)
  if (key === 'gas') return interchangeFuel(k, b)
  if (['hike', 'sofa', 'essa'].includes(key)) return flagship(k, b, key)
  const factory = key === 'factory' || key === 'depot',
    shed = key === 'shed'
  const plan = k.mass(b, factory ? 0xc8cfd2 : key === 'farm' ? 0xccb499 : 0xdfded8)
  const { top, angle } = plan
  for (const f of plan.walls) {
    const { w, mid } = f,
      y = k.base(f)
    const front = Math.sin(f.angle - angle) > 0.906
    const side = Math.cos(f.angle - angle)
    k.bar(f, mid, top - 0.097, 0.073, w, 0.274, 0.216, steel)
    if (w < 4.66) continue
    if (factory || shed) {
      const base = y + 0.93
      patch(k.detail, f, 0, w, b.base, base, 0.041, grey)
      for (let i = 0.713; i < w; i += 1.266) patch(k.detail, f, i, i + 0.051, base, top, 0.027, steel)
      if (w > 9)
        k.windows(f, 1, w - 1, top - 2.44, top - 1.37, Math.round(w / 1.83), 0.117, steel, 0x51616a)
      if (!shed && ((front && w > 12) || (side > 0.84 && w > 9))) {
        k.shutter(f, mid, y, 5.47, 4.36)
        if (w > 15) doorPair(k, f, 2.04, y, 0.183, 1.76)
      }
      continue
    }
    if (
      front ||
      (key === 'gas-office' && side < -0.87) ||
      (key === 'tiny' && Math.sin(f.angle - angle) < -0.92)
    ) {
      if (key === 'farm' && w > 14) {
        lower(
          k,
          f,
          [
            ['양산농가쌈밥', '#698136', cream, 'dining'],
            ['갈맷길 돼지국밥', '#aa4534', cream, 'dining'],
          ],
          4.78,
        )
        board(k, f, ['스미스 골프피팅', dark], mid - 4.85, mid + 4.85, top - 1.39, 0.972)
      } else if (key === 'gas-office' && side < -0.87) {
        lower(k, f, [['남양산IC주유소', '#d94724', cream, 'civil']], 4.07)
      } else {
        k.bay(f, 0.411, w - 0.411, y + 0.312, y + 3.21, 0.117, 'studio', Math.round(w / 1.57))
        doorPair(k, f, mid, y + 0.16, 0.223)
        k.entranceGlow(f, mid)
      }
    }
    if (b.levels > 1) {
      const pitch = (w - 0.386) / Math.max(1, Math.round(w / 6.2))
      for (let i = 0.193; i < w - 0.5; i += pitch)
        k.windows(f, i + 0.34, i + pitch - 0.34, top - 3.437, top - 1.53, Math.round(pitch / 1.5))
    }
  }
  if (key === 'factory') {
    for (const v of [7, 23]) {
      const { at, angle } = plan
      k.solid.box(...at(10, top + 0.56, v), 16, 1.31, 10, chalk, angle)
      k.solid.box(...at(10, top + 1.25, v), 16.2, 0.185, 10.3, 0xe2dacc, angle)
    }
  } else if (key === 'last') solarArray(k, plan, top)
  else if (!shed && key !== 'tiny') rooftop(k, plan, top, 2)
}
