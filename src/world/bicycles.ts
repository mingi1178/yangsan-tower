import type { Point } from '../model'
import { Batch, TAU } from './batch'

const tyre = 0x242739,
  alloy = 0xc6cdca,
  paint = 0x266880,
  dark = 0x26282f
export const axle = 0.337
export const wheelbase = 1.036
export const crank: [number, number] = [-0.073, 0.308]
function ring(
  b: Batch,
  cx: number,
  cy: number,
  z: number,
  r: number,
  tube: number,
  c: number,
  n: number,
  wide = tube,
) {
  // Rounded tread and rim. The axle is parallel to the rider's local Z.
  const m = n > 16 ? 6 : 4
  const point = (a: number, j: number): Point => {
    const u = (TAU * j) / m,
      radius = r + tube * Math.cos(u)
    return [cx + Math.cos(a) * radius, cy + Math.sin(a) * radius, z + Math.sin(u) * wide]
  }
  for (let i = 1; i <= n; i++) {
    const u = (TAU * (i - 1)) / n,
      v = (TAU * i) / n
    for (let j = 0; j < m; j++) b.quad(point(u, j), point(v, j), point(v, j + 1), point(u, j + 1), c)
  }
}
export function wheel() {
  const b = new Batch()
  ring(b, 0, 0, 0, axle - 0.025, 0.025, tyre, 36, 0.023)
  ring(b, 0, 0, 0, axle - 0.05, 0.009, alloy, 32, 0.017)
  for (let n = 0; n < 20; n++) {
    const a = (TAU * n) / 20
    b.beam(
      [0, 0, n % 2 ? 0.031 : -0.031],
      [0.285 * Math.cos(a), 0.285 * Math.sin(a), 0],
      0.0039,
      0x848d96,
    )
  }
  b.beam([0, 0, -0.062], [0, 0, 0.062], 0.04, dark, 0.04, true)
  b.box(0.21, 0, 0, 0.06, 0.021, 0.012, 0xf4ae53)
  return b.geometry(false)
}

export function bikeFrame() {
  const b = new Batch(),
    rear = -wheelbase * 0.5,
    front = -rear
  const hub: Point = [...crank, 0],
    neck: Point = [0.37, 0.756, 0],
    post: Point = [-0.19, 0.75, 0]
  for (const k of [-1, 1]) {
    const a: Point = [rear, axle, 0.052 * k]
    b.beam(a, [...crank, k * 0.056], 0.021, paint)
    b.beam(a, [post[0], post[1], 0.026 * k], 0.019, paint)
    b.beam([front, axle, 0.05 * k], [0.407, 0.658, k * 0.029], 0.027, dark)
    b.beam([0.407, 0.664, 0.028 * k], neck, 0.026, alloy)
    b.beam([0.449, 1.016, 0.157 * k], [0.425, 1.017, 0.273 * k], 0.038, tyre, 0.037, true)
    b.beam([0.422, 0.999, 0.178 * k], [0.389, 0.973, 0.238 * k], 0.012, alloy)
    b.beam([0.409, 0.977, 0.223 * k], [0.447, 0.986, 0.205 * k], 0.009, alloy)
    b.beam([rear, axle + k * 0.045, 0.062], [crank[0], crank[1] + k * 0.089, 0.062], 0.01, dark)
  }
  b.beam(hub, post, 0.041, paint)
  b.beam(post, neck, 0.037, paint)
  b.beam([0.412, 0.62, 0], hub, 0.049, paint)
  b.beam([0.2, 0.483, 0], [0.346, 0.578, 0], 0.051, 0xebd479)
  b.beam([0.412, 0.62, 0], [0.335, 0.891, 0], 0.044, paint)
  b.beam([0.335, 0.891, 0], [0.307, 0.997, 0], 0.028, alloy)
  b.beam([0.302, 0.992, 0], [0.456, 1.016, 0], 0.03, dark)
  b.beam([0.45, 1.016, -0.215], [0.45, 1.016, 0.215], 0.027, dark)
  b.beam(post, [-0.232, 0.885, 0], 0.032, alloy)
  b.box(-0.244, 0.887, 0, 0.193, 0.043, 0.142, dark)
  b.box(-0.113, 0.889, 0, 0.13, 0.032, 0.054, dark)
  b.box(-0.257, 0.806, 0, 0.044, 0.047, 0.074, 0xe75140)
  b.box(0.47, 0.994, 0, 0.055, 0.048, 0.062, 0xfff0c6)
  b.beam([-0.07, 0.437, 0], [-0.121, 0.62, 0], 0.065, 0xe6ede9, 0.062, true)
  ring(b, ...crank, 0.062, 0.083, 0.011, alloy, 18)
  ring(b, rear, axle, 0.062, 0.042, 0.009, alloy, 14)
  return b.geometry(false)
}

export function helmet() {
  const b = new Batch()
  function q(theta: number, t: number, scale: number): Point {
    return [
      0.009 + 0.151 * Math.cos(theta) * Math.cos(t) * scale,
      1.668 + 0.126 * Math.sin(t) * scale,
      0.118 * Math.sin(theta) * Math.cos(t) * scale,
    ]
  }
  for (let i = 0; i < 16; i++) {
    const a = (i * TAU) / 16,
      c = ((i + 1) * TAU) / 16
    for (let j = 0; j < 5; j++) {
      const t = (j * Math.PI) / 10,
        u = ((j + 1) * Math.PI) / 10
      b.quad(
        q(a, t, 1),
        q(a, u, 1),
        q(c, u, 1),
        q(c, t, 1),
        j > 0 && j < 4 && (i === 2 || i === 13 || i === 6 || i === 9) ? dark : 0xfbf8eb,
      )
    }
    b.beam(q(a, 0, 1), q(c, 0, 1), 0.021, dark)
  }
  b.box(0.154, 1.662, 0, 0.098, 0.015, 0.191, dark)
  b.box(0.144, 1.611, 0, 0.032, 0.052, 0.165, 0x122a41)
  for (const k of [-1, 1]) {
    b.beam([0.15, 1.62, 0.081 * k], [0.031, 1.624, 0.105 * k], 0.014, dark)
    b.beam([-0.024, 1.657, 0.106 * k], [0.063, 1.493, 0.075 * k], 0.01, tyre)
  }
  return b.geometry(false)
}

export function distantBike() {
  const b = new Batch()
  for (const sign of [-1, 1]) {
    ring(b, sign * 0.518, 0.337, 0, 0.306, 0.034, tyre, 10)
    b.beam([sign * 0.518, 0.337, 0], [0, 0.826, 0], 0.054, dark)
    b.beam([-0.2, 0.968, 0.082 * sign], [sign * 0.186, 0.28, 0.097 * sign], 0.139, dark)
    b.beam([0.143, 1.34, 0.169 * sign], [0.43, 1.02, 0.193 * sign], 0.091, 0xffffff)
  }
  b.beam([-0.204, 0.899, 0], [0.121, 1.361, 0], 0.382, 0xffffff, 0.284, true)
  b.box(0.205, 1.501, 0, 0.24, 0.259, 0.241, 0xd9b39a)
  b.box(0.198, 1.644, 0, 0.311, 0.11, 0.268, 0xfefbf3)
  return b.geometry(false)
}
