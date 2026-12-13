import site from '../../data/overrides/14-terminal.json'
import type { Building, XZ } from '../model'
import { local } from './batch'

// Use the plans' start vertices for storefront selection. Polygon clipping
// can rotate the same exterior loop to a different first point.
export function frontagePlan(b: Building) {
  const plot = site[b.id as keyof typeof site]
  const [x, z] = plot.pad,
    angle = b.finish!.axis
  const at = (u: number, y: number, v: number) => local(x, y, z, angle, u, v)
  function project(plan: number[][]): XZ[] {
    return plan.map(([u, v]) => {
      const [x, , z] = at(u, 0, v)
      return [x, z]
    })
  }
  return { at, angle, project, hall: { ...b, rings: [project(plot.plan)] } }
}

// A low return along Yangsanyeok 1-gil is visible in front of the much
// taller clinic/store. Only the southwest core reaches the registered peak.
export function retailVolumes(b: Building): Building[] {
  const { project, hall } = frontagePlan(b)
  const y = b.h - 30.64
  const podium = { ...hall, h: y + 10.57, levels: 2 }
  const upper = {
    ...b,
    base: podium.h - 0.05,
    h: b.h - 4.53,
    levels: 3,
    rings: [
      project([
        [-15.43, -2.18],
        [-2.2, -2.18],
        [-2.2, 4.52],
        [20.94, 4.52],
        [20.94, 12.63],
        [-9.96, 12.64],
        [-15.345, 7.46],
      ]),
    ],
  }
  const plant = {
    ...b,
    base: upper.h - 0.11,
    levels: 1,
    rings: [
      project([
        [-15.35, -2.04],
        [-2.38, -2.04],
        [-2.38, 12.55],
        [-9.91, 12.55],
        [-15.264, 7.4],
      ]),
    ],
  }
  return [podium, upper, plant]
}

export function fuelRoof(b: Building) {
  return { ...b, base: b.h - 0.88 }
}
