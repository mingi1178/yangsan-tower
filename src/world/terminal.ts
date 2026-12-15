import site from '../../data/overrides/terminal.json'
import type { Building } from '../model'
import { at, axis, deckLevel, ring, terminalWings, terminalSpots } from './terminalSite'
import { frame, railing } from './architecturalKit'
import { type Kit, type Wall, patch, sides, steel, chalk, basalt } from './buildingKit'
import { board } from './geumoro'
import { lightStreet, grade } from './terminalStreet'
import { coachYard } from './coachYard'

const stone = 0xb8ada3
function deck(k: Kit, b: Building) {
  const y = deckLevel(b)
  // Leave the northwest lane open down to grade.
  const base = ring([[6, 0]]).concat(
    b.rings[0].slice(1),
    ring([
      [0, 39.05],
      [6, 39.05],
    ]),
  )
  k.mass({ ...b, rings: [base], h: y, finish: { ...b.finish!, roof: 'teal' } }, stone, k.detail)
  // The ramp climbs one storey from the street.
  const j = y - 4.15,
    d = 39.05
  k.detail.quad(at(0, j, 0), at(0, y, d), at(6, y, d), at(6, j, 0), 0x536b67)
  for (const u of [0, 5.948]) {
    const p = at(u, j, 0),
      q = at(u, y, d)
    k.solid.quad(at(u, b.base, 0), p, q, at(u, b.base, d), 0x9b9994)
    k.solid.beam(p, q, 0.207, 0xd4d3ce, 0.58)
    railing(k.detail, p, q, 1.328, 2.13)
  }
  k.solid.quad(at(0, b.base, 0), at(0, j, 0), at(6, j, 0), at(6, b.base, 0), basalt)
  k.detail.beam(at(3, j + 0.03, 0), at(3, y + 0.03, d), 0.097, 0xf8ce71, 0.025)
  for (let v = 1; v < d; v += 0.81) {
    const h = j + ((y - j) * v) / d + 0.014
    k.detail.beam(at(0.27, h, v), at(5.637, h, v), 0.073, 0x708581, 0.021)
  }
  for (const [p, q] of [
    [at(0.091, y, d), at(0.091, y, 91.1)],
    [at(39.67, y, d), at(39.67, y, 61.49)],
  ]) {
    k.solid.beam(p, q, 0.21, 0xc6c3bc, 0.705)
    railing(k.detail, p, q, 1.311, 1.93)
  }
  for (const { x, z, angle } of terminalSpots(b)) {
    const { box } = frame(k.detail, x, z, angle)
    for (const v of [-1, 1])
      box(0, y + 0.029, v * (site.step / 2 - 0.019), 5.081, 0.018, 0.056, 0xf2f2df)
    box(-2.552, y + 0.026, 0, 0.093, 0.022, site.step, 0xf6f2e3)
    for (const s of [-1, 1]) box(-1.91, y + 0.078, 0.69 * s, 0.177, 0.153, 0.49, 0x403e34)
  }
  for (const wing of terminalWings(b)) {
    const { walls } = k.mass({ ...wing, finish: { ...wing.finish!, roof: 'lead' } }, 0xc9c2b8)
    for (const f of walls) {
      k.bar(f, f.mid, b.h + 0.17, 0.022, f.w + 0.17, 0.478, 0.324, 0xc5c2bd)
      k.bar(f, f.mid, b.h + 0.418, 0.022, f.w + 0.19, 0.095, 0.355, 0xe5e1db)
      const n = Math.round(f.w / 8.012)
      const s = f.w / n
      for (let i = 0; i < n; i++) {
        const l = i * s
        if (i % 3 !== 2 && s > 5.2) {
          k.windows(
            f,
            l + 0.974,
            l + s - 1.04,
            y + 0.949,
            y + 2.659,
            Math.max(3, Math.round(s * 0.58)),
            0.09,
            chalk,
            0x506374,
          )
          k.bar(f, l + s * 0.5, y + 1.553, 0.135, s - 1.947, 0.061, 0.07, 0xb1aeab)
        }
        if (i > 0) k.bar(f, l, (y + b.h) / 2, 0.023, 0.078, b.h - y, 0.13, 0x928d89)
      }
      for (const h of [y + 0.27, b.h - 0.66, b.h - 0.184])
        patch(k.detail, f, 0, f.w, h, h + 0.052, 0.028, 0x887f77)
    }
  }
  for (const [u, v] of [
    [10.46, 17.41],
    [10.46, 25.42],
    [26.72, 24.57],
    [32.24, 78.69],
    [19.68, 96.21],
  ]) {
    k.solid.box(...at(u, b.h + 0.52, v), 3.225, 1.028, 5.74, 0x969e9f, axis)
    for (const offset of [-1.34, 1.34]) {
      k.detail.cylinder(...at(u, b.h + 1.026, v + offset), 1.034, 0.168, 0xb8c2c1, 16)
      k.detail.cylinder(...at(u, b.h + 1.192, v + offset), 0.898, 0.046, 0x56636a, 16)
    }
    k.detail.beam(at(u + 0.71, b.h + 0.154, v), at(u + 4.472, b.h + 0.154, v), 0.206, 0x9eacaa)
  }
}

