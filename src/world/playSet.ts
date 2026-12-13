import { TAU } from './batch'
import type { Kit, Wall } from './buildingKit'

/** Pair of low play towers with a turning tube, a short open slide
 * and a guarded bridge. The tube has normal sections at both landings. */
export function playSet(k: Kit, f: Wall, x: number, y: number, z: number) {
  const green = 0x189074,
    blue = 0x3f5dbc,
    tangerine = 0xfa8126,
    roof = 0xeeb433,
    steel = 0x8d969a
  const p = (u: number, h: number, v: number) => f.at(x + u, y + h, z + v)
  const box = (u: number, h: number, v: number, w: number, t: number, d: number, c: number) =>
    k.solid.box(...p(u, h, v), w, t, d, c, f.angle)
  for (const s of [-1, 1]) {
    const cx = s * 1.188
    const col = s > 0 ? green : blue
    box(cx, 1.102, 0, 1.54, 0.127, 1.51, 0x665d4e)
    for (const a of [-1, 1]) {
      for (const b of [-1, 1])
        k.solid.cylinder(...p(cx + a * 0.68, -0.11, b * 0.643), 0.064, 2.96, steel, 7)
      box(cx, 1.175, a * 0.69, 1.31, 0.202, 0.118, col)
      box(cx, 1.99, a * 0.69, 1.37, 0.209, 0.134, col)
      for (let i = -3; i < 4; i++) box(cx + i * 0.197, 1.59, a * 0.68, 0.117, 0.698, 0.089, col)
    }
    k.solid.cylinder(...p(cx, 2.662, 0), 1.088, 0.619, roof, 12, 0.618)
    k.solid.cylinder(...p(cx, 3.281, 0), 0.618, 0.42, tangerine, 12, 0.328)
    k.solid.cylinder(...p(cx, 3.701, 0), 0.328, 0.089, green, 12, 0.17)
    k.detail.cylinder(...p(cx, 2.615, 0), 1.12, 0.091, tangerine, 12)
  }
  box(0, 1.127, 0, 1.08, 0.133, 1.263, tangerine)
  for (const s of [-1, 1]) {
    box(0, 1.89, s * 0.599, 1.028, 0.18, 0.106, tangerine)
    for (let j = -1; j <= 1; j++) box(0.293 * j, 1.48, s * 0.59, 0.083, 0.756, 0.068, tangerine)
  }
  const ring = (t: number, a: number) => {
    const r = Math.atan2(1.192 * t, 2.34)
    const side = 0.476 * Math.sin(a)
    return p(
      1.87 + 2.34 * t - side * Math.sin(r),
      0.464 + 1.14 * (1 + Math.cos(Math.PI * t)) * 0.5 + 0.476 * Math.cos(a),
      0.596 * t * t + side * Math.cos(r),
    )
  }
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12,
      b = ((i + 1) * TAU) / 12
    // The last section opens above the rider. Follow the tube around
    // the corner so the dark interior has actual depth from the end.
    const upper = Math.cos((a + b) * 0.5) > 0.001
    const end = upper ? 0.8 : 1
    k.detail.beam(ring(end, a), ring(end, b), 0.07, green, 0.07)
    if (i === 3 || i === 9)
      for (const m of [0.8, 0.9]) k.detail.beam(ring(m, a), ring(m + 0.1, a), 0.075, green, 0.079)
    if (!upper) k.solid.beam(ring(0.71, a), ring(0.71, b), 0.048, 0xdb5b26, 0.054)
    for (let j = 1; j <= Math.round(10 * end); j++) {
      const m = (j - 1) * 0.1,
        n = j * 0.1
      k.detail.quad(
        ring(m, a),
        ring(m, b),
        ring(n, b),
        ring(n, a),
        [blue, green, tangerine, green][Math.floor(j / 3)],
        0.73,
        0.92,
      )
    }
  }
  const line = (t: number, v: number, h = 0) =>
    p(-1.812 - 2.616 * t, 0.141 + 0.997 * Math.pow(1 - t, 1.39) + h, v)
  for (let j = 0; j < 6; j++) {
    const a = j / 6,
      b = (j + 1) / 6
    k.solid.quad(line(a, -0.507), line(a, 0.507), line(b, 0.507), line(b, -0.507), roof)
    for (const v of [-0.511, 0.511])
      k.solid.beam(line(a, v, 0.108), line(b, v, 0.108), 0.122, tangerine, 0.234)
  }
  k.obstacles.add('play', p(-2, 0, 0), p(2, 0, 0), 1.56, -0.1, 3.82)
  k.obstacles.add('play', p(-4.39, 0, 0), p(-1.94, 0, 0), 1.11, -0.12, 1.29)
  k.obstacles.add('play', p(1.91, 0, 0), p(4.21, 0, 0.56), 1.04, -0.12, 1.96)
}
