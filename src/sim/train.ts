import type { Route } from '../model'
import { Path, type Follow } from './path'
export const CAR_SPAN = 17.5
export const COACHES = 6
export const DOORS = [-6.4, -2.12, 2.12, 6.4] as const
export const HALF = (COACHES * CAR_SPAN) / 2
export class TrainRun {
  readonly path: Path
  readonly stop: number
  run = 1
  stops = 0
  speed = 14
  dwell = 0
  departing = false
  current: number
  previous: number
  readonly maxSpeed = 17
  constructor(
    public route: Route,
    start?: number,
  ) {
    this.path = new Path(route.points)
    this.stop = route.stops[0].sM
    this.current = this.previous = start ?? Math.max(0, this.stop - 177)
    if (this.current >= this.stop) this.departing = true
  }
  get id() {
    return this.route.id + '-' + this.run
  }
  get destination() {
    return this.route.id === 'track-A' ? '양산' : '장산'
  }
  // Both vehicles and platform gates obey the same dwell clock. The
  // first and last instants are locked so movement never opens a door.
  get openFraction() {
    if (this.speed > 0 || this.dwell <= 0) return 0
    const elapsed = this.route.stops[0].dwellS - this.dwell
    const t = Math.max(0, Math.min(1, (elapsed - 0.52) / 1.21, (this.dwell - 0.83) / 1.53))
    return t * t * (3 - 2 * t)
  }
  get status() {
    return this.dwell > 0
      ? '정차'
      : this.departing
        ? '운행'
        : this.current > this.stop - 170
          ? '진입'
          : '운행'
  }
  tick(dt: number) {
    this.previous = this.current
    if (this.dwell > 0) {
      this.dwell = Math.max(0, this.dwell - dt)
      if (this.dwell < 1e-8) {
        this.dwell = 0
        this.departing = true
      }
      return
    }
    const approach = this.stop - this.current
    const goal = this.departing
      ? this.maxSpeed
      : Math.min(this.maxSpeed, Math.sqrt(2 * 1.06 * Math.max(0, approach)))
    this.speed = Math.min(goal, this.speed + dt * 0.89)
    this.current += this.speed * dt
    if (!this.departing && this.current >= this.stop - 1e-5) {
      this.current = this.stop
      this.speed = 0
      this.stops++
      this.dwell = this.route.stops[0].dwellS
    }
    if (this.current > this.path.length - 180 + HALF + 3) {
      this.run++
      this.departing = false
      this.previous = this.current = 180 - HALF - 3
      this.speed = 15
    }
  }
  sample(t: number) {
    return this.previous + (this.current - this.previous) * t
  }
  follow(t: number): Follow {
    const path = this.path,
      sM = this.sample(t) - HALF
    return {
      runId: this.id,
      pathId: this.route.id,
      surfaceId: this.route.id,
      sM,
      speedMps: this.speed,
      position: path.at(sM),
      tangent: path.tangent(sM, 4.5),
      ahead: (d) => path.at(sM + d),
    }
  }
  canFollow(t: number) {
    const s = this.sample(t) - HALF
    return s > 236 && s < this.path.length - 194 - HALF * 2
  }
}
