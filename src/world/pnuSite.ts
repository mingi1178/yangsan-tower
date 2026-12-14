import type { Building, XZ } from '../model'
import { planFor } from './roofProfile'

/** Clear path from the apron to the equipment room. The R&D hall next
 * door has a closed sliding door and retains the complete lower volume. */
export function fieldSite(b: Building) {
  const plan = planFor(b)
  const { w, d, at } = plan
  const left = 11.47,
    right = 16.26,
    back = 3.66,
    lintel = b.h - 3.907
  const outline: XZ[] = [
    [0, 0],
    [w, 0],
    [w, d],
    [right, d],
    [right, back],
    [left, back],
    [left, d],
    [0, d],
  ]
  const rings = [
    outline.map(([u, v]): XZ => {
      const [x, , z] = at(u, 0, v)
      return [x, z]
    }),
  ]
  const upper = { ...b, base: lintel }
  const lower = { ...b, rings, h: lintel, levels: 1 }
  return { ...plan, left, right, back, lintel, upper, lower }
}