function gate(k: Kit, f: Wall, y: number) {
  const m = f.mid,
    out = 3.787,
    t = y + 3.61
  const metal = 0xd5d6d5
  k.bay(f, m - 4.413, m + 4.413, y + 0.05, t - 0.224, 0.148, 'lobby', 8)
  k.bar(f, m, y + 2.46, 0.181, 8.99, 0.141, 0.132, 0x97928a)
  for (const dx of [-3.45, -1.12, 0, 1.12, 3.45]) {
    k.bar(f, m + dx, y + 1.24, 0.231, 0.07, 2.447, 0.109, 0x989da0)
    if (Math.abs(dx) < 3.3) k.bar(f, m + dx + 0.12, y + 1.08, 0.302, 0.031, 0.526, 0.066, 0xd4cebc)
  }
  for (const s of [-1, 1]) {
    const u = m + s * 4.165
    k.solid.cylinder(...f.at(u, y - 0.29, out - 0.59), 0.483, t - y + 0.483, stone, 16)
    for (const h of [y + 0.26, y + 2.69, t - 0.189])
      k.detail.cylinder(...f.at(u, h, out - 0.59), 0.494, 0.029, 0x786965, 16)
    for (const h of [y + 1.151, y + 1.77])
      patch(
        k.paint().panel(47, 64, (c) => {
          c.fillStyle = '#f1eddf'
          c.fillRect(0, 0, 47, 64)
          c.fillStyle = s < 0 ? '#a5301d' : '#23679b'
          c.fillRect(3, 3, 41, 9)
          c.fillStyle = '#656563'
          for (let y = 17; y < 59; y += 6) c.fillRect(4, y, 37, 1.7)
        }),
        f,
        m + s * 2.81 - 0.22,
        m + s * 2.81 + 0.22,
        h - 0.278,
        h + 0.278,
        0.246,
      )
    k.bar(f, u, t + 1.213, 1.784, 0.162, 1.45, 0.343, steel)
  }
  k.bar(f, m, t + 0.54, out / 2, 9.411, 1.163, out, stone)
  for (const h of [t + 0.11, t + 1.066]) k.bar(f, m, h, out, 9.572, 0.086, 0.215, 0x897e76)
  k.bar(f, m, t + 0.508, out + 0.065, 8.303, 0.127, 0.109, 0x5f3a2e)
  const title = '양산시외버스터미널'
  patch(
    k.art.panel(478, 51, (c) => {
      c.shadowOffsetX = 2
      c.shadowOffsetY = 4
      c.shadowBlur = 2
      c.shadowColor = '#2a201b'
      c.fillStyle = '#fff7e4'
      c.font = '800 42px "Apple SD Gothic Neo",system-ui,sans-serif'
      for (let i = 0; i < title.length; i++) c.fillText(title[i], 27 + i * 53, 26)
    }),
    f,
    m - 4.19,
    m + 4.19,
    t + 0.244,
    t + 0.984,
    out + 0.162,
  )
  const arc = (u: number, v: number) => f.at(m + u, t + 2.55 - 0.629 * (u / 4.77) ** 2, v)
  for (const v of [0.34, out - 0.176]) {
    for (let i = -9; i < 9; i++)
      k.solid.beam(arc(i * 0.53, v), arc((i + 1) * 0.53, v), 0.236, metal, 0.467)
    k.bar(f, m, t + 1.59, v, 9.37, 0.235, 0.269, metal)
    for (let i = -4; i <= 4; i++)
      k.detail.beam(f.at(m + i * 0.992, t + 1.185, v), arc(i * 0.992, v), 0.093, steel)
  }
  for (let i = -4; i <= 4; i++)
    k.solid.beam(arc(i * 1.103, 0.37), arc(i * 1.103, out - 0.172), 0.157, metal, 0.234)
  for (const dx of [-2.67, 0, 2.67])
    k.lights.box(...f.at(m + dx, t - 0.038, 2.152), 0.52, 0.073, 0.52, 0xffeccd, f.angle)
  k.pool((u, v) => grade(k.height, 42.7 + v, 50.27 + u, 0.189), 5.16, 2.72, 0xffdfad, 0.621)
  for (const s of [-1, 1]) {
    const l = s < 0 ? 0.16 : m + 4.784,
      r = s < 0 ? m - 4.784 : f.w - 0.227
    k.bay(f, l, r, y + 0.181, t - 0.356, 0.098, s < 0 ? 4 : 2, 5)
    k.bar(f, (l + r) / 2, t + 0.147, 0.117, r - l, 0.969, 0.23, 0xe6e4d8)
    if (s < 0) {
      for (const [h, c] of [
        [-0.173, 0x006d51],
        [0.047, 0xed4d21],
        [0.27, 0xe98e32],
      ])
        k.bar(f, (l + r) / 2, t + h, 0.26, r - l, 0.172, 0.057, c)
      patch(
        k.name('7 ELEVEN', '#faf7ed', '#065841', 126, 48),
        f,
        l + 2.06,
        r - 2.19,
        t - 0.36,
        t + 0.605,
        0.306,
      )
    } else board(k, f, ['나우텔레콤', '#f4f0e6', '#e57528'], l + 0.5, r - 2, t - 0.146, 0.657)
  }
}

