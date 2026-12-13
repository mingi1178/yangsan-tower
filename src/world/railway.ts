import * as T from 'three'
import type { Height, Point, Route } from '../model'
import { Batch, surface } from './batch'
import { mix3, move, signedYaw, strip } from './transport'
import type { Obstacles } from './collision'
import { Path } from '../sim/path'
import { label, litSurface } from './signs'

const concrete = 0xc2c5c1,
  light = 0xe3e5e0,
  blue = 0x3c5e6f,
  inox = 0xb7c3c8,
  teal = 0x267763,
  brass = 0x785f44,
  slate = 0x6b747a
export function railway(
  parent: T.Scene,
  routes: Pick<Route, 'mode' | 'width' | 'points'>[],
  height: Height,
  low: boolean,
  obstacles: Obstacles,
) {
  const group = new T.Group()
  group.name = 'Line 2'
  const way = new Batch(),
    cables = new Batch(),
    hardware = new Batch()
  // A shared viaduct follows the midpoint of the two independently mapped centre lines.
  const [one, two] = routes.filter((r) => r.mode === 'rail').map((r) => new Path(r.points.slice(1, -1)))
  if (!one || !two) return null
  const pair = one.points.map((p) => mix3(p, two.at(two.project(p[0], p[2])), 0.5))
  const mid = new Path(pair)
  const beam = (w: number, dy: number, k: number, c: number) => strip(way, pair, w, dy, k, c)
  beam(9.8, -0.27, 0, 0x73726e)
  beam(7.42, -1.98, 0, 0x9da7a8)
  for (let i = 1; i < pair.length; i++) {
    const a = pair[i - 1],
      b = pair[i]
    obstacles.add('metro', a, b, 10.2, -2.17, 1.32)
    obstacles.add('catenary', a, b, 10.85, 1.32, 7.39)
    if (Math.abs(a[2] - 119) < 88) continue
    for (const k of [-1, 1]) {
      way.line(a, b, 0.36, 1.23, light, 4.86 * k)
      way.line(move(a, 0, 0, -1.02, 0), move(b, 0, 0, -1.02, 0), 1.96, 0.95, concrete, 3.97 * k)
      way.line(move(a, 0, 0, -2.1, 0), move(b, 0, 0, -2.1, 0), 1.28, 1.26, 0xb4b8b8, 3.29 * k)
      way.line(move(a, 0, 0, 0.74, 0), move(b, 0, 0, 0.74, 0), 0.12, 0.08, 0x93a998, 5.062 * k)
    }
  }
  const paths = routes
    .filter((r) => r.mode === 'walk' || r.mode === 'cycle')
    .map((r) => ({ path: new Path(r.points), radius: (r.width ?? 3) / 2 + 2.08 }))
  for (let u = 17; u < mid.length; u += 32) {
    const p = mid.at(u),
      a = signedYaw(mid.at(u - 0.6), mid.at(u + 0.6))
    if (
      Math.abs(p[2] - 119) < 90 ||
      Math.abs(p[2] + 298) < 22 ||
      Math.abs(p[2] - 676) < 14 ||
      Math.abs(p[2] - 594) < 10 ||
      Math.abs(p[2] + 965) < 16 ||
      paths.some(({ path, radius }) => {
        const near = path.at(path.project(p[0], p[2]))
        return Math.hypot(near[0] - p[0], near[2] - p[2]) < radius
      })
    )
      continue
    const foot = height(p[0], p[2]) - 0.7
    obstacles.add('metro-pier', move(p, a, -1.44, 0, 0), move(p, a, 1.44, 0, 0), 2.96, foot - p[1], -2)
    way.cylinder(p[0], foot, p[2], 1.28, p[1] - foot - 2.86, concrete, 10, 1.46)
    way.box(...move(p, a, 0, -2.67, 0), 2.31, 1.42, 8.69, concrete, a)
    for (const f of [-1, 1])
      way.beam(move(p, a, 0, -4.9, f * 0.66), move(p, a, 0, -2.91, f * 3.55), 1.49, 0xb7bab5, 1.1)
  }
  for (const path of [one, two]) {
    const p = path.points
    // Railhead Y is also the reference for bogies, wire height and the tracking controller.
    strip(hardware, p, 2.48, -0.188, 0, 0x77746d)
    for (const side of [-1, 1]) {
      strip(hardware, p, 0.158, 0.012, side * 0.718, 0xb9bbba)
      strip(hardware, p, 0.263, -0.084, side * 0.718, 0x484343)
      for (let i = 1; i < p.length; i++)
        hardware.line(
          move(p[i - 1], 0, 0, -0.166, 0),
          move(p[i], 0, 0, -0.166, 0),
          0.1,
          0.162,
          brass,
          side * 0.718,
        )
    }
    let prev: Point | undefined, prev2: Point | undefined
    for (let s = 0; s <= path.length; s += 4.2) {
      const a = path.at(s),
        l = move(a, 0, 0, 5.17, 0),
        r = move(a, 0, 0, 5.58 + 0.39 * (0.5 + 0.5 * Math.cos((s / 34) * Math.PI * 2)), 0)
      if (prev && prev2) {
        cables.beam(prev, l, 0.038, 0x444a4a)
        cables.beam(prev2, r, 0.025, 0x49494a)
      }
      cables.beam(l, r, 0.019, 0x53555a)
      prev = l
      prev2 = r
    }
    for (let s = 0.4; s < path.length; s += 0.79) {
      const a = path.at(s),
        az = signedYaw(path.at(s - 0.45), path.at(s + 0.45))
      hardware.box(...move(a, az, 0, -0.196, 0), 0.219, 0.116, 2.27, 0xb4b5ad, az, 0.72, false)
      if (!low)
        for (const f of [-1, 1]) {
          const q = move(a, az, 0, -0.089, f * 0.897)
          hardware.box(...q, 0.14, 0.092, 0.142, 0x424440, az, 0.73, false)
        }
    }
  }
  for (let s = 12; s < mid.length; s += 34) {
    const p = mid.at(s)
    if (Math.abs(p[2] - 117) < 95) continue
    const angle = signedYaw(mid.at(s - 0.7), mid.at(s + 0.7)),
      support = (z: number, h: number) => move(p, angle, 0, h, z)
    for (const k of [-1, 1]) {
      way.box(...support(4.89 * k, 3.49), 0.23, 7.03, 0.24, 0x848f95, angle)
      cables.beam(support(4.82 * k, 4.68), support(k * 3.21, 6.81), 0.095, 0x96a29f)
      cables.beam(support(k * 2.1, 5.17), support(k * 2.1, 6.95), 0.068, 0x636a6c)
      cables.box(...support(k * 2.1, 6.5), 0.15, 0.53, 0.17, 0x436462, angle)
    }
    way.beam(support(-5.22, 6.95), support(5.22, 6.95), 0.228, 0x9fa7a7, 0.203)
  }
  way.add(group, surface(), 'paired-viaduct')
  hardware.add(group, surface(), 'permanent-way', false)
  cables.add(group, surface(), 'catenary', false)
  parent.add(group)
  return makeStation(group)
}

