import layout from '../../data/overrides/tower.json'
import type { Point, XZ } from '../model'

export const towerSite = layout
const { x, z, angle } = layout
const c = Math.cos(angle),
  s = Math.sin(angle)
export const slotAngle = 0.814
export const shaftWindows = Array.from({ length: 12 }, (_, i) => 44.81 + i * 5.15)

// Local to the shaft. The fixture count is inferred from the five
// lamps visible on the near half of the underside in the night views.
export const soffitLamps: Point[] = Array.from({ length: 10 }, (_, i) => {
  const a = (i * Math.PI) / 5 + angle - Math.PI
  return [8.096 * Math.cos(a), 111.812, 8.096 * Math.sin(a)]
})

export function atTower(u: number, y: number, v: number): Point {
  return [x - s * u - c * v, y, z + c * u - s * v]
}
export function entryFrame(east: number, south: number): XZ {
  return [-s * (east - x) + c * (south - z), -c * (east - x) - s * (south - z)]
}
