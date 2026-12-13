import { Path } from '../sim/path'
import type { Height, Point, Street } from '../model'
import { type Batch, clamp } from './batch'

export const cheongun = 659444612
const zebra = [62, 93, 155.3, 221.1, 252.1]
const white = 0xf8f5e9
const yellow = 0xf4b647

// s follows the OSM line to the south-west. Positive t is its north-west
// side. Keep paint on the graded road surface, including the bend at 119 m.
export function axis(r: Street) {
  const path = new Path(r.points)
  function at(s: number, t: number, offset = 0.064): Point {
    const p = path.at(s)
    const a = path.tangent(s, 1.25)
    return [p[0] - a[2] * t, p[1] + offset, p[2] + a[0] * t]
  }
  return { path, at }
}

export function paintCheongun(mark: Batch, r: Street) {
  const { path, at } = axis(r)
  const median = (s: number) => {
    const d = Math.abs(s - 155.3)
    return 0.21 + 1.18 * clamp((24 - d) / 20, 0, 1)
  }
  function line(a: number, b: number, t: number, u: number, w: number, c: number) {
    mark.line(at(a, t), at(b, u), w, 0, c)
  }
  for (const side of [-1, 1]) {
    for (const [start, end] of [
      [4.8, 58.4],
      [96.6, 151.4],
      [159.2, 217.5],
      [255.9, path.length],
    ]) {
      for (let a = start; a < end; a += 3.2) {
        const b = Math.min(end, a + 3.2)
        line(a, b, side * median(a), side * median(b), 0.139, yellow)
        if (side === 1 || b < 324 || a > 331) line(a, b, side * 10.8, side * 10.8, 0.134, 0xeab453)
      }
      // Two through lanes and a pocket for turning traffic.
      for (const t of [4.13, 7.53]) {
        for (let a = start; a < end; a += 7.6) {
          line(a, Math.min(end, a + 3.72), side * t, side * t, 0.147, white)
        }
      }
    }
    for (const [a, b] of [
      [58.4, 59.4],
      [95.6, 96.6],
      [151.4, 152.3],
      [158.3, 159.2],
      [217.5, 218.4],
      [255, 255.9],
    ]) {
      line(a, b, side * median(a), side * median(b), 0.144, yellow)
      line(a, b, side * 10.8, side * 10.8, 0.131, 0xeab453)
    }
    for (const j of [77.5, 236.6]) {
      const s = j - side * 31.44
      const p = (x: number, y: number) => at(s + x * side, (2.44 + y) * side, 0.083)
      mark.line(p(-2.93, 0), p(0, 0), 0.334, 0, white)
      mark.line(p(0, 0), p(0.75, -0.54), 0.335, 0, white)
      mark.tri(p(1.28, -0.272), p(0.16, -0.87), p(1.19, -1.24), white)
      for (const t of [5.82, 9.12]) {
        line(s - side * 3.3, s + side * 0.3, t * side, t * side, 0.333, white)
        mark.tri(
          at(s + side * 1.57, t * side),
          at(s, (t + 0.687) * side),
          at(s, (t - 0.687) * side),
          white,
        )
      }
    }
    for (let k = 5.2; k < 22; k += 2.47) {
      const s = 155.3 + side * k
      line(s, s + side * 1.662, -median(s), median(s + side * 1.662), 0.197, yellow)
    }
  }
  for (const s of zebra) {
    for (let t = -10.5; t < 10.9; t += 0.923) {
      line(s - 2.432, s - 0.12, t, t, 0.48, white)
      line(s + 0.12, s + 2.432, t, t, 0.48, white)
    }
    for (const side of [-1, 1])
      for (const t of [0.194, 10.86]) line(s - 2.42, s + 2.42, side * t, side * t, 0.077, white)
  }
}

export function cheongunWalk(curb: Batch, posts: Batch, r: Street, height: Height) {
  const { path, at } = axis(r)
  for (const side of [-1, 1]) {
    for (const [l, end] of [
      [4.54, 67.58],
      [86.82, 226.7],
      [245.86, 322.2],
      [332.4, path.length - 10],
    ]) {
      const top = (s: number, t: number, dy = 0): Point => {
        const p = at(s, side * t, 0.108)
        const y = height(p[0], p[2]) + 0.085
        const slip = Math.max(0, 1 - Math.min(...zebra.map((x) => Math.abs(x - s))) / 3.85)
        p[1] +=
          (y - p[1]) * clamp((t - 13.2) / 2.98, 0, 1) - 0.098 * slip * clamp((13.19 - t) / 2, 0, 1) + dy
        return p
      }
      for (let a = l; a < end; a += 2.55) {
        const b = Math.min(end, a + 2.55)
        const pane = (v: number, t: number, c: number, h = 0) => {
          curb.quad(top(a, v, h), top(a, t, h), top(b, t, h), top(b, v, h), c, 0.994)
        }
        pane(11.13, 11.458, 0xb4b7b6, 0.018)
        pane(11.458, 13.12, 0xa19383)
        pane(13.12, 16.18, 0xc1b5a7)
        pane(13.37, 13.704, 0xf1c45d, 0.016)
        pane(15.73, 16.18, 0x956f5f, 0.008)
        curb.quad(
          top(a, 11.13, -0.213),
          top(a, 11.13, 0.018),
          top(b, 11.13, 0.018),
          top(b, 11.13, -0.213),
          0x9a9b97,
        )
        curb.quad(top(a, 16.18, -0.205), top(a, 16.18), top(b, 16.18), top(b, 16.18, -0.205), 0x898580)
      }
      for (const s of zebra.filter((s) => s > l && s < end)) {
        curb.line(top(s, 11.5, 0.037), top(s, 13.53, 0.037), 0.365, 0, 0xf1c45d)
        for (const k of [-2.76, 2.76]) {
          const [x, y, z] = top(s + k, 11.92)
          posts.cylinder(x, y - 0.16, z, 0.096, 0.974, 0x434745, 8, 0.082)
          posts.cylinder(x, y + 0.629, z, 0.092, 0.078, 0xf0d976, 8)
        }
      }
    }
  }
}

export function sideCrossings(mark: Batch, r: Street) {
  const { path, at } = axis(r)
  const s = r.id === 229543651 ? path.project(-829.74, 12.09) : path.project(-714.71, -97.83)
  for (const side of [-1, 1]) {
    const x = s + 15.24 * side
    for (let j = -6; j <= 6; j++) {
      mark.line(at(x - 1.835, j * 0.929), at(x + 1.835, j * 0.929), 0.467, 0, white)
    }
    const p = (d: number, t: number) => at(x + d * side, t * -side)
    mark.line(p(3.22, 0.179), p(3.22, 6.164), 0.452, 0, white)
    for (const t of [1.71, 4.83]) {
      mark.line(p(15.2, t), p(11.83, t), 0.324, 0, white)
      mark.tri(p(10.27, t), p(11.97, t + 0.762), p(11.97, t - 0.762), white)
    }
  }
}
