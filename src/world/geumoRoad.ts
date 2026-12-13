import site from '../../data/overrides/geumo-road.json'
import type { Street, Height, Point } from '../model'
import type { Obstacles } from './collision'
import { type Batch, clamp } from './batch'
import { axis } from './boulevard'

export const geumoStreet = site.way
const white = 0xfff8ea,
  amber = 0xeeb741,
  iron = 0x252e33

export function paintGeumo(mark: Batch, rail: Batch, r: Street, obs: Obstacles) {
  const { at, path } = axis(r)
  const junction = site.junctions.map(([x, z]) => path.project(x, z))
  let a = 0
  // Avoid carrying the centre stripe through the intersections.
  for (const end of [...junction, path.length]) {
    const b = end - (end === path.length ? 7.66 : 11.85)
    const start = a,
      shop = start > 200 && b < 380
    for (let s = start; s < b; s += 3.2) {
      const t = Math.min(b, s + 3.2)
      for (const side of [-1, 1]) {
        const c = shop && s > 341 ? 0xc54f43 : amber
        mark.line(at(s, 0.171 * side, 0.057), at(t, 0.171 * side, 0.057), 0.115, 0, amber)
        if (s < 522 || s > 534 || side > 0)
          mark.line(at(s, 6.285 * side, 0.044), at(t, 6.285 * side, 0.044), 0.144, 0, c)
      }
    }
    for (let s = start; s < b; s += 8.2)
      for (const t of [-3.29, 3.29])
        mark.line(at(s, t, 0.061), at(Math.min(s + 4.1, b), t, 0.061), 0.142, 0, white)
    if (shop) {
      // Tubular median seen across the produce shop. Do not fence either
      // crossing. Use a straight rail between square reflector posts.
      const n = Math.ceil((b - start) / 2.16)
      for (let i = 0; i <= n; i++) {
        const s = start + ((b - start) * i) / n
        const [x, y, z] = at(s, 0, 0)
        const tangent = path.tangent(s),
          angle = Math.atan2(tangent[2], tangent[0])
        rail.box(x, y + 0.505, z, 0.131, 1.03, 0.133, iron, angle)
        for (const h of [0.575, 0.933]) rail.box(x, y + h, z, 0.138, 0.078, 0.142, amber, angle)
        if (i > 0)
          for (const h of [0.293, 0.562, 0.847])
            rail.beam(at(s - (b - start) / n, 0, h), at(s, 0, h), 0.045, iron)
      }
      obs.add('barrier', at(start, 0, 0), at(b, 0, 0), 0.232, 0, 1.035)
    }
    a = end + 11.85
  }
  for (const s of [276, 295, 314, 333, 352]) {
    for (const side of [-1, 1])
      mark.line(at(s, 0.317 * side, 0.027), at(s, 6.238 * side, 0.027), 1.81, 0, 0xb76554)
  }
  for (const s of junction)
    for (const side of [-1, 1]) {
      const cross = s - 8.252 * side
      for (let j = -6; j <= 6; j++)
        mark.line(
          at(cross - 1.776, j * 0.947, 0.078),
          at(cross + 1.776, j * 0.947, 0.078),
          0.476,
          0,
          white,
        )
      for (const d of [24.2, 41.7]) {
        for (const t of [1.73, 4.81]) {
          if (
            t > 4 &&
            r.platforms?.some((p) => p.side === side && Math.abs(p.sM - s + side * d) < 10.32)
          )
            continue
          const p = (x: number, z: number) => at(s + side * (x - d), side * (t + z), 0.085)
          mark.line(p(-3.147, 0), p(0.2, 0), 0.311, 0, white)
          mark.tri(p(1.75, 0), p(0.058, 0.729), p(0.058, -0.729), white)
          if (t > 4 && s > 200 && side > 0 && d < 25) {
            mark.line(p(-0.776, 0), p(-0.265, 0.804), 0.263, 0, white)
            mark.tri(p(0.091, 1.285), p(-0.101, 0.512), p(-0.662, 0.946), white)
          }
        }
      }
    }
}

