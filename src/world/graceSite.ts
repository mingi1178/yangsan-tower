import type { Building, Point, XZ } from '../model'
import survey from '../../data/overrides/yard-grace.json'
import { local } from './batch'

// The two upper glass floors overhang the small round ground-floor lobby.
// The splayed southern tees and their net share the same two end posts.
export function rangePlan(b: Building) {
  const [x, z, deg] = survey.axis
  const angle = (deg * Math.PI) / 180
  const ground = b.h - 20.6 + 0.128
  const at = (u: number, y: number, v: number): Point => local(x, ground + y, z, angle, u, v)
  const arc = (i: number, r: number): XZ => [
    -3.3 + r * Math.cos((Math.PI * i) / 15),
    -21.23 + r * Math.sin((Math.PI * i) / 15),
  ]
  const walls: XZ[] = [
    [-1.45, -23.89],
    [3.1, -23.89],
    [3.1, 18.72],
    [-7.3, 18.72],
    [-7.3, -11.43],
    [-3.83, -13.44],
    [-1.45, -13.44],
  ]
  const net = survey.net
  const edge = net[net.length - 1]
  const tee: XZ[] = [
    [3.1, -24.04],
    [net[0][0], net[0][1]],
    [13.35, 15.97],
    [edge[0], edge[1]],
    [12.69, 41.67],
    [2.8, 18.72],
  ]
  return { at, angle, ground, arc, walls, tee, net }
}

export function rangeVolumes(b: Building) {
  const { at, walls, tee, arc, ground } = rangePlan(b)
  const ring = (r: number) => Array.from({ length: 30 }, (_, i) => arc(i, r))
  const body = (path: XZ[], low: number, high: number): Building => ({
    ...b,
    base: low ? ground + low : b.base,
    h: ground + high,
    rings: [
      path.map(([u, v]): XZ => {
        const [x, , z] = at(u, 0, v)
        return [x, z]
      }),
    ],
  })
  return [
    body(ring(6.4), 8.72, 20.47),
    body(ring(4.95), 0, 8.72),
    body(walls, 0, 20.47),
    body(tee, 0, 19.34),
  ]
}
