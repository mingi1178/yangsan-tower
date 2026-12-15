import type { Point } from '../model'
import { type Kit, type Wall, patch, wallAt, chalk, shade, steel } from './buildingKit'
import { frame } from './architecturalKit'
import type { Obstacles } from './collision'
import { solar } from './solarPanel'

type Campus = ReturnType<typeof frame>

function schoolGate(k: Kit, s: Campus, x: number, z: number, name: string) {
  const { at, box } = s
  const { solid, detail, bar, windows } = k
  const [X, , Z] = at(x, 0, z)
  const y = k.height(X, Z)
  const f = wallAt(at(x - 2.391, 0, z), at(x - 4.465, 0, z))
  // A short projecting entrance plate, dark fluted ribs and white trim.
  const plaque = 0x48505a
  bar(f, 1.037, y + 1.732, 0.02, 2.213, 3.56, 0.682, plaque)
  bar(f, 1.037, y + 3.49, 0.05, 2.436, 0.144, 0.891, steel)
  for (let a = 0; a < 12; a++) bar(f, 0.113 + 0.165 * a, y + 1.7, 0.383, 0.048, 3.423, 0.094, 0x798384)
  bar(f, 1.036, y + 2.217, 0.417, 2.188, 0.59, 0.134, shade)
  patch(k.name(name, '#263d39', '#ece7ae', 218, 38), f, 0.036, 2.086, y + 2.053, y + 2.396, 0.494)
  const address = name.startsWith('금오') ? '97' : '105'
  patch(k.name(address, '#183d8a', '#ffffff', 73, 44), f, 0.638, 1.425, y + 2.598, y + 3.079, 0.53)
  // Gatehouse and retracted accordion fence beside the opening.
  const booth = wallAt(at(x + 7.6, 0, z + 1.56), at(x + 4.8, 0, z + 1.56))
  const c = x + 6.19
  box(c, y + 1.421, z + 2.99, 2.792, 3.431, 2.853, 0xe3dfd6)
  box(c, y + 3.222, z + 2.99, 3.232, 0.332, 3.512, 0x87898a)
  windows(booth, 0.19, 2.61, y + 1.002, y + 2.17, 3, 0.136, chalk, 0x476777)
  windows(
    wallAt(at(c - 1.404, 0, z + 1.583), at(c - 1.404, 0, z + 4.364)),
    0.253,
    2.49,
    y + 1.023,
    y + 2.17,
    3,
  )
  for (let j = 0; j < 9; j++) {
    const u = x + 4.148 - 0.227 * j
    for (const side of [-1, 1])
      detail.beam(at(u, y + 0.167, z), at(u + side * 0.279, y + 1.197, z), 0.042, steel)
    solid.cylinder(...at(u, y + 0.011, z), 0.055, 1.308, steel, 8)
  }
  bar(booth, 1.4, y + 2.778, 0.286, 3.019, 0.227, 0.774, 0xacb5bb)
  k.lights.box(...at(c, y + 2.651, z + 1.111), 2.27, 0.053, 0.09, 0xffe1ab, s.angle)
  k.entranceGlow(booth, 1.4, 3.437)
  // Vary the sidewalk width with the street angle. Keep the gatehouse
  // inside the fence and drop the kerb where the two entrances cross it.
  const first = name.startsWith('금오')
  const curb = (u: number, inner: boolean) => {
    const v = inner ? z + 0.304 : first ? -62.25 + 0.018 * u : -53.78 - 0.026 * u
    const p = at(u, 0, v)
    const ramp = Math.min(1, Math.max(0, Math.abs(u - x) - 4.053))
    p[1] = k.height(p[0], p[2]) + 0.101 + 0.128 * ramp
    return p
  }
  for (let j = -30; j < 30; j++) {
    const u = x + 1.519 * j,
      v = u + 1.519
    const a = curb(u, false),
      b = curb(v, false)
    solid.line([a[0], a[1] - 0.097, a[2]], [b[0], b[1] - 0.097, b[2]], 0.184, 0.21, 0xb0b0ac)
    detail.quad(a, curb(u, true), curb(v, true), b, j % 2 === 0 ? 0xb1a596 : 0xb8afa0)
  }
  for (const sign of [-1, 1]) {
    for (let j = 0; j < 21; j++) {
      const u = x + sign * (4.791 + 1.94 * j)
      const [x1, , z1] = at(u, 0, z)
      const ground = k.height(x1, z1)
      box(u, ground + 0.701, z, 0.103, 1.421, 0.119, 0x707b7b)
      if (j === 20) break
      const t = u + 0.97 * sign
      k.obstacles.add(
        'school-rail',
        at(u, ground, z),
        at(u + 1.94 * sign, ground, z),
        0.121,
        -0.1,
        1.403,
      )
      for (const h of [0.169, 1.37]) box(t, ground + h, z, 1.959, 0.058, 0.061, steel)
      for (let i = 1; i < 8; i++)
        detail.beam(
          at(u + sign * 0.24 * i, ground + 0.181, z),
          at(u + sign * 0.24 * i, ground + 1.374, z),
          0.026,
          steel,
        )
    }
  }
}

