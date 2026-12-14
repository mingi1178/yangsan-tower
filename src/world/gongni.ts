import type { Building } from '../model'
import { patch, wallAt, type Kit, type Wall } from './buildingKit'
import { doorPair } from './commerce'
import { board } from './geumoro'
import { servicePlan } from './gokServiceSite'

const cladding = 0xd5d7d6,
  white = 0xf2f2ec,
  metal = 0x5f666c,
  rubber = 0x272b30,
  red = 0xd64038

function tiles(k: Kit, f: Wall, y: number, top: number) {
  const cols = Math.max(1, Math.round(f.w / 1.32))
  const rows = Math.max(1, Math.round((top - y) / 1.16))
  for (let j = 1; j < cols; j++) {
    const u = (f.w * j) / cols
    patch(k.detail, f, u - 0.016, u + 0.016, y, top, 0.026, 0x727578)
  }
  for (let j = 1; j < rows; j++) {
    const a = y + ((top - y) * j) / rows
    patch(k.detail, f, 0, f.w, a - 0.016, a + 0.016, 0.026, 0x777878)
  }
  k.bar(f, f.mid, top - 0.055, 0.061, f.w + 0.06, 0.139, 0.163, rubber)
}

function service(k: Kit, b: Building) {
  const { floor: y, shop, returnZ: v, lintel, w, d, at, angle } = servicePlan(b)
  const { bar, solid, detail, daylight } = k
  // A continuous L-shaped fascia, with a clear opening underneath.
  const { walls, top } = k.mass({ ...b, base: lintel }, cladding)
  for (const f of walls) tiles(k, f, lintel, top)
  const front = wallAt(at(shop, 0, d), at(shop, 0, v))
  const lounge = wallAt(at(shop, 0, v), at(w, 0, v))
  const bayDepth = d - v
  const span = w - shop
  const flat = (x: number, z: number, a: number, h: number, c: number) =>
    solid.box(...at(x + a / 2, lintel - 0.043, z + h / 2), a, 0.131, h, c, angle)
  flat(0, 0, w, v, 0xc7cacb)
  flat(0, v, shop, bayDepth, 0x414548)
  // The back, return and south wall enclose the three work bays.
  const wall = (x: number, z: number, dx: number, dz: number, c: number) => {
    const mid = at(x, (b.base + lintel) / 2, z)
    solid.box(...mid, dx, lintel - b.base + 0.078, dz, c, angle)
  }
  wall(w / 2, 0.121, w, 0.242, cladding)
  wall(0.133, d / 2, 0.266, d, cladding)
  wall(shop / 2, d - 0.117, shop, 0.234, cladding)
  wall(shop / 2, v - 0.105, shop, 0.21, cladding)
  wall(w - 0.095, v / 2, 0.19, v, cladding)
  const stripe = (h: number, dy: number, c: number) => {
    detail.box(...at(0.269, y + h, v + bayDepth / 2), 0.063, dy, bayDepth, c, angle)
    for (const z of [v + 0.012, d - 0.242])
      detail.box(...at(shop / 2, y + h, z), shop - 0.42, dy, 0.059, c, angle)
  }
  stripe(0.689, 1.397, metal)
  stripe(2.871, 0.43, 0xab3f39)
  // Extend the slab past the lifts. All the low bases are solid so that
  // the camera can approach from the drive without crossing a platform.
  solid.box(
    ...at((shop + 0.394) / 2, y - 0.251, v + bayDepth / 2),
    shop + 0.394,
    0.5,
    bayDepth,
    0xbfc1be,
    angle,
  )
  solid.box(
    ...at(shop - 0.071, y - 0.169, v + bayDepth / 2),
    0.898,
    0.328,
    bayDepth - 0.49,
    0xa1a29e,
    angle,
  )
  for (const [z, x] of [
    [v + 5.194, shop - 0.147],
    [d - 0.247, shop - 0.141],
  ]) {
    solid.box(...at(x, y + 2.407, z), 0.416, 4.816, 0.408, white, angle)
    k.obstacles.add('column', at(x - 0.052, y, z), at(x + 0.052, y, z), 0.48, -0.45, 4.82)
  }
  for (let j = 0; j < 15; j++) {
    const z = v + 0.876 + j * 1.037
    detail.box(...at(4.369, lintel - 0.24, z), 6.36, 0.113, 0.121, metal, angle)
    daylight.box(...at(4.369, lintel - 0.302, z), 6.329, 0.054, 0.078, 0xfff7dd, angle)
  }
  for (const [i, z] of [v + 2.658, v + 7.876, v + 12.472].entries()) {
    const y0 = y + 0.03
    const lift = (
      x: number,
      t: number,
      offset: number,
      dx: number,
      dy: number,
      dz: number,
      c: number,
    ) => detail.box(...at(x, y0 + t, z + offset), dx, dy, dz, c, angle)
    // Gray inspection rails, red end ramps and a pair of flanking posts.
    lift(4.37, 0.007, 0, 6.821, 0.082, 2.761, 0x74767a)
    for (const side of [-1, 1]) {
      const s = side * 0.853
      lift(4.21, 0.157, s, 5.23, 0.261, 0.621, 0x41464b)
      lift(4.21, 0.297, s, 5.16, 0.067, 0.593, 0x676c6e)
      lift(1.61, 0.228, s, 0.357, 0.269, 0.615, rubber)
      lift(4.08, 1.836, 1.498 * side, 0.243, 3.678, 0.238, metal)
      lift(4.08, 0.85, 1.498 * side, 0.244, 0.31, 0.259, 0xe7c155)
      lift(4.08, 3.694, 1.498 * side, 0.33, 0.079, 0.321, rubber)
      const p = (x: number, a: number) => at(x, y0 + (x < 7 ? 0.323 : 0.023), z + s + a)
      detail.quad(p(6.83, -0.313), p(6.83, 0.313), p(7.957, 0.313), p(7.957, -0.313), red)
      for (const a of [-0.31, 0.31])
        detail.tri(p(6.83, a), p(7.957, a), at(6.83, y0, z + s + a), 0x993732)
    }
    lift(4.08, 3.723, 0, 0.16, 0.154, 3.165, metal)
    lift(0.73, 0.527, 0, 0.727, 1.077, 2.16, i === 0 ? red : 0x52606b)
    for (let m = 0; m < 5; m++) lift(1.103, 0.22 + m * 0.16, 0, 0.031, 0.031, 1.827, 0xced2d4)
    k.obstacles.add('vehicle-lift', at(1.09, y, z), at(7.073, y, z), 2.612, -0.35, 3.918)
    k.pool((u, z0) => at(4.71 + u, y + 0.071, z + z0), 4.78, 3.421, 0xfff2dc, 0.27)
  }
  // South glazing returns around the projecting customer lounge.
  solid.box(...at(shop + span / 2, y - 0.23, v / 2), span, 0.462, v, 0xc9c9bf, angle)
  solid.box(...at(shop - 0.14, y + 2.405, v / 2), 0.276, 4.812, v, 0xd7d9d9, angle)
  solid.box(...at(shop + span / 2, y + 4.067, v - 0.17), span, 1.606, 0.338, cladding, angle)
  solid.box(...at(shop + 1.064, y + 1.64, v - 0.139), 2.129, 3.28, 0.278, cladding, angle)
  doorPair(k, lounge, 1.172, y, 0.099, 1.273)
  const left = 2.1,
    right = span - 0.188
  const panel = (a: number, t: number) => lounge.at(a, y + t, 0.009)
  // Tinted panes retain the actual tables and chairs behind the mullions.
  k.panes.quad(panel(left, 0), panel(left, 3.243), panel(right, 3.243), panel(right, 0), 0x719295)
  for (let j = 0; j <= 4; j++)
    bar(lounge, left + ((right - left) * j) / 4, y + 1.625, 0.016, 0.095, 3.25, 0.129, rubber)
  for (const t of [0.103, 1.209, 2.663, 3.216])
    bar(lounge, (right + left) / 2, y + t, 0.026, right - left, 0.093, 0.131, rubber)
  for (const z of [v - 1.43, v - 4.16]) {
    const x = shop + 4.572
    detail.cylinder(...at(x, y + 0.062, z), 0.074, 0.73, metal, 8)
    detail.cylinder(...at(x, y + 0.748, z), 0.615, 0.044, white, 14)
    for (const s of [-1, 1]) {
      detail.cylinder(...at(x + s * 0.946, y + 0.443, z), 0.293, 0.077, s === 1 ? red : rubber, 10)
      detail.box(...at(x + s * 1.185, y + 0.701, z), 0.091, 0.51, 0.496, s === 1 ? red : rubber, angle)
      for (const a of [-1, 1])
        detail.box(...at(x + s * 0.943, y + 0.207, z + a * 0.194), 0.046, 0.422, 0.047, metal, angle)
    }
    daylight.box(...at(x, lintel - 0.15, z), 1.085, 0.073, 0.764, 0xfffbe3, angle)
  }
  bar(front, front.mid, lintel + 0.073, 0.101, front.w + 0.16, 0.192, 0.241, rubber)
  bar(front, front.mid, lintel + 0.558, 0.464, front.w + 0.074, 0.104, 1.039, rubber)
  for (const z of [d - 0.129, 0.172])
    solid.box(...at(z > d * 0.5 ? shop : w, y + 4.095, z), 0.235, 8.311, 0.29, rubber, angle)
  const h = 1.474
  board(k, front, ['SpeedMate', '#f5f3ee', '#c22d26'], 0.174, front.w - 3.21, top - h - 0.216, h, 0.142)
  board(
    k,
    front,
    ['타이어', '#242428', '#ffffff'],
    front.w - 3.22,
    front.w - 0.07,
    top - h - 0.216,
    h,
    0.144,
  )
  const [gx, , gz] = lounge.at(1.067, y)
  k.obstacles.add('lobby', [gx, y, gz], lounge.at(right, y), 0.473, -0.48, 4.84)
}

