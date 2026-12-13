import type { Point } from '../model'
import { type Batch, TAU, lerp } from './batch'
import { frame } from './architecturalKit'
import { at, axis, court } from './musicSite'
import type { Obstacles } from './collision'

const metal = 0xa5b0b4,
  wood = 0x774431,
  blue = 0x247dac
export function playGarden(solid: Batch, fine: Batch) {
  const { box } = frame(solid, court.x, court.z, axis)
  const y = court.ground
  const post = (u: number, v: number, h: number, c = metal) =>
    solid.cylinder(...at(u, -0.074, v), 0.059, h + 0.102, c, 8)
  const tube = (p: (s: number) => Point, n: number, w: number, c: number, wall = w) => {
    for (let i = 0; i < n; i++) fine.beam(p(i / n), p((i + 1) / n), w, c, wall)
  }
  // Blue rubber surface, hoop walk and zip of climbing ropes.
  box(-46.72, y - 0.046, 18.86, 12.1, 0.124, 18.47, 0x327aa7)
  for (let i = 0; i < 6; i++) {
    const p = at(i % 2 ? -46.4 : -50.2, 0.018, 11.88 + i * 2.83)
    fine.cylinder(...p, 1.204, 0.018, [0xf3c980, 0x698eb1, 0x58a0a9][i % 3], 16)
  }
  const rope = 0x263942
  for (const k of [-1, 1]) {
    const rib = (f: number) => at(-50.63 + f * 7.95, 2.94 * Math.sin(f * Math.PI), 13.089 + k * 0.798)
    tube(rib, 18, 0.096, metal)
    for (let i = 2; i <= 6; i++) {
      const a = rib(i / 8)
      const q = at(-50.63 + i * 0.994, 1.034 - 0.321 * Math.sin((i / 8) * Math.PI), 13.09)
      fine.beam(a, q, 0.034, rope)
      if (k === 1) fine.beam(rib(i / 8), at(-50.63 + i * 0.994, a[1] - y, 12.291), 0.057, metal)
      if (i > 2)
        fine.beam(
          at(-50.63 + (i - 1) * 0.994, 1.034 - 0.321 * Math.sin(((i - 1) / 8) * Math.PI), 13.09),
          q,
          0.053,
          rope,
        )
    }
  }
  for (let i = 0; i < 3; i++) {
    tube(
      (f) => at(-43.18 + 1.31 * Math.cos(f * Math.PI), 2.16 * Math.sin(f * Math.PI), 22.74 + i * 1.834),
      12,
      0.114,
      0x5dc0dd,
    )
  }
  // Supported chute with a translucent blue cap and a ladder.
  for (const u of [-49.1, -47.24]) for (const v of [17.03, 18.86]) post(u, v, 3.471, 0x54463f)
  box(-48.17, y + 1.53, 17.93, 2.005, 0.196, 1.97, 0xd5a245)
  solid.cylinder(...at(-48.17, 3.32, 17.93), 1.583, 0.797, blue, 12, 0.271)
  solid.cylinder(...at(-48.17, 4.09, 17.93), 0.301, 0.223, blue, 9, 0.062)
  for (let j = 0; j < 7; j++)
    box(-48.17, y + 1.422 - j * 0.216, 16.94 - 0.226 * j, 1.072, 0.126, 0.255, 0x425b84)
  for (const s of [-1, 1]) {
    const u = -48.17 + 0.522 * s
    for (let i = 0; i < 3; i++)
      fine.beam(at(u, 1.507 + 0.363 * i, 17.1), at(u, 0.234 + 0.363 * i, 15.388), 0.071, metal)
    fine.beam(at(-48.17 + 0.94 * s, 2.38, 17.11), at(-48.17 + 0.94 * s, 2.38, 18.854), 0.078, 0xe8ba36)
    for (let j = 0; j < 7; j++) post(-48.17 + 0.94 * s, 17.36 + j * 0.204, 2.369, 0xe8ba36)
  }
  function section(f: number, q: number): Point {
    const t = TAU * q
    return at(
      -48.17 + Math.cos(t) * 0.507,
      0.921 + Math.cos(f * Math.PI) * 0.72 + 0.487 * Math.sin(t),
      18.9 + 3.932 * f,
    )
  }
  for (let i = 0; i < 12; i++) {
    for (let j = 0; j < 12; j++) {
      if (i > 8 && j < 6) continue
      solid.quad(
        section(i / 12, j / 12),
        section(i / 12, (j + 1) / 12),
        section((i + 1) / 12, (j + 1) / 12),
        section((i + 1) / 12, j / 12),
        i >= 4 && i <= 6 ? 0xb55928 : 0xedab21,
      )
    }
  }
  // Small resting canopy.
  for (const u of [-51.067, -47.411]) for (const v of [24.69, 27.44]) post(u, v, 2.78, wood)
  box(-49.24, y + 2.71, 26.05, 4.013, 0.163, 3.14, wood)
  for (const s of [-1, 1])
    solid.quad(
      at(-51.36, 2.77, 26.1 + s * 1.68),
      at(-51.36, 3.388, 26.1),
      at(-47.12, 3.388, 26.1),
      at(-47.12, 2.77, 26.1 + s * 1.68),
      0x663e30,
    )
  box(-49.24, y + 0.454, 26.1, 3.429, 0.511, 1.96, 0x9d6345)
  // Outdoor shoulder wheels, air walkers and waist discs.
  for (let j = 0; j < 4; j++) {
    const u = -32.65 + j * 3.11,
      v = 33.01
    box(u, y - 0.026, v, 2.682, 0.146, 2.38, 0x859080)
    post(u, v, 1.84, 0x8e89ab)
    solid.cylinder(...at(u, 0.042, v), 0.283, 0.241, 0x504874, 10, 0.118)
    for (const s of [-1, 1]) {
      const x = u + s * 0.583
      fine.beam(at(u, 1.344, v), at(x, 1.344, v), 0.082, metal)
      if (j === 0) {
        tube(
          (f) => at(x + 0.36 * Math.cos(f * TAU), 1.353 + 0.362 * Math.sin(f * TAU), v - 0.131),
          12,
          0.068,
          0x8885b3,
        )
        fine.beam(at(x - 0.346, 1.35, v - 0.126), at(x + 0.346, 1.35, v - 0.126), 0.067, metal)
      } else if (j === 3) {
        solid.cylinder(...at(x, 0.115, v - 0.454), 0.338, 0.133, 0x726988, 13)
      } else {
        fine.beam(at(x, 1.371, v), at(x, 0.258, v + 0.222 * s), 0.08, 0x6e749e)
        box(x, y + 0.229, v + 0.252 * s, 0.445, 0.102, 0.637, 0x51447c)
      }
    }
  }
}

