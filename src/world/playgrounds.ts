import type { Point } from '../model'
import { local, TAU } from './batch'
import { type Kit, wallAt } from './buildingKit'
import { playSet } from './playSet'

const metal = 0x365861,
  chain = 0x929d97,
  orange = 0xe57a28,
  red = 0xc5453c,
  steel = 0xa9bcba
/** Compact parks digitised separately from their enclosing apartments.
 * Keep play and fall zones below the old crowns and clear of estate walks.
 * Stand the seats and footings on the finished pad, not the bank's average. */
export function compactPlay(k: Kit, x: number, z: number, angle: number, kind: 'swing' | 'climb') {
  const swing = kind === 'swing',
    w = swing ? 3.92 : 5.21,
    d = swing ? 2.93 : 3.737
  const corners = [-w, w].flatMap((u) =>
    [-d, d].map((v) => {
      const [i, , j] = local(x, 0, z, angle, u, v)
      return k.height(i, j)
    }),
  )
  const base = Math.max(...corners) + 0.071
  const p = (u: number, y: number, v: number) => local(x, y + base, z, angle, u, v)
  const frame = (a: Point, b: Point, t: number, c = metal) => k.solid.beam(a, b, t, c, t, true)
  const rubber = (i: number, y = 0, r = 1) => {
    const t = (i * TAU) / 32,
      s = Math.sin(t),
      c = Math.cos(t)
    return p(
      r * Math.sign(c) * Math.sqrt(Math.abs(c)) * w,
      y,
      r * Math.sign(s) * Math.sqrt(Math.abs(s)) * d,
    )
  }
  for (let i = 0; i < 32; i++) {
    const j = i + 1
    k.solid.tri(p(0, 0, 0), rubber(j, 0, 0.73), rubber(i, 0, 0.73), swing ? 0x79b2bd : 0xbc8455)
    for (const [lo, hi, c] of [
      [0.73, 0.78, 0xe2c486],
      [0.78, 0.962, swing ? 0x3d8b94 : 0x578e75],
      [0.962, 1, 0xbcb7a7],
    ]) {
      k.solid.quad(rubber(i, 0, lo), rubber(j, 0, lo), rubber(j, 0, hi), rubber(i, 0, hi), c)
    }
    k.solid.quad(rubber(i), rubber(j), rubber(j, -0.631), rubber(i, -0.631), 0x989288)
  }
  if (swing) {
    for (const s of [-1, 1]) {
      const u = s * 2.37
      for (const t of [-1, 1]) {
        frame(p(u, 0, t * 1.461), p(u, 2.632, 0), 0.148, 0x236a77)
        frame(p(u, 0, t * 1.461), p(u, 0.34, t * 1.271), 0.195, orange)
      }
      frame(p(u, 1.566, -0.564), p(u, 1.566, 0.564), 0.098, metal)
      k.obstacles.add('play', p(u, 0, -1.437), p(u, 0, 1.437), 0.21, -0.28, 2.77)
    }
    frame(p(-2.52, 2.641, 0), p(2.52, 2.641, 0), 0.181, orange)
    // Pairs of suspension chains from the axle to each corner of the seat.
    for (const u of [-1.124, 1.124]) {
      for (const dir of [-1, 1]) {
        const pivot = p(u + dir * 0.421, 2.59, 0)
        k.solid.cylinder(...p(u + dir * 0.421, 2.492, 0), 0.084, 0.273, metal, 7)
        for (const t of [-1, 1]) frame(pivot, p(u + dir * 0.342, 0.553, t * 0.179), 0.033, chain)
      }
      k.solid.box(...p(u, 0.517, 0), 0.808, 0.114, 0.447, red, angle)
      k.detail.box(...p(u, 0.575, 0), 0.685, 0.023, 0.403, 0x623737, angle)
      k.obstacles.add('play', p(u - 0.362, 0, 0), p(u + 0.362, 0, 0), 0.618, -0.18, 2.694)
    }
  } else {
    // Two staggered rope rings, anchored at six feet. The natural sag of
    // each span is split at its low point; the king post continues above.
    k.solid.cylinder(...p(0, 0, 0), 0.142, 3.45, steel, 9, 0.102)
    k.solid.cylinder(...p(0, 3.432, 0), 0.194, 0.254, orange, 10, 0.077)
    const rung = (i: number, j: number, sag = 0) => {
      const a = (TAU * i) / 6 + 0.054 * j,
        r = 3.22 - j * 0.427
      return p(Math.cos(a) * r, 0.14 + 0.431 * j - sag, Math.sin(a) * r)
    }
    for (let i = 0; i < 6; i++) {
      const u = rung(i, 0)
      k.solid.cylinder(u[0], base, u[2], 0.173, 0.224, metal, 9)
      frame(rung(i, 6), p(0, 3.45, 0), 0.066, red)
      for (let j = 0; j < 6; j++) {
        const a = rung(i, j),
          b = rung(i, j + 1)
        k.detail.beam(a, b, 0.067, red)
        const low = rung(i + 0.5, j + 1, 0.138)
        k.detail.beam(b, low, 0.048, 0x315e83)
        k.detail.beam(low, rung(i + 1, j + 1), 0.048, 0x315e83)
        if (j < 4) k.detail.beam(a, low, 0.045, 0xdaa440)
        k.detail.cylinder(b[0], b[1] - 0.061, b[2], 0.081, 0.139, orange, 6)
      }
    }
    k.obstacles.add('play', p(-0.24, 0, 0), p(0.24, 0, 0), 6.28, -0.311, 3.711)
  }
  // Muted slats at the side keep the waiting bench out of the swing arc.
  const u = -w + 0.582
  for (const v of [-0.8, 0.8]) frame(p(u, 0, v), p(u, 0.53, v), 0.136)
  for (let i = -1; i <= 1; i++)
    k.solid.box(...p(u + i * 0.151, 0.51, 0), 0.137, 0.073, 2.194, 0x90623e, angle)
  k.obstacles.add('bench', p(u, 0, -0.891), p(u, 0, 0.891), 0.59, -0.214, 0.58)
}

