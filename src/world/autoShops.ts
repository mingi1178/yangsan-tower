import type { Building } from '../model'
import { patch, sides, steel, shade, chalk, type Kit, type Wall } from './buildingKit'
import { sheetRoof, planFor, roofColors } from './roofProfile'
import { board } from './geumoro'

const iron = 0x474d52,
  amber = 0xffbd35,
  concrete = 0x949ba0,
  sea = 0x296992

// A glass partition, coin console and articulated overhead hose per bay.
// Fold the hose down to the bracket without spanning the vehicle lane.
function washBay(k: Kit, f: Wall, u: number, width: number, y: number, hi: number, n: number) {
  const left = u - width / 2
  k.bar(f, left, y + 1.38, -4.63, 0.091, 2.756, 8.219, 0x749ba3)
  for (const z of [-0.531, -4.67, -8.77]) k.bar(f, left, y + 1.493, z, 0.139, 2.992, 0.162, steel)
  for (const v of [0.313, 2.739]) k.bar(f, left, y + v, -4.643, 0.174, 0.119, 8.24, 0xd2dad9)
  k.bar(f, left + 0.337, y + 1.223, -1.116, 0.579, 1.986, 0.65, sea)
  patch(k.detail, f, left + 0.142, left + 0.546, y + 1.17, y + 2.09, -0.761, 0xe9ecdc)
  for (let j = 0; j < 3; j++)
    patch(
      k.detail,
      f,
      left + 0.183,
      left + 0.511,
      y + 1.321 + 0.202 * j,
      y + 1.466 + 0.202 * j,
      -0.74,
      [0x4f87b1, 0xeac253, iron][j],
    )
  k.bar(f, u, hi - 0.639, -4.173, 0.204, 0.185, 6.643, steel)
  const points = [
    f.at(u, hi - 0.706, -1.32),
    f.at(u - 0.091, hi - 0.789, -1.078),
    f.at(left + 1.239, hi - 1.779, -0.839),
    f.at(left + 1.009, y + 1.532, -0.717),
    f.at(left + 0.752, y + 1.29, -0.683),
    f.at(left + 0.576, y + 1.41, -0.721),
  ]
  for (let i = 1; i < points.length; i++) k.detail.beam(points[i - 1], points[i], 0.048, iron, 0.045)
  k.bar(f, u, y + 0.089, -0.246, width - 0.293, 0.054, 0.263, iron)
  for (let j = -4; j <= 4; j++)
    k.bar(f, u + ((width - 0.55) * j) / 9, y + 0.121, -0.244, 0.042, 0.031, 0.257, steel)
  patch(
    k.name(String(n + 1), '#215687', '#e1f5ff', 31, 39),
    f,
    left - 0.157,
    left + 0.217,
    hi + 0.056,
    hi + 0.545,
    0.221,
  )
}

// On the inspection hall the shadow of the recessed floor, glazed high
// strip and rows of paired lift posts are visible from across the street.
function repairBay(
  k: Kit,
  f: Wall,
  u: number,
  width: number,
  y: number,
  hi: number,
  depth: number,
  inspection: boolean,
) {
  const span = Math.min(1.565, width * 0.337)
  for (const s of [-1, 1]) {
    const x = u + s * span
    k.bar(f, x, y + 0.182, -depth * 0.471, 0.412, 0.193, depth * 0.638, 0x444c53)
    k.bar(f, x, y + 0.284, -depth * 0.471, 0.378, 0.027, depth * 0.636, 0x667a8b)
    k.bar(
      f,
      x + s * 0.184,
      y + 1.592,
      -depth * 0.417,
      0.314,
      3.13,
      0.427,
      inspection ? 0x2d62a9 : 0xa54433,
    )
    k.bar(f, x + s * 0.184, y + 0.706, -depth * 0.413, 0.46, 0.171, 0.542, amber)
    k.bar(f, x, y + 0.229, -depth * 0.131, 0.422, 0.069, 0.249, amber)
  }
  if (inspection) {
    k.bar(f, u, hi - 0.653, -depth + 0.256, width - 0.612, 0.999, 0.198, 0x627c85)
    k.bar(f, u, hi - 1.121, -depth + 0.298, width - 0.478, 0.079, 0.306, steel)
  }
  k.bar(f, u + span, y + 0.743, -depth + 1.089, 1.1, 1.337, 0.673, 0xa1362f)
  for (let i = 0; i < 3; i++)
    patch(
      k.detail,
      f,
      u + span - 0.472,
      u + span + 0.472,
      y + 0.694 + i * 0.213,
      y + 0.749 + i * 0.213,
      1.441 - depth,
      steel,
    )
}

