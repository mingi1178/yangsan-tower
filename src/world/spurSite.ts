import type { Building, XZ } from '../model'
import { planFor } from './roofProfile'

// The red shed opens towards the curved service road. Its long axis is u,
// the open side is v = 0. Cut the two working bays back to the storage wall.
export function worksVolumes(b: Building) {
  const { at, w, d } = planFor(b)
  const block = (u: number, v: number, x: number, z: number): Building => ({
    ...b,
    rings: [
      [
        [u, v],
        [x, v],
        [x, z],
        [u, z],
      ].map(([i, j]): XZ => {
        const [e, , s] = at(i, 0, j)
        return [e, s]
      }),
    ],
  })
  return [
    { ...b, base: b.h - 1.74 },
    block(0, 0, 5.11, d),
    block(w - 0.23, 0, w, d),
    block(5.11, d - 4.22, w - 0.23, d),
  ]
}
