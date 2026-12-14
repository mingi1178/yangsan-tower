import { Path, type Follow } from './path'
import type { City } from '../model'

export const AGT_PITCH = 9.34
export const TRIAL = 'yangsan-test'
/** A short test run on the single guideway, with one train in the section.
 * Both reversals occur beyond the cut. No passenger service or timetable. */
export class TrialRun {
  readonly path: Path
  readonly first: number
  readonly last: number
  speed = 7.45
  readonly north: number
  readonly south: number
  current: number
  previous: number
  direction = 1
  run = 1
  wait = 0
  readonly status = '시운전'

  constructor(site: City['yangsanLine']) {
    this.path = new Path(site.points)
    this.first = this.path.s[site.inside[0]]
    this.last = this.path.s[site.inside[1]]
    this.north = site.station[2]
    this.south = this.path.length - AGT_PITCH - 0.33
    this.current = this.previous = this.first + 54
  }
  get id() {
    return TRIAL + '-' + this.run
  }
  get destination() {
    return this.direction > 0 ? '노포' : '북정'
  }
  sample(t: number) {
    return this.previous + (this.current - this.previous) * t
  }
  canFollow(t: number) {
    const s = this.sample(t)
    return s > this.first + AGT_PITCH && s < this.last - AGT_PITCH && !this.wait
  }
  tick(dt: number) {
    this.previous = this.current
    if (this.wait > 0) {
      this.wait = Math.max(0, this.wait - dt)
      return
    }
    const target = this.direction < 0 ? this.north : this.south
    const remaining = Math.abs(this.current - target)
    this.speed = Math.min(7.45, this.speed + dt * 0.91, Math.sqrt(1.64 * remaining))
    this.current += this.direction * this.speed * dt
    if (remaining <= this.speed * dt + 0.001) {
      this.current = target
      this.speed = 0
      this.direction *= -1
      this.run++
      this.wait = 28
    }
  }
  follow(t: number): Follow {
    const s = this.sample(t),
      path = this.path,
      sign = this.direction
    const v = path.tangent(s, 3.1)
    return {
      runId: this.id,
      pathId: TRIAL,
      surfaceId: TRIAL,
      sM: s,
      speedMps: this.speed,
      position: path.at(s),
      tangent: [sign * v[0], sign * v[1], sign * v[2]],
      ahead: (d) => path.at(s + sign * d),
    }
  }
}