export function geumoWalk(curb: Batch, street: Batch, r: Street, height: Height, obs: Obstacles) {
  const { at, path } = axis(r)
  const [start, end] = site.junctions.slice(1).map(([x, z]) => path.project(x, z))
  for (const side of [-1, 1]) {
    // A continuous kerb and two bands of paving turn down to each ramp.
    const top = (s: number, t: number, v = 0): Point => {
      const p = at(s, t * side, 0.123)
      const slip = clamp((Math.min(s - start, end - s) - 9.85) / 3.17, 0, 1)
      p[1] += v - 0.113 * (1 - slip) * clamp((8.7 - t) / 1.9, 0, 1)
      p[1] += clamp((t - 8.35) / 1.87, 0, 1) * (height(p[0], p[2]) + 0.062 - p[1])
      return p
    }
    for (let s = start + 5.8; s < end - 5.8; s += 2.24) {
      const q = Math.min(end - 5.8, s + 2.24)
      const pane = (l: number, t: number, c: number, y = 0) => {
        const p = Math.min(l * side, t * side) * side,
          u = Math.max(l * side, t * side) * side
        curb.quad(top(s, p, y), top(s, u, y), top(q, u, y), top(q, p, y), c, 0.984)
      }
      pane(6.61, 6.978, side > 0 && s > 341 ? 0xc4483a : 0xbebcb5, 0.015)
      pane(6.978, 8.36, 0xac9c87)
      pane(8.36, 10.514, side > 0 ? 0xc3b8a5 : 0xbda58f)
      if (side === 1) pane(8.375, 8.608, 0xe5b958, 0.014)
      curb.quad(
        top(s, 6.61, -0.256),
        top(s, 6.61, 0.016),
        top(q, 6.61, 0.016),
        top(q, 6.61, -0.256),
        0x989996,
      )
    }
    for (const s of [start + 8.21, end - 8.21]) {
      for (let j = -5; j <= 5; j++)
        street.line(
          top(s + j * 0.288, 7.041, 0.021),
          top(s + j * 0.288, 7.62, 0.021),
          0.264,
          0,
          0xf6c24b,
        )
    }
  }
  for (const s of site.beds) {
    const p = at(s, site.offset, 0.134)
    const az = path.tangent(s),
      yaw = Math.atan2(az[2], az[0])
    street.box(p[0], p[1], p[2], 1.74, 0.061, 1.39, 0x756f61, yaw)
    street.box(p[0], p[1] + 0.037, p[2], 1.53, 0.028, 1.228, 0x554633, yaw)
    for (let j = -3; j <= 3; j++)
      street.line(at(s + j * 0.206, 7.13, 0.194), at(s + j * 0.206, 8.252, 0.194), 0.04, 0, iron)
    street.cylinder(p[0], p[1] - 0.232, p[2], 0.114, 2.561, 0x634733, 7, 0.078)
    obs.add('tree', at(s - 0.108, site.offset, 0), at(s + 0.108, site.offset, 0), 0.366, 0, 2.8)
  }
  // Paired utility covers and a hydrant identifiable in the plaza frontage.
  const s = 352.2
  const pos = (u: number, v: number, h: number) => at(s + u, 7.42 + v, h)
  const t = path.tangent(s),
    angle = Math.atan2(t[2], t[0])
  street.box(...pos(0.46, 0.25, 0.742), 1.421, 1.279, 0.695, 0xafa797, angle)
  street.box(...pos(0.46, 0.25, 1.389), 1.452, 0.096, 0.729, 0x8f8b85, angle)
  for (const u of [0.125, 0.795]) {
    street.box(...pos(u, -0.106, 0.76), 0.636, 1.136, 0.034, 0xb1ada1, angle)
    street.box(...pos(u, -0.127, 1.058), 0.151, 0.079, 0.017, 0xd8a12d, angle)
  }
  obs.add('cabinet', pos(0.015, 0.25, 0), pos(0.909, 0.25, 0), 0.729, 0, 1.413)
  street.cylinder(...pos(-1.458, 0, 0.104), 0.097, 0.558, 0xcd2523, 8)
  street.cylinder(...pos(-1.458, 0, 0.659), 0.125, 0.087, 0xd63327, 9, 0.047)
  street.beam(pos(-1.652, 0, 0.418), pos(-1.264, 0, 0.418), 0.112, 0xa32223, 0.123, true)
  for (const u of [-0.521, 1.438]) {
    street.cylinder(...pos(u, 0.1, 0.106), 0.053, 0.944, iron, 7)
    street.cylinder(...pos(u, 0.1, 0.869), 0.059, 0.074, amber, 7)
  }
}