function shop(k: Kit, f: Wall, l: number, r: number, y: number, bank = false, cafe = false) {
  k.bay(
    f,
    l,
    r,
    y + 0.167,
    y + 3.216,
    0.111,
    bank ? 'civil' : cafe ? 'dining' : 3,
    Math.max(3, Math.round((r - l) / 1.587)),
  )
  k.bar(f, l, (y + 6.1) / 2, 0.117, 0.338, 6.1 - y, 0.347, stone)
  k.bar(f, (l + r) / 2, y + 2.529, 0.15, r - l, 0.102, 0.112, 0xbdc2bc)
  if (bank) {
    board(k, f, ['NH 양산농협', '#22516a'], l + 0.14, r - 0.14, y + 3.245, 0.907)
    k.bar(f, (l + r) * 0.5, y + 2.949, 0.657, r - l, 0.22, 1.3, 0x2a7d7b)
    k.bar(f, (l + r) * 0.5, y + 2.799, 1.25, r - l, 0.318, 0.149, 0x2a7777)
  } else k.bar(f, (l + r) * 0.5, y + 3.798, 0.073, r - l, 0.739, 0.158, 0x716864)
}

function streetWall(k: Kit, b: Building) {
  const walls = sides(b)
  gate(k, walls[4], 1.328)
  const y = deckLevel(b)
  for (const i of [1, 2, 3, 5, 6, 7, 8, 9]) {
    const f = walls[i]
    k.bar(f, f.mid, y - 0.031, 0.047, f.w + 0.051, 0.21, 0.162, 0x9a928f)
    if (i === 9) continue
    for (let j = 0; j < 8; j++)
      patch(k.detail, f, 0, f.w, 0.624 + 0.639 * j, 0.651 + 0.639 * j, 0.03, 0x8f8883)
    if (i === 3 || i === 5) continue
    const n = Math.max(1, Math.round(f.w / 9))
    for (let j = 0; j < n; j++) {
      const l = (j * f.w) / n,
        r = ((j + 1) * f.w) / n
      const bank = (i === 6 && j === 0) || i === 7 || (i === 8 && j === n - 1)
      if (i === 8 && j < n - 1) {
        if (j > 0) k.windows(f, l + 1.1, r - 0.7, 2.391, 3.775, 5, 0.117)
        k.bar(f, l, 2.919, 0.052, 0.127, 6.11, 0.211, 0x999792)
      } else
        shop(
          k,
          f,
          l + 0.145,
          r - 0.145,
          k.base(f, (l + r) / 2) + 0.191 + (i < 3 ? 0.585 : 0),
          bank,
          i === 6 || (i === 2 && j < 2),
        )
    }
  }
  const north = walls[2]
  board(k, north, ['노브랜드 버거', '#f1b535', '#3f2821'], 0.28, north.w * 0.25 - 0.36, 4.581, 1.096)
  board(k, north, ['터미널약국', '#347354'], north.w * 0.25 + 0.31, north.w * 0.5 - 0.19, 4.653, 1.046)
  const g = walls[6]
  board(
    k,
    g,
    ['S T A R B U C K S   C O F F E E', '#f4f0e8', '#006042'],
    g.w * 0.25 + 0.2,
    g.w * 0.75 - 0.24,
    4.071,
    1.25,
  )
  k.bar(g, g.w * 0.25 + 1.096, 2.52, 0.296, 2.039, 3.448, 0.18, 0x684d42)
  const m = g.w * 0.875
  board(k, g, ['오늘은대패', '#4d3c2e'], m - 3.816, m + 3.793, k.base(g, m) + 3.37, 1.067)
}

export function intercity(k: Kit, b: Building) {
  deck(k, b)
  streetWall(k, b)
  coachYard(k)
  lightStreet(k)
}
