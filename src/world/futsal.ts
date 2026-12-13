import { type Kit, chalk, shade } from './buildingKit'
import type { Plan } from './roofProfile'
import { TAU } from './batch'

/** Three 42 x 20 m cages, following the steel beams in the roof photo.
 * Netting spans each bay once. Shared partitions have a single set of posts. */
export function rooftopPitches(k: Kit, f: Plan, height: number) {
  const { solid: b, detail, net, lights, obstacles } = k
  const { angle } = f
  const base = height + 0.141
  const head = 7.24
  const at = (x: number, y: number, z: number) => f.at(16.87 + x, base + y, 12.96 + z)
  const tube = 0xc6cfd0,
    pad = 0xa43430
  const box = (u: number, y: number, v: number, w: number, h: number, d: number, c: number) =>
    b.box(...at(u, y, v), w, h, d, c, angle)
  box(30.3, -0.104, 21, 61.05, 0.19, 42.38, 0x3e7544)
  for (let i = 0; i < 3; i++) {
    const x = i * 20.3 + 10
    const q = (u: number, z: number) => at(x + u, 0.045, z)
    const stripe = (u: number, z: number, t: number, w: number, r = 0.121) =>
      lights.line(q(u, z), q(t, w), r, 0, 0xc8d6ce)
    for (let n = 0; n < 12; n++) {
      const z = n * 3.5
      b.quad(
        at(x - 10, 0, z),
        at(x - 10, 0, z + 3.5),
        at(x + 10, 0, z + 3.5),
        at(x + 10, 0, z),
        n % 2 ? 0x41794a : 0x448252,
      )
    }
    for (const s of [-1, 1]) {
      stripe(s * 9.6, 0.74, s * 9.6, 41.26)
      const z = s === 1 ? 0.74 : 41.26
      stripe(-9.6, z, 9.6, z)
      for (let j = 0; j <= 1; j++) {
        const u = j ? 1.511 : -1.511
        b.beam(at(x + u, 0, z), at(x + u, 2.04, z), 0.1, chalk)
        b.beam(at(x + u, 2.04, z), at(x + u, 1.844, z - 0.668 * s), 0.07, chalk)
        b.beam(at(x + u, 1.844, z - 0.668 * s), at(x + u, 0, z - 0.668 * s), 0.069, chalk)
      }
      b.beam(at(x - 1.51, 2.04, z), at(x + 1.51, 2.04, z), 0.122, chalk)
      net.quad(
        at(x - 1.51, 0, z - 0.67 * s),
        at(x - 1.51, 1.84, z - 0.67 * s),
        at(x + 1.51, 1.84, z - 0.67 * s),
        at(x + 1.51, 0, z - 0.67 * s),
        chalk,
        1,
        1,
        2.8,
        1.76,
      )
      for (let j = 0; j < 24; j++) {
        const a = (j * Math.PI) / 24,
          a1 = ((j + 1) * Math.PI) / 24
        stripe(6 * Math.cos(a), z + s * 6 * Math.sin(a), 6 * Math.cos(a1), z + s * 6 * Math.sin(a1))
      }
      detail.cylinder(...at(x, 0.041, z + s * 6.93), 0.127, 0.013, chalk, 9)
    }
    stripe(-9.6, 21, 9.6, 21)
    for (let j = 0; j < 33; j++) {
      const a = (j * TAU) / 33,
        a1 = ((j + 1) * TAU) / 33
      stripe(3 * Math.cos(a), 21 + 3 * Math.sin(a), 3 * Math.cos(a1), 21 + 3 * Math.sin(a1))
    }
    net.quad(
      at(x - 10.1, head + 0.105, 0),
      at(x - 10.1, head + 0.105, 42),
      at(x + 10.1, head + 0.105, 42),
      at(x + 10.1, head + 0.105, 0),
      0x4b5b5c,
      1,
      1,
      21,
      43,
    )
    for (const z of [0, 42]) {
      net.quad(
        at(x - 10.1, 0, z),
        at(x - 10.1, head, z),
        at(x + 10.1, head, z),
        at(x + 10.1, 0, z),
        0x536463,
        1,
        1,
        21,
        7.5,
      )
    }
    for (let j = 0; j <= 8; j++) {
      const z = j * 5.25
      box(x, head, z, 20.35, 0.134, 0.176, tube)
      if (j % 2 !== 0) continue
      box(x, head - 0.556, z, 20.35, 0.096, 0.127, tube)
      for (let a = 0; a < 10; a++) {
        const u = x - 10.15 + 2.03 * a
        b.beam(at(u, head - 0.556, z), at(u + 2.03, head, z), 0.063, tube)
        box(u, head - 0.263, z, 0.075, 0.587, 0.079, tube)
      }
      if (j === 0 || j === 8) continue
      for (const t of [-5.8, 5.8]) {
        b.cylinder(...at(x + t, head - 0.918, z), 0.226, 0.252, shade, 8, 0.075)
        lights.cylinder(...at(x + t, head - 0.954, z), 0.168, 0.05, 0xfff6d9, 8)
        k.pool((u, v) => at(x + t * 0.735 + u, 0.023, z + v), 5.84, 10.49, 0x659d70, 0.34)
      }
    }
  }
  for (let j = 0; j <= 3; j++) {
    const x = 20.3 * j - 0.15
    net.quad(at(x, 0, 0), at(x, head, 0), at(x, head, 42), at(x, 0, 42), 0x42575c, 1, 1, 43, 7.5)
    for (const y of [0.14, head - 2.84, head]) box(x, y, 21, 0.132, 0.142, 42.19, tube)
    for (let i = 0; i <= 8; i++) {
      const z = i * 5.25
      box(x, head * 0.5, z, 0.143, head, 0.175, tube)
      b.cylinder(...at(x, 0, z), 0.165, 2.084, pad, 7)
    }
    obstacles.add('roof-net', at(x, 0, 0), at(x, 0, 42), 0.339, 0, head + 0.18)
  }
  for (const z of [0, 42]) obstacles.add('roof-net', at(0, 0, z), at(60.9, 0, z), 0.225, 0, head + 0.18)
  obstacles.add('roof-grid', at(0, 0, 21), at(60.9, 0, 21), 42, head - 0.96, head + 0.25)
}
