import type { Network, Point } from '../model'
import { Path } from './path'
import { TAU, random } from '../world/batch'

/** The two directions are connected by half-circles wholly inside the path.
 * All members of a loop travel at the same speed to preserve their gaps. */
export class Promenade {
  length: number
  radius: number
  speed: number
  path: Path
  run: number
  inset = 2.27
  id: string
  constructor(id: string, points: Point[], width: number, r: number) {
    this.path = new Path(points)
    this.id = id
    this.radius = Math.min(0.714, width * 0.182)
    this.run = this.path.length - 2 * this.inset
    this.length = this.run * 2 + TAU * this.radius
    this.speed = 1.074 + r * 0.395
  }
  sample(s: number) {
    const { radius, run, path } = this
    const a = ((s % this.length) / this.length) * 2
    const dir = a < 1 ? 1 : -1
    const d = (a % 1) * 0.5 * this.length
    const turn = Math.max(0, d - run) / radius,
      u = Math.min(d, run)
    const along = this.inset + (dir === 1 ? u : run - u) + Math.sin(turn) * radius * dir
    const offset = dir * radius * Math.cos(turn)
    const p = path.at(along),
      t = path.tangent(along, 1.65)
    // Attenuate the side offset on hairpins where a sharp turn would
    // otherwise kick the pedestrian sideways between successive samples.
    const before = path.tangent(along - 1.03, 0.9),
      after = path.tangent(along + 1.03, 0.9)
    const radiusScale = 0.66 + 0.34 * (before[0] * after[0] + before[2] * after[2])
    const f = Math.cos(turn) * dir,
      r = -Math.sin(turn) * dir
    return {
      x: p[0] - t[2] * offset * radiusScale,
      y: p[1] + (this.id === 'walk-1381404489' ? 0.063 : 0.009),
      z: p[2] + t[0] * offset * radiusScale,
      dx: t[0] * f - t[2] * r,
      dz: t[2] * f + t[0] * r,
    }
  }
}
export function people(network: Network) {
  const rnd = random(163)
  return network.paths
    .filter((p) => p.mode === 'walk' && p.id !== 'walk-lobby' && p.sM.at(-1)! > 42)
    .flatMap((p) => {
      const way = new Promenade(p.id, p.points, p.width ?? 3, rnd())
      const count = Math.max(2, Math.round(way.path.length / (way.id === 'walk-1381404489' ? 21 : 47)))
      return Array.from({ length: count }, (_, j) => {
        const start = (way.length * (j + 0.18 + 0.59 * rnd())) / count
        const scale = 0.899 + 0.17 * rnd()
        const color = Math.floor(9 * rnd())
        const coat = Math.floor(5 * rnd())
        const phase = rnd()
        return { id: `person-${way.id}-${j}`, way, start, scale, color, coat, phase }
      })
    })
}
