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
// north face on the right. The west return and an opaque dark rectangle
// on the south were then checked against a 2024 view from across the river.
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
const campus = new Set([
  '659270439',
  '659270442',
  '659270443',
  '659270497',
  '659270498',
  ...tanks.map((t) => t.id),
  coolers,
  'heating-extension',
  'heating-north',
  'heating-bank',
])
export const campusBlock = (b: Building) => campus.has(b.id)
export const hasCustomShell = (b: Building) =>
  ((b.group === 7 || b.group === 8 || b.group === 9) && !!b.finish) ||
  b.finish?.style === 'gazebo' ||
  b.finish?.style === 'fountain-office' ||
  b.id === '471840293' ||
  b.id === 'toll-office' ||
  b.use === 'pumping_station' ||
  b.use === 'plant' ||
  b.use === 'sports_centre' ||
  campusBlock(b)
