import type { Point } from '../model'
import { TAU } from './batch'
import type { Kit } from './buildingKit'
import { parkFrame } from './parkCourt'

const tile = 0x303b45,
  red = 0x883a2d,
  dark = 0x50332a,
  sea = 0x31554f,
  wood = 0x9e6743
/** The red-post hexagonal pavilion just west of the fountain sits much
 * lower than the octagonal deck at the music park. Front steps face +U.
 * The one beside the stream mouth has the same form at a smaller size. */
export function pavilion(k: Kit, x: number, z: number, deg: number, size = 1) {
  const { a, p, flat } = parkFrame(k, x, z, deg)
  const y = k.height(x, z),
    rise = (1 + size) / 2
  const at = (side: number, r: number, h: number): Point => {
    const angle = (TAU * (side - 0.5)) / 6
    return flat(r * size * Math.cos(angle), r * size * Math.sin(angle), y + h * rise)
  }
  const column = (
    j: number,
    r: number,
    h: number,
    w: number,
    t: number,
    c: number,
    n: number,
    top: number,
  ) => k.solid.cylinder(...at(j, r, h), w * size, t * rise, c, n, top * size)
  const cross = (j: number, r: number, h: number, w: number, c: number) =>
    k.solid.beam(at(j, r, h), at(j + 1, r, h), w * size, c)
  for (let j = 0; j < 6; j++) {
    column(j, 3.048, -0.29, 0.236, 0.958, 0x999994, 8, 0.203)
    column(j, 3.048, 0.575, 0.162, 3.438, red, 12, 0.138)
    for (const [r, h, w, c] of [
      [3.227, 0.474, 0.247, dark],
      [3.245, 0.619, 0.123, wood],
      [3.04, 3.447, 0.287, red],
      [3.12, 3.694, 0.231, sea],
      [3.245, 3.886, 0.17, wood],
    ])
      cross(j, r, h, w, c)
    k.solid.tri(at(j, 3.282, 0.668), at(j, 0, 0.668), at(j + 1, 3.282, 0.668), wood)
    if (j !== 0) {
      for (const h of [0.809, 1.312]) cross(j, 3.067, h, 0.108, red)
      for (let i = 1; i <= 12; i++) {
        const u = at(j, 3.063, 0.776),
          v = at(j + 1, 3.063, 0.776),
          t = i / 13
        const l: Point = [(1 - t) * u[0] + t * v[0], u[1], (1 - t) * u[2] + t * v[2]]
        k.detail.beam(l, [l[0], y + 1.302 * rise, l[2]], 0.062 * size, red)
      }
    }
    const slope = (u: number, v: number): Point => {
      const h = 5.894 - 2.097 * (1 - (1 - v) ** 2.136) + 0.643 * v ** 3 * (u * 2 - 1) ** 2
      const l = at(j, 0.109 + 4.651 * v, h),
        r = at(j + 1, 0.109 + 4.651 * v, h)
      return [(1 - u) * l[0] + u * r[0], l[1], (1 - u) * l[2] + u * r[2]]
    }
    for (let i = 0; i < 14; i++) {
      const u = i / 14,
        t = (i + 1) / 14
      for (let m = 0; m < 6; m++) {
        const l = m / 6,
          r = (m + 1) / 6
        k.solid.quad(slope(u, l), slope(u, r), slope(t, r), slope(t, l), m % 2 ? tile : 0x38434b)
        if (i === 0 || m > 1)
          k.detail.beam(slope(u, l), slope(u, r), (i === 0 ? 0.132 : 0.046) * size, 0x222d38)
      }
      const end = (u: number, h: number): Point => {
        const l = slope(u, 1)
        l[1] -= h * rise
        return l
      }
      for (const [h, w, c] of [
        [0.081, 0.158, tile],
        [0.19, 0.079, sea],
        [0.29, 0.126, red],
      ])
        k.solid.beam(end(u, h), end(t, h), w * size, c)
      // One more bracket would come through the sagging tiles.
      if (i % 2 === 0 && i < 12) k.detail.beam(at(j, 2.342, 3.833), end(u, 0.24), 0.138 * size, sea)
    }
    k.lights.cylinder(...at(j, 2.78, 3.409), 0.112, 0.077, 0xffdeb3, 7)
  }
  for (let i = 0; i < 4; i++) {
    k.solid.box(
      ...flat((3 + i * 0.311) * size, 0, y + (0.326 - i * 0.071) * rise),
      0.341 * size,
      (0.688 - i * 0.136) * rise,
      1.889 * size,
      0x9d9383,
      a,
    )
  }
  column(0, 0, 5.858, 0.268, 0.521, tile, 8, 0.084)
  k.obstacles.disc('pavilion', p(0, 0), 2.96 * size, -0.197, 3.86 * rise)
  k.obstacles.disc('tile-roof', p(0, 0), 4.38 * size, 3.46 * rise, 5.588 * rise)
  k.obstacles.add('stone-step', p(2.63 * size, 0), p(4 * size, 0), 1.742 * size, -0.151, 0.697 * rise)
}

