import * as T from 'three'
import type { Data, Point } from '../model'
import { Batch, local } from './batch'
import type { Obstacles } from './collision'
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
  const yaw = (6.05 * Math.PI) / 180,
    dark = 0x454e50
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
  const bikes = parkedCycles(slots, low, 'courtyard-bicycles')
  parent.add(bikes)
}
