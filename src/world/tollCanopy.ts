import type * as T from 'three'
import type { Building } from '../model'
import type { Plaza } from '../sim/toll'
import { railing, rectangle } from './architecturalKit'
import { Batch } from './batch'
import type { Obstacles } from './collision'
import { label } from './signs'
import { solar } from './solarPanel'

const silver = 0xd5d9d7,
  trim = 0x909a9e,
  seam = 0x68757c

/** Views from the gallery and the opposite approach show different
 * elevations. A projecting glazed passage faces the observation deck. */
export function canopy(host: T.Group, p: Plaza, w: number, d: number, b: Batch, obs: Obstacles) {
  const at = (u: number, y: number, v: number) => p.position(u, y + 0.32, v)
  const box = (x: number, y: number, z: number, l: number, h: number, r: number, c: number) =>
    b.box(...at(x, y, z), l, h, r, c, p.angle)
  const edge = d / 2,
    span = w / 2,
    white = 0xe8e8e0
  box(0, 6.76, 0, d, 1.14, w, 0xc9cac4)
  box(0, 7.38, 0, d + 0.21, 0.25, w + 0.23, white)
  box(0, 7.54, 0, d - 0.43, 0.132, w - 0.46, 0xd7d7ce)
  for (let j = -19; j <= 19; j++) {
    box(0, 7.617, j * 1.164, d - 0.63, 0.035, 0.028, 0xa8a79e)
    if (j % 3 === 0) box(0, 6.146, j * 1.164, d - 0.74, 0.096, 0.145, trim)
  }
  for (const sign of [-1, 1]) {
    box(0, 7.63, (span - 0.112) * sign, d, 0.34, 0.253, white)
    box((edge - 0.124) * sign, 7.62, 0, 0.235, 0.25, w, silver)
  }
  // A narrow spine with dark reflective panes and a silver cap.
  const face = -edge - 0.58
  box(face + 1.035, 7.206, 0, 2.02, 1.99, w, 0x677580)
  box(face + 1.035, 8.255, 0, 2.32, 0.221, w + 0.21, white)
  box(face + 1.035, 6.237, 0, 2.29, 0.205, w + 0.15, silver)
  for (let j = 0; j < 52; j++) {
    const z0 = -span + (w * j) / 52,
      z1 = z0 + w / 52
    b.quad(
      at(face, 6.37, z1),
      at(face, 8.128, z1),
      at(face, 8.128, z0),
      at(face, 6.37, z0),
      [0x405364, 0x435569, 0x536678, 0x496170, 0x455b69][j % 5],
      0.59,
      1.35,
    )
    box(face - 0.025, 7.25, z0, 0.092, 1.866, j % 4 ? 0.046 : 0.09, j % 4 ? trim : silver)
  }
  for (const h of [6.35, 6.85, 7.89, 8.124]) box(face - 0.034, h, 0, 0.095, 0.066, w + 0.08, silver)
  // Turquoise scallops rise from the columns on the southeast side.
  const ends = [-span, -13.1, -2.57, 8.07, 18.71, span]
  for (let i = 1; i < ends.length; i++) {
    const lo = ends[i - 1],
      hi = ends[i]
    const point = (j: number, top: boolean) => {
      const f = j / 12,
        t = i === 1 ? f * 0.5 + 0.5 : i === 5 ? f * 0.5 : f
      return at(edge + 0.188, top ? 7.267 : 5.923 + 1.04 * (1 - (t * 2 - 1) ** 2), lo + (hi - lo) * f)
    }
    for (let j = 0; j < 12; j++) {
      const a = point(j, false),
        q = point(j + 1, false)
      b.quad(a, point(j, true), point(j + 1, true), q, 0x31b4c8, 0.82, 1.2)
      b.beam(a, q, 0.46, white, 0.156)
    }
  }
  box(edge + 0.059, 7.316, 0, 0.477, 0.219, w + 0.24, white)
  // Roof sign on four short legs. Square backing posts are visible above
  // the lip of the passage from the camera on the tower.
  for (const z of [-4.5, -1.7, 1.7, 4.5]) {
    box(-0.65, 8.415, z, 0.222, 1.62, 0.165, silver)
    b.beam(at(0.88, 7.647, z), at(-0.65, 8.98, z), 0.114, trim)
  }
  box(-0.65, 9.69, 0, 0.57, 2.09, 10.981, silver)
  for (const sign of [-1, 1]) {
    const angle = p.angle - (sign * Math.PI) / 2
    for (const ko of [true, false]) {
      const name = label(
        host,
        at(-0.65 + 0.347 * sign, 9.69, (ko ? 2.865 : -2.469) * sign),
        ko ? 5.11 : 5.931,
        ko ? 2.01 : 1.81,
        angle,
        ko ? '남양산' : 'South Yangsan',
        '',
        ko ? '#148eaa' : '#269eba',
        '#fffef4',
        0.41,
      )
      name.material.polygonOffset = true
      name.material.polygonOffsetFactor = -1
      name.material.polygonOffsetUnits = -3
    }
    const v = sign * (span + 0.793)
    for (let j = 0; j < 29; j++) box(2.8 - j * 0.296, 0.19 + j * 0.216, v, 0.316, 0.131, 1.423, trim)
    for (const t of [-0.635, 0.635]) {
      for (const h of [-0.04, 0.52, 1.123])
        b.beam(
          at(2.98, h, v + t),
          at(-5.73, h + 6.24, v + t),
          0.085,
          h < 0 ? seam : silver,
          h < 0 ? 0.36 : 0.097,
        )
      for (let j = 0; j < 29; j += 4)
        box(2.8 - j * 0.296, 0.688 + j * 0.216, v + t, 0.076, 1.18, 0.082, trim)
    }
    box(-6.01, 6.14, v, 1.446, 0.231, 1.417, silver)
    obs.add('toll-stair', at(-6.78, 0, v), at(3.01, 0, v), 1.438, 0, 7.6)
  }
  obs.add('toll-roof', at(-0.31, 0, -span), at(-0.31, 0, span), d + 1.19, 6, 8.39)
  obs.add('toll-name', at(-0.65, 0, -5.48), at(-0.65, 0, 5.48), 0.68, 7.4, 10.84)
}

