import type { Building, XZ } from '../model'
import { planFor } from './roofProfile'

// Measured roof coordinates in 14-gok.json. The opening faces east and
// the waiting room returns at the north end. Keep the canopy accessible.
export function servicePlan(b: Building) {
  const plan = planFor(b),
    floor = b.h - 8.3 + 0.161
  const { w, d } = plan
  const elbow = plan.rings[0].find(([u, v]) => u > 1 && u < w - 1 && v > 1 && v < d - 1)!
  return { ...plan, floor, shop: elbow[0], returnZ: elbow[1], lintel: floor + 4.82 }
}

export function serviceVolumes(b: Building) {
  const { w, d, at, shop, returnZ, lintel } = servicePlan(b)
  const section = (u: number, v: number, x: number, z: number): Building => {
    const points = [
      [u, v],
      [x, v],
      [x, z],
      [u, z],
    ]
    return {
      ...b,
      rings: [
        points.map(([a, c]): XZ => {
          const [x, , z] = at(a, 0, c)
          return [x, z]
        }),
      ],
    }
  }
  return [
    { ...b, base: lintel },
    section(0, 0, w, returnZ),
    section(0, returnZ, 0.27, d),
    section(0, d - 0.24, shop, d),
  ]
}
