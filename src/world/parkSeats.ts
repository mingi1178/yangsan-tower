import { parkFrame } from './parkCourt'
import type { Kit } from './buildingKit'

const iron = 0x354745,
  teak = 0xa06a3f
export function parkSeat(k: Kit, x: number, z: number, deg: number) {
  const { a, flat, p } = parkFrame(k, x, z, deg)
  const y = k.height(x, z)
  const at = (u: number, v: number, h: number) => flat(u, v, h + y)
  for (const side of [-1, 1]) {
    const i = 0.835 * side
    k.solid.beam(p(i, 0, -0.12), at(i, 0, 0.412), 0.103, iron, 0.37)
    k.solid.beam(at(i, -0.312, 0.389), at(i, 0.302, 0.389), 0.119, iron)
    k.solid.beam(at(i, -0.252, 0.386), at(i, -0.379, 0.967), 0.081, iron)
    for (const v of [-0.145, 0.199]) k.detail.beam(at(i, v, 0.449), at(i, v, 0.694), 0.044, iron)
    k.detail.beam(at(i, -0.286, 0.687), at(i, 0.218, 0.687), 0.052, iron)
  }
  for (let j = -2; j <= 2; j++) k.solid.box(...at(0, j * 0.111, 0.467), 2.2, 0.076, 0.099, teak, a)
  for (let i = 0; i < 3; i++)
    k.solid.box(...at(0, -0.245 - i * 0.029, 0.615 + 0.13 * i), 2.192, 0.116, 0.061, 0x94623c, a)
  k.obstacles.add('bench', p(-0.941, 0), p(0.941, 0), 0.63, -0.169, 1)
}

export function pergola(k: Kit, x: number, z: number, deg: number) {
  const { a, flat, p } = parkFrame(k, x, z, deg)
  const y = k.height(x, z)
  const roof = (i: number, h: number, j: number, w: number, b: number, d: number, color = teak) =>
    k.solid.box(...flat(i, j, h + y), w, b, d, color, a)
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      const i = s * 1.94,
        j = t * 1.543
      k.solid.beam(p(i, j, -0.18), flat(i, j, y + 2.706), 0.165, 0x6a5041)
      k.solid.beam(p(i, j, -0.03), p(i, j, 0.226), 0.253, iron)
      k.solid.beam(flat(i, j, y + 1.997), flat(i - s * 0.598, j, y + 2.609), 0.137, teak)
      k.obstacles.add('pergola', p(i - 0.05, j), p(i + 0.05, j), 0.17, -0.167, 2.721)
    }
    roof(0, 2.652, s * 1.543, 5.076, 0.278, 0.191, 0x72523a)
    const [i, , j] = p(0, s * 1.253)
    parkSeat(k, i, j, deg + (s > 0 ? 180 : 0))
  }
  for (let i = -8; i <= 8; i++) roof(i * 0.292, 2.846, 0, 0.146, 0.213, 4.284)
  k.obstacles.add('pergola', p(-0.407, 0), p(0.407, 0), 4.168, 2.568, 2.951)
}

export function bikeRack(k: Kit, x: number, z: number, deg: number) {
  const { p } = parkFrame(k, x, z, deg)
  for (let i = -3; i <= 3; i++) {
    const u = i * 0.598
    const at = (d: number, h: number) => p(u, d, h)
    const rail = (v: number, h: number, t: number, b: number) =>
      k.solid.beam(at(v, h), at(t, b), 0.041, 0xa6b4bd)
    rail(-0.407, -0.06, -0.407, 0.643)
    rail(-0.407, 0.643, -0.296, 0.772)
    rail(-0.296, 0.772, 0.219, 0.772)
    rail(0.219, 0.772, 0.33, 0.632)
    rail(0.33, 0.632, 0.33, -0.06)
    rail(-0.407, 0.333, 0.33, 0.333)
  }
  k.solid.beam(p(-1.942, -0.407, 0.145), p(1.942, -0.407, 0.145), 0.083, iron)
  k.obstacles.add('rack', p(-1.723, 0), p(1.723, 0), 0.687, -0.143, 0.798)
}
