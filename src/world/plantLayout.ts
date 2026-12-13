import type { Building, Point } from '../model'

// The map fixes the tank footprints. The auxiliary flue was triangulated
// against them in two views. Heights are relative to the tower forecourt.
export const tanks = [
  { id: '659270440', x: -112.02, z: 100.63 },
  { id: '659270441', x: -133.46, z: 117.43 },
]
export const tankRadius = 12.35
export const flue = { x: -112, z: 154, top: 80, radius: 4.07 }
export const link: [Point, Point] = [
  [-32.66, 5.45, 92.63],
  [-70.25, 5.45, 125.7],
]
export const coolers = '1448089985'
export const campusBlock = (b: Building) => b.method === 'photo' && b.use === 'industrial'
export const hasCustomShell = (b: Building) => b.use === 'plant' || campusBlock(b)
