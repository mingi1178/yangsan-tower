import type works from '../../data/overrides/levee-works.json'
import type { Site } from './leveeStairs'
import { parkFrame } from './parkCourt'

type Shelter = (typeof works.shelters)[number]
type Toilet = (typeof works.toilets)[number]

const roofs: Record<string, number> = {
  blue: 0x9cc6e0,
  grey: 0x5f6462,
  stripe: 0x77858f,
  glass: 0x757d81,
  hip: 0x86543f,
  umber: 0x5f4a42,
}
const corners = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
]

/** Four posts, a roof and one bench on a level floor. */
export function shelter(k: Site, { x, z, w, d, deg, roof, deck, back }: Shelter) {
  const { a, p, flat } = parkFrame(k, x, z, deg)
  const levels = corners.map(([i, j]) => p((i * w) / 2, (j * d) / 2)[1])
  const y = Math.max(...levels) + (deck ? 0.12 : 0.16),
    low = Math.min(...levels) - 0.3
  const at = (u: number, v: number, h: number) => flat(u, v, y + h)
  const hip = roof === 'hip' || roof === 'umber',
    timber = hip || deck
  if (deck) {
    k.solid.box(...at(0, 0, -0.06), w, 0.12, d, 0x85634b, a)
    for (const [i, j] of corners) {
      const [u, v] = [i * (w / 2 - 0.15), j * (d / 2 - 0.15)]
      k.solid.beam([...p(u, v, -0.2)], at(u, v, -0.1), 0.14, 0x6b5040)
    }
  } else k.solid.box(...at(0, 0, (low - y) / 2), w - 0.2, y - low, d - 0.2, 0xb2b0a6, a)
  const post = timber ? 0x77543f : 0x9aa4a8,
    eaves = 2.35
  for (const [i, j] of corners) {
    const [u, v] = [i * (w / 2 - 0.28), j * (d / 2 - 0.28)]
    k.solid.beam(at(u, v, -0.05), at(u, v, eaves), timber ? 0.17 : 0.1, post)
    k.obstacles.add('post', at(u - 0.06, v, 0), at(u + 0.06, v, 0), 0.14, -0.1, eaves)
  }
  if (hip) {
    const eave = corners.map(([i, j]) => at(i * (w / 2 + 0.2), j * (d / 2 + 0.2), eaves))
    const peak = at(0, 0, eaves + 1.15)
    eave.forEach((c, i) => {
      const next = eave[(i + 1) % 4]
      k.solid.tri(c, next, peak, roofs[roof])
      k.solid.beam(c, next, 0.12, 0x6b4636, 0.16)
      k.solid.beam(c, peak, 0.12, 0x734636, 0.08)
    })
    k.solid.quad(eave[0], eave[1], eave[2], eave[3], 0x8a6a52, 0.7, 0.7)
  } else {
    // A shallow vault of sheet, striped along its ribs.
    const n = 8,
      deep = 0.09
    const q = (f: number, v: number, dy: number) =>
      at((f - 0.5) * (w + 0.1), v * (d / 2 + 0.05), eaves + 0.06 + 0.3 * (1 - (2 * f - 1) ** 2) + dy)
    for (let i = 0; i < n; i++) {
      const [s, t] = [i / n, (i + 1) / n]
      const color = roof === 'stripe' && i % 2 ? 0x98a5ad : roofs[roof]
      k.solid.quad(q(s, -1, deep), q(t, -1, deep), q(t, 1, deep), q(s, 1, deep), color)
      k.solid.quad(q(s, -1, 0), q(t, -1, 0), q(t, 1, 0), q(s, 1, 0), color, 0.62, 0.62)
      for (const v of [-1, 1]) k.solid.quad(q(s, v, 0), q(s, v, deep), q(t, v, deep), q(t, v, 0), post)
    }
    for (const f of [0, 1]) k.solid.quad(q(f, -1, 0), q(f, -1, deep), q(f, 1, deep), q(f, 1, 0), post)
    for (const v of [-1, 1])
      k.solid.beam(
        at(-w / 2, v * (d / 2 - 0.28), eaves),
        at(w / 2, v * (d / 2 - 0.28), eaves),
        0.09,
        post,
      )
  }
  const high = eaves + (hip ? 1.2 : 0.5)
  k.obstacles.add('shelter', at(-w / 2, 0, 0), at(w / 2, 0, 0), d, eaves - 0.1, high)
  if (back) {
    const u = back * (w / 2 - 0.28)
    k.solid.box(...at(u, 0, 1.25), 0.06, 1.9, d - 0.7, 0xd7d9d4, a)
    k.obstacles.add('shelter', at(u, -d / 2, 0), at(u, d / 2, 0), 0.1, 0, 2.2)
  }
  const u = (back ?? 1) * (w / 2 - 0.62)
  k.solid.box(...at(u, 0, 0.43), 0.42, 0.07, d - 1.3, 0xa37550, a)
  for (const v of [-1, 1]) k.solid.box(...at(u, v * (d / 2 - 1), 0.2), 0.36, 0.4, 0.1, 0x55504a, a)
  k.obstacles.add('bench', at(u, 0.65 - d / 2, 0), at(u, d / 2 - 0.65, 0), 0.46, 0, 0.48)
}