export function shadeSeats(solid: Batch, fine: Batch, ob: Obstacles) {
  const y = court.ground,
    white = 0xf1efe5
  const { box } = frame(solid, court.x, court.z, axis)
  for (let j = 0; j < 3; j++) {
    const v = 35 + j * 1.253
    box(-0.34, y + 0.163 + 0.294 * j, v, 41.3, 0.399 + 0.588 * j, 1.276, 0x9a6854)
    box(-0.34, y + 0.378 + 0.294 * j, v - 0.443, 41.4, 0.061, 0.43, 0xbd8b72)
  }
  for (let i = 0; i <= 10; i++) {
    const u = -20.91 + i * 4.103
    solid.cylinder(...at(u, 0.17, 37.592), 0.083, 4.469, white)
    solid.beam(at(u, 1.591, 37.592), at(u, 3.141, 34.973), 0.108, white)
    solid.beam(at(u, 3.421, 38.421), at(u, 3.085, 34.18), 0.147, white)
    fine.beam(at(u, 4.614, 37.592), at(u, 3.091, 34.22), 0.039, metal)
    fine.beam(at(u, 4.614, 37.592), at(u, 3.014, 40.16), 0.039, metal)
    if (i === 10) continue
    for (const s of [-1, 1]) {
      const a = at(u, 3.401, 37.312),
        q = at(u + 4.103, 3.401, 37.312)
      const c = at(u + 4.103, 3.06, 37.312 + 3.01 * s),
        d = at(u, 3.06, 37.312 + 3.01 * s)
      const o = at(u + 2.0515, 3.087, 37.312 + 1.48 * s)
      for (const [p, r] of [
        [a, q],
        [q, c],
        [c, d],
        [d, a],
      ])
        solid.tri(p, r, o, 0xe4e5df)
    }
  }
  ob.add('tribune', at(-21, 0, 36), at(21, 0, 36), 3.62, -0.1, 4.56)
  // Two covered stands to the east of the shade canopy.
  for (const x of [23.01, 26.21]) {
    for (const u of [x - 1.545, x + 1.545]) {
      solid.cylinder(...at(u, 0, 34), 0.054, 2.226, metal)
      solid.beam(at(u, 2.143, 34.18), at(u, 2.25, 31.98), 0.06, metal)
    }
    box(x, y + 2.18, 33.023, 3.169, 0.105, 2.26, 0x90796b)
    for (let j = 0; j < 5; j++)
      for (const s of [-1, 1]) {
        const u = x - 1.24 + j * 0.617 + s * 0.056
        fine.beam(at(u, 0.15, 33.69), at(u, 0.653, 33.19), 0.046, metal)
      }
  }
}