// Two western estates have circular pads, one with paired pale canopies.
// Match the single level occupied by the towers. Only the outer ring
// follows the terrain so no footing hangs above the landing.
export function roundPlay(k: Kit, x: number, z: number, angle: number, shade: boolean) {
  const floor = (u: number, v: number) => {
    const q = local(x, 0, z, angle, u, v)
    return k.height(q[0], q[2])
  }
  const h =
    Math.max(
      floor(0, 0),
      ...Array.from({ length: 12 }, (_, j) =>
        floor(5 * Math.cos((j * TAU) / 12), 5 * Math.sin((j * TAU) / 12)),
      ),
    ) + 0.081
  const p = (u: number, y: number, v: number) => local(x, h + y, z, angle, u, v)
  const ring = (i: number, r: number, y = 0) => {
    const a = (i * TAU) / 48
    const u = r * Math.cos(a),
      v = r * Math.sin(a)
    return p(u, y + Math.max(0, (r - 5) / 2.92) * (floor(u, v) + 0.077 - h), v)
  }
  for (let i = 0; i < 48; i++) {
    k.solid.tri(p(0, 0, 0), ring(i + 1, 3.95), ring(i, 3.95), shade ? 0x569485 : 0x458990)
    for (const [a, b, c] of [
      [3.95, 4.145, 0xdac781],
      [4.145, 5, 0x8ab4a7],
      [5, 6.704, shade ? 0x499585 : 0x568e8a],
      [6.704, 7.732, shade ? 0xbe9a7c : 0x5a877a],
      [7.732, 7.92, 0xbab7a8],
    ]) {
      k.solid.quad(ring(i, a), ring(i + 1, a), ring(i + 1, b), ring(i, b), c)
    }
    k.solid.quad(
      ring(i, 7.92),
      ring(i + 1, 7.92),
      ring(i + 1, 7.92, -0.36),
      ring(i, 7.92, -0.36),
      0x837f78,
    )
  }
  playSet(k, wallAt(p(0, 0, 0), p(1, 0, 0)), 0, h, 0)
  for (const u of [-1.51, 1.51]) {
    const y = 0.42 + (floor(u, -5.87) + 0.066 - h) * 0.389
    for (const v of [-0.145, 0, 0.145]) {
      k.solid.box(...p(u, y, -5.87 + v), 2.22, 0.089, 0.129, 0xa06a43, angle)
      if (v !== 0) k.solid.box(...p(u, y + 0.31 + v * 0.66, -6.087), 2.22, 0.144, 0.09, 0x956542, angle)
    }
    for (const s of [-1, 1]) {
      k.solid.beam(
        p(u + s * 0.884, y - 0.691, -5.936),
        p(u + s * 0.884, y + 0.445, -6.053),
        0.064,
        metal,
      )
      k.solid.beam(p(u + s * 0.884, y - 0.588, -5.736), p(u + s * 0.884, y, -5.736), 0.067, metal)
    }
    k.obstacles.add('bench', p(u - 1.097, 0, -5.88), p(u + 1.097, 0, -5.88), 0.587, -0.325, 0.991)
  }
  if (shade) {
    const corner = (u: number, v: number) => p(3.36 * u, 2.561 + 0.05 * u * v, -5.78 + 1.144 * v)
    for (const i of [-1, 0, 1])
      for (const j of [-1, 1]) {
        const end = corner(i, j)
        const base = p(i * 3.36, -0.741, -5.78 + j * 1.144)
        k.solid.beam(base, end, 0.087, steel)
        k.obstacles.add('post', base, p(i * 3.36 + 0.025, -0.741, -5.78 + j * 1.144), 0.135, 0, 3.425)
      }
    for (const i of [-1, 0]) {
      const top = p((i + 0.5) * 3.36, 3.455, -5.78)
      const frame = [corner(i, -1), corner(i + 1, -1), corner(i + 1, 1), corner(i, 1)]
      for (let j = 0; j < 4; j++) {
        const a = frame[j],
          b = frame[(j + 1) % 4]
        const m: Point = [(a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5 - 0.128, (a[2] + b[2]) * 0.5]
        k.solid.tri(a, top, m, 0xf0ede3)
        k.solid.tri(m, top, b, 0xede7da)
        k.solid.beam(a, top, 0.054, steel)
        k.solid.beam(a, m, 0.049, steel)
        k.solid.beam(m, b, 0.049, steel)
      }
    }
  }
  // A spring rocker beside the tube exit, clear of both landings.
  for (const u of [-3.92, 3.92]) {
    const foot = p(u, 0, 0)
    k.solid.cylinder(...foot, 0.192, 0.058, metal, 8)
    for (let j = 0; j < 5; j++)
      k.solid.cylinder(...p(u, 0.058 + j * 0.071, 0), 0.122, 0.052, 0x365493, 7)
    k.solid.box(...p(u, 0.458, 0), 0.363, 0.11, 0.821, orange, angle)
    k.solid.box(...p(u, 0.559, 0.119), 0.279, 0.083, 0.412, metal, angle)
    k.solid.beam(p(u, 0.464, -0.253), p(u, 0.845, -0.381), 0.147, red)
    k.solid.beam(p(u - 0.247, 0.798, -0.339), p(u + 0.247, 0.798, -0.339), 0.051, steel)
    k.obstacles.add('rocker', p(u, 0, -0.261), p(u, 0, 0.256), 0.45, -0.24, 0.9)
  }
}