/** Dark shell with a rounded roof around a white front. Two green doors under
 * glass canopies face the lane, which runs on the side of positive V. */
export function toilet(k: Site, { x, z, w, d, deg }: Toilet) {
  const { a, p, flat } = parkFrame(k, x, z, deg)
  const floor = Math.max(...[-0.5, 0, 0.5].map((f) => p(f * w, d / 2)[1])) + 0.12
  const low = Math.min(...corners.map(([i, j]) => p((i * w) / 2, (j * d) / 2)[1])) - 0.3
  const at = (u: number, v: number, h: number) => flat(u, v, floor + h)
  const shell = 0x343a3e,
    top = 2.45,
    front = d / 2 - 0.25
  k.solid.box(...at(0, 0, (low - floor) / 2), w, floor - low, d, 0xb9b7ae, a)
  k.solid.box(...at(0, -0.15, top / 2), w - 0.1, top, d - 0.3, shell, a)
  const n = 10
  const q = (t: number, side: number, h = 0) =>
    at(side * (w / 2), (t - 0.5) * d, top + h + 0.5 * Math.sin(Math.PI * t) ** 0.6)
  for (let i = 0; i < n; i++) {
    const [s, t] = [i / n, (i + 1) / n]
    k.solid.quad(q(s, -1), q(t, -1), q(t, 1), q(s, 1), shell)
    for (const side of [-1, 1])
      k.solid.quad(
        at(side * (w / 2), (s - 0.5) * d, top - 0.06),
        q(s, side),
        q(t, side),
        at(side * (w / 2), (t - 0.5) * d, top - 0.06),
        shell,
        0.8,
        0.8,
      )
  }
  const panel = (u: number, h: number, wide: number, high: number, out: number, color: number) =>
    k.detail.box(...at(u, front + out, h), wide, high, 0.05, color, a)
  k.solid.box(...at(0, front, top / 2 - 0.02), w - 0.2, top - 0.04, 0.12, 0xe8e8e2, a)
  for (const [door, canopy] of [
    [-1.45, -2.05],
    [2.3, 1.25],
  ]) {
    panel(door, 1.02, 1.05, 2.04, 0.07, 0x6aa791)
    panel(door, 1.5, 0.3, 0.6, 0.1, 0xb9d4ce)
    const [l, r] = [canopy - 1.3, canopy + 1.3]
    k.detail.quad(
      at(l, front, 2.5),
      at(r, front, 2.5),
      at(r, front + 1.1, 2.3),
      at(l, front + 1.1, 2.3),
      0x8e9ea6,
    )
    for (const u of [l + 0.1, r - 0.1])
      k.solid.beam(at(u, front, 2.42), at(u, front + 1.1, 2.25), 0.05, 0x6c777c)
  }
  for (const u of [-0.4, 0.84]) panel(u, 1.4, 0.5, 1.5, 0.07, 0x2c3236)
  panel(0.24, 1.55, 0.5, 0.6, 0.07, 0x3f82bd)
  k.obstacles.add('wall', at(-w / 2, 0, 0), at(w / 2, 0, 0), d, low - floor, top + 0.5)
}
