import type { Lot, Point } from '../model'

// The roof and its orientation are mapped. The islands across its width
// are inferred from the view through the southeast window, in metres.
export const islands = [-22.44, -16.05, -9.66, -3.27, 1.87, 7.01, 12.15, 17.29, 22.43] as const
export const split = 3
export const start = -110,
  end = 94
export function fan(u: number) {
  const k = Math.min(
    1,
    Math.max(0, ((u < 0 ? -start : end) - Math.abs(u)) / ((u < 0 ? -start : end) - 25)),
  )
  return k * k * (3 - 2 * k)
}
export const mid = (index: number) => (islands[index] + islands[index + 1]) * 0.5
export function channel(inbound: boolean, serial: number, kind: number) {
  // Buses and trucks use the wide outside lanes. One committed choice
  // per run also applies to the chase camera's heading and look-ahead.
  if (kind > 1) return inbound ? 0 : 7
  return inbound ? serial % 3 : split + (serial % 5)
}
export class Plaza {
  readonly angle: number
  readonly c: number
  readonly s: number
  readonly x: number
  readonly z: number
  constructor(roof: Lot) {
    this.angle = roof.angle - Math.PI * 0.5
    this.c = Math.cos(this.angle)
    this.s = Math.sin(this.angle)
    this.x = roof.xz[0]
    this.z = roof.xz[1]
  }
  along(p: Point) {
    return this.c * (p[0] - this.x) + this.s * (p[2] - this.z)
  }
  across(p: Point) {
    return this.c * (p[2] - this.z) - this.s * (p[0] - this.x)
  }
  position(u: number, y: number, v: number): Point {
    return [this.x + this.c * u - this.s * v, y, this.z + this.s * u + this.c * v]
  }
  place(p: Point, i: number) {
    const u = this.along(p)
    if (u <= start || u >= end) return p
    const shift = fan(u) * (mid(i) - this.across(p))
    p[0] -= this.s * shift
    p[2] += this.c * shift
    return p
  }
}
