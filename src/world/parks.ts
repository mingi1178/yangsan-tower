import type * as T from 'three'
import type { City, Height, Point } from '../model'
import { Batch, local, surface } from './batch'
import type { Obstacles } from './collision'
import { solar } from './solarPanel'
import { yangju } from './yangju'

const metal = 0xc6cbc9,
  white = 0xe7e5dd,
  glass = 0x285665,
  edge = 0x647278
export function parks(parent: T.Scene, city: City, height: Height, obs: Obstacles) {
  const b = new Batch()
  const indoor = yangju(parent, b, city.buildings, obs)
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
    [-98.6, -210.37],
    [7, -255],
    [104, -222],
    [-3, -171],
    [-81, -136],
  ]) {
    const p = ground(x, z)
    b.cylinder(...p, 0.185, 12.4, 0x929798, 7, 0.112)
    b.box(x, p[1] + 12.21, z, 2.63, 0.137, 0.15, edge)
    for (let k = -1; k <= 1; k++) b.box(x + k * 0.89, p[1] + 12.51, z, 0.69, 0.49, 0.29, white)
    indoor.lamps.push({ bulb: [x, p[1] + 12.39, z + 0.158], height: 12.39 })
    obs.add('light-pole', p, [x + 0.05, p[1], z], 0.36, 0, 12.39)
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
  return indoor
}
