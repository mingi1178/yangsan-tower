import type { Building, Point } from '../model'
import { type Kit, patch, steel, shade } from './buildingKit'
import { frame, railing } from './architecturalKit'
import { doorPair } from './commerce'
import { at, axis, court } from './musicSite'
import type { Batch } from './batch'

export function controlHouse(k: Kit, b: Building) {
  const { walls, top } = k.mass(b, 0xe6e3da)
  const { solid, detail, windows, bar } = k
  const ground = court.ground
  for (const f of walls) {
    const h = f.i >= 3 ? ground + 4.127 : top
    for (let i = 0; i < f.w; i += 1.49) patch(detail, f, i, i + 0.029, ground, h, 0.031, 0xb1b4ad)
    for (let y = ground + 0.874; y < h; y += 1.15)
      patch(detail, f, 0, f.w, y, y + 0.03, 0.032, 0xb3b6ac)
    bar(f, f.mid, ground + 0.19, 0.032, f.w, 0.642, 0.177, 0x95958b)
    bar(f, f.mid, top + 0.013, 0.067, f.w + 0.221, 0.221, 0.238, 0x9a9f9c)
    if (f.i === 1) {
      for (let u = 2.15; u < f.w - 3; u += 5.019) {
        windows(f, u, u + 3.514, ground + 4.06, ground + 6.071, 2, 0.123, 0x505355, 0x509699)
        windows(
          f,
          u,
          u + 3.417,
          ground + 1.32,
          ground + (u > 6 ? 2.642 : 1.922),
          4,
          0.123,
          0x505355,
          0x346768,
        )
      }
      patch(
        k.name('음악분수공원', '#354657', '#eff7ee', 143, 27),
        f,
        4.016,
        8.813,
        top - 0.693,
        top - 0.125,
        0.077,
      )
      for (let i = 0; i < 5; i++)
        patch(
          detail,
          f,
          6.026,
          9.321,
          top - 1.016 + i * 0.107,
          top - 0.967 + i * 0.107,
          0.099,
          0x5d6061,
        )
      bar(f, 0.82, ground + 1.694, 0.123, 0.483, 0.334, 0.141, 0xdd3828)
      bar(f, 0.82, ground + 0.848, 0.133, 0.101, 1.62, 0.104, 0xb1b4b0)
    }
    if (f.i === 2) {
      windows(f, 0.47, 4.42, ground + 1.47, ground + 2.72, 4, 0.12, steel, 0x568385)
      windows(f, 0.532, 4.112, ground + 4.017, ground + 5.593, 3, 0.117, steel, 0x5a8c91)
      doorPair(k, f, 6.761, ground + 0.454, 0.174, 2.204)
      for (let j = 0; j < 3; j++)
        bar(
          f,
          6.761,
          ground + 0.384 - j * 0.162,
          0.414 + 0.321 * j,
          3.46,
          0.173,
          j === 0 ? 0.903 : 0.348,
          0xcbc9bc,
        )
      bar(f, 8.672, ground + 1.89, 0.77, 0.242, 3.822, 1.774, 0xeaece9)
      bar(f, 6.737, ground + 3.69, 0.62, 4.141, 0.32, 1.79, 0xeeeae3)
      bar(f, 4.923, ground + 2.58, 0.163, 0.547, 0.54, 0.086, 0x3184a6)
      k.lights.cylinder(...f.at(6.75, ground + 3.45, 1.03), 0.183, 0.075, 0xfdf3d7, 8)
    }
    if (f.i === 5) windows(f, 1.61, 6.39, ground + 1.507, ground + 2.402, 5)
  }
  const { box } = frame(solid, court.x, court.z, axis)
  box(-41.1, top + 0.395, -6.67, 1.819, 0.826, 3.709, 0xc8c7be)
  for (let j = 0; j < 3; j++) box(-41.1, top + 0.268 + j * 0.14, -4.796, 1.693, 0.063, 0.165, shade)
}

