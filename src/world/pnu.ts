import type { Building } from '../model'
import { type Kit, type Wall, patch, sides, wallAt } from './buildingKit'
import { fieldSite } from './pnuSite'

const silver = 0xc9cdd0,
  white = 0xe6e6e0,
  inox = 0x919a9f,
  shadow = 0x545f66,
  cobalt = 0x33649a
function siding(k: Kit, f: Wall, lo: number, hi: number, l = 0, r = f.w) {
  for (let y = hi - 0.37; y > lo; y -= 0.378)
    patch(k.detail, f, l, r, y - 0.012, y + 0.013, 0.016, 0xa4a8a5)
}
function duct(k: Kit, f: Wall, u: number, lo: number, hi: number) {
  k.bar(f, u, (lo + hi) * 0.5, 0.133, 0.108, hi - lo, 0.143, 0x949c9d)
  for (let h = lo + 0.546; h < hi; h += 2.417) k.bar(f, u, h, 0.146, 0.156, 0.13, 0.172, 0x676e71)
  k.bar(f, u, hi - 0.133, 0.156, 0.36, 0.363, 0.33, 0x878e91)
}
// Jointed slabs end at the narrow access lanes. Sample the height at
// the four corners of each panel instead of floating a rectangular plinth.
function apron(k: Kit, face: Wall, lab: boolean) {
  const cols = lab ? 7 : 6,
    rows = lab ? 4 : 5
  const step = (face.w + (lab ? 4.61 : 3.51)) / cols
  const point = (u: number, v: number, h = 0.056) => {
    const a = face.at(u, 0, v)
    a[1] = k.height(a[0], a[2]) + h
    return a
  }
  for (let i = 0; i < cols; i++) {
    const start = (i - cols / 2) * step + face.mid
    for (let j = 0; j < rows; j++) {
      const z = j * 2.877
      const l = start + 0.013,
        r = start + step - 0.012,
        t = z + 2.853
      const tone = [0xcdcbc2, 0xc4c5bd, 0xc7c4ba, 0xc9c7be][(i + j * 3 + i * j) % 4]
      k.detail.quad(point(l, z), point(l, t), point(r, t), point(r, z), tone)
    }
  }
  const drain = (u: number, v: number) => {
    k.detail.box(...point(u, v, 0.066), 0.72, 0.064, 0.426, 0x646b68, face.angle)
    for (let i = -4; i <= 4; i++)
      k.detail.line(
        point(u + i * 0.073, v - 0.175, 0.104),
        point(u + i * 0.073, v + 0.175, 0.104),
        0.033,
        0,
        0x929792,
      )
  }
  if (lab) {
    drain(3.724, 3.48)
    drain(5.214, 3.48)
  } else {
    drain(8.54, 5.7)
    for (const u of [10.03, 17.865]) {
      const a = point(u, 1.74)
      k.solid.cylinder(...a, 0.057, 0.875, 0x656b6a, 8)
      k.solid.cylinder(...point(u, 1.74, 0.853), 0.064, 0.094, 0xede7c3, 8)
      k.obstacles.add('post', point(u - 0.049, 1.74), point(u + 0.049, 1.74), 0.154, -0.05, 0.9)
    }
  }
}

