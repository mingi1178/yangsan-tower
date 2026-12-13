import site from '../../data/overrides/sinju-road.json'
import type { Height, Point, Street } from '../model'
import { clamp, lerp, type Batch } from './batch'
import { axis } from './boulevard'
import type { Obstacles } from './collision'

export const sinjuRoad = site.way
const white = 0xfff9ec,
  gold = 0xe4b134
const shoulder = site.width / 2

/** Horizontal distances run southeast from the NW corner of the map.
 * Leave room both for the turning pocket and for the kerbside bus bay. */
export function paintSinju(mark: Batch, r: Street) {
  const { path, at } = axis(r)
  for (const [a, b] of [
    [0, 85.9],
    [115.4, 199.21],
    [203.46, 312.37],
    [339.48, 437.06],
    [487.44, 557],
    [564, 648],
    [655, 768.6],
    [776, path.length - 6.25],
  ]) {
    for (const side of [-1, 1]) {
      for (let s = a; s < b; s += 3.163) {
        const e = Math.min(s + 3.163, b)
        for (const t of [0.148, 8.599]) mark.line(at(s, side * t), at(e, side * t), 0.122, 0, gold)
      }
      for (let s = a; s < b; s += 7.658) {
        const end = Math.min(s + 3.676, b)
        for (const t of [3.15, 6.068]) mark.line(at(s, side * t), at(end, side * t), 0.136, 0, white)
      }
    }
  }
  for (const [index, s] of site.crossings.entries()) {
    for (let i = -9; i <= 9; i++)
      mark.line(at(s - 1.871, i * 0.913, 0.081), at(s + 1.871, i * 0.913, 0.081), 0.457, 0, white)
    // Facing traffic only at junctions. Both directions at the mid-block crossing.
    const exit = [1, -1, 0, 1, -1, 1, -1][index]
    for (const side of [-1, 1]) {
      if (exit && exit !== side) continue
      const stop = s - side * 4.826
      mark.line(at(stop, side * 0.274), at(stop, side * 8.616), 0.423, 0, white)
      for (const t of [1.644, 4.596]) {
        const arrow = (u: number, v: number) => at(s + side * (u - 18.47), side * (t + v), 0.08)
        mark.line(arrow(-2.681, 0), arrow(0.378, 0), 0.281, 0, white)
        mark.tri(arrow(2.068, 0), arrow(0.31, 0.591), arrow(0.31, -0.591), white)
        if (t > 2 || exit === 0) continue
        mark.line(arrow(-1.262, 0), arrow(-0.773, -0.638), 0.298, 0, white)
        mark.tri(arrow(-0.35, -1.215), arrow(-0.63, -0.345), arrow(-1.273, -0.65), white)
      }
    }
  }
}

export function sinjuWalk(
  curb: Batch,
  poles: Batch,
  r: Street,
  height: Height,
  obs: Obstacles,
  lamp: (p: Point, a: number, side: number, d: number, h: number) => void,
) {
  const { path, at } = axis(r)
  for (const side of [-1, 1]) {
    const edge = (s: number, t: number, h = 0): Point => {
      const p = at(s, t * side, 0)
      const ramp = clamp((Math.min(...site.crossings.map((x) => Math.abs(x - s))) - 1.4) / 1.83, 0, 1)
      p[1] =
        lerp(p[1] + 0.022 + ramp * 0.138, height(p[0], p[2]) + 0.179, clamp((t - 10) / 4.282, 0, 1)) + h
      return p
    }
    for (const [a, b] of [
      [7, 94.25],
      [106, 319.39],
      [331.08, 455.22],
      [478.7, 555.42],
      [565.47, 647.83],
      [656.27, 767.3],
      [776.53, 840.2],
    ]) {
      for (let s = a; s < b; s += 1.714) {
        const e = Math.min(b, s + 1.714)
        const shops = side === -1 && s > 330 && s < 454
        const far = shops ? 14.694 : 13.117
        const t = shoulder - 0.02
        curb.quad(edge(s, t), edge(s, far), edge(e, far), edge(e, t), shops ? 0x969b8f : 0xa29e94)
        curb.quad(edge(s, t, -0.39), edge(s, t), edge(e, t), edge(e, t, -0.39), 0x888b8a)
        curb.beam(edge(s, t + 0.127, -0.086), edge(e, t + 0.127, -0.086), 0.224, 0xbcc0c1, 0.22)
        if (s > 330 && s < 555) {
          curb.line(edge(s, 10.859, 0.012), edge(e, 10.859, 0.012), 0.225, 0, 0xaea79d)
          curb.line(edge(s, 9.193, 0.023), edge(s, far, 0.023), 0.048, 0, 0xb8b5a8)
          if (shops) {
            const p = s + 0.48 * (e - s)
            curb.line(edge(p, 11.136, 0.021), edge(p, 13.971, 0.021), 0.325, 0, 0xa6a09e)
          }
        }
      }
    }
    for (const s of site.crossings) {
      for (let i = -5; i <= 5; i++)
        curb.line(
          edge(s + 0.281 * i, 9.21, 0.051),
          edge(s + 0.281 * i, 9.853, 0.051),
          0.241,
          0,
          0xe9b54f,
        )
    }
    for (const s of side > 0 ? site.school : site.beds) {
      const t = Math.abs(site.offset)
      curb.line(edge(s - 0.583, t, 0.068), edge(s + 0.583, t, 0.068), 1.143, 0, 0x494d46)
      for (let i = -3; i <= 3; i++)
        curb.line(
          edge(s + 0.146 * i, t - 0.534, 0.094),
          edge(s + 0.146 * i, t + 0.534, 0.094),
          0.045,
          0,
          0x737469,
        )
      poles.cylinder(...edge(s, t, -0.14), 0.108, 2.26, 0x615440, 7, 0.078)
      obs.add('tree', edge(s - 0.063, t), edge(s + 0.063, t), 0.381, 0, 2.8)
    }
    const stops = (r.platforms ?? []).filter((p) => p.side === side)
    for (let s = 24 + side * 2.71; s < path.length - 5; s += 34.3) {
      if (
        stops.some((p) => Math.abs(s - p.sM) < 9.5) ||
        site.crossings.some((x) => Math.abs(s - x) < 3.23)
      )
        continue
      if (
        [100, 324.6, 466.8, 560.5, 651.5, 772.1].some(
          (x) => Math.abs(s - x) < (x === 466.8 ? 13 : 6.52),
        )
      )
        continue
      if ((side > 0 ? site.school : site.beds).some((x) => Math.abs(s - x) < 1.46)) s += 2.95
      const dir = path.tangent(s)
      lamp(edge(s, 9.435, -0.114), Math.atan2(dir[2], dir[0]), -side, 2.597, 8.104)
    }
  }
}
