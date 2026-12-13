import * as T from 'three'
import type { Building, Point } from '../model'
import { Batch, local } from './batch'

export const residentialColor = (b: Building, side: number, windowed: boolean) => {
  if (b.estate === 'eg') return windowed ? 0xf4f7ff : 0xf6f8f7
  if (b.estate === 'ubora') return side % 3 === 2 ? 0xb7b4b1 : windowed ? 0xe8e4df : 0xd5d2c7
  return b.estate === 'royal' ? 0xfffcf4 : 0xf0efeb
}

/** The two older complexes use matching brick-coloured hipped roofs.
 * Triangulate the valley between the plan and an inward offset. */
export function pitchedRoof(b: Building, roof: Batch, points: T.Vector2[], color: number) {
  const ridge = b.ridge!.map((p) => new T.Vector2(...p))
  const all = [...points, ...ridge]
  const top = b.h + 2.39
  const at = (i: number): Point => [all[i].x, i < points.length ? b.h + 0.275 : top, all[i].y]
  const faces = T.ShapeUtils.triangulateShape(points, [ridge])
  for (const [i, j, k] of faces) roof.tri(at(i), at(k), at(j), color)
  const offset = points.length
  for (const [i, j, k] of T.ShapeUtils.triangulateShape(ridge, []))
    roof.tri(at(i + offset), at(k + offset), at(j + offset), color)
  for (let i = 0; i < ridge.length; i++)
    roof.beam(at(i + offset), at(((i + 1) % ridge.length) + offset), 0.147, 0x613b39, 0.144)
}

export function apartmentBays(
  b: Building,
  trim: Batch,
  i: number,
  angle: number,
  len: number,
  glazed: boolean,
) {
  const [x, z] = b.rings[0][i],
    h = b.h - b.base
  const bar = (s: number, y: number, w: number, height: number, d: number, c: number, front = 0.107) =>
    trim.box(...local(x, y, z, angle, s, -front), w, height, d, c, angle, 0.79)
  const southern = b.estate === 'ubora' || b.estate === 'eg'
  if (!southern) {
    bar(len / 2, b.h - 0.18, len + 0.35, 0.28, 0.55, 0xfbf8f1)
    bar(len / 2, b.h + 0.06, len + 0.61, 0.21, 0.85, 0x894945)
    const spans = Math.max(1, Math.round(len / 11.9))
    // Service rooms straddle the ridge, along a single side of each wing.
    if (Math.cos(angle) < -0.14 && len > 14)
      for (let j = 0; j < spans; j++) {
        const s = ((j + 0.5) * len) / spans
        if (j % 2 === 0) {
          bar(s, b.h + 1.8, 3.15, 3.86, 3.49, 0xf8f4e8, -4.5)
          bar(s, b.h + 3.78, 3.38, 0.21, 3.76, 0x773c3a, -4.5)
          bar(s, b.h + 2.77, 1.97, 0.44, 0.075, 0x465762, -2.72)
        }
        bar(s, b.base + h * 0.5, 0.272, h, 0.4, 0xfdfdf9)
      }
    if (len > 19) {
      for (let j = 1; j < spans; j++) bar((len * j) / spans, b.base + h * 0.5, 0.17, h, 0.28, 0xced0ce)
    }
    return
  }
  const warm = b.estate === 'ubora'
  const gray = warm ? 0x8f8682 : 0x5c7791,
    white = warm ? 0xe2d9cb : 0xf7f9f7
  const blue = Number(b.id) % 2 ? 0x668fbc : 0x789fc7
  const tint = [0x498b99, 0x7d995f, 0xc09a53, 0xab7668, 0x528797][Number(b.id) % 5]
  // Contrasting vertical ribs, a darker two-storey base and narrow glazed
  // returns. Cores and the roof overhang project beyond the general grid.
  bar(len / 2, b.h - 0.13, len + 0.24, 0.51, 0.44, white)
  bar(len / 2, b.base + 3.28, len, 6.52, 0.16, gray, 0.04)
  if (len > 13.5) {
    const n = Math.max(1, Math.round(len / 9.15))
    for (let j = 0; j <= n; j++) {
      const s = ((len - 0.95) * j) / n + 0.475
      bar(
        s,
        b.base + h * 0.5,
        j % 2 ? (warm ? 1.42 : 1.83) : 1.14,
        h,
        0.47,
        j % 2 ? (warm ? gray : blue) : white,
        0.107,
      )
      if (warm && j % 2 === 1) bar(s, b.base + 15.55, 0.87, 17.83, 0.53, tint, 0.14)
      if (j < n && j % 2 === 0) {
        const t = s + (0.5 * len) / n
        if (!warm) bar(t - 1.42, b.base + h * 0.53, 1.57, h * 0.94, 0.32, white)
        bar(t, b.h + 1.16, 4.57, 2.5, 4.15, white, -3.41)
        bar(t, b.h + 2.46, 4.89, 0.21, 4.47, white, -3.41)
        bar(t, b.h + 1.03, 2.79, 1.47, 0.11, gray, -1.29)
        bar(t, b.h + 2.71, 2.47, 0.31, 2.27, 0xabb1b4, -3.39)
      }
    }
    if (warm && i % 2 === 0) bar(0.95, b.base + h * 0.54, 1.44, h * 0.92, 0.36, gray, 0.167)
  } else if (!glazed) {
    bar(1.51, b.base + h * 0.54, warm ? 2.08 : 2.88, h * 0.92, 0.47, warm ? gray : blue)
    bar(len - 0.68, b.base + h * 0.5, 1.36, h, 0.3, warm ? gray : blue)
    bar(1.48, b.h + 0.78, 2.21, 1.84, 1.35, white, -0.35)
    for (let j = 2; j < b.levels; j++) {
      bar(1.62, b.base + ((j + 0.48) * h) / b.levels, 1.08, 1.54, 0.17, 0x2d404d, 0.429)
      if (warm) bar(len * 0.53, b.base + ((j + 0.48) * h) / b.levels, 1.28, 1.37, 0.09, 0x4a555d)
    }
    if (warm) bar(len * 0.75, b.base + 17.88, 2.43, 20, 0.2, tint)
  } else if (len > 5.72) {
    bar(0.58, b.base + h * 0.5, 0.74, h, 0.37, gray)
    bar(len - 0.28, b.base + h * 0.5, 0.55, h, 0.37, white)
  }
}