function annex(k: Kit, b: Building) {
  const { bar, windows, detail, solid } = k
  const { walls, angle, top, w, d, at } = k.mass(b, 0xbbbebb)
  const front = wallAt(at(0, 0, d), at(w, 0, d))
  const y = k.base(front)
  apron(k, front, true)
  for (const f of walls) {
    const dot = Math.cos(f.angle - angle)
    const main = dot > 0.93,
      flat = dot < -0.93
    siding(k, f, y, top)
    for (const t of [y + 1.662, y + 5.059]) {
      patch(detail, f, 0, f.w, t - 0.614, t + 0.614, 0.035, cobalt)
      if (!main) {
        for (let n = 0; n < (flat ? 5 : 3); n++) {
          const x = (f.w * (n + 0.5)) / (flat ? 5 : 3)
          windows(f, x - 0.98, x + 0.98, t - 0.491, t + 0.539, 2, 0.142, white, 0x405867)
        }
      }
    }
    if (main) continue
    for (const u of [0.31, f.w - 0.31]) duct(k, f, u, y, top)
  }
  // The centre has a raised end wall over the entrance and a run of
  // blue panels behind the upper windows, visible in the university photo.
  bar(front, w * 0.5, top + 0.317, 0.047, w, 0.684, 0.314, silver)
  bar(front, 3.87, top + 0.852, 0.011, 7.74, 1.242, 0.283, silver)
  bar(front, 3.87, top + 1.453, 0.051, 7.89, 0.095, 0.422, 0x687c8d)
  for (const u of [0.18, 7.748, w - 0.18]) duct(k, front, u, y, top + (u < 8 ? 1.42 : 0.64))
  windows(front, 4.83, 6.991, y + 4.495, y + 5.58, 2, 0.119, white)
  windows(front, 10.56, 12.43, y + 4.522, y + 5.57, 2, 0.119, white)
  windows(front, 16.52, 18.47, y + 4.522, y + 5.57, 2, 0.119, white)
  windows(front, 5.07, 7.16, y + 0.172, y + 2.384, 2, 0.142, white, 0x394e4d)
  bar(front, 6.129, y + 2.46, 0.244, 2.43, 0.161, 0.468, 0x7d8883)
  bar(front, 14.26, y + 1.673, 0.108, 10.46, 3.371, 0.23, 0x838f95)
  for (let j = 0; j < 5; j++) {
    bar(front, 10.099 + 2.091 * j, y + 1.717, 0.266, 2.049, 3.247, 0.121, 0xacb2b2)
    for (let i = 0; i < 8; i++) {
      const x = 9.19 + i * 0.247 + 2.091 * j
      patch(detail, front, x, x + 0.022, y + 0.132, y + 3.312, 0.347, 0x909594)
    }
  }
  bar(front, 14.26, y + 3.438, 0.309, 10.87, 0.186, 0.55, 0x969d9e)
  patch(
    k.name('드론R&D센터', '', '#135346', 325, 57),
    front,
    10.603,
    18.794,
    top - 1.338,
    top - 0.048,
    0.177,
  )
  k.entranceGlow(front, 6.2)
  for (const v of [d * 0.234, d * 0.76]) {
    const sl = v > d * 0.5 ? -0.74 / (d / 2) : 0.74 / (d / 2)
    const a = v > d * 0.5 ? d - v : v
    const pt = (u: number, z: number) => at(u, top + 0.154 + 0.74 * (a / (d / 2)) + z * sl, v + z)
    for (let j = 0; j < 12; j++) {
      const x = 0.696 + j * 1.731
      for (let i = 0; i < 3; i++) {
        const z = -2.51 + i * 1.706
        k.glazing.quad(
          pt(x, z),
          pt(x, z + 1.626),
          pt(x + 1.672, z + 1.626),
          pt(x + 1.672, z),
          0x4d5d67,
          0.81,
          1.26,
        )
      }
    }
    for (const x of [0.51, w - 0.51]) solid.beam(pt(x, -2.712), pt(x, 2.702), 0.133, 0xaab3b6)
  }
}

