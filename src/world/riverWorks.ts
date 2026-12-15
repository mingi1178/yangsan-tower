import type { Building, Point } from '../model'
import { type Kit, patch, chalk, basalt, steel } from './buildingKit'
import { frame, railing } from './architecturalKit'
import { doorPair } from './commerce'
import { wheelchair } from './entryParking'

export function pensionOffice(k: Kit, b: Building) {
  const { at, angle, walls, top } = k.mass(b, 0xd7d7ca)
  const [x, , z] = at(0, 0, 0)
  const { box } = frame(k.solid, x, z, angle)
  const { bar, base, windows, detail } = k
  for (const f of walls) {
    const y = base(f),
      start = y + 5.277
    const step = (top - start - 0.285) / 5
    const n = Math.max(2, Math.round(f.w / 1.35))
    const front = f.i === 1
    bar(f, f.mid, y + 0.683, 0.055, f.w, 1.55, 0.141, 0x7e8885)
    windows(f, 0.29, f.w - 0.29, y + 0.76, y + 3.619, n, 0.092, 0x8a918d, 0x567079)
    for (let j = 0; j < 5; j++) {
      const lower = start + step * j
      const width = f.w / n
      const band = lower + step * 0.485
      windows(f, 0.05, f.w - 0.05, lower, band, n, 0.217, 0x45606d, 0x3d738c)
      windows(f, 0.05, f.w - 0.05, band + 0.112, lower + step - 0.114, n, 0.217, 0x546d79, 0x5a9cb3)
      for (let i = 0; i < n; i += 3) {
        const u = width * i
        patch(detail, f, u, Math.min(u + width, f.w), band - 0.642, band - 0.578, 0.249, steel)
      }
      bar(f, f.mid, band + 0.037, 0.123, f.w, 0.116, 0.29, 0x78909c)
      bar(f, f.mid, lower - 0.057, 0.121, f.w, 0.106, 0.34, 0x57747d)
    }
    for (let i = 0; i <= n; i++) {
      const u = (i * f.w) / n
      bar(f, u, (start + top) * 0.5, 0.21, 0.076, top - start, 0.217, 0x849ba3)
    }
    if (!front) continue
    // Stepped top edge, deep post and the recessed entry in the NPS photo.
    bar(f, 17.61, top + 0.134, 0.101, 18.9, 0.85, 0.557, 0x7799a6)
    patch(
      k.name('국민연금공단', '', '#faf7e4', 246, 44),
      f,
      18.32,
      26.136,
      top - 1.592,
      top - 0.198,
      0.386,
    )
    bar(f, 11.31, start - 1.019, 0.21, 10.221, 1.757, 0.573, 0xd2cfc1)
    bar(f, 15.906, y + 2.91, 0.781, 0.788, 6.52, 1.675, 0xb9b8a9)
    bar(f, 11.183, y + 3.756, 0.943, 8.173, 0.475, 2.119, 0x8c998f)
    patch(
      k.name('국민연금  양산지사', '', '#f5f9fa', 234, 34),
      f,
      7.77,
      14.251,
      y + 3.512,
      y + 3.981,
      2.019,
    )
    windows(f, 7.217, 15.166, y + 0.065, y + 3.54, 6, 0.245, 0x707b7e, 0x304859)
    doorPair(k, f, 11.252, y, 0.319, 3.036)
    k.entranceGlow(f, 11.252, 5.6, 0xffedc3)
    k.lights.box(...f.at(11.119, y + 3.501, 1.774), 5.248, 0.06, 0.139, 0xfff0d3, f.angle)
    k.obstacles.add('canopy', f.at(7.12, y, 1.01), f.at(15.3, y, 1.01), 2.051, 3.457, 4.01)
  }
  box(12.44, top + 1.296, 11.662, 9.73, 2.709, 8.12, 0xcdd5ce)
  box(12.44, top + 2.779, 11.662, 10.154, 0.303, 8.399, 0x739988)
  for (const u of [9.722, 12.259, 14.796]) {
    box(u, top + 0.83, 18.33, 2.086, 1.694, 2.317, steel)
    k.detail.cylinder(...at(u, top + 1.723, 18.33), 0.737, 0.066, basalt, 9)
  }
  for (const v of [16.73, 20.19]) {
    const p = (a: number, s: number, dy = 0.138): Point => {
      const [u, , z] = at(31.174 + s, 0, v - a)
      return [u, k.height(u, z) + dy, z]
    }
    for (let j = 0; j < 4; j++) {
      const a = -2.66 + j * 1.33
      detail.quad(p(-1.708, a), p(1.708, a), p(1.708, a + 1.33), p(-1.708, a + 1.33), 0x315e99)
    }
    for (const s of [-1, 1])
      detail.line(p(s * 1.711, -2.66, 0.172), p(s * 1.711, 2.66, 0.172), 0.102, 0, chalk)
    wheelchair(detail, (u, w) => p(u, -w, 0.176))
  }
}

