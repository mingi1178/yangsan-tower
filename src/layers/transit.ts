import { Path } from '../sim/path'
import type { Network, Street, Route, City, Point } from '../model'
import { BOARD, LABEL } from './style'
import { clipLine } from './geometry'

export interface BusLane {
  id: string
  lines: string[]
  points: Point[]
}
/** Each lane that a modelled service drives, once, with the lines that use it. */
export function busLanes(net: Network): BusLane[] {
  const byPath = new Map<string, Set<string>>()
  for (const s of net.buses ?? [])
    for (const id of s.path) (byPath.get(id) ?? byPath.set(id, new Set()).get(id)!).add(s.line)
  const routes = new Map(net.paths.map((r) => [r.id, r]))
  const out: BusLane[] = []
  for (const [id, lines] of byPath) {
    const r = routes.get(id)
    if (r) out.push({ id, lines: [...lines].sort(), points: r.points })
  }
  return out
}
export interface Stop {
  id: number
  name: string
  lines: string[]
  x: number
  y: number
  z: number
}
/** Platform positions, placed like the shelters: along the axis, then sideways by the platform offset. */
export function busStops(roads: Street[]): Stop[] {
  const out: Stop[] = []
  for (const r of roads) {
    if (!r.platforms?.length) continue
    const path = new Path(r.points)
    for (const p of r.platforms) {
      const q = path.at(p.sM),
        a = path.tangent(p.sM, 1.25),
        t = p.side * p.offset
      out.push({
        id: p.id,
        name: p.name,
        lines: p.lines,
        x: q[0] - a[2] * t,
        y: q[1],
        z: q[2] + a[0] * t,
      })
    }
  }
  return out.filter((s) => Math.abs(s.x) <= BOARD && Math.abs(s.z) <= BOARD).sort((a, b) => a.id - b.id)
}
export interface StopName {
  name: string
  x: number
  y: number
  z: number
  lines: string[]
}
/** One name per group of same-named stops within LABEL.merge metres. */
export function stopNames(stops: Stop[]): StopName[] {
  const out: (StopName & { n: number })[] = []
  for (const s of stops) {
    const g = out.find((o) => o.name === s.name && Math.hypot(o.x - s.x, o.z - s.z) < LABEL.merge)
    if (g) {
      g.x = (g.x * g.n + s.x) / (g.n + 1)
      g.y = (g.y * g.n + s.y) / (g.n + 1)
      g.z = (g.z * g.n + s.z) / (g.n + 1)
      g.n++
      g.lines = [...new Set([...g.lines, ...s.lines])]
    } else out.push({ name: s.name, x: s.x, y: s.y, z: s.z, lines: [...s.lines], n: 1 })
  }
  return out
}
export interface Rail {
  line2: Point[][]
  yangsan: Point[][]
  stations: { name: string; x: number; y: number; z: number; color: 'line2' | 'yangsan' }[]
}
/** Line 2 on track A and the stretch of Yangsan Line inside the board; only stations inside the board. */
export function rail(net: Network, city: City): Rail {
  const a = net.paths.find((r: Route) => r.id === 'track-A')
  const stations: Rail['stations'] = []
  if (a) {
    const path = new Path(a.points)
    for (const s of a.stops as unknown as { id: string; sM: number }[]) {
      const [x, y, z] = path.at(s.sM)
      if (Math.abs(x) <= BOARD && Math.abs(z) <= BOARD)
        stations.push({ name: s.id === 'namyangsan' ? '남양산역' : s.id, x, y, z, color: 'line2' })
    }
  }
  const yl = city.yangsanLine
  return {
    line2: a ? clipLine(a.points) : [],
    yangsan: clipLine(yl.points.slice(yl.inside[0], yl.inside[1] + 1)),
    stations,
  }
}
