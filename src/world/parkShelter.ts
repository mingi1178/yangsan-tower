import type { Point } from '../model'
import { clamp, lerp, TAU } from './batch'
import type { Kit } from './buildingKit'
import { parkFrame } from './parkCourt'

/** The neighbours' glazed hut at the north end of the Wolri exercise strip.
 * A tiled hip roof stands on log posts. The plan follows the aerial image. */
export function arbor(k: Kit, x: number, z: number, deg: number) {
  const { a, p, flat } = parkFrame(k, x, z, deg)
  const ground = Math.max(...[-1, 1].flatMap((s) => [-1, 1].map((t) => p(s * 2.8, t * 1.3)[1])))
  const at = (u: number, v: number, h: number) => flat(u, v, ground + h)
  const box = (u: number, v: number, h: number, w: number, t: number, d: number, color: number) =>
    k.solid.box(...at(u, v, h), w, t, d, color, a)
  const log = 0x5d4331,
    plank = 0xc48a45,
    eave = 0xb7672c,
    tile = 0x42484f
  const u = 2.6,
    v = 1.22,
    posts = [-u, -0.34 * u, 0.34 * u, u]
  box(0, 0, 0.02, 5.5, 0.3, 2.7, 0x9a958a)
  for (const s of [-1, 1]) {
    for (const t of posts) k.solid.beam(p(t, s * v, -0.2), at(t, s * v, 2.5), 0.2, log)
    const wall = (along: boolean, from: number, to: number) => {
      const put = (t: number, h: number, w: number, b: number, d: number, color: number) =>
        along ? box(t, s * v, h, w, b, d, color) : box(s * u, t, h, d, b, w, color)
      const mid = (from + to) / 2,
        w = to - from - 0.18
      put(mid, 0.47, w, 0.62, 0.07, plank)
      for (const h of [0.2, 0.83]) put(mid, h, w, 0.11, 0.13, log)
      put(mid, 2.26, w, 0.3, 0.07, log)
      // A closed pane in a white frame with one mullion.
      put(mid, 1.49, w, 1.22, 0.03, 0x8fa5a6)
      for (const t of [from + 0.14, mid, to - 0.14]) put(t, 1.49, 0.08, 1.24, 0.06, 0xf1f1ec)
      for (const h of [0.92, 2.06]) put(mid, h, w, 0.08, 0.06, 0xf1f1ec)
    }
    for (let i = 1; i < posts.length; i++) wall(true, posts[i - 1], posts[i])
    wall(false, -v, v)
  }
  // Four curved tile slopes rise to a short ridge. The corners turn up.
  const rim = (i: number): [number, number] => [
    (i < 2 ? 1 : -1) * (u + 0.72),
    (i % 3 ? 1 : -1) * (v + 0.72),
  ]
  for (let i = 0; i < 4; i++) {
    const [l, m] = rim(i),
      [r, n] = rim((i + 1) % 4)
    const roof = (t: number, f: number): Point => {
      const edge = lerp(l, r, t)
      const lift = 0.2 * (1 - f) ** 3 * (2 * t - 1) ** 4
      return at(
        lerp(edge, clamp(edge, -1.3, 1.3), f),
        lerp(m, n, t) * (1 - f),
        2.58 + 1.28 * (0.62 * f + 0.38 * f * f) + lift,
      )
    }
    const c = Math.round(Math.hypot(r - l, n - m) / 0.3)
    for (let j = 0; j < c; j++)
      for (let g = 0; g < 4; g++) {
        k.solid.quad(
          roof(j / c, g / 4),
          roof(j / c, (g + 1) / 4),
          roof((j + 1) / c, (g + 1) / 4),
          roof((j + 1) / c, g / 4),
          tile,
        )
        if (j) k.detail.beam(roof(j / c, g / 4), roof(j / c, (g + 1) / 4), 0.06, 0x555c64)
      }
    for (let j = 0; j < 6; j++) {
      const [q, w] = [roof(j / 6, 0), roof((j + 1) / 6, 0)]
      q[1] -= 0.09
      w[1] -= 0.09
      k.solid.beam(q, w, 0.1, eave, 0.17)
    }
    for (let g = 0; g < 4; g++) k.solid.beam(roof(0, g / 4), roof(0, (g + 1) / 4), 0.16, 0x363c43)
    k.solid.cylinder(...roof(0, 0), 0.09, 0.3, 0x363c43, 8, 0.12)
  }
  k.solid.beam(at(-1.36, 0, 3.9), at(1.36, 0, 3.9), 0.2, 0x363c43)
  k.solid.cylinder(...at(0, 0, 3.95), 0.15, 0.36, 0x363c43, 8, 0.07)
  // A low platform table stands at the south end.
  const table = 3.75
  box(table, 0, 0.36, 1.15, 0.07, 1.7, 0xcdb083)
  for (const i of [-0.45, 0.45])
    for (const j of [-0.7, 0.7])
      k.solid.beam(p(table + i, j, -0.05), at(table + i, j, 0.33), 0.07, 0xd9d6cb)
  k.obstacles.add('arbor', at(-2.75, 0, 0), at(2.75, 0, 0), 2.7, -0.4, 2.5)
  k.obstacles.add('tile-roof', at(-3.3, 0, 0), at(3.3, 0, 0), 3.9, 2.4, 4.2)
  k.obstacles.add('arbor-table', at(table - 0.58, 0, 0), at(table + 0.58, 0, 0), 1.7, -0.4, 0.45)
}

/** A round granite kerb with soil. The trunk belongs to the tree layer, a
 * shrub bed has its own low plants. */
export function ringBed(k: Kit, x: number, z: number, r: number, shrubs: boolean) {
  const { p } = parkFrame(k, x, z, 0)
  const n = 18
  const at = (i: number, d: number, h: number) =>
    p(d * Math.cos((i * TAU) / n), d * Math.sin((i * TAU) / n), h)
  for (let i = 0; i < n; i++) {
    k.detail.tri(
      at(i, 0, 0.12),
      at(i, r - 0.14, 0.12),
      at(i + 1, r - 0.14, 0.12),
      i % 3 ? 0x7c7350 : 0x6f6546,
    )
    k.solid.quad(
      at(i, r - 0.14, 0.18),
      at(i, r, 0.18),
      at(i + 1, r, 0.18),
      at(i + 1, r - 0.14, 0.18),
      0xb3afa4,
    )
    for (const d of [r - 0.14, r])
      k.solid.quad(at(i, d, 0), at(i, d, 0.18), at(i + 1, d, 0.18), at(i + 1, d, 0), 0x96938a)
  }
  if (shrubs)
    for (let i = 0; i < 9; i++) {
      const [u, y, v] = at(i * 2, i ? r * 0.58 : 0, 0.08)
      k.solid.cylinder(u, y, v, 0.34, i ? 0.34 : 0.5, i % 2 ? 0x5f7a40 : 0x6d8347, 7, 0.2)
    }
  k.obstacles.disc('bed', p(0, 0), r, -0.15, shrubs ? 0.55 : 0.19)
}