export function tollOffice(hall: Building, p: Plaza, b: Batch, lights: Batch, obs: Obstacles) {
  const { box, at, w, d, h } = rectangle(b, hall)
  const wall = 0xd1cfbd,
    slate = 0x44616c
  box(0, (h + hall.base) / 2, 0, w, h - hall.base, d, wall)
  box(0, 0.015, 0, w + 0.12, 0.61, d + 0.13, 0x8a867a)
  box(0, h - 0.12, 0, w + 0.47, 0.42, d + 0.49, silver)
  box(0, h + 0.133, 0, w - 0.6, 0.16, d - 0.57, 0x78988c)
  box(1.47, h + 0.492, -1.97, 7.71, 0.74, 5.612, 0x67887c)
  for (const s of [-1, 1]) {
    box(0, h + 0.29, s * (d / 2 - 0.03), w + 0.17, 0.56, 0.29, 0xe2e0d6)
    box(s * (w / 2 - 0.061), h + 0.29, 0, 0.27, 0.56, d + 0.14, 0xe2e0d6)
    for (const y of [2.11, 5.56]) {
      for (let i = -3; i <= 3; i++) {
        const x = 2.22 * i,
          z = s * (d / 2 + 0.055)
        if (y === 2.11 && s === 1 && Math.abs(i) < 2) continue
        box(x, y, z, 1.71, 1.73, 0.16, slate)
        box(x, y, z + s * 0.089, 0.062, 1.746, 0.068, silver)
        box(x, y - 0.911, z + s * 0.061, 1.883, 0.118, 0.41, trim)
      }
      box(s * (w / 2 + 0.028), y, 0, 0.13, 1.47, 9.31, slate)
      for (let j = -4; j <= 4; j++) box(s * (w / 2 + 0.102), y, j * 1.153, 0.105, 1.56, 0.074, trim)
    }
    box(0, 3.911, s * (d / 2 + 0.071), w + 0.16, 0.135, 0.197, silver)
  }
  const z = d / 2
  box(0, 1.917, z + 0.033, 5.91, 3.27, 0.16, 0x274853)
  box(0, 3.645, z + 1.59, 6.68, 0.35, 3.27, 0xe9e5d8)
  for (const x of [-2.91, -1.21, 0, 1.21, 2.91]) box(x, 1.88, z + 0.112, 0.124, 3.22, 0.14, silver)
  for (const x of [-2.91, 2.91]) {
    box(x, 1.883, z + 2.47, 0.241, 3.5, 0.247, silver)
    lights.box(...at(x, 3.441, z + 1.51), 0.641, 0.065, 0.213, 0xffdfa8, p.angle)
  }
  for (let j = 0; j < 5; j++)
    box(0, 0.28 - j * 0.173, z + 1.923 + j * 0.48, 6.72, 0.179, 3.67, 0xb8b7b1)
  const pad = (u: number, y: number, v: number) => p.position(u, y, v)
  b.box(...pad(-16.94, -1.273, -46), 42.1, 1.411, 24.711, 0x8b8a83, p.angle)
  b.box(...pad(-9.23, -1.249, -29), 6.85, 1.311, 11.48, 0xa5a5a1, p.angle)
  // A short ramp links the higher toll apron to the office forecourt.
  b.line(pad(-5.2, 0.278, -24.22), pad(-9.26, -0.73, -34.96), 2.413, 0.182, 0xc0bbb1)
  for (const s of [-1, 1])
    railing(b, pad(-5.2 + 1.121 * s, 0.45, -24.22), pad(-9.26 + 1.121 * s, -0.53, -34.96))
  railing(b, pad(-13.27, -0.52, -33.91), pad(-37.64, -0.52, -33.91))
  // The dark double pitched strip lies parallel to the road.
  for (const v of [-52, -45.7]) {
    for (const u of [-35.64, -27.26, -18.84]) {
      b.box(...pad(u, 1.61, v), 0.222, 4.413, 0.238, silver, p.angle)
      b.box(...pad(u, 3.61, v), 0.274, 0.315, 5.574, trim, p.angle)
    }
    solar(b, (x, y, z) => pad(-27.2 + x, y, v + z), p.angle, 19.52, 5.84, 3.823)
    obs.add('toll-shed', pad(-37, -0.56, v), pad(-17.44, -0.56, v), 5.86, 0, 5.46)
  }
}
