import type { Building, Point } from '../model'

// The map fixes the tank footprints and OSM node 13286310360 fixes the round flue.
// The square stack is estimated from two deck views and the site aerial.
export const tanks = [
  { id: '659270440', x: -112.02, z: 100.63 },
  { id: '659270441', x: -133.46, z: 117.43 },
]
export const tankRadius = 12.35
export const flue = { x: -112.59, z: 154.1, top: 80, radius: 4.07 }
export const squareFlue = { x: -152.1, z: 174.6, top: 105, half: 4.96 }
// From the observation deck the +X return is on the left and the
// north face on the right. West is inferred by symmetry. South is unobserved.
export const reveal = { bottom: 27, elbowLow: 36, elbowHigh: 68, top: 78, ratio: 0.47 }
export const glassDepth = squareFlue.half * 2 * reveal.ratio
export function returnOutline(side: -1 | 1, lift = 0): Point[] {
  const { x, z, half } = squareFlue
  const face = x + side * (half + lift),
    north = z - half,
    corner = north + glassDepth
  return [
    [face, reveal.bottom, north],
    [face, reveal.elbowLow, corner],
    [face, reveal.elbowHigh, corner],
    [face, reveal.top, north],
  ]
}
export const link: [Point, Point] = [
  [-32.66, 5.45, 92.63],
  [-70.25, 5.45, 125.7],
]
export const coolers = '1448089985'
export const campusBlock = (b: Building) =>
  b.method === 'photo' && b.use === 'industrial' && b.id !== '659270482'
export const hasCustomShell = (b: Building) =>
  b.id === '471840293' || b.use === 'plant' || b.use === 'sports_centre' || campusBlock(b)
