import { type Point } from '../model'
import { type Kit } from './buildingKit'

export function riverPlay(k: Kit, cx: number, cz: number) {
  const b = k.solid,
    obs = k.obstacles
  const floor = k.height(cx, cz) + 0.171
  const p = (x: number, y: number, z: number): Point => [cx + x, y + floor, cz + z]
  const edge = 0x647278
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
    for (const s of [-1, 1]) b.beam(p(x, -0.587, 3 + 1.76 * s), p(x, 3.2, 3), 0.19, 0xd1a244)
  b.beam(p(5.2, 3.2, 3), p(10.63, 3.2, 3), 0.21, 0x2e6677)
  for (const x of [6.75, 8.95]) {
    for (const s of [-0.41, 0.41]) b.beam(p(x + s, 3.2, 3), p(x + s, 0.52, 3), 0.045, edge)
    b.box(...p(x, 0.51, 3), 0.92, 0.14, 0.43, 0x1b4c56)
  }

  // A way up to the low tower and infill beneath the bridge handrails.
  for (const s of [-1, 1]) {
    const x = -5 + 0.482 * s
    b.beam(p(x, 1.46, 3.027), p(x, -0.095, 5.56), 0.115, 0x2c737d)
    b.beam(p(x, 2.18, 3.027), p(x, 0.771, 5.56), 0.079, 0xe7bb46)
    for (let j = 0; j < 8; j++) {
      const t = j / 7,
        z = 3.027 + 2.53 * t
      b.beam(p(x, 1.442 - 1.543 * t, z), p(x, 2.18 - 1.409 * t, z), 0.043, 0x518b8a)
    }
    for (let j = 0; j <= 15; j++) {
      const t = j / 15,
        u = -5 + 6 * t,
        v = 2 - 2.8 * t + 0.59 * s
      b.beam(p(u, 1.39 + t * 0.5, v), p(u, 2.23 + t * 0.5, v), 0.035, 0xe1a844)
    }
  }
  for (let j = 0; j < 8; j++)
    b.box(...p(-5, 1.331 - j * 0.189, 3.189 + j * 0.315), 1.02, 0.107, 0.331, 0xbd7c34)
  obs.add('play', p(-5, 0, 2.91), p(-5, 0, 5.5), 1.27, -0.19, 2.22)
  obs.add('play', p(1, 0, -1.48), p(1, 0, -5.43), 1.42, -0.19, 2.31)
  obs.add('play', p(5.2, 0, 3), p(10.63, 0, 3), 3.438, -0.22, 3.27)
}