// The aerial shows two staggered parallel pale ridges inside a much larger
// fenced site. Keep the clear apron next to the park and viaduct.
export function powerHall(k: Kit, b: Building) {
  const { solid, bar, base, windows, detail } = k
  const { walls, top, at, angle } = k.mass(b, 0xe2e3df)
  const [x, , z] = at(0, 0, 0)
  const { box } = frame(solid, x, z, angle)
  for (const f of walls) {
    if (f.w < 3.8) continue
    const y = base(f)
    const n = Math.max(1, Math.round(f.w / 5.49))
    const col = f.w / n
    bar(f, f.mid, y + 1.047, 0.081, f.w, 2.481, 0.17, 0x9fa5a7)
    for (let i = 0; i < n; i++) {
      const cx = (i + 0.5) * col
      if ((i === 1 || i === 2) && (f.i === 4 || f.i === 0))
        for (let j = 0; j < 4; j++) {
          const y0 = y + 1.015 + (j * (top - y - 0.3)) / 4
          windows(f, cx - col * 0.327, cx + col * 0.327, y0, y0 + 1.521, 3, 0.093, steel, 0x345666)
        }
      else {
        patch(k.glazing, f, cx - 0.98, cx + 0.98, top - 3.624, top - 2.305, 0.112, 0x7b898e)
        for (let h = 0; h < 6; h++)
          patch(
            detail,
            f,
            cx - 0.978,
            cx + 0.978,
            top - 3.562 + h * 0.231,
            top - 3.487 + h * 0.231,
            0.142,
            0xd2d7d6,
          )
      }
      bar(f, i * col, (y + top) * 0.5, 0.076, 0.398, top - y, 0.316, 0xc5d1d4)
    }
    bar(f, f.mid, top - 0.409, 0.159, f.w + 0.41, 0.779, 0.518, 0xc3d6d9)
    if (f.i === 5) k.shutter(f, 5.03, y, 4.76, 4.377)
  }
  for (const [u, v, w, d] of [
    [4.97, 28, 8.68, 44.31],
    [14.33, 25.91, 9.4, 50.627],
  ]) {
    for (const sign of [-1, 1]) {
      const l = u + sign * w * 0.5
      solid.quad(
        at(l, top + 0.292, v - d / 2),
        at(l, top + 0.292, v + d / 2),
        at(u, top + 0.91, v + d / 2),
        at(u, top + 0.91, v - d / 2),
        0xe3e4e2,
      )
      for (const s of [-1, 1]) {
        const z = v + (s * d) / 2
        solid.tri(at(l, top - 0.04, z), at(u, top - 0.04, z), at(u, top + 0.91, z), 0xc0c6c6)
        solid.tri(at(l, top - 0.04, z), at(l, top + 0.292, z), at(u, top + 0.91, z), 0xc0c6c6)
      }
      box(l, top + 0.145, v, 0.25, 0.39, d, steel)
    }
  }
  box(7.145, top + 1.129, 52.73, 6.62, 2.37, 5.343, 0xc6ccc8)
  box(7.145, top + 2.344, 52.73, 6.71, 0.19, 5.386, 0x8f9f98)
}

export function pumpHouse(k: Kit, b: Building) {
  const { solid, detail, bar, windows } = k
  const { walls, top, at, angle } = k.mass(b, 0xd3d1c6)
  const [x, , z] = at(0, 0, 0)
  const { box } = frame(solid, x, z, angle)
  for (const f of walls) {
    const floor = k.base(f)
    const n = f.w > 50 ? 10 : 2
    for (let i = 0; i < n; i++) {
      const a = (f.w * i) / n,
        q = (f.w * (i + 1)) / n
      bar(f, a, (top + b.base) * 0.5, 0.141, 0.615, top - b.base, 0.54, 0xc6c4bb)
      windows(f, a + 0.588, q - 0.311, top - 5.5, top - 2.196, 5, 0.114, 0x8d9c9d, 0x3f666e)
      if (i === 0 && f.i === 2) k.shutter(f, a + 3.92, floor, 4.991, 5.817)
      else windows(f, a + 1.37, q - 0.87, floor + 1.794, floor + 3.437, 4, 0.096, 0x667171, 0x374a4e)
    }
    bar(f, f.mid, top - 0.276, 0.135, f.w + 0.271, 0.693, 0.52, 0xb2b6b1)
    bar(f, f.mid, top - 6.262, 0.144, f.w, 0.658, 0.494, 0x668795)
  }
  for (let i = 0; i < 8; i++) {
    const v = 19.2 + i * 8.51
    box(7.76, top + 0.314, v, 1.565, 0.672, 1.533, 0xbdbdb6)
    box(7.76, top + 0.7, v, 1.952, 0.143, 1.954, 0xe2e2de)
  }
  box(8.72, top + 1.638, 7.751, 12.94, 3.295, 12.385, 0xc0c4bd)
  box(8.72, top + 3.285, 7.751, 13.54, 0.173, 13.089, 0x929e9c)
  box(8.72, top + 3.383, 7.751, 8.291, 0.294, 7.08, 0x475862)
  // Intake with eight narrow bays at the edge of the basin. The aerial picture
  // shows a gap of about seven metres between it and the building.
  const y = -1.626,
    u = -9.85,
    middle = 56.2,
    ends = [middle - 26.1, middle + 26.1]
  box(u, y - 0.517, middle, 7.46, 1.015, 52.29, 0x9d9e95)
  box(u - 0.76, y + 0.014, middle, 4.53, 0.115, 52.173, 0x73796c)
  for (let j = 0; j <= 8; j++) {
    const v = ends[0] + 6.51 * j
    box(u - 0.48, y - 2.8, v, 8.541, 5.64, 0.59, 0xaeaea3)
    box(u - 1.62, y + 0.288, v, 1.19, 0.509, 0.861, steel)
    if (j < 8) box(u - 1.62, y + 0.075, v + 3.24, 0.76, 0.184, 5.19, 0x3a4d4e)
  }
  for (const side of [u - 3.63, u + 3.4]) railing(detail, at(side, y, ends[0]), at(side, y, ends[1]))
  for (const v of ends) railing(detail, at(u - 3.63, y, v), at(u + 3.4, y, v))
  k.obstacles.add('quay', at(u, y, ends[0]), at(u, y, ends[1]), 7.5, -5.6, 1.18)
}
