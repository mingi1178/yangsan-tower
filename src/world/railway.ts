import * as T from 'three'
import type { Height, Point, Route } from '../model'
import { Batch, surface } from './batch'
import { mix3, move, signedYaw, strip } from './transport'
import type { Obstacles } from './collision'
import { Path } from '../sim/path'
import { CAR_SPAN, COACHES, DOORS } from '../sim/train'
import { label, litSurface } from './signs'
import { slidingLeaves } from './metroDoors'
import { stationAccess, stationDatum } from './stationAccess'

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
  return makeStation(group, height, obstacles, low)
}

function makeStation(parent: T.Group, height: Height, obstacles: Obstacles, low: boolean) {
  const station = new T.Group()
  const { x, z, rail, angle } = stationDatum
  station.position.set(x, rail, z)
  station.rotation.y = angle
  station.name = '남양산역'
  const b = new Batch(),
    platformGlass = new Batch(),
    glazing = new Batch(),
    lamp = new Batch(),
    frame = new Batch()
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, c: number) =>
    b.box(x, y, z, w, h, d, c)
  box(9, -1.01, 0, 191, 1.36, 20.47, 0x9ca9ac)
  box(9, -3.93, 0, 190, 4.69, 18.67, 0xd5d9d7)
  box(9, -6.52, 0, 190.64, 0.48, 19.87, 0x9ca5a5)
  stationAccess(station, b, frame, glazing, lamp, height, obstacles, low)
  const indoor = litSurface(0.19)
  const platform = new Batch()
  const destinations: T.Matrix4[][] = [[], []]
  const gates = new Map<number, (open: number) => void>()
  const psd = litSurface(0.14)
  psd.transparent = true
  psd.opacity = 0.42
  psd.depthWrite = false
  psd.forceSinglePass = true
  const nameplates: T.Matrix4[] = []
  const wayfinding: T.Matrix4[] = []
  const instance = (x: number, y: number, z: number, yaw: number) =>
    new T.Matrix4().makeRotationY(yaw).setPosition(x, y, z)
  for (const f of [-1, 1]) {
    // The southernmost 13.5 m start on the transition curve. Ease the
    // platform edge back there while keeping the stop boards on the straight.
    box(15.75, 0.36, 6.95 * f, 175.5, 1.49, 6.44, 0xc2cacc)
    box(-78.75, 0.36, 7.01 * f, 13.5, 1.49, 6.32, 0xc2cacc)
    const nose = (x: number, y: number, z: number): Point => [x, y, f * z]
    b.tri(nose(-85.5, 1.105, 3.85), nose(-72, 1.105, 3.73), nose(-72, 1.105, 3.85), 0xc2cacc)
    b.quad(
      nose(-85.5, -0.385, 3.85),
      nose(-72, -0.385, 3.73),
      nose(-72, 1.105, 3.73),
      nose(-85.5, 1.105, 3.85),
      0xabb3b5,
    )
    // Narrow falloff of the platform light across the tile floor.
    for (const [left, right, a, d] of [
      [3.86, 6.39, 0.52, 1],
      [6.39, 9, 0.99, 0.83],
      [9, 10.08, 0.83, 0.47],
    ]) {
      platform.quad(
        [-85, 1.11, left * f],
        [-85, 1.11, right * f],
        [103, 1.11, right * f],
        [103, 1.11, left * f],
        0xc2c7c3,
        a,
        d,
      )
    }
    platform.box(9, 1.14, 4.46 * f, 188, 0.044, 0.51, 0xe4ba47)
    glazing.box(9, 3.58, f * 10.17, 188, 4.81, 0.15, 0x3a535a)
    glazing.box(9, -4.65, f * 9.43, 186, 2.27, 0.11, blue)
    for (let i = -84; i <= 103; i += 3.38) {
      box(i, 3.26, 10.27 * f, 0.083, 5.88, 0.15, inox)
      box(i, -4.32, 9.51 * f, 0.11, 2.48, 0.12, inox)
      if (Math.abs(i % 10.14) < 1.7) {
        box(i, 3.43, 8.65 * f, 0.31, 5.51, 0.37, light)
        box(i, -0.27, 10.32 * f, 0.25, 4.09, 0.3, light)
      }
    }
    for (let i = -83; i < 103; i += 1.69) frame.box(i, 3.58, f * 10.056, 0.068, 4.82, 0.088, 0xb7c7c6)
    for (let j = 0; j < 5; j++) frame.box(9, 1.65 + j * 1.03, 10.069 * f, 188, 0.062, 0.091, 0xadbdc2)
    for (let i = -80; i < 104; i += 8.2) {
      const accent = Math.round(i + 80) % 5 === 0
      if (Math.abs(i % 15.9) < 8.7) {
        for (const direction of [-1, 1])
          wayfinding.push(instance(i + direction * 0.067, 3.98, f * 8.59, (direction * Math.PI) / 2))
        frame.box(i, 3.98, f * 8.59, 0.118, 0.666, 2.81, 0x40505a)
        for (const z of [7.71, 9.49]) frame.box(i, 4.89, z * f, 0.067, 1.84, 0.067, 0x9faaa9)
      }
      lamp.box(i, 5.71, f * 8.94, 6.26, 0.086, 0.17, accent ? 0xcfd8c9 : 0xf7eacf)
      if (Math.abs(i) < 18 || Math.abs(i + 52) < 4) continue
      const p = i + 1.12
      frame.box(p, 2.37, 9.91 * f, 0.73, 2.29, 0.24, accent ? 0x415771 : 0x818987)
      frame.box(p, 2.92, 9.706 * f, 0.62, 0.26, 0.173, 0xb8c7c9)
      if (Math.abs(i % 4) > 2) continue
      frame.box(p, 1.62, 9.286 * f, 3.16, 0.092, 0.547, 0x7b8584)
      for (const d of [-1.12, 1.12]) frame.box(p + d, 1.368, 9.36 * f, 0.113, 0.502, 0.424, 0x97a2a2)
      frame.box(p, 1.85, 9.573 * f, 3.14, 0.39, 0.081, 0x8e9796)
    }
    for (let i = 0; i < 6; i++) box(9, 0.99 + i * 0.923, 10.29 * f, 189, 0.092, 0.14, inox)
    for (const y of [-1.53, -0.87, -0.21, 0.45]) box(9, y, 10.15 * f, 190, 0.67, 0.47, 0xd2d7d8)
    box(9, -0.18, f * 10.418, 190, 0.052, 0.1, 0x667782)
    box(9, 6.09, f * 10.29, 190, 0.21, 0.3, teal)
    // The 24 pairs on either side share the four door centres of each coach.
    // Segmented glass, narrow silver rails and yellow tactile strips remain
    // readable looking lengthwise down the platform.
    const centres: number[] = []
    let edge = -78
    const fixedPane = (end: number) => {
      const mid = (edge + end) / 2,
        span = end - edge
      platformGlass.box(mid, 2.47, f * 3.925, span, 2.32, 0.025, 0x456572)
      box(mid, 1.29, f * 3.924, span, 0.31, 0.075, slate)
      frame.box(mid, 3.32, f * 3.942, span, 0.24, 0.083, 0x506478)
      frame.box(mid, 2.24, f * 3.943, span, 0.061, 0.075, 0x93b0b3)
    }
    platform.box(4, 3.82, f * 3.948, 164, 0.55, 0.229, 0xe9eae2)
    box(4, 3.61, f * 3.813, 164, 0.076, 0.058, 0x649450)
    box(4, 3.63, f * 4.09, 164, 0.088, 0.154, 0x5c994f)
    for (let c = 0; c < COACHES; c++) {
      const coach = stationDatum.stop + (c - (COACHES - 1) / 2) * CAR_SPAN
      for (const centre of DOORS) {
        const s = coach + centre
        centres.push(s)
        fixedPane(s - 0.87)
        edge = s + 0.87
        for (const k of [-1, 1]) frame.box(s + k * 0.903, 2.35, 3.928 * f, 0.117, 2.44, 0.101, 0xc5cfd0)
        for (const k of [-1, 1]) {
          const q = s + k * 0.9
          frame.box(q, 1.144, 5.13 * f, 0.16, 0.029, 0.37, 0x356b7d)
          frame.box(q, 3.63, 4.135 * f, 0.151, 0.108, 0.074, 0xf1b840)
        }
        destinations[f === 1 ? 0 : 1].push(instance(s, 3.829, f * 4.15, f === 1 ? 0 : Math.PI))
        frame.box(s, 3.828, 4.11 * f, 1.46, 0.237, 0.06, 0x32785b)
      }
    }
    fixedPane(86)
    // The sliding plane is towards the platform, clear of the fixed posts.
    const metal = new Batch(),
      pane = new Batch()
    pane.box(0, 2.374, 4.04 * f, 0.835, 2.256, 0.017, 0x425e70)
    for (const k of [-1, 1]) {
      metal.box(k * 0.402, 2.35, 4.039 * f, 0.056, 2.4, 0.065, 0xccd4d5)
      metal.box(k * 0.427, 2.35, 4.039 * f, 0.015, 2.4, 0.069, 0x192c36)
    }
    metal.box(0, 1.243, 4.04 * f, 0.862, 0.196, 0.068, 0x65737e)
    metal.box(0, 3.462, 4.04 * f, 0.862, 0.153, 0.068, 0xb2bcbf)
    metal.box(0, 2.186, f * 4.045, 0.798, 0.062, 0.038, 0xb4c5bd)
    metal.box(0, 3.246, f * 4.043, 0.075, 0.166, 0.024, 0xf5b044)
    const bars = slidingLeaves(station, metal, indoor, 'platform-doors-' + f, centres, 0.87)
    const glass = slidingLeaves(station, pane, psd, 'door-glass-' + f, centres, 0.87)
    const slide = (open: number) => {
      bars(open)
      glass(open)
    }
    slide(0)
    gates.set(f, slide)
    for (let i = -77.73; i < 86; i += 1.48)
      if (Math.abs(i) > 52.5) frame.box(i, 2.62, f * 3.924, 0.1, 2.46, 0.159, 0xe3e6e1)
    for (let i = -84; i < 103; i += 3.14) {
      frame.box(i, 1.119, 7.12 * f, 0.017, 0.023, 6.11, 0x939e9d)
      if (!low)
        for (let j = 0; j < 11; j++)
          frame.box(i + j * 0.285, 1.179, 4.46 * f, 0.18, 0.018, 0.051, 0xf1cf5f)
    }
    for (let i = 5.07; i < 10.12; i += 1.43) frame.box(9, 1.119, i * f, 189, 0.023, 0.022, 0x96a2a0)
    for (let i = -70; i < 97; i += 22) {
      if (Math.abs(i) < 68) {
        nameplates.push(instance(i, 3.866, 3.799 * f, f === 1 ? Math.PI : 0))
        nameplates.push(instance(i, 3.866, 4.163 * f, f === 1 ? 0 : Math.PI))
      }
      lamp.box(i, 5.57, 6.23 * f, 10.22, 0.13, 0.37, 0xffedc3)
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
      // Narrow pale eave panels and individual platform lights read as
      // separate bays in the river reflection.
      const nlit = Math.round((w - 6.54) / 2.14)
      const pitch = (w - 6.54) / nlit
      for (let i = 0; i < nlit; i++) {
        const x = left + 3.27 + pitch * (i + 0.5)
        const shade = (i + Math.round(mid)) % 6 === 0
        const lampCol = shade ? 0x5f786e : i % 7 === 1 ? 0x94bcb8 : 0xd7efda
        const y = shoulder ? 4.3 : 3.73
        lamp.box(x, y, side * 10.306, pitch - 0.21, 0.476, 0.107, lampCol)
        if (shoulder && !shade) lamp.box(x, -3.969, side * 9.512, pitch - 0.3, 0.466, 0.108, 0x718990)
      }
      for (let i = 0; i < w; i += 2.1)
        frame.box(left + i, -0.91, side * 10.678, 0.031, 4.67, 0.067, 0xbbbdb8)
      frame.box(mid, -3.14, side * 10.749, w, 0.173, 0.339, 0x9ca7a9)
      frame.box(mid, 5.36, side * 10.71, w, 0.093, 0.19, 0x9ca7a9)
      if (shoulder) {
        glazing.box(mid, 6.53, side * 10.86, w - 0.33, 1.01, 0.184, 0x34474c)
        box(mid, 6.01, side * 11.03, w, 0.21, 0.38, 0xced1cf)
      }
    }
  }
  // The central curtain wall projects on both sides. Western concourse follows the mapped exit.
  for (const side of [-1, 1]) {
    const z = side * 13.48
    box(1, -3.56, side * 11.92, 33, 6.84, 3.8, light)
    glazing.box(1, 0.02, z, 32.91, 14.39, 0.98, 0x314d50)
    for (let j = 0; j < 14; j++) {
      const x = -14.07 + j * 2.28
      lamp.box(x, -1.27, side * 14.01, 2.04, 0.29, 0.073, j === 4 || j === 5 ? 0x466b69 : 0xb1d0c3)
      frame.box(x, 6.72, side * 14.019, 2.15, 0.38, 0.076, 0x273835)
    }
    for (const j of [-1, 1]) {
      for (let i = 0; i < 3; i++)
        frame.box(1 + j * 17.19, 1.23 + i * 1.72, side * 12.673, 1.02, 0.132, 2.85, inox)
    }
    for (let i = -15; i < 18; i += 1.94) box(i, 0, z + side * 0.55, 0.082, 14.38, 0.172, inox)
    for (let i = -7; i < 8; i += 1.56) box(1, i, z + side * 0.58, 33, 0.086, 0.224, inox)
    for (const k of [-1, 1]) box(1 + 16.87 * k, -0.61, z - 0.88 * side, 0.69, 15.46, 3.14, 0xb9bdb9)
    for (const s of [-1, 1])
      for (const dx of [11.5, 12.83, 14.17, 15.49])
        frame.box(1 + s * dx, 0.18, side * 14.213, 0.126, 14.48, 0.204, 0xabc1c5)
    box(1, 7.39, z + 0.446 * side, 34.49, 0.37, 0.59, 0xdee0dc)
    box(1, 7.99, z + 0.19 * side, 34.43, 1.2, 0.51, 0xb6b8b2)
    for (let i = 0; i < 5; i++)
      frame.box(1, 7.46 + i * 0.218, side * 14.033, 34.07, 0.046, 0.115, 0x838787)
    box(-8.57 * side, 3.88, z + side * 0.92, 1.53, 1.53, 0.242, 0xdba95a)
    for (const j of [-1, 1])
      frame.beam(
        [-8.86 * side, 3.86, side * 14.545],
        [-8.12 * side, 3.86 + j * 0.42, side * 14.545],
        0.17,
        0xf3edd4,
      )
    label(
      station,
      [-0.33 * side, 3.77, z + side * 0.87],
      13.47,
      3.21,
      side === 1 ? 0 : Math.PI,
      '남양산역',
      'Namyangsan  南梁山',
      '',
      '#ffffff',
      1.18,
    )
  }
  const signsAt = (sign: T.Mesh, matrices: T.Matrix4[]) => {
    const batch = new T.InstancedMesh(sign.geometry, sign.material, matrices.length)
    batch.name = sign.name
    matrices.forEach((matrix, i) => batch.setMatrixAt(i, matrix))
    station.remove(sign)
    station.add(batch)
  }
  signsAt(
    label(
      station,
      [0, 0, 0],
      3.41,
      0.408,
      0,
      '242   남양산    Namyangsan',
      '',
      '#ebece7',
      '#234943',
      0.28,
    ),
    nameplates,
  )
  signsAt(
    label(
      station,
      [0, 0, 0],
      2.68,
      0.58,
      0,
      '나가는 곳   ↓   1 · 2 · 3',
      'Way out',
      '#2c4549',
      '#ffe585',
      0.72,
    ),
    wayfinding,
  )
  for (const i of [0, 1])
    signsAt(
      label(
        station,
        [0, 0, 0],
        1.46,
        0.231,
        0,
        i === 0 ? '양산 방면  →' : '장산 방면  →',
        '',
        '#276849',
        '#f1f7f4',
        0.69,
      ),
      destinations[i],
    )
  platform.add(station, indoor, 'platform-floor', false)
  platformGlass.add(station, psd, 'platform-screen-glass', false)
  b.add(station, surface(), 'station-shell')
  frame.add(station, surface(), 'station-trusses')
  const windows = litSurface(0.085)
  glazing.add(station, windows, 'wind-screens')
  const signs = litSurface(0.75)
  lamp.add(station, signs, 'platform-lights', false)
  parent.add(station)
  return { station, windows, signs, gates, indoor }
}
