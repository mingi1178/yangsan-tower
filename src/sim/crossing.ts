import type { Point } from '../model'
import type { Gate, Lane } from './traffic'

const clamp = (x: number) => Math.min(1, Math.max(0, x))
const ramp = (t: number) => {
  const x = clamp(t)
  return x * x * (3 - 2 * x)
}

/** A pedestrian interval begins only after the last axle has left both
 * crossings. It can be skipped if a vehicle is held up in the junction. */
export class Crossing {
  private x: number
  private y: number
  private z: number
  readonly dx: number
  readonly dz: number
  private elapsed = 0
  private started = false
  private direction = 1
  private duration: number
  private serial = 0
  constructor(
    readonly gate: Gate,
    private approaches: Gate[],
    lane: Lane,
    readonly offset: number,
    readonly half: number,
    readonly seed: number,
  ) {
    const [x, y, z] = lane.at(gate.sM)
    const [dx, , dz] = lane.tangent(gate.sM, 0.83)
    this.dx = dx
    this.dz = dz
    this.x = x + dx * 4.9 + dz * offset
    this.z = z + dz * 4.9 - dx * offset
    this.y = y
    this.duration = (2 * half + 3.45) / 1.25 + 1.77
  }

  // Local u advances with traffic, v runs left to right across the road.
  at(u: number, v: number, height = 0): Point {
    return [this.x + u * this.dx - v * this.dz, this.y + height, this.z + u * this.dz + v * this.dx]
  }

  tick(dt: number) {
    const clear = this.approaches.every((g) => g.state === 'red' && !g.occupants.size)
    if (!clear) {
      if (this.started) {
        this.direction *= -1
        this.serial++
      }
      this.started = false
      this.elapsed = 0
      return
    }
    if (!this.started && this.gate.left > this.duration + 1) this.started = true
    if (this.started) this.elapsed += dt
  }

  /** The survey paints this zebra, so the world draws no stripes of its own. */
  get surveyed() {
    return this.gate.halfM !== undefined
  }

  get walking() {
    return this.started && this.elapsed < this.duration
  }

  get flashing() {
    return this.walking && this.elapsed > this.duration - 4.5
  }

  pose(index: number, lag: number) {
    const from = this.direction * (index === 1 ? -1 : 1)
    const t = Math.max(0, this.elapsed - lag - 0.73 - (index === 1 ? 0.62 : 0))
    const speed = index === 1 ? 1.318 : 1.38
    const half = this.half + 1.39
    const distance = Math.min(half * 2, speed * t)
    const v = from * (half - distance)
    const u = index === 1 ? -0.731 : 0.746
    const y = 0.062 + ramp((Math.abs(v) - this.half) / 0.9) * 0.081
    const [x, h, z] = this.at(u, v, y)
    const turn = Math.PI * ramp((t - (2 * half) / speed - 0.11) / 0.98)
    const c = Math.cos(turn) * from,
      s = Math.sin(turn) * from
    return {
      x,
      y: h,
      z,
      dx: this.dz * c + this.dx * s,
      dz: -this.dx * c + this.dz * s,
      stride: ramp(Math.min(distance, 2 * half - distance) / 0.35),
      travel: distance + 2 * half * this.serial,
      seed: this.seed + 17 * index,
    }
  }
}

export function stationCrossings(approaches: Gate[], lanes: Map<string, Lane>) {
  return approaches.map((g, i) => {
    // A surveyed approach knows its road: the crossing spans it from kerb to kerb and is centred on
    // the axis, halfM - kerbM beside the driving line. Both station approaches are surveyed now (범어로 carries
    // the stop line at s 705.2). The fallback is re-derived from the survey and unchanged: the sim lane
    // of 범어로 ends 2.08 m from its axis (its drive row, no extra swing) and the road is 12.9 m wide at its end.
    const surveyed = g.halfM !== undefined && g.kerbM !== undefined
    const offset = surveyed ? g.halfM! - g.kerbM! : g.enter === 'megi-n' ? 3.98 : 2.08
    const half = surveyed ? g.halfM! : g.enter === 'megi-n' ? 6.7 : 6.45
    return new Crossing(g, approaches, lanes.get(g.enter)!, offset, half, 264 + i * 11)
  })
}