export function restHouse(k: Kit, x: number, z: number, deg: number) {
  const { a, p, flat } = parkFrame(k, x, z, deg),
    y = k.height(x, z)
  const box = (u: number, v: number, h: number, w: number, d: number, b: number, c: number) =>
    k.solid.box(...flat(u, v, y + h), w, b, d, c, a)
  box(0, 0, 0.038, 5.182, 12, 0.356, 0xa7a299)
  box(0, 0, 1.529, 4.904, 11.223, 2.706, 0xd4cdb5)
  box(0, 0, 0.414, 4.978, 11.381, 0.369, 0x6d7069)
  for (let j = -2; j <= 2; j++)
    for (const s of [-1, 1]) {
      const v = j * 2.68
      box(s * 2.497, v, 1.56, 0.176, 0.167, 2.772, dark)
      if (j === 2) continue
      box(s * 2.47, v + 1.34, 2.27, 0.079, 1.614, 0.402, 0x3e5953)
      for (let m = -2; m <= 2; m++)
        box(s * 2.516, v + 1.34 + m * 0.306, 2.27, 0.063, 0.035, 0.428, wood)
    }
  for (const s of [-1, 1]) {
    box(2.54, 3.971 * s, 1.259, 0.22, 1.274, 2.192, 0x282e31)
    box(2.657, 3.971 * s, 2.527, 0.056, 0.384, 0.39, s > 0 ? 0x365e7c : 0x914637)
    box(2.687, 3.971 * s, 2.501, 0.021, 0.113, 0.153, 0xebede6)
    k.detail.cylinder(...flat(2.687, 3.971 * s, y + 2.599), 0.04, 0.054, 0xebede6, 7)
    const roof = (t: number, v: number): Point =>
      flat(
        t * s * 3.058,
        (5.547 + 0.849 * t) * v,
        y + 4.218 - 1.112 * (2 * t - t * t) + 0.294 * t * Math.abs(v) ** 8,
      )
    for (let j = 0; j < 48; j++) {
      const v = j / 24 - 1,
        r = v + 1 / 24
      for (let m = 0; m < 4; m++) {
        const l = m * 0.25,
          u = l + 0.25
        k.solid.quad(roof(l, v), roof(u, v), roof(u, r), roof(l, r), tile)
        k.detail.beam(roof(l, v), roof(u, v), 0.049, 0x495462)
      }
      k.solid.beam(roof(1, v), roof(1, r), 0.189, tile)
    }
    k.solid.tri(roof(0, s), roof(1, s), flat(0, 6.381 * s, y + 2.91), dark)
    k.solid.tri(roof(0, -s), roof(1, -s), flat(0, -6.381 * s, y + 2.91), dark)
  }
  box(0, 0, 2.907, 5.633, 12.124, 0.269, 0x55372a)
  box(0, 0, 4.236, 0.209, 11.403, 0.239, 0x243039)
  k.obstacles.add('park-wc', p(0, -3.1), p(0, 3.1), 5.217, -0.146, 3.27)
  k.obstacles.add('tile-roof', p(0, -3.41), p(0, 3.41), 6.18, 2.807, 4.326)
}

