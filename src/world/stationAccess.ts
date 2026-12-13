import { parkedCycles } from './parkedCycles'
import * as T from 'three'
import type { Height, Point } from '../model'
import type { Obstacles } from './collision'
import { Batch, random } from './batch'
import { label } from './signs'
import data from '../../data/overrides/station.json'

export const stationDatum = data
const c = Math.cos(data.angle),
  s = Math.sin(data.angle),
  rail = data.rail
// Along +x towards Yangsan, +z towards the river. y=0 is the shared rail datum.
export function stationPoint(x: number, y: number, z: number): Point {
  return [data.x + c * x + s * z, rail + y, data.z - s * x + c * z]
}
const trim = 0xb9bfc0,
  aluminium = 0xe4e5de,
  strip = 0x79878a,
  warm = 0xc88b56
export function stationAccess(
  group: T.Group,
  b: Batch,
  f: Batch,
  g: Batch,
  l: Batch,
  height: Height,
  obs: Obstacles,
  low: boolean,
) {
  const ground = (x: number, z: number) => {
    const [u, , v] = stationPoint(x, 0, z)
    return height(u, v) - rail
  }
  const solid = (kind: string, x: number, z: number, w: number, d: number, y: number, h: number) => {
    obs.add(kind, stationPoint(x - w / 2, 0, z), stationPoint(x + w / 2, 0, z), d, y, h)
  }
  const block = (
    x: number,
    z: number,
    w: number,
    d: number,
    bottom: number,
    top: number,
    col: number,
  ) => {
    b.box(x, (top + bottom) / 2, z, w, top - bottom, d, col)
  }
  const panel = (x: number, z: number, w: number, y: number, h: number, col: number) => {
    f.box(x, y, z, w, h, 0.085, col)
  }
  // Flat soffit, transverse beams and paired piers. Bodies over the
  // concourse are independent of those at grade on the towpath.
  solid('station', 9, 0, 191, 21.62, -6.83, 8.14)
  solid('vault', 1, 0, 38.2, 29.05, -7.09, 11.11)
  for (const x of [-33.5, 36]) solid('vault', x, 0, 33, 23.45, 5.85, 9.29)
  for (let x = -78; x < 104; x += 16) {
    block(x, 0, 2.65, 18.4, -7.55, -6.72, 0x9a9e9b)
    solid('crosshead', x, 0, 2.65, 18.4, -7.55, -6.72)
    for (const k of [-1, 1]) {
      const z = k * 5.68
      block(x, z, 2.41, 2.82, ground(x, z) - 0.64, -7.49, 0xb9beba)
      solid('station-pier', x, z, 2.42, 2.84, -14, -7.49)
    }
  }
  // Window band is continuous under the central curtain wall.
  for (const side of [-1, 1]) {
    panel(9, side * 9.972, 190, -6.39, 0.25, strip)
    for (let j = 0; j < 8; j++) {
      const x = j * 23.05 - 71
      l.box(x, -6.88, side * 8.91, 6.2, 0.091, 0.158, 0xe2ebc9)
    }
  }
  // Entrance 2. The two-storey clay tile block sits on the levee.
  // A projecting southern stair ends towards the red-brown footbridge.
  const floor = 0.31 - rail
  const cap = 7.95 - rail
  const east = 21.76
  const back = 13.88
  const dx = -4.24
  const span = 29.48
  const left = dx - span / 2,
    right = dx + span / 2
  const centre = (east + back) / 2
  block(dx, centre, span, east - back, floor - 0.59, cap, warm)
  solid('station-annex', dx, centre, span, east - back, floor - 0.59, cap + 0.45)
  block(dx, east, span + 0.06, 0.23, floor - 0.14, floor + 0.55, 0x7a7569)
  for (let i = 0; i < 10; i++) {
    const y = floor + 0.21 + i * 0.764
    panel(dx, east + 0.013, span, y, 0.035, 0x865c41)
    for (const x of [left, right]) f.box(x, y, centre, 0.073, 0.043, 7.89, 0x805944)
  }
  for (let x = left + 0.296; x < right; x += 1.48)
    panel(x, east + 0.012, 0.024, (floor + cap) / 2, cap - floor, 0xa36e47)
  for (const side of [-1, 1]) {
    for (let i = 0; i <= 5; i++)
      f.box(
        dx + (side * span) / 2,
        (floor + cap) / 2,
        back + 0.25 + i * 1.46,
        0.06,
        cap - floor,
        0.031,
        0x9a6945,
      )
  }
  // A recessed, narrow strip on the long end and four asymmetric
  // openings bearing on the sunshade, following the gallery view.
  for (const [x, w] of [
    [-14.94, 7.62],
    [-7.98, 1.34],
    [0.9, 2.56],
    [4.87, 1.17],
    [8, 1.17],
  ]) {
    g.box(x, cap - 3.34, east + 0.105, w, 1.41, 0.123, 0x354b51)
    for (const y of [-0.75, 0.75]) panel(x, east + 0.21, w + 0.19, cap - 3.34 + y, 0.094, 0xaaa592)
    for (let i = 0, n = Math.ceil(w / 1.45); i <= n; i++)
      panel(x + w * (i / n - 0.5), east + 0.204, 0.058, cap - 3.34, 1.45, 0x99988b)
  }
  block(-16.67, east + 0.073, 2.61, 0.27, floor, floor + 2.25, 0x434e52)
  for (let j = 0; j < 7; j++) panel(-16.67, east + 0.236, 2.52, floor + 0.4 + j * 0.23, 0.053, strip)
  g.box(1.17, floor + 1.23, east + 0.117, 2.92, 2.48, 0.147, 0x303f42)
  for (const x of [-0.27, 1.17, 2.61]) panel(x, east + 0.218, 0.067, floor + 1.27, 2.54, trim)
  block(1.17, east + 0.48, 3.43, 1.54, floor + 2.59, floor + 2.83, trim)
  l.box(1.17, floor + 2.56, east + 0.86, 2.58, 0.11, 0.19, 0xfff4d2)
  block(dx, centre, span + 0.39, east - back + 0.31, cap - 0.18, cap + 0.136, trim)
  block(dx, centre, span - 0.13, east - back - 0.25, cap + 0.136, cap + 0.22, 0x8c8f88)
  for (const z of [east, back]) {
    block(dx, z, span + 0.24, 0.13, cap + 0.118, cap + 0.42, aluminium)
    for (let i = 0; i < 22; i++) f.box(left + (i * span) / 21, cap + 0.73, z, 0.05, 0.79, 0.052, strip)
    for (const h of [0.63, 1.13]) f.box(dx, cap + h, z, span, 0.051, 0.062, trim)
  }
  for (const x of [left, right]) block(x, centre, 0.19, 7.88, cap + 0.12, cap + 0.42, trim)
  for (let i = 0; i < 10; i++) {
    const x = -15.11 + i * 2.39
    block(x, 14.92, 2.12, 1.04, cap + 0.18, cap + 0.91, trim)
    for (let j = 0; j < 4; j++) panel(x, 15.45, 1.87, cap + 0.34 + j * 0.126, 0.077, strip)
  }

  const doors = (n: number, x: number, z: number, w: number, y: number, k: number) => {
    g.box(x, y + 1.51, z, w, 3, 0.174, 0x29545b)
    for (let i = 0; i <= 6; i++)
      f.box(x + (i / 6 - 0.5) * w, y + 1.51, z + k * 0.093, 0.077, 3, 0.142, trim)
    for (const dy of [0.15, 1.12, 2.5, 2.98]) panel(x, z + k * 0.145, w, y + dy, 0.074, trim)
    b.box(x, y + 3.33, z + k * 0.58, w + 0.92, 0.31, 1.49, aluminium)
    f.box(x, y + 3.54, z + k * 0.58, w + 1.01, 0.1, 1.61, strip)
    l.box(x, y + 3.125, z + k * 0.99, w - 0.25, 0.108, 0.078, 0xffedbd)
    label(
      group,
      [x, y + 3.72, z + k * 1.434],
      w * 0.93,
      0.984,
      k === 1 ? 0 : Math.PI,
      ['', '①', '②', '③'][n] + ' 남양산역',
      'Namyangsan',
      '#244856',
      '#ffffff',
      0.55,
    )
  }
  // East exit projects towards the river. Tactile paving stops before the cycleway.
  const gate = data.east[0] - 2.16
  block(gate, 22.34, 5.53, 1.32, floor - 0.39, floor + 3.41, warm)
  solid('entrance', gate, 22.34, 5.53, 1.32, floor - 0.39, floor + 3.41)
  doors(2, gate, 23.04, 4.89, floor + 0.017, 1)
  const landing = (x: number, z: number, w: number, d: number, y: number) => {
    block(x, z, w, d, y - 0.32, y, 0xc2bfaf)
    const n = Math.floor(w / 1.21)
    for (let i = 1; i < n; i++) f.box(x + (i / n - 0.5) * w, y + 0.006, z, 0.019, 0.015, d, 0xa4a394)
  }
  landing(gate, 24.73, 7.27, 3.51, floor + 0.016)
  f.box(gate, floor + 0.039, 24.85, 0.56, 0.023, 3.16, 0xe6b943)
  for (const i of [-1, 1]) f.box(gate + 1.42 * i, floor + 0.041, 23.67, 2.68, 0.022, 0.506, 0xdbae49)
  for (let j = 0; j < 7; j++) {
    const x = left - 1.48 + 0.213 * j
    b.box(x, floor + 0.083 * (j + 1), 18.74, 0.252, 0.166 * (j + 1), 2.89, trim)
  }
  // Western footbridge crosses Megi-ro, with an open route under it.
  const deck = 5.65 - rail
  const west = -48.73
  const x = 7.21
  const wz = (west - 13.64) / 2
  const reach = -13.64 - west
  block(x, wz, 9.32, reach, deck - 0.57, deck, 0xb9bdb7)
  block(x, wz, 9.66, reach + 0.28, deck + 3.66, deck + 4, aluminium)
  solid('station-overpass', x, wz, 9.59, reach, deck - 0.57, deck + 4)
  for (const k of [-1, 1]) {
    const edge = x + k * 4.49
    g.box(edge, deck + 1.89, wz, 0.163, 3.73, reach, 0x457480)
    for (let j = 0; j <= 15; j++)
      f.box(edge, deck + 1.94, west + (j * reach) / 15, 0.28, 3.86, 0.093, aluminium)
    for (let j = 0; j < 3; j++) f.box(edge, deck + 0.41 + j * 1.24, wz, 0.291, 0.091, reach, trim)
    f.box(edge, deck - 0.073, wz, 0.438, 0.666, reach, trim)
    l.box(edge, deck + 3.52, wz, 0.206, 0.123, reach, 0xddf1e5)
    for (let j = 0; j < 7; j++)
      f.beam(
        [edge + 0.12 * k, deck + 0.47, west + (j * reach) / 7],
        [edge + 0.12 * k, deck + 3.64, west + ((j + 1) * reach) / 7],
        0.118,
        trim,
      )
  }
  const yWest = ground(data.west[0], data.west[1]) + 0.068
  const wt = deck + 4.03
  block(7.12, -45.07, 10.07, 8.38, yWest - 0.74, deck, 0xc6c8c5)
  block(7.12, -45.07, 10.31, 8.69, wt, wt + 0.35, aluminium)
  solid('station-west', 7.12, -45.07, 10.11, 8.39, yWest - 0.74, wt + 0.34)
  g.box(7.12, deck + 1.92, -49.31, 9.91, 4.1, 0.161, 0x30505a)
  for (let i = 0; i < 9; i++) f.box(2.33 + i * 1.19, deck + 1.99, -49.44, 0.099, 4.02, 0.142, trim)
  for (const k of [-1, 1]) {
    const xx = 7.12 + k * 5.01
    for (let j = 0; j < 4; j++) f.box(xx, deck + 2.03, -42.1 - 2.15 * j, 0.311, 4.08, 0.26, trim)
    g.box(xx, deck + 2.03, -45.07, 0.239, 4.01, 8.31, 0x44727a)
    for (let j = 0; j < 8; j++)
      f.box(xx, yWest + 0.33 + j * 0.767, -45.07, 0.172, 0.058, 8.38, 0x868a89)
  }
  doors(1, 5.27, -49.43, 5.45, yWest, -1)
  landing(5.91, -50.66, 7.32, 2.52, yWest)
  // Northern access below the western shoulder, set back from the curb.
  const north = data.north[0],
    curb = data.northCourt.kerb,
    front = -13.56
  const yz = data.northCourt.height - rail
  block(north, -10.63, 9.63, 5.74, yz - 0.63, deck + 0.83, 0xc1c3bd)
  solid('station-north', north, -10.63, 9.63, 5.74, yz - 0.63, deck + 0.84)
  for (let j = 0; j < 8; j++) {
    const y = yz + 0.3 + j * 0.68
    panel(north, front, 9.62, y, 0.045, strip)
    for (const k of [-1, 1]) f.box(north + k * 4.816, y, -10.63, 0.091, 0.042, 5.7, strip)
  }
  doors(3, north, front - 0.061, 4.41, yz, -1)
  for (let i = 0; i < 3; i++)
    block(north - 1.83 + i * 1.78, -11.83, 1.37, 2.29, deck + 0.78, deck + 1.59, trim)
  for (const k of [-1, 1]) {
    const x = north + k * 3.7
    block(x, front - 0.032, 1.45, 0.38, yz, yz + 3.44, 0x4a5357)
    for (let j = 0; j < 17; j++) panel(x, front - 0.259, 1.47, yz + 0.23 + j * 0.18, 0.056, trim)
    block(north + k * 4.705, front - 0.065, 0.19, 0.346, yz, deck + 0.89, strip)
    l.box(north + k * 4.705, yz + 3.65, front - 0.244, 0.119, 0.813, 0.076, 0xeef7e5)
  }
  // The saw-cut paving and the tactile strip run from the crossing
  // landing to the door sill, beyond the edge of the Megi carriageway.
  const walk = (x: number, z: number, h = 0): Point => [x, yz + h, z]
  const south = 69.17
  for (let i = 0; i < 27; i++) {
    const x = south + i
    block(x + 0.5, -15.12, 1.002, 3.26, yz - 0.58, yz - 0.012, 0x8d897d)
    for (let j = 0; j < 4; j++) {
      const a = curb + j * 0.824
      const top = (x: number, z: number) => walk(x, z)
      f.quad(
        top(x, a),
        top(x, a + 0.824),
        top(x + 1, a + 0.824),
        top(x + 1, a),
        [0xbeb7a7, 0xc5bca7, 0xc5beaf, 0xc9c1b2][(i + j * 3) % 4],
      )
      f.beam(walk(x, a, -0.003), walk(x + 1, a, -0.003), 0.021, 0x898578)
    }
    f.beam(walk(x, curb + 0.084, -0.084), walk(x + 1, curb + 0.084, -0.084), 0.188, 0x928f87, 0.183)
    f.beam(walk(x, curb, -0.004), walk(x, -13.47, -0.004), 0.021, 0x817c70)
    for (let j = 0; j < 3; j++)
      f.beam(
        walk(x, -15.55 + j * 0.115, 0.019),
        walk(x + 1, -15.55 + j * 0.115, 0.019),
        0.103,
        0xe3b359,
        0.032,
        true,
      )
  }
  for (let i = -1; i <= 1; i++)
    f.beam(
      walk(north + i * 0.115, -15.29, 0.017),
      walk(north + i * 0.115, front - 0.16, 0.017),
      0.098,
      0xe3b359,
      0.029,
    )
  for (const z of [-15.43, front - 0.426]) {
    block(north, z, 0.62, 0.58, yz + 0.019, yz + 0.045, 0xf4bd45)
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++)
        f.cylinder(north + i * 0.107, yz + 0.043, z + j * 0.106, 0.031, 0.016, 0xffcf57, 6)
  }
  // Bring the return of the paving down to the adjacent undercroft.
  for (let i = 0; i < 8; i++) {
    const x = 63.61 + i * 0.694
    block(x + 0.347, -14.58, 0.697, 1.17, yz - 0.54, yz, 0xaca99d)
  }
  // Street and river guide signs face their respective paths.
  for (const [x, z, k, n] of [
    [north + 5.67, curb + 0.411, -1, 3],
    [14.05, -49.44, -1, 1],
    [left - 3.66, east + 2.32, 1, 2],
  ]) {
    const y = ground(x, z)
    block(x, z, 0.19, 0.23, y - 0.35, y + 3.21, 0x313b42)
    block(x, z, 1.05, 0.31, y + 2.13, y + 3.25, 0x264b51)
    f.box(x, y + 3.253, z, 1.06, 0.115, 0.33, 0x55a950)
    label(
      group,
      [x, y + 2.69, z + k * 0.169],
      0.98,
      0.917,
      k === 1 ? 0 : Math.PI,
      String(n),
      '출입구',
      '#19484f',
      '#fff1bd',
      0.64,
    )
  }
  // Rounded metal rails on the approach and modest planting tubs at the gate.
  for (const [x, z] of [
    [-21.53, 23.68],
    [-10.47, 23.81],
    [13.89, 21.71],
    [17.93, 20.84],
  ]) {
    const y = ground(x, z)
    block(x, z, 1.79, 1.69, y - 0.1, y + 0.42, 0x8f7665)
    b.cylinder(x, y + 0.41, z, 0.89, 0.79, 0x426132, 12, 0.55)
    b.cylinder(x, y + 1.17, z, 0.57, 0.35, 0x516f34, 12, 0.25)
  }

  // Operator capacities are for the entire exit. Row positions and the
  // fraction occupied are estimates, independent of animated cyclists.
  const rows = [
    [17, 1.89, -34.28, 0.626],
    [17, 1.89, -38.63, 0.626],
    [48, -49.56, 17.93, 0.578],
    [48, 14.42, 17.93, 0.578],
    // Reserve the southern zebra landing in front of Exit 3. Keep
    // the full rack capacity by starting both rows farther south.
    [42, 40.21, -12.88, 0.532],
    [43, 40.21, -9.54, 0.532],
    [42, 86, -12.88, 0.519],
    [43, 86, -9.54, 0.519],
  ]
  const r = random(242)
  const slots: T.Matrix4[] = []
  const bicycle = new T.Object3D()
  for (const [count, x0, z0, step] of rows) {
    const x1 = x0 + step * (count - 1)
    const y0 = ground(x0, z0),
      y1 = ground(x1, z0)
    const sign = z0 < 0 ? -1 : 1
    obs.add(
      'cycle-stand',
      stationPoint(x0 - 0.28, y0, z0),
      stationPoint(x1 + 0.28, y1, z0),
      1.97,
      -0.33,
      1.14,
    )
    for (const d of [0.31, 0.79])
      f.beam([x0 - 0.3, y0 + 0.126, z0 - sign * d], [x1 + 0.3, y1 + 0.126, z0 - sign * d], 0.083, strip)
    for (let i = 0; i < count; i++) {
      const a = x0 + step * i,
        y = ground(a, z0)
      const foot: Point = [a, y - 0.05, z0 - 0.735 * sign]
      const up: Point = [a, y + 0.57, z0 - 0.731 * sign]
      f.beam(foot, up, 0.044, trim)
      f.beam(up, [a, y + 0.16, z0 - 0.244 * sign], 0.045, strip)
      if (r() > 0.31) continue
      bicycle.position.set(a + 0.036, y + 0.015, z0)
      bicycle.rotation.set(-0.061, sign * Math.PI * 0.5 + 0.047 * r(), 0.008)
      bicycle.updateMatrix()
      slots.push(bicycle.matrix.clone())
    }
  }
  const bikes = parkedCycles(slots, low, 'station-parked-bikes')
  group.add(bikes)
}