function makeStation(parent: T.Group) {
  const station = new T.Group()
  station.position.set(-439.1, 16.2, 119.61)
  station.rotation.y = 1.46265
  station.name = '남양산역'
  const b = new Batch(),
    glazing = new Batch(),
    lamp = new Batch(),
    frame = new Batch()
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, c: number) =>
    b.box(x, y, z, w, h, d, c)
  box(9, -1.01, 0, 191, 1.36, 20.47, 0x9ca9ac)
  box(9, -4.98, 0, 190, 6.8, 18.67, 0xd5d9d7)
  box(9, -8.57, 0, 190.64, 0.48, 19.87, 0x9ca5a5)
  for (let x = -78; x < 104; x += 16) {
    box(x, -9.15, 0, 2.65, 1.13, 18.4, 0x9a9e9b)
    for (const k of [-1, 1]) box(x, -13.71, k * 5.68, 2.41, 9.82, 2.82, 0xb9beba)
  }
  for (const f of [-1, 1]) {
    box(9, 0.36, 6.95 * f, 189, 1.49, 6.44, 0xc2cacc)
    box(9, 1.14, 4.46 * f, 188, 0.044, 0.51, 0xe4ba47)
    glazing.box(9, 3.58, f * 10.17, 188, 4.81, 0.15, 0x345669)
    glazing.box(9, -4.65, f * 9.43, 186, 2.27, 0.11, blue)
    for (let i = -84; i <= 103; i += 3.38) {
      box(i, 3.26, 10.27 * f, 0.083, 5.88, 0.15, inox)
      box(i, -4.32, 9.51 * f, 0.11, 2.48, 0.12, inox)
      if (Math.abs(i % 10.14) < 1.7) {
        box(i, 3.43, 8.65 * f, 0.31, 5.51, 0.37, light)
        box(i, -0.27, 10.32 * f, 0.25, 4.09, 0.3, light)
      }
    }
    for (let i = 0; i < 6; i++) box(9, 0.99 + i * 0.923, 10.29 * f, 189, 0.092, 0.14, inox)
    for (const y of [-1.53, -0.87, -0.21, 0.45]) box(9, y, 10.15 * f, 190, 0.67, 0.47, 0xd2d7d8)
    box(9, -0.18, f * 10.418, 190, 0.052, 0.1, 0x667782)
    box(9, 6.09, f * 10.29, 190, 0.21, 0.3, teal)
    // Platform screen doors and glass end walls. The clear running envelope is 3.74 m from centre.
    glazing.box(4, 2.47, f * 3.93, 164, 2.34, 0.059, 0x47707b)
    box(4, 1.32, f * 3.932, 164, 0.37, 0.168, slate)
    box(4, 3.82, f * 3.948, 164, 0.55, 0.229, 0xe9eae2)
    box(4, 3.61, f * 3.813, 164, 0.076, 0.058, 0x649450)
    for (let i = -77.69; i <= 86; i += 1.44) frame.box(i, 2.62, f * 3.924, 0.1, 2.46, 0.159, 0xe3e6e1)
    for (let i = -70; i < 97; i += 22) {
      lamp.box(i, 5.57, 6.23 * f, 10.22, 0.13, 0.37, 0xffedc3)
      label(
        station,
        [i, 3.86, 3.799 * f],
        3.41,
        0.408,
        f === 1 ? Math.PI : 0,
        '242  남양산   Namyangsan',
        '',
        '#ebece7',
        '#234943',
        0.22,
      )
    }
    for (const z of [10.37, 4.64]) {
      box(9, 6.08, z * f, 191, 0.18, 0.32, 0xb1b9bd)
    }
  }
  // A high central vault, two shoulders and two low platforms. Each
  // concave end is closed independently, so no horizontal slab cuts the arch.
  for (const [left, right, rise, r] of [
    [-86, -49, 0, 11],
    [-49, -18, 1.11, 11.48],
    [-18, 20, 3.03, 14.47],
    [20, 52, 1.11, 11.48],
    [52, 105, 0, 11],
  ]) {
    const w = right - left,
      mid = (right + left) * 0.5
    const crest = (z: number) => 7.92 + rise - 1.75 * (z / r) ** 2
    const roof = (x: number, i: number, y = 0.0): Point => [x, crest((i * r) / 10) + y, (i * r) / 10]
    for (let i = -10; i < 10; i++) {
      b.quad(roof(left, i), roof(left, i + 1), roof(right, i + 1), roof(right, i), 0xd8d7ce)
      for (const x of [left + 0.034, right - 0.034]) {
        const q = roof(x, i),
          p = roof(x, i + 1)
        b.quad([x, 6, q[2]], q, p, [x, 6, p[2]], 0xc5c6c2)
        frame.beam(q, p, 0.164, 0x8b969b)
      }
    }
    const n = Math.ceil(w / 1.16)
    for (let j = 1; j < n; j++) {
      const x = left + (j * w) / n
      for (let i = -10; i < 10; i += 2)
        frame.beam(roof(x, i, 0.031), roof(x, i + 2, 0.031), 0.052, 0xabafad, 0.058)
      if (j % 4 !== 0) continue
      frame.beam([x, 5.96, -10.35], [x, 5.96, 10.35], 0.105, 0xbdbfb8)
      for (let i = -8; i < 8; i += 2)
        for (const step of [0, 2])
          frame.beam([x, 5.98, ((i + step) * r) / 10], roof(x, i + 1, -0.069), 0.083, 0xc8c9bd)
    }
    for (const side of [-1, 1]) {
      box(mid, 6.05 + rise * 0.5, side * (r - 0.26), w + 0.08, 0.37 + rise, 0.41, 0x949d9e)
      box(mid, 6.11 + rise, r * side, w + 0.17, 0.16, 0.47, 0xe3e1d9)
      if (left === -18) continue
      // Sandwich panel spandrels above and below two rows of glazing.
      const pier = (u: number, low: number, high: number, width: number, front: number) => {
        box(u, (low + high) * 0.5, side * front, width, high - low, 0.22, 0xdcdad2)
      }
      const shoulder = rise > 0
      const p = side * 10.65
      for (let j = 0; j < 4; j++) pier(mid, -3.27 + j * 0.638, -2.686 + j * 0.638, w - 0.08, 10.548)
      for (let j = 0; j < 3; j++) pier(mid, -0.75 + j * 0.65, -0.153 + j * 0.65, w - 0.08, 10.552)
      for (let j = 0; j < (shoulder ? 2 : 3); j++)
        pier(mid, 5.5 - j * 0.698, 6.13 - j * 0.698, w - 0.08, 10.545)
      for (const x of [left + 1.27, right - 1.27]) {
        pier(x, -5.1, 6.15, 2.59, 10.59)
        const s = x < mid ? 1 : -1
        b.tri([x + s * 1.26, 1.17, p], [x + s * 1.26, 5.52, p], [x + s * 4.41, 5.52, p], 0xdcdad2)
      }
      for (const y of [1.27, 4.73]) box(mid, y, side * 10.46, w - 0.28, 0.126, 0.106, 0x899398)
      for (let j = 0; j < 4; j++) box(mid, -5.74 + j * 0.64, side * 9.595, w, 0.082, 0.21, 0x9babb3)
      lamp.box(mid, 5.35, side * 10.07, w - 0.67, 0.153, 0.112, 0xc0f6df)
      if (shoulder) {
        glazing.box(mid, 6.53, side * 10.86, w - 0.33, 1.01, 0.184, 0x34474c)
        box(mid, 6.01, side * 11.03, w, 0.21, 0.38, 0xced1cf)
      }
    }
  }
  // The central curtain wall projects on both sides. Western concourse follows the mapped exit.
  for (const side of [-1, 1]) {
    const z = side * 13.48
    box(1, -4.8, side * 11.92, 33, 9, 3.8, light)
    glazing.box(1, 0.02, z, 32.91, 14.39, 0.98, blue)
    for (let i = -15; i < 18; i += 1.94) box(i, 0, z + side * 0.55, 0.082, 14.38, 0.172, inox)
    for (let i = -7; i < 8; i += 1.56) box(1, i, z + side * 0.58, 33, 0.086, 0.224, inox)
    for (const k of [-1, 1]) box(1 + 16.87 * k, -0.61, z - 0.88 * side, 0.69, 15.46, 3.14, 0xb9bdb9)
    box(1, 7.39, z + 0.446 * side, 34.49, 0.37, 0.59, 0xdee0dc)
    box(1, 7.99, z + 0.19 * side, 34.43, 1.2, 0.51, 0x819196)
    box(-6.95, 4.45, z + side * 0.92, 1.71, 1.71, 0.242, 0xdba95a)
    label(
      station,
      [1.32, 4.28, z + side * 0.87],
      14.53,
      3.77,
      side === 1 ? 0 : Math.PI,
      '남양산역',
      'Namyangsan  南梁山',
      '#2e4547',
      '#ffffff',
      0.44,
    )
  }
  // Ochre annex visible on the riverside. Its support columns remain
  // behind the separate cycleway leading to the footbridge.
  box(-4.52, -5.93, 17.64, 30.21, 7.37, 8.25, 0xbc8654)
  box(-4.52, -2.19, 17.64, 30.73, 0.33, 8.79, 0xbcbeb7)
  box(-4.52, -2.01, 17.64, 29.89, 0.12, 8.17, 0x858a87)
  for (let i = 0; i < 8; i++) box(-4.52, -9.14 + i * 0.95, 21.796, 30.22, 0.062, 0.067, 0x876449)
  for (let j = -18; j < 11; j += 2.56) box(j, -5.9, 21.786, 0.041, 7.29, 0.055, 0xa57350)
  for (const [x, w] of [
    [-16.83, 2.26],
    [-10.41, 5.14],
    [-1.5, 2.42],
    [4.21, 1.24],
    [8.06, 1.33],
  ]) {
    glazing.box(x, -5.46, 21.883, w, 1.53, 0.127, 0x354a50)
    box(x, -5.46, 21.968, w, 0.093, 0.12, 0x88867d)
  }
  for (let x = -17; x < 12; x += 6.34) {
    box(x, -13.66, 19.6, 0.74, 8.75, 1.56, 0xada99e)
    box(x, -1.52, 15.2, 4.2, 0.72, 1.82, inox)
    for (let i = -1; i <= 1; i++) box(x + 0.91 * i, -1.12, 15.34, 0.62, 0.122, 1.17, slate)
  }
  for (const s of [-1, 1]) box(-4.52, -1.8, 17.64 + s * 4.21, 30.69, 0.51, 0.246, 0xb2b7b5)
  box(10, -5.78, -31, 9.61, 0.77, 34.83, 0xbabdb8)
  glazing.box(10, -3.53, -30.92, 9.11, 3.84, 34, 0x517483)
  box(10, -1.43, -30.92, 9.69, 0.43, 34.35, light)
  for (let k = 0; k < 13; k++) box(10, -3.64, -15.3 - k * 2.59, 9.3, 4.41, 0.11, inox)
  box(10, -10.21, -46, 11.35, 17.56, 7.7, 0xc4cdcd)
  for (let j = 0; j < 22; j++) box(4.3 + j * 0.511, -17.83 + j * 0.226, -48, 1.11, 1.45, 5.64, 0xb4bdc2)
  box(10, -0.77, -46, 12.5, 0.68, 8.66, 0xe0e1da)
  label(station, [10, -3.42, -49.91], 6.79, 1.77, Math.PI, '② 남양산역', 'Namyangsan', '#304e56')
  b.add(station, surface(), 'station-shell')
  frame.add(station, surface(), 'station-trusses')
  const windows = litSurface(0.085)
  glazing.add(station, windows, 'wind-screens')
  const signs = litSurface(0.75)
  lamp.add(station, signs, 'platform-lights', false)
  parent.add(station)
  return { station, windows, signs }
}
