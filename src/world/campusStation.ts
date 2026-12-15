import * as T from 'three'
import type { Height, Point } from '../model'
import { Batch, lerp } from './batch'
import { label } from './signs'
import data from '../../data/overrides/campus-station.json'

type Plan = [number, number]
// Pusan National University Yangsan Campus, on the walled bank of Line 2. A
// glass hall with a curved roof stands across the tracks between two barrel
// vaults over the platforms. Levels in the file are above the sea.
const y = (level: number) => level - 7
const beige = 0xdbd4c5,
  glass = 0x4f8f8c,
  pearl = 0xe6e8e5,
  silver = 0xaeb4b4
// Half of the vault over the platforms: distance from the middle as a share
// of the width, and level. The glass leans out between two silver bands.
const VAULT = [
  [0.8, 6.4, silver],
  [0.95, 8.1, silver],
  [1, 9.1, 0x3f5f66],
  [0.98, 11.4, 0x3f5f66],
  [0.9, 13.4, silver],
  [0.66, 15.1, pearl],
  [0.34, 15.8, pearl],
  [0, 16, pearl],
] as const

export function campusStation(host: T.Group, civil: Batch, trim: Batch, lit: Batch, level: Height) {
  for (const { axis, half } of data.platforms) vault(civil, trim, lit, axis as [Plan, Plan], half)
  hall(host, civil, trim, lit, level)
  bridge(civil, trim, level)
}

/** The first end of the axis is the open one. It narrows like the bow of a boat. */
function vault(civil: Batch, trim: Batch, lit: Batch, [a, b]: [Plan, Plan], half: number) {
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  const dx = (b[0] - a[0]) / length,
    dz = (b[1] - a[1]) / length
  const at = (s: number, k: number, side: number): Point => {
    const [share, h] = VAULT[k]
    const bow = s < 5 ? 1 - 0.16 * (1 - s / 5) ** 2 : 1
    const v = side * share * half * bow
    return [a[0] + dx * s - dz * v, y(6.4 + (h - 6.4) * bow), a[1] + dz * s + dx * v]
  }
  const marks = [0, 1.5, 3, 5]
  const n = Math.round((length - 5) / 3.1)
  for (let i = 1; i <= n; i++) marks.push(5 + ((length - 5) * i) / n)
  for (const side of [-1, 1])
    for (let k = 0; k < VAULT.length - 1; k++)
      for (let i = 1; i < marks.length; i++) {
        const [s, t] = [marks[i - 1], marks[i]]
        const pane = VAULT[k + 1][2] === 0x3f5f66 || VAULT[k][2] === 0x3f5f66
        const batch = pane && i > 3 ? lit : civil
        batch.quad(
          at(s, k, side),
          at(s, k + 1, side),
          at(t, k + 1, side),
          at(t, k, side),
          pane && i > 3
            ? i % 5
              ? 0x3f5f66
              : 0x587b80
            : VAULT[k + 1][2] === 0x3f5f66
              ? silver
              : VAULT[k + 1][2],
        )
        if (i > 2)
          trim.beam(at(t, k, side), at(t, k + 1, side), pane ? 0.14 : 0.08, pane ? pearl : 0xcfd3d1)
      }
  // Dark throat for the two tracks.
  for (let k = 0; k < VAULT.length - 1; k++)
    civil.quad(
      at(0.02, k, -1),
      at(0.02, k + 1, -1),
      at(0.02, k + 1, 1),
      at(0.02, k, 1),
      k < 4 ? 0x2c3436 : silver,
    )
}

