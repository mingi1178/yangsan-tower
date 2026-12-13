import type * as T from 'three'
import site from '../../data/overrides/terminal.json'
import type { Height, Point } from '../model'
import type { Batch } from './batch'
import { axis, at } from './terminalSite'
import type { Kit } from './buildingKit'
import type { Obstacles } from './collision'
import { bicycleBay } from './yangjuRoad'

const lamps = [19.34, 39.81, 63.45, 96.88]
const white = 0xf6f2e6,
  gold = 0xe2ae42
export const busStreet = site.street

// Coordinates are shared by the street, kerb, tree wells and racks.
// Follow the slope into the low-resolution northern tile beyond z=-1000.
export function grade(height: Height, u: number, v: number, dy = 0): Point {
  const p = at(u, 0, v)
  const ext = Math.max(0, -p[2] - 1000)
  p[1] = height(p[0], Math.max(-1000, p[2])) + 0.14 + ext * (0.0086 + 0.000049 * ext) + dy
  return p
}

export function terminalStreet(road: Batch, mark: Batch, stone: Batch, height: Height, obs: Obstacles) {
  const c = site.streetU,
    h = site.streetWidth * 0.5
  const p = (u: number, v: number, dy = 0) => grade(height, c + u, v, dy)
  for (let v = -8; v < 114; v += 2) {
    const e = v + 2
    for (const u of [-h, 0]) road.quad(p(u, v), p(u, e), p(u + h, e), p(u + h, v), 0x737678)
    if (v > 108) continue
    for (const s of [-1, 1]) {
      if (v < 58 || v > 62 || s === -1)
        mark.line(p(s * (h - 0.182), v, 0.031), p(s * (h - 0.182), e, 0.031), 0.124, 0, gold)
      if (site.crossings.some((k) => v < k + 2.34 && e > k - 2.34)) continue
      if (v % 6 === 0) mark.line(p(s * 3.866, v, 0.043), p(s * 3.866, e, 0.043), 0.134, 0, white)
      if (v < 48 || v > 98) mark.line(p(s * 0.151, v, 0.041), p(s * 0.151, e, 0.041), 0.121, 0, gold)
      else {
        const edge = (v: number) =>
          0.152 + Math.min(1, Math.max(0, (v - 48) / 9), Math.max(0, (100 - v) / 10)) * 0.719
        mark.line(p(s * edge(v), v, 0.043), p(s * edge(e), e, 0.043), 0.114, 0, gold)
      }
    }
    if (v >= 56 && v < 90) mark.line(p(-0.799, v, 0.043), p(0.799, v + 1.027, 0.043), 0.123, 0, gold)
  }
  for (const v of site.crossings) {
    for (let i = -6; i <= 6; i++) {
      const u = i * 1.023
      mark.line(p(u, v - 2.064, 0.061), p(u, v + 2.064, 0.061), 0.529, 0, white)
    }
    for (const s of [-1, 1])
      mark.line(
        p(s * 0.149, v + 3.321 * s, 0.049),
        p(s * (h - 0.25), v + 3.321 * s, 0.049),
        0.327,
        0,
        white,
      )
  }
  for (const s of [-1, 1])
    for (const r of [2.235, 5.35]) {
      const u = s * r,
        v = s < 0 ? 94 : 72
      mark.line(p(u, v - 1.773, 0.036), p(u, v + 0.53, 0.036), 0.238, 0, white)
      mark.tri(
        p(u - 0.594, v - 0.5 * s, 0.033),
        p(u + 0.594, v - 0.5 * s, 0.033),
        p(u, v - 1.84 * s, 0.033),
        white,
      )
    }
  const l = c - h
  const pad = (u: number, v: number, h = 0) => grade(height, u, v, 0.139 + h)
  // East sidewalk follows 494396017. Keep the parking throat at v=61
  // unobstructed and flare out along the chamfer of the shopfront.
  const right = c + h
  const width = (v: number) => (v < 83 ? 5.29 : Math.min(11.13, 3.192 + Math.max(0, v - 100.8) * 1.06))
  for (let v = 65; v < 107; v++) {
    const rise = (v: number) =>
      -Math.max(0, Math.min(0.105, (3.55 - Math.abs(v - site.crossings[2])) * 0.088))
    const kerb = (v: number, h = 0) => pad(right, v, h + rise(v))
    const back = (v: number) => pad(right + width(v), v)
    const guide = (v: number) =>
      pad(
        right +
          1.064 +
          Math.max(0, v - 101) * 0.51 +
          Math.max(0, Math.min(1.216, (4.23 - Math.abs(v - site.eastBed[1])) * 0.57)),
        v,
        0.024 + rise(v) * 0.72,
      )
    stone.quad(kerb(v), kerb(v + 1), back(v + 1), back(v), v % 5 === 0 ? 0xa89b8c : 0xbdb1a0)
    stone.beam(kerb(v, -0.089), kerb(v + 1, -0.089), 0.2, 0xb9b7b2, 0.215)
    mark.line(guide(v), guide(v + 1), 0.296, 0, gold)
    mark.line(kerb(v, 0.016), pad(right + width(v), v, 0.016), 0.035, 0, 0x968779)
    if (v % 13 === 2)
      stone.box(...grade(height, right - 0.237, v, 0.025), 0.259, 0.037, 0.576, 0x44484a, axis)
    if (v === 102) {
      mark.line(kerb(v, 0.031), guide(v), 0.324, 0, gold)
      for (let i = 0; i < 3; i++)
        for (let j = -2; j <= 2; j++)
          mark.cylinder(
            ...pad(right + 0.238 + i * 0.087, v + j * 0.081, 0.028 + rise(v) * 0.91),
            0.023,
            0.021,
            0xf8d274,
            6,
          )
    }
  }
  const cuts = [0, 5.37, 39.05, 61.49, 96.1, 100.15]
  for (let i = 1; i < cuts.length; i++) {
    const a = cuts[i - 1],
      end = cuts[i],
      n = Math.ceil((end - a) / 1.75)
    const from = (v: number) =>
      i === 1
        ? 37.68 + (v * 4.46) / 5.37
        : i === 3
          ? 39.81
          : i === 5
            ? 42.14 - ((v - 96.1) * 4.54) / 4.05
            : 42.14
    for (let j = 0; j < n; j++) {
      const v = a + ((end - a) * j) / n,
        w = a + ((end - a) * (j + 1)) / n
      const start = from(v) - 0.075,
        stop = from(w) - 0.075
      const color = Math.abs(v - 50) < 1.72 ? 0xb09d8e : 0xc6bbab
      stone.quad(pad(start, v), pad(stop, w), pad(l, w), pad(l, v), color)
      mark.line(pad(start, v, 0.017), pad(l, v, 0.017), 0.036, 0, 0x998f84)
      stone.beam(pad(l, v, -0.085), pad(l, w, -0.085), 0.195, 0xb0ada4, 0.21)
      mark.line(pad(l - 0.781, v, 0.022), pad(l - 0.781, w, 0.022), 0.311, 0, 0xe4b959)
      mark.line(pad(45.95, v, 0.022), pad(45.95, w, 0.022), 0.243, 0, 0x8ca295)
    }
  }
  mark.line(pad(39.87, 50.33, 0.026), pad(l - 0.816, 50.33, 0.026), 0.352, 0, 0xe4b959)
  for (const [centre, v] of [...site.beds.map((v) => [site.treeU, v]), site.eastBed]) {
    if (centre > c)
      obs.add('trunk', pad(centre - 0.051, v), pad(centre + 0.051, v), 0.247, -0.305, 2.468)
    stone.box(...pad(centre, v, 0.028), 1.45, 0.085, 1.45, 0x625f53, axis)
    for (let u = -0.629; u < 0.635; u += 0.112) {
      const x = u + centre
      stone.beam(pad(x, v - 0.675, 0.092), pad(x, v + 0.675, 0.092), 0.046, 0x3f4442)
    }
  }
  for (const v of lamps) {
    const u = l - 0.664
    const base = pad(u, v, -0.147)
    stone.cylinder(...base, 0.122, 7.31, 0x838888, 8, 0.079)
    stone.beam(pad(u, v, 7.092), pad(u + 1.279, v, 7.481), 0.104, 0x989c9d)
    stone.box(...pad(u + 1.475, v, 7.442), 0.816, 0.161, 0.317, 0xbfc2c1, axis)
    obs.add('lamp', base, pad(u + 0.048, v), 0.248, -0.26, 7.306)
  }
}
export function lightStreet(k: Kit) {
  const l = site.streetU - site.streetWidth * 0.5
  for (const v of lamps) {
    k.lights.box(...grade(k.height, l + 0.811, v, 7.488), 0.663, 0.069, 0.294, 0xffedc3, axis)
    k.pool((i, j) => grade(k.height, l + 2.865 + i, v + j, 0.081), 2.843, 5.47, 0xffde98, 0.289)
    k.pool((i, j) => grade(k.height, l - 2.19 + i, v + j, 0.2), 2.173, 4.662, 0xffe6b2, 0.233)
  }
}
export function terminalBikes(height: Height, park: Batch, obs: Obstacles, slots: T.Matrix4[]) {
  for (const v of site.racks) {
    const pos = grade(height, site.treeU, v, 0.213)
    const pt = (l: number, t: number, h: number) => {
      const p = at(site.treeU - t, pos[1] + h, v + l)
      return p
    }
    bicycleBay(pt, axis + Math.PI / 2, -0.298, park, obs, slots)
  }
}
