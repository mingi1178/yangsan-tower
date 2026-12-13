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
    .filter((r) => r.mode === 'walk')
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
  // Lightly barrel-vaulted roof, bottom trusses and skylights.
  const cap = (z: number) => 7.93 - 0.0152 * z * z
  for (let i = -11; i < 11; i++) {
    b.line([-86, cap(i), i], [-86, cap(i + 1), i + 1], 191, 0.217, 0xd8dddc, -95.5)
  }
  for (let x = -86; x <= 105; x += 4.79) {
    for (let i = -11; i < 11; i += 2)
      frame.beam([x, cap(i) + 0.256, i], [x, cap(i + 2) + 0.256, i + 2], 0.11, 0x9eaaae, 0.108)
    frame.beam([x, 5.96, -10.35], [x, 5.96, 10.35], 0.105, 0xbdbfb8)
    for (let i = -10; i < 10; i += 2) {
      frame.beam([x, 5.98, i], [x, cap(i + 1) - 0.067, i + 1], 0.083, 0xc8c9bd)
      frame.beam([x, cap(i + 1) - 0.067, i + 1], [x, 5.98, i + 2], 0.083, 0xc8c9bd)
    }
  }
  for (const x of [-65, -37, 45, 73]) {
    box(x, 8.36, 0, 15.3, 0.53, 3.76, 0xa0adb1)
    glazing.box(x, 8.63, 0, 14.71, 0.18, 3.53, 0x6e99a6)
    for (let k = -6; k <= 6; k += 2) frame.box(x + k, 8.76, 0, 0.068, 0.09, 3.53, 0xced7d4)
  }
  // The central curtain wall projects on both sides. Western concourse follows the mapped exit.
  for (const side of [-1, 1]) {
    const z = side * 13.48
    box(1, -4.8, side * 11.92, 33, 9, 3.8, light)
    glazing.box(1, 0.02, z, 32.91, 14.39, 0.98, blue)
    for (let i = -15; i < 18; i += 1.94) box(i, 0, z + side * 0.55, 0.082, 14.38, 0.172, inox)
    for (let i = -7; i < 8; i += 1.56) box(1, i, z + side * 0.58, 33, 0.086, 0.224, inox)
    box(1, 7.56, side * 7.1, 34.23, 0.46, 15.23, 0xd6d9d6)
    box(1, 7.91, side * 7.1, 34.43, 0.21, 15.35, 0x9ba8ae)
    label(
      station,
      [1, 4.92, z + side * 0.84],
      13.4,
      2.49,
      side === 1 ? 0 : Math.PI,
      '② 남양산역',
      'Namyangsan Station',
      '#224551',
      '#ffffff',
      0.44,
    )
  }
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
