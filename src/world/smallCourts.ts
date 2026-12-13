import type { City, Point } from '../model'
import { local, TAU } from './batch'
import { wallAt, type Kit } from './buildingKit'
import { compactPlay, roundPlay } from './playgrounds'
import { playSet } from './playSet'

/** Shared site plan with the terrain mask. At the edge of a sloping estate
 * follow the sampled ground under each leg, but keep the decking level. */
export function smallCourts(k: Kit, sites: City['courts']) {
  for (const [kind, x, z, axis] of sites) {
    if (kind === 'shade' || kind === 'round') {
      roundPlay(k, x, z, axis, kind === 'shade')
      continue
    }
    if (kind === 'swing' || kind === 'climb') {
      compactPlay(k, x, z, axis, kind)
      continue
    }
    const h = k.height(x, z)
    const floor = (u: number, v: number): Point => {
      const q = local(x, h, z, axis, u, v)
      q[1] = k.height(q[0], q[2])
      return q
    }
    const at = (u: number, r: number, v: number): Point => local(x, h + r, z, axis, u, v)
    const post = 0x554c43,
      teak = 0x98714b
    function seat(u: number, v: number, w: number) {
      const y = floor(u, v)[1] - h + 0.475
      for (const i of [-1, 1])
        k.solid.beam(
          floor(u + i * (w * 0.5 - 0.18), v),
          at(u + i * (w * 0.5 - 0.18), y, v),
          0.139,
          post,
          0.382,
        )
      for (let i = -1; i <= 1; i++) k.solid.box(...at(u, y, v + 0.161 * i), w, 0.081, 0.144, teak, axis)
      k.obstacles.add('bench', floor(u - w * 0.5, v), floor(u + w * 0.5, v), 0.51, -0.077, 0.54)
    }
    if (kind === 'art') {
      // Angular red ribbons on the low round planting island at UBORA II.
      k.solid.cylinder(...at(0, -0.18, 0), 2.238, 0.363, 0xd5c8b2, 24)
      k.solid.cylinder(...at(0, 0.18, 0), 2.123, 0.134, 0x6b7e4b, 24)
      k.solid.cylinder(...at(0, 0.293, 0), 0.911, 0.254, 0x817966, 16)
      // The circular apron is paved in rings with staggered radial joints.
      const polar = (r: number, a: number, y: number) => at(r * Math.cos(a), y, r * Math.sin(a))
      for (let row = 0; row < 7; row++) {
        const r = 2.11 + row * 0.317
        const n = Math.round(r * 9.9)
        for (let j = 0; j < n; j++) {
          const a = (TAU * (j + 0.5 * (row % 2))) / n
          const b = a + TAU / n
          const col = [0xb39785, 0xb5a18c, 0xc4af9e, 0xc6ac95][(j * 7 + row) % 4]
          const vertex = (r: number, t: number) => {
            const p = polar(r, t, 0)
            p[1] = k.height(p[0], p[2]) + 0.058
            return p
          }
          k.detail.quad(
            vertex(r, a),
            vertex(r + 0.316, a),
            vertex(r + 0.316, b),
            vertex(r, b),
            row === 5 ? 0x867266 : col,
          )
        }
      }
      for (let j = 0; j < 42; j++) {
        const a = (TAU * j) / 42
        k.solid.cylinder(
          ...polar(1.68 + 0.204 * Math.sin(7 * a), a, 0.284),
          0.23,
          0.273 + 0.096 * Math.cos(12 * a),
          j % 2 ? 0x577439 : 0x456937,
          6,
          0.158,
        )
        if (j % 3 === 1) k.detail.cylinder(...polar(1.67, a, 0.447), 0.086, 0.147, 0xe19859, 5, 0.127)
      }
      for (let j = 0; j < 3; j++) {
        const yaw = axis + (TAU * j) / 3
        const pt = (u: number, y: number, v: number) => local(x, h + y, z, yaw, u, v)
        const path = [
          [0.22, 0.463],
          [0.759, 0.853],
          [1.167, 1.761],
          [0.348, 1.428],
          [0.348, 2.558],
          [0.092, 2.977],
        ]
        for (let i = 1; i < path.length; i++) {
          const [a, b] = path[i - 1],
            [c, d] = path[i]
          k.solid.beam(pt(a, b, 0), pt(c, d, 0), 0.235, i % 2 ? 0xb32021 : 0xdc2825, 0.34)
        }
      }
      k.obstacles.add('garden', at(-0.38, 0, 0), at(0.38, 0, 0), 3.96, -0.12, 1.54)
      continue
    }
    if (kind === 'play') {
      // Radiused colour bands in a rubber fall zone with a flush kerb.
      const top =
        Math.max(...[-5.97, 5.97].flatMap((t) => [-3.99, 3.99].map((s) => floor(t, s)[1]))) - h + 0.057
      const ring = (i: number, r: number, height = top): Point => {
        const a = (i * TAU) / 24,
          c = Math.cos(a),
          s = Math.sin(a)
        return at(c * (2.07 + r), height, r * s)
      }
      for (let j = 1; j <= 24; j++) {
        k.solid.tri(at(0, top, 0), ring(j, 2.342), ring(j - 1, 2.342), 0xbc8555)
        for (const [a, b, c] of [
          [2.342, 2.671, 0xe0c480],
          [2.671, 3.78, 0x638f87],
          [3.78, 3.93, 0xbfb8ac],
        ]) {
          k.solid.quad(ring(j - 1, a), ring(j - 1, b), ring(j, b), ring(j, a), c)
        }
        k.solid.quad(
          ring(j - 1, 3.93),
          ring(j, 3.93),
          ring(j, 3.93, -0.794),
          ring(j - 1, 3.93, -0.794),
          0xa59e90,
        )
      }
      playSet(k, wallAt(at(0, 0, 0), at(1, 0, 0)), 0, h + top, 0)
      seat(0, 3.21, 2.76)
      continue
    }
    for (const u of [-2.54, 2.54]) {
      for (const v of [-1.72, 1.72]) {
        k.solid.beam(floor(u, v), at(u, 2.685, v), 0.162, post, 0.166)
        k.solid.beam(at(u, 1.953, v), at(u * 0.734, 2.658, v), 0.093, teak, 0.133)
        k.obstacles.add('post', floor(u - 0.04, v), floor(u + 0.04, v), 0.189, -0.12, 2.72)
      }
      k.solid.box(...at(u, 2.773, 0), 0.227, 0.174, 4.384, teak, axis)
    }
    for (const v of [-1.72, 1.72]) {
      k.solid.box(...at(0, 2.654, v), 6.113, 0.201, 0.211, post, axis)
      seat(0, v * 0.86, 3.816)
    }
    for (let i = -7; i <= 7; i++)
      k.solid.box(...at(0, 2.913, i * 0.297), 6.226, 0.143, 0.172, teak, axis)
    k.lights.box(...at(0, 2.436, -1.72), 1.197, 0.09, 0.14, 0xffda92, axis)
    k.obstacles.add('canopy', at(-3, 0, 0), at(3, 0, 0), 4.391, 2.41, 3.056)
  }
}