export function garage(k: Kit, b: Building) {
  const { style, roof } = b.finish!
  const wash = style === 'tower-wash'
  const inspection = style === 'inspection'
  const shop = style === 'garage-row'
  const colour = wash ? 0xb2bcc4 : inspection ? 0xd0d1ce : 0xccd2d5
  const plan = planFor(b)
  const { d, w, angle } = plan
  const top = sheetRoof(b, plan, k.solid, k.solid, colour)
  const walls = sides(b)
  const f = walls.reduce((prev, t) =>
    Math.cos(t.angle - angle) > Math.cos(prev.angle - angle) ? t : prev,
  )
  const count = wash ? 7 : inspection ? 5 : Math.max(2, Math.round(w / 6.51))
  const pitch = (f.w - 0.49) / count
  const hi = top - (wash ? 0.654 : inspection ? 1.439 : 0.925)
  for (const side of walls) {
    if (side === f) continue
    const back = Math.cos(side.angle - angle) < -0.961
    patch(k.solid, side, 0, side.w, b.base, top, 0, colour)
    patch(k.detail, side, 0, side.w, b.base, b.base + 1.309, 0.024, iron)
    if (!wash && back)
      k.windows(
        side,
        0.673,
        side.w - 0.634,
        top - 1.82,
        top - 0.697,
        Math.round(side.w / 1.814),
        0.128,
        steel,
        0x43555d,
      )
    for (let x = 1.45; x < side.w - 0.44; x += 1.45)
      patch(k.detail, side, x, x + 0.021, b.base + 1.257, top, 0.051, concrete)
  }
  // A second, inward-facing surface, since the siding has a single normal.
  patch(k.solid, f, 0, f.w, b.base, top, -d + 0.051, wash ? 0x708897 : 0x46515a)
  k.bar(f, f.mid, hi - 0.056, -d * 0.5, f.w - 0.07, 0.111, d - 0.177, 0x4f585c)
  k.bar(f, f.mid, (top + hi) * 0.5, -0.083, f.w, top - hi + 0.1, 0.419, colour)
  const trim = wash ? sea : inspection ? iron : roofColors[roof]
  k.bar(f, f.mid, hi + 0.065, 0.127, f.w + 0.048, 0.138, 0.171, trim)
  k.bar(f, f.mid, top - 0.024, 0.041, f.w + 0.083, 0.165, 0.232, trim)
  for (let j = 0; j <= count; j++) {
    const x = 0.245 + j * pitch
    const y = k.base(f, x)
    k.bar(f, x, (b.base + hi) * 0.5, -0.113, 0.367, hi - b.base, 0.445, steel)
    if (j === 0 || j === count || shop)
      k.bar(f, x, (b.base + hi) * 0.5, -d * 0.5, 0.309, hi - b.base, d - 0.166, 0x545d62)
    k.bar(f, x, y + 0.594, -0.048, 0.382, 1.377, 0.462, iron)
    for (const m of [0.231, 0.638, 1.059])
      patch(k.detail, f, x - 0.163, x + 0.163, y + m, y + m + 0.132, 0.19, amber)
    if (j === count) break
    const u = x + pitch * 0.5,
      level = k.base(f, u)
    if (!wash && !inspection && ((j + 1) % 3 === 0 || j === 0)) {
      patch(k.solid, f, x, x + pitch, b.base, hi, -0.07, colour)
      k.shutter(f, u, level, pitch - 0.98, Math.max(2.82, hi - level - 0.398), j !== 0)
      continue
    }
    // Each slab has its own apron height so the entrances meet the sloped yard.
    k.bar(f, u, level - 0.167, -d * 0.49, pitch + 0.02, 0.511, d * 0.98, 0x848988)
    k.lights.box(...f.at(u, hi - 0.19, -1.007), pitch * 0.498, 0.078, 0.179, 0xedfff9, f.angle)
    k.entranceGlow(f, u, pitch * 0.787, 0xdaf9ff)
    if (wash) {
      // Cool pools land on the individual raised slabs, independent of the
      // road slope. Long tubes distinguish these bays from closed shutters.
      for (const h of [-1.1, 1.1])
        k.lights.box(...f.at(u + h, hi - 0.264, -4.176), 0.119, 0.091, 5.92, 0xdaf6ff, f.angle)
      k.pool((a, c) => f.at(u + a, level + 0.134, -4.203 + c), pitch * 0.486, 4.102, 0xc2ebff, 0.408)
      patch(k.glow, f, x, x + pitch, level + 0.108, hi - 0.117, -d + 0.116, 0xbad8dd, 0.027, 0.155)
      washBay(k, f, u, pitch, level, hi, j)
    } else repairBay(k, f, u, pitch, level, hi, d, inspection)
  }
  if (inspection) {
    board(k, f, ['양산종합정비공장', '#f6f4ed', '#245186'], 1.271, 10.57, hi + 0.199, 1.05)
    board(k, f, ['경정비   검사장', '#f4f4ef', '#ad2927'], w - 9.681, w - 1.44, hi + 0.211, 1.03)
  } else if (wash) {
    board(
      k,
      f,
      ['양산타워  셀프세차장', '#205582', '#f4fbff'],
      f.mid - 4.57,
      f.mid + 4.57,
      top + 0.016,
      0.85,
    )
  } else if (b.id === '659461981') {
    board(k, f, ['승진1급종합정비', '#8d2b21', '#f6f3d4'], f.mid - 5.4, f.mid + 5.4, hi + 0.116, 1.134)
  }
}