export function pnu(k: Kit, b: Building) {
  if (b.finish!.style === 'pnu-hall') return annex(k, b)
  const { upper, lower, w, d, at, angle, left, right, lintel, back } = fieldSite(b)
  const { solid, bar, detail, windows } = k
  const { top, walls } = k.mass(upper, white)
  const facade = wallAt(at(0, 0, d), at(w, 0, d))
  const floor = k.base(facade)
  apron(k, facade, false)
  for (const f of sides(lower)) {
    patch(solid, f, 0, f.w, b.base, lintel, 0.001, white, 0.54, 1.03)
    patch(detail, f, 0, f.w, floor - 0.22, floor + 0.332, 0.019, 0x92ad94)
    siding(k, f, floor + 0.34, lintel)
  }
  for (const f of walls) {
    const main = Math.cos(f.angle - angle) > 0.91
    siding(k, f, lintel, top)
    bar(f, f.mid, top + 0.249, 0.071, f.w + 0.113, 0.52, 0.236, silver)
    bar(f, f.mid, top + 0.534, 0.099, f.w + 0.184, 0.073, 0.275, shadow)
    for (const a of [0.21, f.w - 0.21]) duct(k, f, a, floor, top + 0.398)
    if (main) continue
    for (let i = 0; i < 3; i++) {
      const u = ((i + 0.5) * f.w) / 3
      for (const h of [floor + 0.96, lintel + 1.114])
        windows(f, u - 1.258, u + 1.258, h, h + 1.427, 3, 0.125, silver)
    }
  }
  for (const [l, r] of [
    [0.46, 5.11],
    [6.447, 9.48],
    [17.59, 19.75],
  ])
    windows(facade, l, r, floor + 1.019, floor + 2.471, 3, 0.151, silver, 0x576762)
  bar(facade, 5.044, lintel + 0.333, 0.451, 10.243, 0.411, 1.058, silver)
  windows(facade, 0.287, 9.864, lintel + 0.624, top - 0.084, 5, 0.295, white, 0x497073)
  bar(facade, 5.093, top - 0.047, 0.418, 10.379, 0.182, 1.03, 0x8b9592)
  for (let i = 1; i < 6; i++) {
    const u = 0.25 + i * 1.865
    bar(facade, u, top - 0.176, 0.566, 0.197, 0.261, 0.367, shadow)
    k.lights.box(...facade.at(u, top - 0.219, 0.762), 0.163, 0.152, 0.056, 0xfff0ce, angle)
  }
  patch(k.name('PNU', '', '#26446b', 129, 59), facade, 10.606, 13.326, top - 1.963, top - 0.512, 0.099)
  patch(
    k.name('무인이동체융합연구소', '', '#21385a', 361, 48),
    facade,
    13.77,
    19.74,
    top - 1.422,
    top - 0.545,
    0.097,
  )
  patch(
    k.name('비행시험센터', '', '#233a56', 232, 53),
    facade,
    16.07,
    19.737,
    top - 2.531,
    top - 1.623,
    0.096,
  )
  const mid = (right + left) / 2
  for (const dir of [-1, 1]) {
    const x = mid + (dir * (right - left)) / 2
    const wing = mid + dir * (right - left) * 0.406
    const l = wallAt(facade.at(x, floor, 0.208), facade.at(wing, floor, 1.102))
    bar(l, l.mid, (floor + lintel) / 2, 0.01, l.w, lintel - floor - 0.109, 0.146, 0xdedfd9)
    for (const u of [0.137, l.w - 0.137])
      bar(l, u, (floor + lintel) / 2, 0.085, 0.044, lintel - floor - 0.223, 0.043, inox)
    k.obstacles.add('door', l.at(0, floor), l.at(l.w, floor), 0.16, -0.14, lintel - floor)
  }
  // Each side of the recess is a real wall. The same footprint is used
  // for walking and occlusion under the clerestory.
  bar(facade, mid, lintel + 0.152, 0.177, right - left + 0.363, 0.274, 0.574, inox)
  solid.box(...at(mid, lintel + 0.044, (back + d) / 2), right - left, 0.161, d - back, 0x9c9c99, angle)
  const floorPoint = (x: number, z: number) => {
    const q = at(x, 0, z)
    q[1] = k.height(q[0], q[2]) + 0.138
    return q
  }
  for (let i = 0; i < 5; i++) {
    const a = back + ((d - back) * i) / 5,
      t = back + ((d - back) * (i + 1)) / 5
    detail.quad(
      floorPoint(left, a),
      floorPoint(left, t),
      floorPoint(right, t),
      floorPoint(right, a),
      0xbab7ab,
    )
    for (const u of [left + 0.07, right - 0.07])
      solid.box(...at(u, (lintel + floor) / 2, t - 0.15), 0.164, lintel - floor, 0.186, shadow, angle)
    if (i % 2 === 0) {
      k.daylight.box(...at(mid, lintel - 0.136, t - 1.16), 2.251, 0.073, 0.157, 0xfffce5, angle)
      k.pool((x, v) => floorPoint(x + mid, t - 1.22 + v), 2, 1.89, 0xffe5ce, 0.24)
    }
  }
  const rear = wallAt(at(left, 0, back), at(right, 0, back))
  windows(rear, 0.482, 3.916, floor + 1.272, lintel - 0.84, 3, 0.126, silver)
  k.entranceGlow(facade, mid)
}
