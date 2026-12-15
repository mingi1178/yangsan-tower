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
  const indoor = yangju(parent, city.buildings, obs)
  // The pitches lie on the floor of a retention basin. Heights below are above it.
  const floor = height(-2, -245)
  // The line of shade structures at the far edge has distinct solar bays.
  const a = 0.104
  for (let j = 0; j < 4; j++) {
    const x = -62.9 + j * 33.9,
      z = -272.1 + (x + 80) * 0.104
    const at = (s: number, y: number, d: number) => local(x, floor + y, z, a, s, d)
    b.box(...at(0, 4.14, 0), 33.33, 0.23, 7.65, edge, a)
    solar(b, at, a, 33.5, 7.83, 4.31)
    for (let n = -2; n <= 2; n++)
      for (const side of [-1, 1]) b.box(...at(n * 7.77, 2.05, side * 2.83), 0.186, 4.2, 0.226, metal, a)
    obs.add('solar', at(-16.77, 0, 0), at(16.77, 0, 0), 8, -0.2, 4.98)
  }
  const at = (x: number, y: number, z: number) => local(85.92, floor + 1.5 + y, -256.73, 0.105, x, z)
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
  b.add(parent, surface(), 'sports-and-courtyards')
  return indoor
}
