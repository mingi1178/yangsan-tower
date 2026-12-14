import site from '../../data/overrides/beomgu3-road.json'
import type { Height, Point, Street } from '../model'
import type { Batch } from './batch'
import { axis } from './boulevard'

const positions: Record<number, number[]> = site.lights
export const residentialLane = (id: number) => id in positions && id !== site.way

export function beomguStreet(
  r: Street,
  height: Height,
  curb: Batch,
  mark: Batch,
  lamp: (p: Point, a: number, side: number, d: number, h: number) => void,
) {
  if (!(r.id in positions)) return
  const { at, path } = axis(r)
  const yaw = (s: number) => Math.atan2(path.tangent(s)[2], path.tangent(s)[0])
  const level = (s: number, v: number, h = 0) => {
    const p = at(s, v)
    p[1] = height(p[0], p[2]) + h
    return p
  }
  // Signed chainage. Keep the arm over the roadway and clear the openings.
  for (const pos of positions[r.id]) {
    const s = Math.abs(pos),
      sgn = Math.sign(pos)
    lamp(level(s, 3.66 * sgn, 0.017), yaw(s), -sgn, 1.35, 5.97)
    if (r.id === site.way && s > 210) continue
    const drain = (u: number, v: number) => level(s + u, sgn * (2.804 + v), 0.135)
    curb.box(...drain(0.86, 0), 0.69, 0.035, 0.324, 0x474641, yaw(s))
    for (let i = 0; i < 8; i++)
      curb.line(drain(0.582 + i * 0.079, -0.13), drain(0.582 + i * 0.079, 0.13), 0.034, 0.053, 0x858786)
  }
  if (r.id !== site.way) return
  for (const side of [-1, 1]) {
    const face = (s: number, v: number, h: number) => level(s, v * side, h)
    for (let i = 211; i < 233; i += 1) {
      const y = (t: number) => 0.112 + Math.min(1, (t - 211) / 2, (233 - t) / 2) * 0.114
      const h = y(i),
        q = y(i + 1)
      curb.quad(
        face(i, 3.12, h),
        face(i, 5.894, h),
        face(i + 1, 5.894, q),
        face(i + 1, 3.12, q),
        0xa69789,
      )
      curb.line(face(i, 3.153, h - 0.074), face(i + 1, 3.153, q - 0.074), 0.199, 0.161, 0xc0bfaf)
      curb.line(face(i, 5.865, h - 0.163), face(i + 1, 5.865, q - 0.163), 0.116, 0.312, 0xacaa9a)
      for (const z of [3.393, 5.462])
        curb.line(face(i, z, h + 0.014), face(i + 1, z, q + 0.014), 0.164, 0.017, 0x77887d)
    }
  }
  const diamond = (s: number, t: number) => {
    const p = level(s, -1.426 + t, 0.168)
    p[1] = Math.max(p[1], path.at(s)[1] + 0.049)
    return p
  }
  for (const side of [-1, 1]) {
    mark.line(diamond(212, 0), diamond(214.85, 0.62 * side), 0.137, 0, 0xf6f3e7)
    mark.line(diamond(214.85, 0.62 * side), diamond(217.7, 0), 0.137, 0, 0xf6f3e7)
  }
}
