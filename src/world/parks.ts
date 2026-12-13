import type * as T from 'three'
import type { Building, City, Height, Point } from '../model'
import { Batch, local, surface } from './batch'
import type { Obstacles } from './collision'
import { label } from './signs'

const metal = 0xc6cbc9,
  white = 0xe7e5dd,
  glass = 0x285665,
  edge = 0x647278
export function solar(
  b: Batch,
  at: (s: number, t: number, d: number) => Point,
  angle: number,
  w: number,
  d: number,
  h: number,
) {
  // South-facing strips, silver seams and exposed end frames.
  const n = Math.max(1, Math.round(w / 2.6)),
    m = Math.max(1, Math.round(d / 4))
  const step = d / m
  for (let j = 0; j < m; j++) {
    const z = -d * 0.5 + step * j
    const q = (s: number, v: number): Point => at(s, h + (0.98 - v) * 0.64, z + step * v)
    b.quad(q(-w / 2, 0), q(-w / 2, 0.974), q(w / 2, 0.974), q(w / 2, 0), 0x243a51)
    for (let i = 0; i <= n; i++) {
      const x = (w * i) / n - w / 2
      b.beam(q(x, 0), q(x, 0.974), 0.046, 0x94a0a5)
    }
    for (const v of [0, 0.493, 0.974]) b.beam(q(-w / 2, v), q(w / 2, v), 0.046, 0x8a9aa7)
    b.box(...at(0, h + 0.14, z + 0.64), w, 0.45, 0.08, metal, angle)
  }
}

function hall(parent: T.Object3D, b: Batch, hall: Building) {
  const [a, p, q] = hall.rings[0],
    ang = Math.atan2(p[1] - a[1], p[0] - a[0])
  const w = Math.hypot(p[0] - a[0], p[1] - a[1]),
    d = Math.hypot(p[0] - q[0], p[1] - q[1])
  const at = (s: number, y: number, k: number) =>
    local((q[0] + a[0]) / 2, y, (q[1] + a[1]) / 2, ang, s, k)
  const box = (s: number, y: number, k: number, x: number, h: number, z: number, c: number) =>
    b.box(...at(s, y, k), x, h, z, c, ang)
  const gym = hall.id === 'yangju-gym',
    z = d * 0.5,
    h = hall.h
  const face = (s: number, y: number, off: number, width: number, height: number, c: number) => {
    const u = (x: number, y: number) => at(x, y, z + off)
    b.quad(
      u(s - width / 2, y - height / 2),
      u(s - width / 2, y + height / 2),
      u(s + width / 2, y + height / 2),
      u(s + width / 2, y - height / 2),
      c,
    )
  }
  box(0, -0.49, 0, w, 3.2, d, 0xa3a39b)
  box(0, (h + 1) / 2, 0, w, h - 1, d, white)
  box(0, h + 0.03, 0, w + 0.55, 0.39, d + 0.57, metal)
  box(0, h + 0.24, 0, w - 0.29, 0.12, d - 0.42, gym ? 0xd1d6d8 : 0x827d75)
  for (const v of [-1, 1]) {
    box(0, h + 0.49, z * v, w + 0.27, 0.59, 0.33, white)
    box(w * 0.5 * v, h + 0.49, 0, 0.29, 0.59, d, white)
    box(0, 1.32, z * v, w + 0.21, 0.39, 0.32, 0xc4cdcd)
  }
  if (gym) {
    const panel = (s: number, y: number) => at(s, y, z + 0.055)
    const l = -w / 2 + 0.54
    b.tri(panel(l, 1.53), panel(l, h - 0.72), panel(l + 12.1, 1.53), glass)
    for (let j = 1; j <= 7; j++) {
      const f = j / 8,
        k = l + 12.1 * f
      b.beam(panel(k, 1.51), panel(k, 1.53 + (h - 2.25) * (1 - f)), 0.098, metal)
      b.beam(panel(l, 1.53 + (h - 2.25) * f), panel(k, 1.53 + (h - 2.25) * f), 0.093, metal)
    }
    b.beam(panel(l, h - 0.62), panel(l + 12.29, 1.5), 0.23, metal)
    label(parent, at(-8.4, 10.57, z + 0.14), 12.7, 1.62, ang, '양주문화체육센터', '', '', '#163b5a')
    for (let i = 0; i < 3; i++)
      b.cylinder(
        ...at(-15.78 + i * 0.39, 9.98 + i * 0.12, z + 0.22),
        0.26,
        0.79,
        [0x22859d, 0xbc4f46, 0x4ea56a][i],
        7,
      )
    box(8.34, 3.56, z + 1.46, 18.92, 5.14, 2.97, glass)
    box(8.34, 6.33, z + 1.56, 19.31, 0.76, 3.24, white)
    for (let j = 0; j < 18; j++) box(-0.99 + j * 1.095, 3.64, z + 2.99, 0.104, 5.19, 0.17, metal)
    for (const y of [2.83, 4.49, 5.06]) box(8.34, y, z + 2.99, 19.12, 0.082, 0.18, metal)
    box(1.6, 4.52, z + 3.74, 5.85, 0.22, 2.19, edge)
    box(0, 1.05, z + 3.93, 41.72, 0.42, 8.43, 0xadaea7)
    solar(b, (s, y, k) => at(s - 7.81, y, k), ang, 31.8, 5.87, h + 0.46)
    solar(b, (s, y, k) => at(16.8 + s, y, k), ang, 10.25, 17.87, h + 0.46)
    for (let j = -15; j <= 15; j++) box(j * 1.54, h + 0.365, 0, 0.04, 0.062, 22.4, metal)
    for (const side of [-1, 1]) {
      box(side * (w / 2 + 0.03), h * 0.66, -0.65, 0.11, 3.37, 15.71, 0x809cab)
      for (let i = -5; i <= 5; i++)
        box(side * (w / 2 + 0.1), h * 0.66, i * 1.42 - 0.65, 0.14, 3.5, 0.115, metal)
    }
  } else {
    face(0, 3.73, 0.073, w - 0.5, 4.42, glass)
    for (let i = -16; i <= 16; i++) box(i * 1.257, 3.71, z + 0.127, 0.112, 4.59, 0.19, metal)
    for (const y of [2.26, 4.97]) box(0, y, z + 0.09, w, 0.097, 0.27, metal)
    for (let i = 0; i < 7; i++) box(-19 + i * 6.39, -0.11, z + 2.36, 0.44, 4.89, 0.46, white)
    box(0, 2.16, z + 1.95, w + 0.15, 0.34, 4.08, white)
    for (let j = 0; j < 9; j++) box(-15.2 + j * 2.7, h + 0.33, 0.1, 0.13, 0.111, 15.12, edge)
    box(15.63, h + 0.54, 0, 8.35, 0.71, 17.79, white)
    box(15.63, h + 0.98, 1.99, 8.01, 0.29, 11.21, metal)
    box(-36, 2.1, z + 1.81, 30, 0.37, 3.61, white)
    for (let j = 0; j < 6; j++) box(-22.5 - j * 5.38, 0.13, z + 1.8, 0.33, 3.64, 0.33, white)
  }
}