export function dealer(k: Kit, b: Building) {
  const style = b.finish!.style
  const wash = style === 'wash-rear',
    truck = style === 'truckmart'
  const { walls, top, angle, at, w, d } = k.mass(b, wash ? 0xb6bec5 : truck ? 0x735d52 : 0xc8cdc7)
  for (const f of walls) {
    const { w, mid } = f,
      y = k.base(f)
    const front = Math.cos(f.angle - angle) > 0.95
    k.bar(f, mid, top - 0.112, 0.08, w + 0.18, 0.29, 0.297, iron)
    if (front) {
      const span = wash ? 2.37 : 3.083
      k.bay(f, mid - span * 0.5, mid + span * 0.5, y + 0.116, y + 2.739, 0.084, 'civil', 3)
      k.bar(f, mid, y + 2.849, 0.499, span + 0.482, 0.218, 1.121, truck ? 0xb74534 : shade)
      k.entranceGlow(f, mid, span + 0.615)
      for (const x of [mid - span * 0.5, mid, mid + span * 0.5])
        k.bar(f, x, y + 1.387, 0.15, 0.101, 2.697, 0.173, steel)
      for (const [l, r] of [
        [0.62, mid - span * 0.5 - 0.697],
        [mid + span * 0.5 + 0.697, w - 0.62],
      ]) {
        k.windows(f, l, r, y + 0.767, y + 2.596, Math.ceil((r - l) / 1.375), 0.096, steel, 0x466270)
        k.bar(f, (l + r) / 2, y + 0.715, 0.102, r - l + 0.222, 0.103, 0.27, chalk)
      }
    } else
      for (let u = 1.212; u < w - 1.654; u += 4.673)
        k.windows(f, u, u + 1.443, y + 1.413, y + 2.31, 2, 0.111, steel, 0x37444c)
    if (wash) continue
    for (let u = 2; u < w - 0.151; u += 2.082)
      patch(k.detail, f, u, u + 0.026, b.base, top, 0.025, iron)
    k.bar(f, mid, top - 3.612, 0.031, w + 0.128, 0.16, 0.196, concrete)
    if (front) {
      k.windows(
        f,
        0.588,
        w - 0.588,
        top - 3.245,
        top - 1.717,
        Math.round(w / 1.486),
        0.131,
        steel,
        0x354555,
      )
      board(
        k,
        f,
        [b.name, truck ? '#702d21' : '#244b81', '#fffce6'],
        mid - 5.991,
        mid + 5.991,
        top - 1.531,
        1.283,
      )
    } else
      for (let u = 1.173; u < w - 1.853; u += 4.799)
        k.windows(f, u, u + 1.508, top - 3.021, top - 2.11, 2, 0.129, chalk, shade)
  }
  if (!wash)
    for (let j = 0; j < 3; j++)
      k.detail.box(
        ...at(w * 0.671 + j * 1.294, top + 0.426, d * 0.6),
        1.144,
        0.865,
        1.383,
        steel,
        angle,
      )
}
