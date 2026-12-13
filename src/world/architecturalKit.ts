import type { Building, Point } from '../model'
import { Batch, local, lerp } from './batch'

export type Frame = ReturnType<typeof frame>
export function frame(b: Batch, x: number, z: number, angle: number) {
  const at = (u: number, y: number, v: number) => local(x, y, z, angle, u, v)
  const box = (u: number, y: number, v: number, w: number, h: number, d: number, c: number) =>
    b.box(...at(u, y, v), w, h, d, c, angle)
  return { at, box, angle }
}

export function rectangle(b: Batch, hall: Building) {
  const [a, p, q] = hall.rings[0]
  const w = Math.hypot(p[0] - a[0], p[1] - a[1]),
    d = Math.hypot(q[0] - p[0], q[1] - p[1])
  const angle = Math.atan2(p[1] - a[1], p[0] - a[0])
  return { ...frame(b, (a[0] + q[0]) / 2, (a[1] + q[1]) / 2, angle), w, d, h: hall.h }
}

export function segment(b: Batch, from: Point, to: Point) {
  const angle = Math.atan2(to[2] - from[2], to[0] - from[0])
  const w = Math.hypot(to[0] - from[0], to[2] - from[2])
  return { ...frame(b, (to[0] + from[0]) * 0.5, (to[2] + from[2]) * 0.5, angle), w }
}

export function railing(b: Batch, a: Point, d: Point, h = 1.11, pitch = 1.37) {
  const n = Math.max(1, Math.round(Math.hypot(d[0] - a[0], d[2] - a[2]) / pitch))
  const p = (i: number, y: number): Point => [
    lerp(a[0], d[0], i / n),
    lerp(a[1], d[1], i / n) + y,
    lerp(a[2], d[2], i / n),
  ]
  for (let i = 0; i <= n; i++) b.beam(p(i, -0.022), p(i, h), 0.062, 0xbac6c9)
  for (const v of [0.13, 0.47, 0.82, 1])
    b.beam(p(0, v * h), p(n, v * h), v === 1 ? 0.077 : 0.036, 0xd3d8d9)
}

/** Glazing on a wall with a local +Z exterior. Use only visible faces for
 * the panes and continuous mullions across all levels. */
export function curtains(b: Batch, g: Batch, a: Point, d: Point, top: number, pitch = 1.51, rows = 3) {
  const { at, box, w } = segment(b, a, d)
  const n = Math.max(1, Math.round(w / pitch))
  const sp = w / n,
    y = a[1],
    step = (top - y) / rows
  for (let j = 0; j < rows; j++) {
    const lo = y + j * step,
      hi = lo + step
    for (let i = 0; i < n; i++) {
      const u = i * sp - w / 2
      const glass = [0x346479, 0x376e83, 0x416778, 0x396778, 0x385868, 0x345b6b, 0x41697b][
        (i * 5 + j * 3) % 7
      ]
      g.quad(
        at(u + sp, lo, 0),
        at(u + sp, hi, 0),
        at(u, hi, 0),
        at(u, lo, 0),
        glass,
        j === 0 ? 0.38 : 0.81,
        j === rows - 1 ? 1.49 : 1.04,
      )
    }
    box(0, lo, 0.037, w, 0.076, 0.136, 0xabbabe)
  }
  for (let i = 0; i <= n; i++)
    box(i * sp - w / 2, (y + top) / 2, 0.051, 0.083, top - y, 0.168, 0xc3cdcd)
  box(0, top, 0.043, w, 0.105, 0.157, 0xe1e3df)
  return { at, box, w }
}