// The octagonal open pavilion is elevated on granite piers with a flared
// two-layer eave. Sample the curved hips; the tiles rise towards each corner.
export function gazebo(solid: Batch, detail: Batch, light: Batch) {
  const red = 0x963e33,
    green = 0x216d63,
    blue = 0x283843,
    cream = 0xe0c897
  const point = (side: number, r: number, h: number) =>
    at(
      -79.91 + Math.cos((side * Math.PI) / 4 - Math.PI / 8) * r,
      h,
      6.07 + Math.sin((side * Math.PI) / 4 - Math.PI / 8) * r,
    )
  const beam = (s: number, r: number, h: number, w: number, c: number) =>
    solid.beam(point(s, r, h), point(s + 1, r, h), w, c)
  solid.cylinder(...point(0, 0, -0.199), 6.51, 0.327, 0xa4a19b, 16)
  solid.cylinder(...point(0, 0, 1.482), 4.964, 0.321, 0x633f32, 8)
  solid.cylinder(...point(0, 0, 1.798), 4.857, 0.091, 0xa17043, 8)
  for (let s = 0; s < 8; s++) {
    solid.cylinder(...point(s, 4.387, 0.065), 0.285, 1.575, 0xbdb8b2, 8, 0.251)
    solid.cylinder(...point(s, 4.387, 1.827), 0.197, 3.785, red, 12, 0.165)
    for (const [h, color, w] of [
      [1.603, green, 0.244],
      [1.923, cream, 0.199],
      [2.781, green, 0.102],
      [4.93, red, 0.228],
      [5.117, green, 0.224],
      [5.417, 0x215348, 0.193],
    ]) {
      if (s === 0 && h === 2.781) continue
      beam(s, 4.393, h, w, color)
    }
    for (let j = 0; j < 4; j++)
      solid.cylinder(
        ...point(s, 4.387, 4.577 + j * 0.145),
        0.216 + j * 0.057,
        0.135,
        [green, cream, red, green][j],
        8,
      )
    if (s !== 0) {
      const a = point(s, 4.538, 0),
        e = point(s + 1, 4.538, 0)
      for (let i = 0; i <= 10; i++) {
        const p: Point = [
          a[0] + ((e[0] - a[0]) * i) / 10,
          a[1] + 1.889,
          a[2] + ((e[2] - a[2]) * i) / 10,
        ]
        detail.cylinder(...p, 0.048, 0.822, i % 2 ? red : green, 6, 0.062)
        if (i % 2 === 0) detail.cylinder(p[0], p[1] + 0.78, p[2], 0.065, 0.224, cream, 6)
      }
      detail.beam(point(s, 4.61, 2.196), point(s + 1, 4.61, 2.196), 0.073, red)
    }
    const slope = (f: number, t: number): Point => {
      const r = 0.232 + 5.25 * t
      const y = 7.997 - 2.393 * (1 - Math.pow(1 - t, 1.97)) + 0.553 * t ** 3 * (2 * f - 1) ** 2
      const a = point(s, r, y),
        b = point(s + 1, r, y)
      return [a[0] + (b[0] - a[0]) * f, a[1], a[2] + (b[2] - a[2]) * f]
    }
    for (let j = 0; j < 10; j++) {
      const v = j / 10,
        u = v + 0.1
      for (let i = 0; i < 5; i++) {
        const p = i / 5,
          q = p + 0.2
        solid.quad(slope(v, p), slope(u, p), slope(u, q), slope(v, q), i % 2 ? blue : 0x374957)
        if (i >= 2) detail.beam(slope(v, p), slope(v, q), 0.065, 0x485b62, 0.118)
        if (j === 0) solid.beam(slope(v, p), slope(v, q), 0.157, 0x364e60, 0.23)
      }
      const l = slope(v, 1),
        r = slope(u, 1)
      for (const [dy, w, c] of [
        [-0.12, 0.182, green],
        [-0.268, 0.09, cream],
        [-0.318, 0.073, red],
        [-0.399, 0.097, green],
      ]) {
        const low = (p: Point): Point => [p[0], p[1] + dy, p[2]]
        detail.beam(low(l), low(r), w, c)
      }
      detail.beam(slope(v, 0.447), slope(v, 1), 0.084, 0xa17046)
    }
    light.cylinder(...point(s, 3.903, 5.088), 0.139, 0.078, 0xffe4b9, 7)
  }
  solid.cylinder(...point(0, 0, 7.91), 0.239, 0.539, blue, 10, 0.093)
  const { box } = frame(solid, court.x, court.z, axis)
  for (let j = 0; j < 10; j++)
    box(-75.41 + j * 0.297, court.ground + 1.744 - j * 0.175, 6.04, 0.36, 0.151, 2.414, 0x88523b)
  for (const s of [-1, 1])
    railing(
      detail,
      at(-75.32, 1.79, 6.04 + 1.143 * s),
      at(-72.72, 0.205, 6.04 + 1.143 * s),
      0.966,
      0.896,
    )
}