export function parks(parent: T.Scene, city: City, height: Height, obs: Obstacles) {
  const b = new Batch()
  for (const h of city.buildings) if (h.use === 'sports_centre') hall(parent, b, h)
  // The line of shade structures at the far edge has distinct solar bays.
  const a = 0.104
  for (let j = 0; j < 4; j++) {
    const x = -62.9 + j * 33.9,
      z = -272.1 + (x + 80) * 0.104
    const at = (s: number, y: number, d: number) => local(x, y, z, a, s, d)
    b.box(...at(0, 1.94, 0), 33.33, 0.23, 7.65, edge, a)
    solar(b, at, a, 33.5, 7.83, 2.11)
    for (let n = -2; n <= 2; n++)
      for (const side of [-1, 1])
        b.box(...at(n * 7.77, 0.15, side * 2.83), 0.186, 3.58, 0.226, metal, a)
    obs.add('solar', at(-16.77, 0, 0), at(16.77, 0, 0), 8, -1.46, 2.78)
  }
  const at = (x: number, y: number, z: number) => local(85.92, y, -256.73, 0.105, x, z)
  for (let j = 0; j < 5; j++) b.box(...at(-8 + 4 * j, 0.26, 1.82), 0.32, 3.64, 0.37, white, 0.105)
  b.box(...at(0, 0.04, 0), 16.8, 3.07, 3.73, white, 0.105)
  b.box(...at(0, 0.49, 1.96), 16, 1.32, 0.12, glass, 0.105)
  b.box(...at(0, 1.52, 0.08), 17.09, 0.31, 4.34, metal, 0.105)
  obs.add('shelter', at(-8, 0, 0), at(8, 0, 0), 4, -1.5, 1.76)
  // The narrow track following the current turf boundary replaces the
  // historical western rink. Its painted centre is taken from the atlas.
  const turf = [
    [-62.8, -266.4],
    [-4.6, -260.6],
    [-8.6, -222],
    [-66.7, -227.8],
  ]
  for (const [i, [x, z]] of turf.entries()) {
    const [u, v] = turf[(i + 1) % 4]
    b.line([x, height(x, z) + 0.066, z], [u, height(u, v) + 0.066, v], 0.48, 0, 0xe8e4dc)
  }
  const ground = (x: number, z: number): Point => [x, height(x, z), z]
  for (const [x, z] of [
    [-91, -195],
    [7, -255],
    [104, -222],
    [-3, -171],
    [-81, -136],
  ]) {
    const p = ground(x, z)
    b.cylinder(...p, 0.185, 12.4, 0x929798, 7, 0.112)
    b.box(x, p[1] + 12.21, z, 2.63, 0.137, 0.15, edge)
    for (let k = -1; k <= 1; k++) b.box(x + k * 0.89, p[1] + 12.51, z, 0.69, 0.49, 0.29, white)
  }
  const floor = height(-1, 348)
  const p = (x: number, y: number, z: number): Point => [x, y + floor, 348 + z]
  // Low play towers, covered passage, slide and A-frame in the southern courtyard.
  for (const [x, z, l] of [
    [-5, 2, 1.46],
    [1, -0.8, 1.93],
  ]) {
    for (const s of [-1, 1])
      for (const t of [-1, 1]) b.cylinder(...p(x + s, -0.65, z + t), 0.093, l + 2.53, 0x436074, 7)
    b.box(...p(x, l, z), 2.36, 0.22, 2.32, 0xd8aa45)
    b.cylinder(...p(x, l + 1.88, z), 2.11, 1.29, x < 0 ? 0xc1543c : 0x36726d, 4, 0.12)
    obs.add('play', p(x - 1.1, 0, z), p(x + 1.1, 0, z), 2.38, -0.23, l + 3.16)
  }
  b.beam(p(-5, 1.4, 2), p(1, 1.9, -0.8), 1.19, 0xe3a44d, 0.11)
  for (const k of [-0.59, 0.59]) {
    b.beam(p(-5, 2.23, 2 + k), p(1, 2.73, -0.8 + k), 0.07, 0xf0c85f)
    b.beam(p(1 + k, 2.08, -0.8), p(1 + k, 0.31, -5.43), 0.125, 0x267f82, 0.31)
  }
  b.beam(p(1, 1.88, -0.8), p(1, 0.2, -5.43), 1.17, 0x55b3af, 0.142)
  for (const x of [5.2, 10.63])
    for (const s of [-1, 1]) b.beam(p(x, 0, 3 + 1.76 * s), p(x, 3.2, 3), 0.19, 0xd1a244)
  b.beam(p(5.2, 3.2, 3), p(10.63, 3.2, 3), 0.21, 0x2e6677)
  for (const x of [6.75, 8.95]) {
    for (const s of [-0.41, 0.41]) b.beam(p(x + s, 3.2, 3), p(x + s, 0.52, 3), 0.045, edge)
    b.box(...p(x, 0.51, 3), 0.92, 0.14, 0.43, 0x1b4c56)
  }
  for (let i = 0; i < 10; i++) {
    const t = (i / 10) * Math.PI * 2
    const x = -1 + 14.81 * Math.cos(t),
      z = 348 + 14.81 * Math.sin(t)
    const q = (k: number, l: number) => local(x, height(x, z) + k, z, t + Math.PI / 2, 0, l)
    b.box(...q(0.43, 0), 2.63, 0.15, 0.64, 0x835b43, t + Math.PI / 2)
    b.box(...q(0.81, -0.3), 2.6, 0.62, 0.13, 0xa37651, t + Math.PI / 2)
    for (const v of [-0.96, 0.96])
      b.box(
        ...local(x, height(x, z) + 0.18, z, t + Math.PI / 2, v, 0),
        0.13,
        0.49,
        0.6,
        edge,
        t + Math.PI / 2,
      )
  }
  b.add(parent, surface(), 'sports-and-courtyards')
}
