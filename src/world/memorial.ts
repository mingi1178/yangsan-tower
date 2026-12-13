import type { Building, Point } from '../model'
import { type Kit, wallAt, patch, basalt, shade, steel, chalk } from './buildingKit'
import { planFor } from './roofProfile'
import { wheelchair } from './entryParking'
import { frame, railing } from './architecturalKit'

const granite = 0xc9c2be,
  navy = 0x25446c
export const rampId = 659270477
const pavement = (b: Building) => b.h - 4.48

// The aerial shows a transverse twin row and a pale crossing. This car park
// sits one level above the entrance. Use the roof height in both LODs.
export function memorialSpots(b: Building) {
  const { at, angle } = planFor(b)
  const cells = []
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < 19; i++) {
      const u = 14.66 + 2.57 * i,
        v = 39.94 + j * 5.27
      if (i === 6) continue
      const [x, y, z] = at(u, pavement(b) + 0.019, v)
      const colour =
        j === 0 ? ({ 5: 0x5d6367, 8: 0xe8eae8, 10: 0x40444a } as Record<number, number>)[i] : 0
      cells.push({ x, y, z, colour, angle: angle + (j === 0 ? -0.5 : 0.5) * Math.PI })
    }
  }
  return cells
}

export function memorial(k: Kit, b: Building) {
  const { solid, detail, windows, base, bar } = k
  const y = pavement(b)
  const plan = k.mass({ ...b, h: y }, granite)
  const { at, angle, walls } = plan
  const [x, , z] = at(0, 0, 0)
  const { box } = frame(solid, x, z, angle)
  const top = b.h
  const roof = 0xabb1ae
  // Deck kerbs and open throat above the driveway.
  for (const f of walls) {
    const h = base(f)
    if (f.i !== 0) bar(f, f.mid, y + 0.337, 0.04, f.w, 0.756, 0.248, 0xe0e0da)
    else bar(f, (f.w + 6.9) * 0.5, y + 0.363, 0.04, f.w - 6.9, 0.786, 0.21, 0xe2e1dc)
    if (f.w < 3) continue
    bar(f, f.mid, h + 0.23, 0.079, f.w, 0.736, 0.164, 0x848480)
    for (let j = 1; j < 7; j++) {
      const level = y - 0.746 * j
      if (level < h) break
      patch(detail, f, 0, f.w, level, level + 0.029, 0.022, 0x919295)
    }
    if (f.w < 9 || [5, 6, 7, 8, 9].includes(f.i)) continue
    for (let i = 1; i < f.w / 3.29; i++)
      patch(detail, f, i * 3.29, i * 3.29 + 0.045, h, y, 0.023, 0x98958e)
    const left = f.i === 0 ? 8 : 1.2
    const n = Math.floor((f.w - left) / 7.08)
    for (let j = 0; j < n; j++) {
      const start = left + j * 7.08
      if (f.i === 0 && j === n - 1) continue
      windows(f, start, start + 4.28, h + 0.916, h + 2.62, 4, 0.115, shade, 0x304354)
    }
  }
  for (const s of memorialSpots(b)) {
    const bed = frame(detail, s.x, s.z, s.angle)
    bed.box(0, y + 0.038, 0, 5.168, 0.049, 2.55, 0xa6a7a0)
    for (const side of [-1, 1]) bed.box(0, y + 0.076, 1.279 * side, 5.132, 0.028, 0.087, 0xfaf6e9)
    bed.box(-2.465, y + 0.071, 0, 0.125, 0.07, 2.558, chalk)
  }
  for (const v of [35.74, 50.06]) {
    for (let i = 0; i < 13; i++) box(30.1, y + 0.047, v - 2.76 + i * 0.46, 2.26, 0.06, 0.23, 0xedece0)
  }
  for (const u of [6.29, 65.69])
    for (const v of [37.4, 45.37, 53.34]) {
      const q = (i: number, j: number) => at(u + i, y + 0.055, v + j)
      detail.line(q(0, -1.3), q(0, 0.49), 0.25, 0, chalk)
      detail.tri(q(-0.56, 0.41), q(0, 1.52), q(0.56, 0.41), chalk)
    }
  // A restricted OSM service way ends inside the parking outline. The
  // sloping last section meets the deck, keeping the facade clear below.
  const u = 66.07
  const [px, , pz] = at(u, 0, 3.91)
  const sy = k.height(px, pz) + 0.179
  const ramp = (t: number, s: number, h = 0) =>
    at(u + s, sy + (y + 0.059 - sy) * t + h, 3.91 + t * 26.276)
  solid.line(ramp(0, 0, -0.463), ramp(1, 0, -0.463), 5.78, 0.463, 0x8a908d)
  k.obstacles.add('parking-ramp', ramp(0, 0), ramp(1, 0), 5.84, -0.47, 0.13)
  for (const side of [-1, 1]) {
    const a = side * 2.819
    railing(detail, ramp(0, a), ramp(1, a), 0.918, 2.02)
    solid.line(ramp(0, a, -0.56), ramp(1, a, -0.56), 0.27, 0.787, 0xd0d4d4)
    for (let j = 1; j <= 4; j++) {
      const pt = ramp(j / 5, a * 0.866)
      solid.box(pt[0], (pt[1] + b.base) * 0.5, pt[2], 0.37, pt[1] - b.base, 0.414, steel, angle)
    }
    detail.line(ramp(0, side * 2.41, 0.023), ramp(1, side * 2.41, 0.023), 0.132, 0, 0xe5bb5d)
  }
  // Two offset stone volumes, corner glazing and the black porte-cochere.
  const c = walls[8],
    d = walls[5],
    g = base(c)
  const z0 = 18.373
  box(30.42, (top + b.base) / 2, 25.07, 11.21, top - b.base, 13.394, granite)
  box(30.42, top, 25.07, 11.667, 0.258, 13.728, roof)
  box(30.42, top + 0.245, 26.38, 10.11, 0.359, 10.13, 0x989e9b)
  box(30.96, top + 1.04, 22.17, 9.381, 1.836, 1.9, navy)
  box(26.95, top + 1.32, 25.402, 0.68, 5.639, 0.831, basalt)
  box(26.95, top + 3.178, 25.887, 0.847, 4.522, 0.191, navy)
  for (let j = 0; j < 3; j++) {
    const u = 33.5 + j * 0.725
    solid.cylinder(...at(u, top, 19.521), 0.044, 1.74 + 0.34 * j, steel, 6)
    box(u, top + 1.525 + 0.34 * j, 19.521, 0.194, 0.818, 0.115, shade)
  }
  const front = wallAt(at(36.025, 0, z0), at(24.815, 0, z0))
  const side = wallAt(at(36.025, 0, 31.74), at(36.025, 0, z0))
  for (const f of [front, side]) {
    for (let j = 0; j < 12; j++) {
      const t = top - 0.824 * (j + 1)
      patch(detail, f, 0, f.w, t, t + 0.031, 0.016, 0xa09c98)
    }
    bar(f, f.mid, top - 0.232, 0.063, f.w, 0.081, 0.146, basalt)
    const l = f === front ? 0.052 : f.w - 2.814,
      r = f === front ? 6.464 : f.w - 0.041
    for (let j = 0; j < 3; j++) {
      const t = g + 0.424 + j * 2.014
      windows(f, l, r, t, t + 1.976, f === front ? 4 : 2, 0.101, shade, 0x385067)
    }
    bar(f, (l + r) * 0.5, g + 1.122, 0.121, r - l, 1.301, 0.087, 0xa1b2be)
    for (let a = l; a < r - 0.1; a += 1.612) bar(f, a, g + 1.122, 0.171, 0.06, 1.381, 0.069, chalk)
  }
  patch(
    k.name('양산장례식장', '', '#f6f7ff', 268, 42),
    front,
    1.21,
    10.19,
    top - 1.769,
    top - 0.644,
    0.269,
  )
  const passage = walls[6]
  const ground = base(passage)
  // Recessed glazing joins the corner lift to the lower entrance volume.
  // The service entrance on the right is tucked behind the drop-off.
  windows(passage, 0.22, passage.w - 0.13, ground + 0.113, ground + 3.206, 7, 0.113, basalt, 0x263b48)
  bar(passage, passage.mid, ground + 2.301, 0.128, passage.w, 0.105, 0.087, steel)
  bar(passage, passage.mid, ground + 3.372, 0.31, passage.w, 0.318, 0.756, 0x93928f)
  bar(passage, passage.mid, (top - 2.316 + y) * 0.5, -1.42, passage.w, top - 2.316 - y, 2.916, granite)
  bar(passage, passage.mid, top - 2.32, -1.355, passage.w + 0.132, 0.185, 3.28, 0x989797)
  for (let j = 0; j < 3; j++) {
    const cx = 1.64 + j * 2.17
    windows(passage, cx - 0.677, cx + 0.677, ground + 4.322, ground + 6.016, 1, 0.13, basalt, 0x36434a)
  }
  const h = base(d)
  bar(d, d.mid, (top - 2.374 + y) * 0.5, -3.42, d.w, top - 2.374 - y, 6.887, granite)
  bar(d, d.mid, top - 2.39, -3.42, d.w + 0.081, 0.15, 7.15, 0x989797)
  for (let j = 0; j < 4; j++) {
    const u = 1.66 + 2.17 * j
    windows(d, u - 0.677, u + 0.677, h + 4.322, h + 6.016, 1, 0.131, basalt, 0x36434a)
  }
  windows(d, 1.143, d.w - 0.311, h + 0.097, h + 3.391, 6, 0.145, basalt, 0x22323e)
  bar(d, d.mid, h + 3.314, 1.657, d.w + 0.16, 0.69, 3.63, 0x252932)
  patch(
    k.name('현관 입구', '', '#d5b778', 162, 51),
    d,
    d.mid - 1.633,
    d.mid + 1.633,
    h + 3.019,
    h + 3.631,
    3.512,
  )
  for (const s of [-1, 1]) {
    const u = d.mid + s * 4.871
    bar(d, u, h + 1.421, 3.066, 0.261, 3.28, 0.31, shade)
    k.lights.box(...d.at(u - s * 2.66, h + 2.96, 2.86), 1.24, 0.06, 0.082, 0xffedcf, d.angle)
  }
  k.obstacles.add('canopy', d.at(0, h, 1.631), d.at(d.w, h, 1.631), 3.66, 2.92, 3.747)
  for (const side of [-1, 1]) {
    bar(d, d.mid + side * 1.329, h + 1.48, 0.176, 0.119, 3.01, 0.184, steel)
    bar(d, d.mid + side * 0.237, h + 1.32, 0.311, 0.051, 0.92, 0.094, steel)
  }
  bar(d, d.mid, h + 2.498, 0.193, d.w - 0.89, 0.117, 0.193, steel)
  bar(d, d.mid, h + 0.037, 0.62, 6.07, 0.116, 1.409, 0x696a66)
  const foot = at(35.09, 0, 14.93)
  const floor = k.height(foot[0], foot[2])
  const point = (i: number, j: number, dy: number) => at(35.09 + i, floor + dy, 14.93 + j)
  solid.cylinder(...point(0, 0, -0.066), 0.073, 4.82, 0x999e9a, 9)
  solid.cylinder(...point(0, 0, 0.041), 0.152, 0.752, steel, 9)
  for (const s of [-1, 1]) {
    detail.beam(point(0, 0, 4.207), point(0.398 * s, 0, 4.687), 0.067, steel)
    detail.beam(point(0.398 * s, 0, 4.687), point(0.719 * s, 0, 4.687), 0.067, steel)
    box(35.09 + s * 0.703, floor + 4.614, 14.93, 0.361, 0.173, 0.207, 0xbbbdb6)
    k.lights.box(...point(0.703 * s, 0, 4.518), 0.339, 0.069, 0.179, 0xffeed0, angle)
  }
  k.pool(
    (a, b) => {
      const [x, , z] = point(a, b, 0)
      return [x, k.height(x, z) + 0.137, z] as Point
    },
    3.938,
    3.72,
    0xffebc9,
    0.183,
  )
  for (const u of [28.07, 31.721]) {
    const p = (i: number, j: number, dy = 0.109): Point => {
      const [x, , z] = at(u + i, 0, 11.56 + j)
      return [x, k.height(x, z) + dy, z]
    }
    for (let j = -2.5; j < 2.4; j += 1.25)
      detail.quad(p(-1.736, j), p(-1.736, j + 1.25), p(1.736, j + 1.25), p(1.736, j), 0x2d62a3)
    for (const s of [-1, 1]) {
      detail.line(p(-1.7, 2.49 * s, 0.14), p(1.7, 2.49 * s, 0.14), 0.117, 0, chalk)
      for (const j of [-2.5, 0])
        detail.line(p(1.71 * s, j, 0.146), p(1.71 * s, j + 2.5, 0.146), 0.098, 0, chalk)
    }
    wheelchair(detail, (du, dv) => p(-du, dv, 0.158))
    const post = p(0, 2.71, -0.06)
    detail.cylinder(...post, 0.046, 1.684, steel, 7)
    box(u, post[1] + 1.543, 14.269, 0.627, 0.712, 0.085, 0x32588b)
    box(u, post[1] + 1.598, 14.207, 0.461, 0.065, 0.057, chalk)
    box(u, post[1] + 1.424, 14.207, 0.462, 0.053, 0.057, chalk)
    box(u, post[1] + 1.761, 14.207, 0.25, 0.125, 0.057, chalk)
  }
}
