import type { Point } from '../model'

/** GIS chainage is planar. The sampled Y comes from the selected path, never a generic height ray. */
export class Path {
  readonly s: Float64Array
  readonly length: number
  constructor(public readonly points: Point[]) {
    if (points.length < 2) throw new Error('경로의 길이가 부족합니다.')
    const s = (this.s = new Float64Array(points.length))
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i]
      s[i] = s[i - 1] + Math.hypot(b[0] - a[0], b[2] - a[2])
    }
    this.length = s.at(-1)!
  }
  at(distance: number): Point {
    const s = this.s,
      p = this.points
    if (distance <= 0) return [...p[0]]
    if (distance >= this.length) return [...p[p.length - 1]]
    let start = 0,
      end = p.length - 1
    while (start + 1 < end) {
      const mid = (start + end) >>> 1
      if (s[mid] <= distance) start = mid
      else end = mid
    }
    const k = (distance - s[start]) / (s[end] - s[start])
    const a = p[start],
      b = p[end]
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]
  }
  tangent(s: number, filter = 0.6): Point {
    const a = this.at(s - filter),
      b = this.at(s + filter)
    const length = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1
    return [(b[0] - a[0]) / length, (b[1] - a[1]) / length, (b[2] - a[2]) / length]
  }
  project(x: number, z: number) {
    let closest = Infinity,
      at = 0
    for (let j = 1; j < this.points.length; j++) {
      const a = this.points[j - 1],
        b = this.points[j],
        dx = b[0] - a[0],
        dz = b[2] - a[2]
      const f = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz || 1)))
      const d = (a[0] + dx * f - x) ** 2 + (a[2] + dz * f - z) ** 2
      if (d < closest) {
        closest = d
        at = this.s[j - 1] + (this.s[j] - this.s[j - 1]) * f
      }
    }
    return at
  }
}
export interface Follow {
  runId: string
  pathId: string
  surfaceId: string
  sM: number
  speedMps: number
  position: Point
  tangent: Point
  ahead: (d: number) => Point
}
export const STEP = 0.05
export class Simulation {
  remainder = 0
  elapsed = 0
  rate = 1
  paused = false
  constructor(public update: (dt: number) => void) {}
  get alpha() {
    return this.remainder / STEP
  }
  tick(dt: number) {
    if (this.paused) return
    this.remainder = Math.min(0.25, this.remainder + Math.max(0, dt) * this.rate)
    while (this.remainder >= STEP - 1e-10) {
      this.remainder = Math.max(0, this.remainder - STEP)
      this.elapsed += STEP
      this.update(STEP)
    }
  }
}
