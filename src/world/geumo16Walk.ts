import type { Matrix4 } from 'three'
import type { Height, Point, Street } from '../model'
import { type Batch, local } from './batch'
import type { Obstacles } from './collision'
import { axis } from './boulevard'
import { bicycleBay } from './yangjuRoad'
import site from '../../data/overrides/geumo16-road.json'

export const shopRoad = site.way
export function shopWalk(
  curb: Batch,
  poles: Batch,
  r: Street,
  height: Height,
  obs: Obstacles,
  lamp: (p: Point, a: number, side: number, d: number, h: number) => void,
) {
  const { path, at } = axis(r)
  const yaw = (s: number) => Math.atan2(path.tangent(s)[2], path.tangent(s)[0])
  // Retain the projected grade at the curb and meet the shop slab at
  // its outer edge. Break at both side roads so cars can enter.
  for (const side of [-1, 1]) {
    const stone = (s: number, d: number, h = 0) => {
      const p = at(s, d * side, 0.128 + h)
      const f = Math.min(1, Math.max(0, (d - 6.45) / 2.72))
      p[1] += (height(p[0], p[2]) + 0.112 + h - p[1]) * f
      return p
    }
    const runs =
      side > 0
        ? [
            [7.15, 43],
            [50.5, 125.37],
            [132.24, path.length - 4.64],
          ]
        : [
            [7.2, 69.48],
            [79.03, 204.15],
            [211.42, path.length - 4.67],
          ]
    for (const [l, r] of runs) {
      const d = side > 0 ? 9.37 : 9.82
      const n = Math.ceil((r - l) / 3.36)
      for (let i = 0; i < n; i++) {
        const a = l + ((r - l) * i) / n,
          b = l + ((r - l) * (i + 1)) / n
        curb.quad(
          stone(a, 6.16),
          stone(a, d),
          stone(b, d),
          stone(b, 6.16),
          side > 0 ? 0xc8b6a7 : 0xbcae9f,
        )
        curb.quad(
          stone(a, 6.16, -0.42),
          stone(a, 6.16),
          stone(b, 6.16),
          stone(b, 6.16, -0.42),
          0x928e88,
        )
        curb.beam(stone(a, 6.31, -0.082), stone(b, 6.31, -0.082), 0.247, 0xbbbcb9, 0.204)
        curb.line(stone(a, 8.938, 0.014), stone(b, 8.938, 0.014), 0.31, 0, 0xddab56)
        curb.line(stone(a, 6.455, 0.016), stone(a, d, 0.016), 0.078, 0, 0x968b7d)
        if (i % 4 === 1) curb.box(...at(a, 6.008 * side, 0.007), 0.673, 0.027, 0.25, 0x495158, yaw(a))
      }
      for (const t of [l + 0.57, r - 0.57]) {
        for (let j = 0; j < 7; j++)
          curb.line(
            stone(t - 0.265, 6.74 + j * 0.327, 0.043),
            stone(t + 0.265, 6.74 + j * 0.327, 0.043),
            0.291,
            0,
            0xefbd54,
          )
        if (side < 0) continue
        const p = stone(t, 6.92, -0.041)
        poles.cylinder(...p, 0.086, 0.79, 0x3e4448, 7)
        for (const h of [0.41, 0.68]) poles.cylinder(...stone(t, 6.92, h), 0.09, 0.059, 0xe6ad39, 7)
        obs.add('post', p, [p[0], p[1], p[2] + 0.04], 0.161, -0.16, 0.84)
      }
    }
    const stops = (r.platforms ?? []).filter((p) => p.side === side)
    for (const s of [14, 53, 92.6, 120.7, 145.4, 191, 226]) {
      if (stops.some((p) => Math.abs(s - p.sM) < (p.post ? 3.5 : 8.49))) continue
      lamp(stone(s, 6.79, -0.071), yaw(s), -side, 1.84, 7.66)
    }
  }
  streetWells(curb, poles, r, obs, site)
}

export function streetWells(
  curb: Batch,
  poles: Batch,
  r: Street,
  obs: Obstacles,
  wells: { beds: number[]; offset: number },
  pavement = 0,
) {
  const { path, at } = axis(r)
  const yaw = (s: number) => Math.atan2(path.tangent(s)[2], path.tangent(s)[0])
  for (const s of wells.beds) {
    const a = yaw(s)
    const [x, y, z] = at(s, wells.offset, pavement)
    const pit = (u: number, v: number, h: number) => local(x, y + h, z, a, u, v)
    curb.box(...pit(0, 0, 0.121), 1.142, 0.133, 1.149, 0x514c44, a)
    for (let j = -3; j <= 3; j++)
      curb.line(pit(-0.524, j * 0.148, 0.197), pit(0.524, j * 0.148, 0.197), 0.053, 0, 0x7d8176)
    poles.cylinder(...pit(0, 0, -0.171), 0.119, 2.38, 0x695036, 8, 0.087)
    obs.add('tree', pit(-0.077, 0, 0), pit(0.077, 0, 0), 0.342, -0.07, 2.93)
  }
}

export function dealerBikes(r: Street, park: Batch, obs: Obstacles, slots: Matrix4[]) {
  const { path, at } = axis(r)
  const s = site.rack,
    dir = path.tangent(s),
    a = Math.atan2(dir[2], dir[0])
  const [x, y, z] = at(s, 7.54, 0.19)
  bicycleBay((u, v, h) => local(x, y + h, z, a, u, v), a, -0.37, park, obs, slots)
}

// The centre of this cut-through is already a pedestrian way. Extend
// only the pavement borders between the two corner shops.
export function shopPassage(curb: Batch, r: Street, height: Height) {
  const { path, at } = axis(r)
  const end = path.length - 6.01
  function edge(s: number, t: number, dy = 0) {
    const p = at(s, t, 0)
    p[1] = height(p[0], p[2]) + 0.092 + dy
    return p
  }
  for (let i = 0; i < 20; i++) {
    const a = (end * i) / 20,
      b = (end * (i + 1)) / 20
    for (const side of [-1, 1]) {
      const border = (s: number, t: number, h = 0) => edge(s, t * side, h)
      curb.quad(border(a, 1.8), border(a, 2.42), border(b, 2.42), border(b, 1.8), 0x9f8272)
      curb.line(border(a, 2.48, 0.014), border(b, 2.48, 0.014), 0.12, 0, 0xb8afa3)
      if (i % 2 === 0) curb.line(border(a, 1.8, 0.012), border(a, 2.42, 0.012), 0.17, 0, 0xd3cabb)
    }
  }
}
