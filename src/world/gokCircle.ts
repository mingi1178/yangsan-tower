import site from '../../data/overrides/seoksan-circle.json'
import type { Point, Street } from '../model'
import type { Batch } from './batch'
import type { Traffic } from '../sim/traffic'
import { axis } from './boulevard'

export const gokCircle = site.way
const [x, , z] = site.center
const r = site.radius
const tau = 2 * Math.PI
const white = 0xf8f5e8

// The centre is shared with the lane smoothing and tree exclusion. Use the
// actual ring elevation, even where the source terrain is a little lower.
export function circulatingIsland(curb: Batch, mark: Batch, street: Street) {
  const y = street.points[0][1]
  const polar = (a: number, d: number, h: number): Point => [
    x + Math.cos(a) * d,
    y + h,
    z + Math.sin(a) * d,
  ]
  // Low planted centre inside a buff, slightly bevelled truck apron.
  curb.cylinder(x, y - 0.82, z, r + 0.64, 0.91, 0xa69e8f, 48, r + 0.41)
  curb.cylinder(x, y + 0.084, z, r - 0.94, 0.13, 0xc2baa1, 44, r - 1.03)
  curb.cylinder(x, y + 0.21, z, r - 1.21, 0.061, 0x778446, 44, r - 1.28)
  const streetRadius =
    street.points.slice(0, -1).reduce((sum, p) => sum + Math.hypot(p[0] - x, p[2] - z), 0) /
    (street.points.length - 1)
  for (let i = 0; i < 48; i++) {
    const a = (i * tau) / 48,
      b = ((i + 1) * tau) / 48
    mark.quad(
      polar(a, r - 0.863, 0.098),
      polar(b, r - 0.863, 0.098),
      polar(b, r + 0.328, 0.098),
      polar(a, r + 0.328, 0.098),
      i % 2 ? 0xc09677 : 0xb78b6f,
    )
    mark.line(polar(a, r + 0.157, 0.123), polar(b, r + 0.157, 0.123), 0.143, 0, 0xffcd55)
    if (i % 3 === 0)
      mark.line(polar(a, streetRadius, 0.071), polar(b, streetRadius, 0.071), 0.133, 0, white)
  }
  // Short direction arrows on the outside of the circulating pavement.
  for (let i = 0; i < 4; i++) {
    const a = 0.69 + (i * tau) / 4
    const at = (s: number, t: number) => polar(a - s / 13, 13 + t, 0.103)
    mark.line(at(-1.78, 0), at(0.78, 0), 0.264, 0, white)
    mark.tri(at(1.891, 0), at(0.465, -0.65), at(0.465, 0.65), white)
  }
}

/** Two separate landings across the entry and exit, plus the slip road. */
export function gokStripes(mark: Batch, road: Street) {
  const s =
    road.id === site.down[1] ? 14.24 : road.id === site.up[0] ? 13.2 : road.id === site.slip ? 12.61 : 0
  if (!s) return
  const { at } = axis(road)
  const n = road.id === site.slip ? 2 : 4
  for (let k = -n; k <= n; k++)
    mark.line(at(s - 1.413, k * 0.83, 0.084), at(s + 1.413, k * 0.83, 0.084), 0.421, 0, white)
  if (road.id === site.up[0]) {
    for (const t of [-1.73, 1.73]) {
      const a = at(s + 3.49, t, 0.076)
      const b = at(s + 4.98, t - 0.899, 0.076)
      const c = at(s + 4.98, t + 0.899, 0.076)
      for (const [p, q] of [
        [a, b],
        [b, c],
        [c, a],
      ])
        mark.line(p, q, 0.167, 0, white)
    }
  }
}

export function leftPocket(mark: Batch, traffic: Traffic) {
  // The static scene stays usable while the optional traffic layer retries.
  const lane = traffic.lanes.get('gok-left')
  if (!lane) return
  // A dashed turn guide crosses both halves of Yangsan-daero.
  for (let s = 1; s < lane.length - 1.7; s += 3.343) {
    const side = (a: number): Point => {
      const [x, h, z] = lane.at(a)
      const [u, , v] = lane.tangent(a)
      return [x - v * 1.76, h + 0.086, z + u * 1.76]
    }
    mark.line(side(s), side(s + 1.475), 0.132, 0, white)
  }
  const gate = traffic.gates.get('gok-daero-n')
  if (!gate) return
  const inbound = traffic.lanes.get(gate.enter)
  if (!inbound) return
  const [x, , z] = inbound.at(gate.sM + 4.946)
  for (const id of ['daero-n', 'daero-s']) {
    const road = traffic.lanes.get(id)
    if (!road) continue
    const [u, , v] = inbound.tangent(gate.sM + 4.946)
    const centre = road.project(x, z)
    const [a, , b] = road.at(centre)
    const s = centre + (id === 'daero-n' ? 1 : -1) * ((x - a) * u + (z - b) * v)
    for (let k = -5; k <= 5; k++) {
      const at = (t: number): Point => {
        const [a, h, b] = road.at(s + t)
        return [a - v * k * 0.948, h + 0.084, b + u * k * 0.948]
      }
      mark.line(at(-1.815), at(1.815), 0.475, 0, white)
    }
  }
}