function glazedBridge(k: Kit, obs: Obstacles, f: Wall, y: number, w: number, rise: number) {
  const { bar, windows, solid, detail } = k
  const q = wallAt(f.at(f.w, 0, -w), f.at(0, 0, -w))
  bar(f, f.mid, y, -w / 2, f.w + 0.154, 0.39, w + 0.22, 0xc6c7bb)
  bar(f, f.mid, y + rise, -w / 2, f.w + 0.27, 0.307, w + 0.624, 0xe0dfd9)
  for (const side of [q, f]) {
    bar(side, side.mid, y + 0.543, 0, side.w, 1.079, 0.118, 0xc6c6bd)
    windows(
      side,
      0.021,
      f.w - 0.021,
      y + 1.036,
      y + rise - 0.148,
      Math.max(1, Math.round(f.w / 1.118)),
      0.104,
      steel,
      0x395d6b,
    )
    patch(detail, side, 0, side.w, y + rise - 0.574, y + rise - 0.524, 0.121, chalk)
    const bays = Math.ceil(side.w / 6)
    for (let j = 1; j < bays; j++) {
      const u = (j * f.w) / bays,
        p = side.at(u, y, -0.248)
      const bottom = k.height(p[0], p[2]) - 0.241
      solid.cylinder(p[0], bottom, p[2], 0.234, y - bottom, 0x9ca4a7, 9)
      bar(side, u, y + rise * 0.5, 0.081, 0.136, rise, 0.175, steel)
    }
  }
  obs.add('school-link', f.at(0, y, -w / 2), f.at(f.w, y, -w / 2), w, y - 0.193, y + rise + 0.159)
}

