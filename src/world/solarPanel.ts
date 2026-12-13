import type { Point } from '../model'
import { Batch } from './batch'
const metal = 0xc6cbc9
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