export function playLamp(x: number, z: number, atHeight: number, solid: Batch, lights: Batch) {
  const h = 3.723
  solid.cylinder(x, atHeight - 0.161, z, 0.061, h + 0.163, 0x515952, 9, 0.046)
  solid.cylinder(x, atHeight + h - 0.345, z, 0.103, 0.361, metal, 10, 0.286)
  lights.cylinder(x, atHeight + h - 0.334, z, 0.123, 0.302, 0xffe3aa, 10, 0.293)
  solid.cylinder(x, atHeight + h - 0.009, z, 0.336, 0.135, 0x434d4a, 9, 0.046)
  return { bulb: [x, atHeight + h - 0.11, z] as Point, height: h }
}

// Repeated stainless fan-shaped rails on the real pool wall.
export function panel(a: Point, b: Point, solid: Batch, fine: Batch, j: number) {
  const pos = (t: number, h: number): Point => [lerp(a[0], b[0], t), a[1] + h, lerp(a[2], b[2], t)]
  solid.cylinder(...pos(0, 0), 0.045, 1.068, 0x353e43, 7)
  solid.cylinder(...pos(0, 1.041), 0.063, 0.072, j % 5 === 0 ? 0xeac266 : 0x303a3e, 7, 0.034)
  for (const h of [0.041, 0.792, 0.982]) {
    for (let i = 0; i < 6; i++) {
      const p = (k: number) => pos(k / 6, h + (h > 0.4 ? 0.075 * Math.sin((k / 3) * Math.PI) : 0))
      fine.beam(p(i), p(i + 1), h > 0.89 ? 0.048 : 0.029, metal)
    }
  }
  for (let s = 0; s < 2; s++)
    for (let k = 0; k < 4; k++) {
      const p = (i: number) =>
        pos(
          s + (1 - 2 * s) * 0.482 * Math.sin((i * Math.PI) / 8),
          0.043 + 0.581 * Math.cos((i * Math.PI) / 8),
        )
      fine.beam(p(k), p(k + 1), 0.031, 0x76858b)
    }
  for (let i = 0; i < 8; i++) {
    const p = (k: number) =>
      pos(0.5 + 0.067 * Math.cos((k * TAU) / 8), 0.502 + 0.13 * Math.sin((k * TAU) / 8))
    fine.beam(p(i), p(i + 1), 0.027, metal)
  }
}