function hall(host: T.Group, civil: Batch, trim: Batch, lit: Batch, level: Height) {
  const corners = data.hall as Plan[]
  const [nw, sw, se, ne] = corners
  const across = Math.hypot(ne[0] - nw[0], ne[1] - nw[1])
  const marks = data.roof.map(([s]) => s)
  const roof = (s: number) => {
    // Past the last mark the roof holds its last level.
    const next = marks.findIndex((m) => m >= s),
      k = next < 0 ? marks.length - 1 : Math.max(1, next)
    const [s0, h0] = data.roof[k - 1],
      [s1, h1] = data.roof[k]
    return y(lerp(h0, h1, Math.min(1, (s - s0) / (s1 - s0))))
  }
  // Bilinear plan, from west to east and from north to south.
  const at = (u: number, v: number, h: number): Point => [
    lerp(lerp(nw[0], ne[0], u), lerp(sw[0], se[0], u), v),
    h,
    lerp(lerp(nw[1], ne[1], u), lerp(sw[1], se[1], u), v),
  ]
  let ground = Infinity
  for (const [x, z] of corners) ground = Math.min(ground, level(x, z) - 0.8)
  const floors: [number, number, number, boolean][] = [
    [ground, y(11), beige, false],
    [y(11), y(13.2), glass, true],
    [y(13.2), y(15.5), beige, false],
  ]
  const wall = (p: (t: number, h: number) => Point, top: (t: number) => number, n: number) => {
    for (let i = 0; i < n; i++) {
      const a = i / n,
        b = (i + 1) / n
      for (const [lo, hi, color, pane] of floors)
        (pane ? lit : civil).quad(p(a, lo), p(a, hi), p(b, hi), p(b, lo), color)
      lit.quad(p(a, y(15.5)), p(a, top(a)), p(b, top(b)), p(b, y(15.5)), i % 4 ? glass : 0x63a19c)
      trim.beam(p(a, y(15.5)), p(a, top(a)), 0.2, pearl)
      for (const h of [y(11), y(13.2), y(15.5)]) trim.beam(p(a, h), p(b, h), 0.16, pearl)
      for (const f of [0.35, 0.7])
        trim.beam(p(a, lerp(y(15.5), top(a), f)), p(b, lerp(y(15.5), top(b), f)), 0.1, 0xc4d5d3)
    }
  }
  const crown = (t: number) => roof(t * across) - 0.35
  wall((t, h) => at(t, 0, h), crown, 18)
  wall((t, h) => at(t, 1, h), crown, 18)
  wall(
    (t, h) => at(0, t, h),
    () => crown(0),
    16,
  )
  wall(
    (t, h) => at(1, t, h),
    () => crown(1),
    16,
  )
  for (let i = 0; i < 24; i++) {
    const a = lerp(-0.016, 1.016, i / 24),
      b = lerp(-0.016, 1.016, (i + 1) / 24)
    const h = (u: number) => roof(Math.max(0, Math.min(across, u * across)))
    civil.quad(at(a, -0.02, h(a)), at(a, 1.02, h(a)), at(b, 1.02, h(b)), at(b, -0.02, h(b)), pearl)
    for (const v of [-0.02, 1.02]) trim.beam(at(a, v, h(a) - 0.2), at(b, v, h(b) - 0.2), 0.42, 0xf1f2ef)
  }
  for (const u of [-0.016, 1.016]) {
    const h = roof(u < 0 ? 0 : across) - 0.2
    trim.beam(at(u, -0.02, h), at(u, 1.02, h), 0.42, 0xf1f2ef)
  }
  const face = at(-0.006, 0.62, y(14.3))
  label(
    host,
    face,
    21,
    1.9,
    Math.atan2(sw[1] - nw[1], sw[0] - nw[0]),
    '부산대양산캠퍼스역',
    '',
    '',
    '#29454f',
    0.4,
  )
}

/** Covered footbridge from the concourse over Megi-ro to the stairs in the square. */
function bridge(civil: Batch, trim: Batch, level: Height) {
  const { line, foot, half, deck } = data.bridge
  const [a, b] = line as [Plan, Plan]
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  const dx = (b[0] - a[0]) / length,
    dz = (b[1] - a[1]) / length
  const at = (s: number, v: number, h: number): Point => [
    a[0] + dx * s - dz * v,
    h,
    a[1] + dz * s + dx * v,
  ]
  const floor = y(deck)
  civil.line(at(0, 0, floor - 0.9), at(length, 0, floor - 0.9), half * 2, 0.9, 0xb9bdb7)
  const arch = (s: number, t: number) =>
    at(s, -half * Math.cos(t * Math.PI), floor + 0.9 + 3.6 * Math.sin(t * Math.PI) ** 0.8)
  for (let i = 0; i < 8; i++) {
    const t = i / 8,
      n = (i + 1) / 8
    civil.quad(arch(0, t), arch(0, n), arch(length, n), arch(length, t), 0x7d8f90)
    for (let s = 0; s <= length; s += length / 12) trim.beam(arch(s, t), arch(s, n), 0.16, 0xc3cbc9)
  }
  for (const v of [-half, half]) civil.line(at(0, v, floor), at(length, v, floor), 0.16, 0.95, 0xd5d8d4)
  for (const s of [4, length - 3])
    for (const v of [-2.6, 2.6]) {
      const [x, , z] = at(s, v, 0)
      const base = level(x, z) - 0.7
      civil.cylinder(x, base, z, 0.5, floor - 0.9 - base, 0xb4b8b2, 10)
    }
  // Broad stair down to the paving.
  const ground = level(foot[0], foot[1]) + 0.05
  const run = Math.hypot(foot[0] - b[0], foot[1] - b[1])
  const steps = 22
  for (let i = 0; i < steps; i++) {
    const s = length + ((i + 0.5) * run) / steps,
      h = lerp(floor, ground, (i + 1) / steps)
    const [x, , z] = at(s, 0, 0)
    civil.box(
      x,
      (h + ground - 1) / 2,
      z,
      run / steps + 0.02,
      h - ground + 1,
      9 + i * 0.35,
      0xc3c2ba,
      Math.atan2(dz, dx),
    )
  }
}
