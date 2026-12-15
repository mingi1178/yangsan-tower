import type { Point, TollGate } from '../model'

// The first three lanes lead to the expressway, the other five to the city.
export const split = 3
// Vehicles leave the mapped line for their own lane between these stations.
export const start = -110,
  end = 108
const spread = 62
export function fan(u: number) {
  const reach = (u < 0 ? -start : end) - spread
  const k = Math.min(1, Math.max(0, (reach + spread - Math.abs(u)) / reach))
  return k * k * (3 - 2 * k)
}

/** Frame of the mapped roof. `u` runs towards Yangsan-daero, `v` towards the
 * apartments, and heights start at the pavement below the roof. */
export class Plaza {
  readonly c: number
  readonly s: number
  readonly x: number
  readonly z: number
  readonly angle: number
  readonly level: number
  readonly islands: number[]
  /** Lanes to the expressway and to the city that are open to traffic. */
  readonly open: [number[], number[]]
  constructor(readonly gate: TollGate) {
    this.angle = gate.angle - Math.PI * 0.5
    this.c = Math.cos(this.angle)
    this.s = Math.sin(this.angle)
    this.x = gate.xz[0]
    this.z = gate.xz[1]
    this.level = gate.level
    this.islands = gate.islands.map(([v]) => v)
    const lanes = gate.lanes.map((_, i) => i).filter((i) => i !== gate.closed)
    this.open = [lanes.filter((i) => i < split), lanes.filter((i) => i >= split)]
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
  above(u: number, h: number, v: number) {
    return this.position(u, this.level + h, v)
  }
  /** Middle of a lane in the gate itself. */
  mid(lane: number) {
    return (this.islands[lane] + this.islands[lane + 1]) * 0.5
  }
  /** Middle of a lane along the whole plaza. */
  lane(lane: number, u: number) {
    const { from, step, lanes } = this.gate
    const line = lanes[lane]
    const f = Math.min(line.length - 1, Math.max(0, (u - from) / step))
    const i = Math.min(Math.floor(f), line.length - 2)
    return line[i] + (line[i + 1] - line[i]) * (f - i)
  }
  /** Buses and trucks use the wide outside lanes. One committed choice per run
   * also applies to the chase camera's heading and look-ahead. */
  channel(inbound: boolean, serial: number, kind: number) {
    const lanes = this.open[inbound ? 0 : 1]
    if (kind > 1) return inbound ? lanes[0] : lanes[lanes.length - 1]
    return lanes[serial % lanes.length]
  }
  place(p: Point, lane: number) {
    const u = this.along(p)
    if (u <= start || u >= end) return p
    const shift = fan(u) * (this.lane(lane, u) - this.across(p))
    p[0] -= this.s * shift
    p[2] += this.c * shift
    return p
  }
}
