import type { Network, Route } from '../model'
import { Path } from './path'
import { TAU, clamp, random } from '../world/batch'

/** Each direction keeps to the right of the path, +X crossed with +Z
 * in plan. Half circles connect the two lines entirely within the strip. */
export class Promenade {
  length: number
  radius: number
  speed: number
  path: Path
  run: number
  inset = 2.27
  id: string
  name: string
  cycling: boolean
  private cruise: number
  private corner: number
  private accelTime: number
  private braking: number
  constructor(route: Route, r: number) {
    this.path = new Path(route.points)
    this.id = route.id
    this.name = route.name
    this.cycling = route.mode === 'cycle'
    const width = route.width ?? 3
    this.radius = this.cycling ? width * 0.292 : Math.min(0.714, width * 0.182)
    this.run = this.path.length - 2 * this.inset
    this.length = this.run * 2 + TAU * this.radius
    this.cruise = this.cycling ? route.speedMps : 1.074 + r * 0.395
    this.corner = this.cycling ? 1.06 : this.cruise
    this.accelTime = (this.cruise - this.corner) / 1.12
    this.braking = (this.cruise + this.corner) * 0.5 * this.accelTime
    const straight = (this.run - 2 * this.braking) / this.cruise + 2 * this.accelTime
    this.speed = this.cycling
      ? this.length / (2 * straight + (TAU * this.radius) / this.corner)
      : this.cruise
  }

  sample(s: number) {
    const { radius, run, path, speed, corner, cruise, accelTime, braking } = this
    const a = ((s % this.length) / this.length) * 2
    const dir = a < 1 ? 1 : -1
    const nominal = (a % 1) * 0.5 * this.length
    // Animation time is shared with trains and cars. Convert elapsed time
    // to true distance with smooth braking into a cycling turnaround.
    let d = nominal,
      pace = speed
    if (this.cycling) {
      const t = nominal / speed
      const straightEnd = accelTime + (run - 2 * braking) / cruise
      if (t < accelTime) {
        pace = corner + ((cruise - corner) * t) / accelTime
        d = (corner + pace) * 0.5 * t
      } else if (t < straightEnd) {
        pace = cruise
        d = braking + (t - accelTime) * pace
      } else if (t < straightEnd + accelTime) {
        const left = straightEnd + accelTime - t
        pace = corner + ((cruise - corner) * left) / accelTime
        d = run - (corner + pace) * 0.5 * left
      } else {
        pace = corner
        d = run + (t - straightEnd - accelTime) * corner
      }
    }
    const turn = Math.max(0, d - run) / radius,
      u = Math.min(d, run)
    const along = this.inset + (dir === 1 ? u : run - u) + Math.sin(turn) * radius * dir
    const offset = dir * radius * Math.cos(turn)
    const p = path.at(along),
      t = path.tangent(along, this.cycling ? 2.55 : 1.65)
    const before = path.tangent(along - 1.03, 0.9),
      after = path.tangent(along + 1.03, 0.9)
    const radiusScale = 0.66 + 0.34 * (before[0] * after[0] + before[2] * after[2])
    const f = Math.cos(turn) * dir,
      r = -Math.sin(turn) * dir
    const curvature = this.cycling
      ? turn > 0
        ? -1 / radius
        : (dir * (before[0] * after[2] - after[0] * before[2])) / 2.06
      : 0
    return {
      x: p[0] - t[2] * offset * radiusScale,
      y: p[1] + (this.id === 'walk-1381404489' ? 0.063 : this.id === 'walk-892174895' ? 0.036 : 0.009),
      z: p[2] + t[0] * offset * radiusScale,
      dx: t[0] * f - t[2] * r,
      dz: t[2] * f + t[0] * r,
      travel: s - nominal + d,
      pitch: this.cycling ? Math.atan(f * t[1]) : 0,
      lean: clamp((curvature * pace * pace) / 9.81, -0.18, 0.18),
      steer: clamp(Math.atan(1.025 * curvature), -0.73, 0.73),
      pace,
    }
  }
}
export function people(network: Network) {
  const rnd = random(163)
  return network.paths
    .filter(
      (p) =>
        (p.mode === 'walk' || p.mode === 'cycle') &&
        (p.id === 'walk-resident' || p.id === 'walk-yangju' || p.sM.at(-1)! > 42),
    )
    .flatMap((p) => {
      const way = new Promenade(p, rnd())
      const spacing = way.cycling ? 111 : way.id === 'walk-1381404489' ? 21 : 47
      const count = Math.max(2, Math.round(way.path.length / spacing))
      return Array.from({ length: count }, (_, j) => {
        const start = (way.length * (j + 0.18 + 0.59 * rnd())) / count
        const scale = way.cycling ? 0.959 + 0.062 * rnd() : 0.899 + 0.17 * rnd()
        const color = Math.floor(9 * rnd())
        const coat = Math.floor(5 * rnd())
        const phase = rnd()
        return {
          id: `${way.cycling ? 'bike' : 'person'}-${way.id}-${j}`,
          way,
          start,
          scale,
          color,
          coat,
          phase,
        }
      })
    })
}