export function schoolLinks(k: Kit, obs: Obstacles) {
  const { solid, detail, height } = k
  const site = (x: number, z: number, angle: number) => frame(solid, x, z, (angle * Math.PI) / 180)
  const ge = site(321, 497, -39.6),
    se = site(241, 550, -37.1),
    north = site(62, -721, 5.96),
    sap = site(465, -635, 6.53),
    nw = site(-783, -907, 46.7)
  const ground = (s: Campus, u: number, v: number) => {
    const [x, , z] = s.at(u, 0, v)
    return height(x, z)
  }
  // Second-storey floors, in metres above the yard below each link.
  const bridge = (s: Campus, u: number, v: number, end: number, up: number, w = 3.84, h = 3.578) =>
    glazedBridge(k, obs, wallAt(s.at(u, 0, v), s.at(u, 0, end)), ground(s, u, (v + end) / 2) + up, w, h)
  bridge(ge, 22.915, -29.235, -0.493, 4.316, 5.262)
  bridge(north, 53.81, 30.75, 36.875, 3.66)
  bridge(north, 56.56, 55.604, 66.915, 3.66)
  bridge(north, -22.69, -92.954, -81.322, 3.66, 4.521)
  bridge(sap, -34.782, -30.622, -14.869, 4.2, 4.27)
  bridge(sap, 11.471, -30.43, -14.682, 4.1, 4.274)
  bridge(sap, -30.42, 8.07, 14.68, 3.7, 3.659)
  bridge(nw, -83.454, 34.657, 42.21, 3.68, 4.421)

  // Open trellis in the central courtyard behind the main building.
  const court = ground(ge, -10.2, -32.7)
  for (let i = 0; i <= 8; i++) {
    const x = -18.76 + i * 2.131
    ge.box(x, court + 4.066, -32.746, 0.251, 0.422, 13.731, chalk)
    if (i % 4 !== 0) continue
    for (const v of [-38.73, -26.74]) ge.box(x, court + 1.803, v, 0.277, 4.414, 0.281, 0x93989b)
  }
  for (const v of [-38.73, -26.74]) ge.box(-10.237, court + 3.651, v, 17.539, 0.35, 0.191, steel)
  for (let j = 0; j < 5; j++)
    ge.box(
      -10.364,
      court + 0.17 + 0.189 * j,
      -35.99 - j * 0.636,
      16.667,
      0.339 + 2 * 0.189 * j,
      0.669,
      0xc49f77,
    )
  const patchPath = (s: Campus, u: number, v: number, w: number, d: number, color: number) => {
    const cols = Math.ceil(w / 3),
      rows = Math.ceil(d / 3)
    const pt = (i: number, j: number): Point => {
      const a = s.at(u + (i * w) / cols, 0, v + (j * d) / rows)
      a[1] = height(a[0], a[2]) + 0.098
      return a
    }
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++)
        detail.quad(pt(i, j), pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j), color)
  }
  patchPath(ge, 3.84, -58.26, 7.18, 18.26, 0xc89879)
  patchPath(ge, -24, -58.08, 18.493, 3.27, 0xc49977)
  patchPath(ge, -28, -40, 44.781, 17.154, 0xb4b7ae)
  patchPath(se, -8.67, -49.96, 6.55, 33.67, 0xc89a7b)
  schoolGate(k, ge, 7.352, -58.35, '금오초중학교')
  schoolGate(k, se, -5.891, -50.2, '석산초등학교')

  // Blue and white temporary shelters on the south touchline of
  // Seongsan, in front of the name high on Beomeo's gym.
  const west = site(-550, -391, -43.15)
  const line = ground(west, 52.4, 4.67) - 0.49
  for (const u of [49.3, 55.48]) {
    const v = 4.67
    for (const s of [-1, 1])
      for (const t of [-1, 1])
        solid.beam(
          west.at(u + 2.924 * s, line - 0.059, v + 1.262 * t),
          west.at(u + 2.924 * s, line + 2.892, v + 1.262 * t),
          0.071,
          steel,
        )
    for (const sign of [-1, 1]) {
      const x = u + 3.027 * sign
      solid.quad(
        west.at(u - 3.027, line + 2.875, v + 1.426 * sign),
        west.at(u - 2.119, line + 3.915, v),
        west.at(u + 2.119, line + 3.915, v),
        west.at(u + 3.027, line + 2.875, v + 1.426 * sign),
        0x3c78be,
      )
      solid.tri(
        west.at(x, line + 2.875, v - 1.426),
        west.at(x, line + 2.875, v + 1.426),
        west.at(u + 2.119 * sign, line + 3.915, v),
        chalk,
      )
      west.box(u, line + 2.801, v + 1.401 * sign, 6.061, 0.194, 0.04, 0x34588d)
    }
  }
  for (let i = 0; i < 17; i++) {
    const u = 2.44 + 4.258 * i
    west.box(u, line + 2.371, 8.74, 0.097, 4.563, 0.098, 0x40746b)
    if (i === 0) continue
    const point = (x: number, h: number) => west.at(x, line + h, 8.74)
    k.net.quad(
      point(u - 4.258, 0.648),
      point(u - 4.258, 4.611),
      point(u, 4.611),
      point(u, 0.648),
      0x407b71,
      1,
      1,
      7.66,
      6.1,
    )
    for (const h of [0.609, 1.987, 4.618])
      west.box(u - 2.129, line + h, 8.74, 4.313, 0.068, 0.068, 0x40746b)
  }
  // Covered walkway and the long solar rack on the west of Nambu.
  const walk = ground(north, -71.5, 50.6) - 0.56
  for (let i = 0; i <= 9; i++) {
    const v = 27.59 + 5.113 * i
    for (const x of [-73.14, -69.82]) north.box(x, walk + 1.918, v, 0.182, 5.13, 0.192, steel)
  }
  north.box(-71.48, walk + 4.372, 50.601, 4.31, 0.433, 46.149, 0xbfcacc)
  solar(
    detail,
    (u, y, v) => north.at(u - 71.48, y, v + 50.601),
    north.angle,
    4.17,
    45.817,
    walk + 4.664,
  )
}
