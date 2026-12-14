import * as T from 'three'
import type { Data, Point } from '../model'
import { Batch, local } from './batch'
import type { Obstacles } from './collision'
import { geumoAxis } from './geumo'
import { terminalBikes } from './terminalStreet'
import { shopRoad, dealerBikes } from './geumo16Walk'
import { pharmacyBikes } from './yangjuRoad'
import { parkedCycles } from './parkedCycles'

type Place = (p: Point, yaw: number) => void

// Awnings, paving strips and benches in the space behind the slab blocks.
// The projection follows the local grade, independently of each eave height.
export function courtyard(
  parent: T.Object3D,
  data: Data,
  obs: Obstacles,
  curb: Batch,
  park: Batch,
  bench: Place,
  lamp: (p: Point, angle: number, side: number, d: number, h: number) => void,
  low: boolean,
) {
  const pose = new T.Object3D(),
    slots: T.Matrix4[] = []
  let yaw = (6.05 * Math.PI) / 180
  const dark = 0x454e50
  const at = (u: number, v: number, h = 0): Point => {
    const [x, , z] = local(0, 0, 0, yaw, u, v)
    return [x, data.height(x, z) + h, z]
  }
  function pad(u: number, v: number, w: number, d: number, c: number, h = 0.053) {
    const nx = Math.ceil(w / 1.8),
      nz = Math.ceil(d / 1.8)
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        const a = u + (i * w) / nx,
          b = v + (j * d) / nz,
          r = a + w / nx,
          t = b + d / nz
        curb.quad(at(a, b, h), at(a, t, h), at(r, t, h), at(r, b, h), c)
      }
  }
  function rack(u: number, v: number, seed: number) {
    const left = u - 2.76,
      right = u + 2.76
    const post = 0x716d68
    for (const x of [left, right]) {
      park.beam(at(x, v + 0.82, -0.19), at(x, v + 0.82, 2.28), 0.1, post, 0.094)
      park.beam(at(x, v + 0.82, 1.58), at(x, v - 0.43, 2.386), 0.064, post)
    }
    // Barrel-vaulted brown panels with a slim metal edge.
    const point = (x: number, i: number) => at(x, v - 1.08 + i * 0.43, 2.47 - 0.062 * (i - 2.5) ** 2)
    for (let i = 1; i <= 5; i++) {
      park.quad(point(left, i - 1), point(left, i), point(right, i), point(right, i - 1), 0x917363)
      for (const x of [left, u, right]) park.beam(point(x, i - 1), point(x, i), 0.06, post, 0.094)
    }
    park.beam(at(left, v + 0.53, 0.61), at(right, v + 0.53, 0.61), 0.061, dark)
    park.beam(point(left, 0), point(right, 0), 0.082, dark)
    obs.add('cycle-rack', at(left, v), at(right, v), 2.15, -0.24, 2.52)
    for (let j = 0; j < 8; j++) {
      const x = left + 0.39 + j * 0.678
      park.beam(at(x, v + 0.53, 0.04), at(x, v + 0.53, 0.609), 0.053, dark)
      if ((j * 7 + seed) % 5 < 2) continue
      pose.position.set(...at(x, v, 0.075))
      pose.rotation.set(0.066 * Math.cos(j + seed), -yaw - Math.PI / 2 + 0.064 * Math.sin(j * 2), 0)
      pose.updateMatrix()
      slots.push(pose.matrix.clone())
    }
  }
  for (const [i, v] of [-360, -414, -468, -523, -577].entries()) {
    pad(4.2, v - 4.26, 73.2, 3.59, 0xc8b7a2)
    pad(4.2, v - 4.58, 73.2, 0.32, 0x95715a)
    pad(4.2, v - 4.85, 73.2, 0.27, 0xb8b5a9)
    for (const u of [15.7, 39.7, 63.7]) {
      pad(u - 1.98, v - 4.71, 3.96, 5.98, 0xc6c5b8, 0.09)
      pad(u - 0.19, v - 4.9, 0.38, 3.44, 0xe2bc56, 0.127)
      const x = u - 5.17
      bench(at(x, v - 1.73, 0.057), yaw)
      obs.add('bench', at(x - 1.1, v - 1.73), at(x + 1.1, v - 1.73), 0.65, 0, 0.962)
      lamp(at(u - 2.5, v - 3.82), yaw, -1, 0.67, 4.17)
    }
    rack(23.08, v - 2.06, i)
    if (i !== 1) rack(71.17, v - 2.06, i + 2)
  }
  for (const v of [-369, -425.7, -481, -538.7]) {
    pad(131, v + 4.1, 21.2, 3.09, 0xc9b9a4)
    pad(131, v + 4.1, 21.2, 0.31, 0xa18371, 0.069)
    pad(137, v + 4.4, 3.25, 6.8, 0xc6c4b8, 0.078)
    bench(at(133.16, v + 6.5, 0.064), yaw)
    lamp(at(145.36, v + 6.33), yaw, -1, 0.73, 4.15)
  }
  // The southern town squares, footways and gate crossings sit on a
  // different grid. Reuse the same bicycle geometry and bench instances.
  yaw = geumoAxis
  for (const [x, z, w, d] of [
    [-349.8, 342.9, 41, 8],
    [-324.2, 322.2, 13.7, 20.7],
    [-346.6, 364.4, 24, 6.58],
    [-359.2, 385.7, 50.9, 4.4],
    [-144, 355.9, 35.6, 5.22],
    [-201.4, 354.4, 18.2, 4.1],
    [-105, 294.3, 30, 6.7],
    [-51.1, 439, 19.38, 13.84],
    [-379, 506.36, 132, 5.18],
    [-227, 506.38, 220, 5.32],
  ]) {
    pad(x, z, w, d, 0xcbbba7, 0.046)
    for (const v of [z + 0.227, z + d - 0.44]) {
      pad(x, v, w, 0.191, 0x896950, 0.068)
      pad(x, v + 0.19, w, 0.081, 0xece0c5, 0.068)
    }
    for (let i = x + 1.44; i < x + w; i += 3.81) pad(i, z, 0.113, d, 0x997865, 0.073)
  }
  for (const [a, b] of [
    [-374, -318],
    [-289, -249],
    [-222, -166],
    [-134, -101],
    [-55, -9],
  ]) {
    for (let i = a; i < b; i += 11.64) {
      lamp(at(i, 511.24), yaw, 1, 0.538, 4.88)
      if (b - i > 5) {
        bench(at(i + 2.35, 510.66, 0.074), yaw + Math.PI)
        obs.add('bench', at(i + 1.32, 510.66), at(i + 3.33, 510.66), 0.66, 0, 0.95)
      }
    }
  }
  for (const [x, z] of [
    [-345, 349.59],
    [-315.86, 327.87],
    [-342.56, 366.18],
    [-335, 391],
    [-185.1, 355.34],
    [-41.2, 451.35],
    [-98.7, 299.55],
  ]) {
    bench(at(x, z, 0.083), yaw + Math.PI)
    obs.add('bench', at(x - 1.1, z), at(x + 1.1, z), 0.65, 0, 0.962)
    lamp(at(x - 2.26, z), yaw, -1, 0.58, 4.23)
  }
  for (const [i, [u, v]] of [
    [-195.7, 355.68],
    [-320.7, 337.9],
    [-33.98, 449.01],
    [-130.7, 358.31],
    [-354.7, 364.95],
  ].entries())
    rack(u, v, i)
  for (const x of [-306.2, -153.6, -88.1]) {
    pad(x - 6, 489, 12, 23.6, 0x818887, 0.098)
    for (let j = 0; j < 15; j++) pad(x - 5.97 + j * 0.8, 508.27, 0.349, 3.28, 0xedece3, 0.138)
  }
  // Clipped shrubs and low stone surrounds along the curving inner paths.
  for (const [x, z, r] of [
    [-184, 366, 9],
    [-114, 429, 11],
    [-54, 366, 9],
    [-61, 304, 6],
    [-335, 418, 10.09],
  ]) {
    const p = (i: number, d: number, h: number) =>
      at(x + d * Math.sin((i * Math.PI) / 16), z + d * Math.cos((i * Math.PI) / 16), h)
    for (let j = 0; j < 32; j++) {
      const low = p(j, r * 0.57, 0.063),
        high = p(j + 1, r * 0.57, 0.063)
      curb.quad(low, p(j, r, 0.063), p(j + 1, r, 0.063), high, j % 4 > 0 ? 0xcab6a5 : 0xb49d8d)
      // Edge fill continues under the kerb, hiding the one-metre
      // transition in the ground raster from eye level.
      park.tri(p(j, 0, 0.057), low, high, 0x719654)
      park.beam(p(j, r * 0.57, 0.098), p(j + 1, r * 0.57, 0.098), 0.222, 0xb7aca0, 0.219)
      park.beam(p(j, r, 0.106), p(j + 1, r, 0.106), 0.161, 0xad8770, 0.18)
      if (j % 8 > 0 && j % 8 < 7)
        park.beam(
          p(j, r * 0.57 - 0.457, 0.329),
          p(j + 1, r * 0.57 - 0.457, 0.329),
          0.694,
          0x54713d,
          0.736,
        )
    }
    for (const t of [0, 16]) {
      const [u, , v] = p(t, r * 0.57 - 0.46, 0.269)
      lamp([u, data.height(u, v), v], yaw + (t * Math.PI) / 16, 1, 0.36, 3.79)
    }
  }
  yaw = (6 * Math.PI) / 180
  // Shops on both sides of Yangju-ro with the two estate accesses offset.
  pad(583.05, -933.68, 5.78, 51.57, 0xd1b89b, 0.113)
  pad(596.24, -933.68, 4.86, 51.57, 0xcabba7, 0.111)
  for (const x of [588.48, 595.31]) {
    pad(x, -933.68, 0.266, 51.57, 0xe0dacc, 0.173)
    for (let i = 0; i < 11; i++) {
      const z = -932.1 + 4.837 * i
      pad(x < 590 ? 583.05 : 596.24, z, x < 590 ? 5.78 : 4.86, 0.197, 0xad8771, 0.142)
      if (i % 3 === 1) {
        const u = x < 590 ? 587.49 : 596.77
        lamp(at(u, z), yaw, 1, 0.72, 4.6)
        gate(u, z + 1.88)
      }
    }
  }
  for (let i = 0; i < 8; i++) pad(588.95 + i * 0.79, -883.22, 0.372, 3.6, 0xf5f2e4, 0.142)
  pad(463.72, -873.18, 4.57, 31.38, 0xc6b39a, 0.12)
  pad(463.72, -873.18, 0.34, 31.38, 0xc3beba, 0.149)
  pad(468.04, -873.18, 0.28, 31.38, 0xc3beba, 0.149)
  for (const v of [-872.38, -855, -844.84]) {
    lamp(at(467.73, v), yaw, -1, 0.43, 4.18)
    bench(at(467.22, v + 1.81, 0.124), yaw + Math.PI / 2)
    obs.add('bench', at(467.22, v + 0.73), at(467.22, v + 2.91), 0.68, 0, 1.02)
  }
  // Between Yangju-ro 39 and 41, the narrow service lane separates the
  // fenced lawn at building 101 from an ochre forecourt and cycle stand.
  for (const [x, end, color] of [
    [239.27, 243.34, 0xc9ae91],
    [250.91, 256.42, 0xd6b995],
    [256.42, 260.84, 0xc6a278],
  ]) {
    const depth = end > 260 ? 7.73 : 31.78
    pad(x, -650.6, end - x, depth, color, 0.112)
    pad(x, -650.6, 0.236, depth, 0xc6c0b7, 0.129)
    pad(end - 0.24, -650.6, 0.24, depth, 0xc6c0b7, 0.129)
  }
  for (let i = 0; i < 7; i++) {
    const v = -648 + i * 4.43
    pad(251.21, v, 5.22, 0.176, 0xbcb5ac, 0.13)
    pad(239.54, v, 3.5, 0.176, 0xbcb5ac, 0.13)
  }
  pad(251.15, -640.15, 5.36, 3.88, 0xbc805e, 0.145)
  for (const v of [-640.38, -636.27]) pad(251.15, v, 5.36, 0.227, 0xcac2b1, 0.145)
  pad(243.34, -659, 7.56, 13.61, 0xb78c79, 0.125)
  for (let j = 0; j <= 6; j++) pad(243.37, -658.85 + 2.19 * j, 7.54, 0.072, 0xd3b395, 0.148)
  for (let j = 0; j < 10; j++) pad(243.5 + j * 0.736, -618.07, 0.34, 2.62, 0xf1efdf, 0.172)
  for (const i of [0, 1]) {
    const a = -649.86 + i * 19.06,
      b = a + (i === 0 ? 18.16 : 10.51)
    const n = Math.ceil((b - a) / 2.24)
    for (let j = 0; j <= n; j++) {
      const z = a + ((b - a) * j) / n
      park.beam(at(237.86, z, -0.035), at(237.86, z, 1.12), 0.097, dark)
      if (!j) continue
      for (const h of [0.24, 0.98, 1.078])
        park.beam(at(237.86, z - (b - a) / n, h), at(237.86, z, h), 0.058, dark)
      for (let p = 1; p < 11; p++) {
        const w = z - ((b - a) * p) / (n * 11)
        park.beam(at(237.86, w, 0.244), at(237.86, w, 1.03), 0.027, 0x75695b)
      }
    }
    obs.add('fence', at(237.86, a), at(237.86, b), 0.131, -0.01, 1.16)
  }
  for (let i = 0; i < 16; i++) {
    const v = -647.75 + i * 1.73
    park.box(
      ...at(238.59, v, 0.322),
      1.177,
      0.651 + 0.108 * Math.cos(i),
      1.766,
      i % 3 ? 0x4f6537 : 0x637541,
      yaw,
    )
  }
  obs.add('hedge', at(238.59, -648.66), at(238.59, -620.87), 1.19, 0, 0.943)
  function gate(x: number, v: number) {
    park.beam(at(x, v, 0), at(x, v, 1.12), 0.159, 0x554a3d)
    park.beam(at(x, v, 0.949), at(x, v, 1.035), 0.172, 0xdac088)
  }
  for (const x of [243.05, 251.23]) for (const v of [-644.9, -621.5]) gate(x, v)
  lamp(at(251.47, -622.43), yaw, -1, 0.58, 4.14)
  lamp(at(240.15, -649.84), yaw, 1, 0.79, 4.14)
  yaw += Math.PI / 2
  rack(-646.61, -257.89, 2)
  const street = data.city.roads.find((r) => r.id === 130211214)
  if (street) pharmacyBikes(street, data.height, park, obs, slots)
  const row = data.city.roads.find((r) => r.id === shopRoad)
  if (row) dealerBikes(row, park, obs, slots)
  terminalBikes(data.height, park, obs, slots)
  const bikes = parkedCycles(slots, low, 'courtyard-bicycles')
  parent.add(bikes)
}
