import section from '../../data/overrides/geology.json'
import type { Height } from '../model'
import { lerp } from './batch'

/** Half the width of the square. */
export const HALF = 1000

type Bottom = number | null
type Row = [place: number, fill: Bottom, sand: Bottom, soft: Bottom, gravel: Bottom, evidence: string]
export type Side = keyof typeof section.faces
export const sides = Object.keys(section.faces) as Side[]

/** A point `out` metres off a cut face. Places run along x or z. */
export const spot: Record<Side, (place: number, out?: number) => [x: number, z: number]> = {
  north: (x, out = 0) => [x, -HALF - out],
  east: (z, out = 0) => [HALF + out, z],
  south: (x, out = 0) => [x, HALF + out],
  west: (z, out = 0) => [-HALF - out, z],
}

/** Slopes of a curve that never overshoots its knots (Fritsch and Carlson). */
function slopes(x: number[], y: number[]) {
  const last = x.length - 2
  const rise = (i: number) => (y[i + 1] - y[i]) / (x[i + 1] - x[i])
  return x.map((_, i) => {
    if (i === 0 || i > last) return rise(i ? last : 0)
    const before = rise(i - 1),
      after = rise(i)
    if (before * after <= 0) return 0
    const a = 2 * x[i + 1] - x[i] - x[i - 1],
      b = x[i + 1] + x[i] - 2 * x[i - 1]
    return (a + b) / (a / before + b / after)
  })
}

/** Model heights at a place on a cut face from the top down: the ground, then
 * the bottoms of fill, upper sand, soft layer and lower gravel. Rock follows. */
export function strata(side: Side, height: Height) {
  const rows = section.faces[side] as unknown as Row[],
    x = rows.map((row) => row[0])
  const ground = (place: number) => height(...spot[side](place))
  // A missing unit ends where the one above it ends.
  let above = x.map(ground)
  const curves = ([1, 2, 3, 4] as const).map((column) => {
    const missing = rows.map((row) => row[column] === null)
    const y = rows.map((row, i) => Math.min(above[i], (row[column] ?? Infinity) - section.origin))
    above = y
    return { missing, y, slope: slopes(x, y) }
  })
  return (place: number) => {
    const out = [ground(place)]
    let i = 0
    while (i < x.length - 2 && place > x[i + 1]) i++
    const w = x[i + 1] - x[i],
      t = (place - x[i]) / w
    for (const { missing, y, slope } of curves) {
      const top = out[out.length - 1],
        bend = w * t * (1 - t) * ((1 - t) * slope[i] - t * slope[i + 1])
      const bottom = lerp(y[i], y[i + 1], t * t * (3 - 2 * t)) + bend
      out.push(missing[i] && missing[i + 1] ? top : Math.min(top, bottom))
    }
    return out
  }
}