export const fogPoles = [-16, -8, 0, 8, 16]
export const outlets = (p: ReturnType<typeof parkFrame>['p'], i: number, s: number) =>
  Array.from({ length: 4 }, (_, j) => p(i, s * (2.23 - 0.209 * j), 2.922 - 0.093 * j))

export function coolingWalk(k: Kit, x: number, z: number, deg: number) {
  const { p } = parkFrame(k, x, z, deg)
  const n = 19 * 6
  for (let j = -7; j < 7; j++) {
    for (let i = -n / 2; i < n / 2; i++) {
      const col = [0xbf8160, 0xbc7854, 0xc68461, 0xca9172][
        (j * j + i * i * 7 + 2 * i + 7 * j + 10000) % 4
      ]
      const offset = 0.5 * Math.abs(j % 2)
      const pt = (m: number, s: number) =>
        p(Math.min(57, Math.max(-57, i + offset + m)) / 3, (j + s) * 0.352, 0.067)
      k.detail.quad(pt(0, 0), pt(0, 1), pt(1, 1), pt(1, 0), col)
    }
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 19; j++)
      k.solid.line(
        p(-18.99 + j * 2, s * 2.411, -0.092),
        p(-17.01 + j * 2, s * 2.411, -0.092),
        0.134,
        0.237,
        0xd0cdbd,
      )
    for (const i of fogPoles) {
      const at = (h: number, d = 0) => p(i, s * (2.303 - d), h)
      k.solid.cylinder(...at(-0.126), 0.098, 3.304, 0xd9dad6, 9, 0.075)
      k.solid.cylinder(...at(0.054), 0.169, 0.218, 0xaaaa9f, 9, 0.149)
      k.solid.beam(at(3.103, -0.135), at(2.678, 0.824), 0.175, 0xe6e5dc)
      for (const pt of outlets(p, i, s)) k.detail.cylinder(...pt, 0.037, 0.055, 0x808680, 6)
      k.obstacles.add('fog-lamp', at(0, -0.047), at(0, 0.047), 0.21, -0.168, 3.179)
    }
  }
}
export function compassPaving(k: Kit, x: number, z: number, r: number) {
  const { p } = parkFrame(k, x, z, 0)
  const at = (i: number, d: number, h = 0.064) =>
    p(d * Math.cos((TAU * i) / 64), d * Math.sin((TAU * i) / 64), h)
  for (let i = 0; i < 64; i++) {
    k.detail.tri(at(i, 0), at(i, 2.37), at(i + 1, 2.37), 0xd7bb92)
    for (let j = 0; j < 4; j++) {
      const a = 2.37 + ((r - 2.37) * j) / 4,
        b = 2.37 + ((r - 2.37) * (j + 1)) / 4
      k.detail.quad(
        at(i, a),
        at(i, b),
        at(i + 1, b),
        at(i + 1, a),
        j === 3 ? 0xa99c89 : i % 2 ? 0xd1c9b9 : 0xcac0b1,
      )
    }
    for (const d of [2.37, r - 0.13])
      k.detail.line(at(i, d, 0.089), at(i + 1, d, 0.089), 0.165, 0, 0x7c7466)
    if (!(i % 8))
      for (let m = 0; m < 4; m++)
        k.detail.line(at(i, 2.35 + 1.92 * m, 0.094), at(i, 4.27 + 1.92 * m, 0.094), 0.16, 0, 0x786956)
  }
}