export function gongni(k: Kit, b: Building) {
  if (b.finish!.style === 'gok-service') return service(k, b)
  const { angle, top, w, d, walls, at } = k.mass(b, 0xe7e3de)
  const west = walls.reduce((f, t) => (f.w > t.w ? f : t))
  for (const f of walls) {
    const y = k.base(f),
      n = f.w > 14 ? Math.ceil(f.w / 2.25) : 6
    tiles(k, f, y, top)
    if (f.w < 6.1) continue
    const open = f === west || f.w < 23
    for (let j = 0; j < 2; j++) {
      const a = y + (top - y) * 0.5 * j
      if (open) k.bay(f, 0.372, f.w - 0.37, a + 0.423, a + 3.96, 0.145, 'studio', n)
      else k.windows(f, f.w * 0.13, f.w * 0.87, a + 2.49, a + 3.859, n)
      k.bar(f, f.mid, a + 4.122, 0.168, f.w + 0.053, 0.316, 0.441, 0x817b73)
    }
    if (!open) continue
    doorPair(k, f, f.mid, y + 0.06, 0.262, 2.44)
    k.entranceGlow(f, f.mid, 4.57)
    const l = Math.min(f.w - 1.15, 15.54)
    board(
      k,
      f,
      ['모아가구갤러리', '#424342', '#ffefda'],
      f.mid - l / 2,
      f.mid + l / 2,
      top - 1.57,
      1.263,
      0.493,
    )
    for (let j = 1; j < Math.ceil(n / 2); j++) {
      const u = f.w * ((2 * j) / n)
      if (Math.abs(u - f.mid) < 1.61) continue
      k.bar(f, u, (y + top) / 2, 0.211, 0.155, top - y, 0.305, white)
    }
  }
  for (let j = 0; j < 3; j++) {
    const x = w * 0.58,
      z = d * 0.31 + j * 3.3
    k.solid.box(...at(x, top + 0.313, z), 1.937, 0.672, 1.423, 0xa8b1b1, angle)
    k.detail.box(...at(x, top + 0.721, z), 2.102, 0.145, 1.664, white, angle)
    k.detail.cylinder(...at(x, top + 0.796, z), 0.529, 0.055, metal, 10)
  }
}
