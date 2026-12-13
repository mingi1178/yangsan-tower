import * as T from 'three'
import type { City, Height, Point, Street } from '../model'
import { Batch, clamp, lerp, local, surface } from './batch'

export const isWalk = (r: Street) =>
  ['footway', 'path', 'steps', 'pedestrian', 'cycleway'].includes(r.kind)
export const signedYaw = (a: Point, b: Point) => Math.atan2(b[2] - a[2], b[0] - a[0])
export const length = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[2] - a[2])
export function move(p: Point, angle: number, dx: number, dy: number, dz: number): Point {
  return local(p[0], p[1] + dy, p[2], angle, dx, dz)
}
export function mix3(a: Point, b: Point, t: number): Point {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]
}
function sections(points: Point[]) {
  return points.map((p, i) => {
    const a = i ? signedYaw(points[i - 1], p) : signedYaw(p, points[1])
    const b = i < points.length - 1 ? signedYaw(p, points[i + 1]) : a
    const da = Math.atan2(Math.sin(b - a), Math.cos(b - a)) * 0.5
    return [a + da, 1 / Math.max(0.65, Math.cos(da))]
  })
}
export function strip(
  batch: Batch,
  points: Point[],
  width: number,
  dy: number,
  side: number,
  color: number,
  ground?: Height,
) {
  const offsets = sections(points)
  let l: Point | undefined, r: Point | undefined
  points.forEach((p, i) => {
    const [ang, k] = offsets[i]
    const left = move(p, ang, 0, dy, (side - width * 0.5) * k),
      right = move(p, ang, 0, dy, (side + width * 0.5) * k)
    if (ground) {
      left[1] = Math.max(left[1], ground(left[0], left[2]) + 0.113 + dy)
      right[1] = Math.max(right[1], ground(right[0], right[2]) + 0.113 + dy)
    }
    if (l && r) batch.quad(l, r, right, left, color)
    l = left
    r = right
  })
}
function bridge(batch: Batch, p: Point[], w: number, depth: number, ground: Height) {
  const offsets = sections(p)
  let prev: Point[] = []
  let s = 0,
    next = 11
  for (const [i, c] of p.entries()) {
    const [a, k] = offsets[i]
    const l = move(c, a, 0, 0, -w * 0.5 * k),
      r = move(c, a, 0, 0, w * 0.5 * k)
    const u = move(l, a, 0, -depth, 0),
      v = move(r, a, 0, -depth, 0)
    if (i) {
      batch.quad(prev[2], prev[0], l, u, 0xbcbdb5, 0.5)
      batch.quad(v, r, prev[1], prev[3], 0xbcbdb5, 0.5)
      batch.quad(prev[2], u, v, prev[3], 0x898d87, 0.56, 0.56)
      s += length(c, p[i - 1])
    }
    prev = [l, r, u, v]
    if (s >= next) {
      next += w < 6 ? 28 : 36
      if (Math.abs(c[0] + 589) < 16 && Math.abs(c[2] - 647) < 18) continue
      const foot = ground(c[0], c[2]) - 0.5,
        h = c[1] - foot - depth
      if (h > 0.65) {
        batch.box(c[0], c[1] - depth - 0.53, c[2], 2.1, 1.1, w * 0.86, 0xbcb9ac, a, 0.65)
        const piers = w >= 8 ? [-0.26, 0.26] : [0]
        for (const f of piers) {
          const q = move(c, a, 0, 0, w * f)
          batch.cylinder(q[0], foot, q[2], w < 6 ? 0.53 : 0.84, h, 0xb9b7ab, 8, 0.87, false)
        }
      }
    }
  }
}
export function streets(parent: T.Object3D, city: City, height: Height) {
  const road = new Batch(),
    paint = new Batch(),
    works = new Batch(),
    paths = new Batch()
  for (const r of city.roads) {
    const w = r.width,
      p = r.points
    if (r.tunnel) continue
    const trail = isWalk(r)
    const top = trail ? paths : road
    const ground = r.raised ? undefined : height
    const color = trail
      ? r.id === 1381404489
        ? 0xad7f5e
        : 0xc6b599
      : w < 5
        ? 0x989b97
        : r.kind === 'motorway'
          ? 0x747c80
          : 0x81878a
    strip(top, p, w, 0, 0, color, ground)
    if (r.raised) {
      bridge(works, p, w, trail ? 0.48 : 1.25, height)
      for (let i = 1; i < p.length; i++) {
        const a = p[i - 1],
          b = p[i]
        for (const side of [-1, 1]) {
          const k = side * (w / 2 - 0.12)
          if (!trail) works.line(a, b, 0.31, 0.72, 0xc3c4bb, k)
          else {
            works.line(move(a, 0, 0, 1, 0), move(b, 0, 0, 1, 0), 0.08, 0.11, 0x514f47, k)
            const q = move(a, signedYaw(a, b), 0, 0.51, k)
            works.box(...q, 0.1, 1.02, 0.1, 0x4d5552)
          }
        }
      }
    }
    if (trail || w < 5) continue
    if (w > 8 || r.raised) {
      for (const side of [-1, 1]) strip(paint, p, 0.14, 0.044, (w / 2 - 0.48) * side, 0xfff5db, ground)
    }
    if (r.lanes > 1) {
      const inv = w / Math.min(r.lanes, 6)
      for (let j = 1; j < Math.min(6, r.lanes); j++) {
        const h = -w / 2 + j * inv
        if (!r.one && Math.abs(h) < 0.2) strip(paint, p, 0.2, 0.05, h, 0xf3bc52, ground)
        else {
          let phase = 0
          for (let i = 1; i < p.length; i++) {
            const a = p[i - 1],
              b = p[i],
              len = length(a, b)
            if (len < 0.05) continue
            for (let k = -phase; k < len; k += 9) {
              const left = Math.max(0, k),
                right = Math.min(len, k + 4.6)
              if (left < right)
                strip(
                  paint,
                  [mix3(a, b, left / len), mix3(a, b, right / len)],
                  0.14,
                  0.055,
                  h,
                  0xfff7df,
                  ground,
                )
            }
            phase = (phase + len) % 9
          }
        }
      }
    }
  }
  road.add(
    parent,
    surface({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    'streets',
    false,
  )
  paths.add(
    parent,
    surface({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
    'paths',
    false,
  )
  paint.add(
    parent,
    surface({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -3 }),
    'paint',
    false,
  )
  works.add(parent, surface(), 'bridges')
}
export function lots(parent: T.Object3D, city: City, height: Height) {
  const b = new Batch()
  for (const p of city.sports) {
    const [x, z] = p.xz
    const field = p.kind === 'yard' || p.kind === 'soccer'
    if (p.kind === 'baseball' || p.kind === 'skateboard') continue
    const w = Math.min(field ? 65 : 25, p.w - 2),
      d = Math.min(field ? 39 : 13, p.d - 2)
    if (w < 6 || d < 3) continue
    const q = (i: number, j: number): Point => {
      const [u, , v] = local(x, 0, z, p.angle, i, j)
      return [u, height(u, v) + 0.14, v]
    }
    const line = (i: number, j: number, k: number, l: number) =>
      b.line(q(i, j), q(k, l), 0.18, 0, 0xfaf4d9)
    for (let k = -1; k <= 1; k += 2) {
      line(-w / 2, (d * k) / 2, w / 2, (d * k) / 2)
      line((w * k) / 2, -d / 2, (w * k) / 2, d / 2)
      if (field) {
        const s = clamp(d * 0.24, 2, 7)
        line((w / 2 - s) * k, -d / 4, (w / 2 - s) * k, d / 4)
        line((w * k) / 2, -d / 4, (w / 2 - s) * k, -d / 4)
        line((w * k) / 2, d / 4, (w / 2 - s) * k, d / 4)
        b.line(q((w * k) / 2, -3), q((w * k) / 2, 3), 0.1, 2, 0xedece1)
      } else line(-w / 2, d * k * 0.32, w / 2, d * k * 0.32)
    }
    line(0, -d / 2, 0, d / 2)
  }
  b.add(parent, surface(), 'courts', false)
}
