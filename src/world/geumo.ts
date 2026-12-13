import type { Point } from '../model'
import { local } from './batch'
import { patch, wallAt, type Kit } from './buildingKit'

export const geumoAxis = (-39.3 * Math.PI) / 180
const dark = 0x383737,
  grain = 0xc3bcb4,
  stone = 0x858381,
  brass = 0xd0a86b,
  light = 0xffe2af

/** Site furniture at Geumo 16-gil. The photo gives the black reveal,
 * square stone tiles and office window, not the exact portal dimensions. */
export function southGates(k: Kit) {
  const ground = (u: number, v: number, h = 0): Point => {
    const [x, , z] = local(0, 0, 0, geumoAxis, u, v)
    return [x, k.height(x, z) + h, z]
  }
  const box = (u: number, v: number, y: number, w: number, h: number, d: number, color: number) =>
    k.solid.box(...ground(u, v, y), w, h, d, color, geumoAxis)
  const face = (u: number, v: number, w: number) => wallAt(ground(u - w / 2, v), ground(u + w / 2, v))
  for (const [u, v, span] of [
    [-304.4, 501, 15.6],
    [-152, 503, 16.6],
  ]) {
    const main = u < -200
    const f = face(u, v + 1.83, span + 4.8),
      y = k.base(f)
    const c = main ? stone : 0xc8cacc
    const title = main ? '반도유보라   IVY PARK  5' : 'EG    이지더원 리버포레'
    const booth = u + span * 0.5 - 1.84
    const office = face(booth, v + 1.74, 4.6)
    box(booth, v, 2.17, 4.59, 4.69, 3.41, c)
    box(booth, v, 4.54, 4.56, 0.21, 3.58, dark)
    k.obstacles.add('gate', ground(booth - 1.98, v), ground(booth + 1.98, v), 3.39, -0.27, 4.66)
    for (let j = 0; j <= 8; j++) {
      const color = j % 3 === 2 ? 0xa4a19e : grain
      for (let i = 0; i < 7; i++)
        patch(
          k.detail,
          office,
          0.013 + j * 0.507,
          0.49 + j * 0.507,
          y + i * 0.624,
          y + 0.611 + i * 0.624,
          0.023,
          color,
          0.88,
          1.01,
        )
    }
    k.windows(office, 0.116, 1.969, y + 0.966, y + 2.16, 2, 0.115, dark)
    k.bay(office, 0.159, 1.93, y + 0.985, y + 2.135, 0.136, 'lobby', 2)
    k.bar(office, 1.02, y + 0.923, 0.141, 2.18, 0.146, 0.345, dark)
    k.bar(office, 1.02, y + 2.24, 0.126, 2.18, 0.113, 0.34, grain)
    for (const s of [-1, 1]) box(booth + s * 2.31, v, 1.715, 0.116, 1.52, 3.06, 0x31535d)
    patch(
      k.name(main ? '금오16길' : '리버포레', '#645548', '#fff0d7', 128, 44),
      office,
      2.648,
      4.047,
      y + 1.71,
      y + 2.136,
      0.147,
    )
    patch(
      k.name(main ? '122' : '100', '#645548', '#fff0d7', 92, 37),
      office,
      2.648,
      4.047,
      y + 1.192,
      y + 1.711,
      0.147,
    )
    const foot = u - span * 0.5
    box(foot, v, 2.29, 1.69, 4.87, 3.36, c)
    box(foot + 0.73, v, 2.385, 0.32, 4.977, 3.49, dark)
    k.obstacles.add('gate', ground(foot, v - 1.38), ground(foot, v + 1.38), 1.68, -0.21, 5.8)
    k.bar(f, f.mid, y + 5.06, -1.79, f.w, 1.24, 3.61, dark)
    k.bar(f, f.mid, y + 5.75, -1.79, f.w + 0.05, 0.198, 3.645, c)
    k.bar(f, f.mid, y + 4.523, -1.79, f.w - 0.02, 0.163, 3.689, c)
    k.lights.box(...f.at(f.mid, y + 4.663, 0.068), f.w - 0.48, 0.077, 0.131, light, f.angle)
    patch(
      k.name(title, '', '#e6c888', 390, 45),
      f,
      f.mid - 4.33,
      f.mid + 4.33,
      y + 4.79,
      y + 5.536,
      0.073,
    )
    k.obstacles.add('canopy', ground(u - f.mid, v), ground(u + f.mid, v), 3.666, 4.397, 5.89)
    const divider = u - 1.79
    box(divider, v, 0.084, 0.79, 0.258, 8.73, grain)
    box(divider, v + 0.17, 0.88, 0.47, 1.59, 1.378, brass)
    for (const s of [-1, 1]) {
      const x = divider + s * 3.23
      box(x + s * 1.09, v, 0.121, 0.118, 0.034, 11.42, 0xf3f0e1)
      for (let i = 0; i < 4; i++)
        box(x + s * 1.124, v + 3 + i * 1.46, 0.42, 0.154, 0.92, 0.166, 0xda8c37)
      for (let i = 0; i < 4; i++)
        box(x + s * 1.124, v + 3 + i * 1.46, 0.69, 0.16, 0.101, 0.174, 0xfaf4da)
      const q = divider + s * 0.228
      box(q, v - s * 0.18, 2.32, 0.086, 3.64, 0.085, 0xece5d9)
      for (let i = 0; i < 7; i++) box(q, v - s * 0.18, 1.21 + 0.406 * i, 0.1, 0.116, 0.095, 0xc15128)
      k.lights.box(...ground(x, v, 4.431), 2.48, 0.043, 0.291, light, geumoAxis)
      k.pool((a, b) => ground(x + a, v + b, 0.179), 3.675, 4.81, light, 0.38)
    }
  }
}
