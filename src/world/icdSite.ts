import { planFor } from './roofProfile'
import type { Building, XZ } from '../model'

/** Separate the short blue roof over the loading dock from the taller
 * workshop. The two rectangles share an edge in the NGII outline. */
export function icdVolumes(b: Building) {
  const { at, w, d } = planFor(b)
  const ring = (l: number, r: number, lo: number, hi: number) =>
    [
      [l, lo],
      [r, lo],
      [r, hi],
      [l, hi],
    ].map(([u, v]): XZ => {
      const [x, , z] = at(u, 0, v)
      return [x, z]
    })
  return [
    { ...b, rings: [ring(0, w, 0, d - 6.51)] },
    {
      ...b,
      rings: [ring(0.56, w - 0.77, d - 6.51, d)],
      h: b.h - 4.48,
      levels: 1,
      finish: { ...b.finish!, rise: 0.34 },
    },
  ]
}
