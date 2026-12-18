import { Path } from '../sim/path'
import type { City, Height, Point } from '../model'
import { lerp, type Batch } from './batch'
import type { Obstacles } from './collision'
import { unitColors } from './geology'
import { strata } from './strata'
import { roadFrame, surveyed, type RoadFrame } from './surveyedRoad'

const tile = 0xf1e9d6,
  coping = 0xbdbab0,
  stone = 0xc9c4b8,
  asphalt = 0x747877,
  steel = 0xaab2b1,
  amber = 0xe8b432,
  black = 0x1d1f1f,
  pipeYellow = 0xe8b432

/** The cut between the portal face and the east edge of the model: where its walls stand (inner faces, from the face
 * to the edge), how thick they are, the at-grade road beside each, and the heights of the yellow pipes on each wall. */
export interface Trench {
  north: number[][]
  south: number[][]
  thickness: number
  rims: { north: number[]; south: number[] }
  pipes: { north: number[]; south: number[] }
}
export interface Border {
  x: number
  seal: number[]
  levels: number[]
}

type Beside = { g: { path: Path }; f: RoadFrame; kerb: number }
const frame = (city: City, id: number, height: Height) => {
  const r = city.roads.find((q) => q.id === id)
  if (!r) throw new Error(`portalTrench: way ${id} is not in the scene`)
  return {
    r,
    path: new Path(r.points),
    f: surveyed(r) ? roadFrame(r, r.raised ? undefined : height) : undefined,
  }
}

/** A plan polyline cut at about `step` metres. */
function resample(line: number[][], step: number) {
  const out: number[][] = [line[0]]
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1],
      b = line[i]
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / step))
    for (let k = 1; k <= n; k++) out.push([lerp(a[0], b[0], k / n), lerp(a[1], b[1], k / n)])
  }
  return out
}

/** The back of a wall: the line `t` metres to the outer side (away from `towards`), carried on to the plane x = `edge`. */
function backOf(line: number[][], t: number, towards: number, edge: number) {
  const back = line.map((p, i) => {
    const a = line[Math.max(0, i - 1)],
      b = line[Math.min(line.length - 1, i + 1)]
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    let nx = (b[1] - a[1]) / len,
      nz = -(b[0] - a[0]) / len
    // the outer side lies away from the other wall
    if (nz > 0 === towards > p[1]) [nx, nz] = [-nx, -nz]
    return [p[0] + nx * t, p[1] + nz * t]
  })
  const [a, b] = [back[back.length - 2], back[back.length - 1]]
  if (b[0] < edge - 1e-6) {
    const k = (edge - b[0]) / (b[0] - a[0])
    back.push([edge, b[1] + (b[1] - a[1]) * k])
  }
  return back
}

/** The walls, rim decks, parapets, pipes, divider and edge caps of the cut between a portal face and the model edge.
 * `spec` is the data of the portal (face, ways, trench, border). */
export function portalTrench(
  city: City,
  height: Height,
  poles: Batch,
  ground: Batch,
  obs: Obstacles,
  spec: {
    face: { north: number[]; south: number[] }
    ways: { south: number; north: number }
    trench: Trench
    border: Border
  },
  parapet: number,
) {
  const { trench: T0, border } = spec
  const edge = border.x
  const north = frame(city, spec.ways.north, height),
    south = frame(city, spec.ways.south, height)
  if (!north.f) throw new Error(`portalTrench: way ${spec.ways.north} has no surveyed kerbs`)
  const walls = { north: north, south: south } as const

  // the foot of a wall stands on the road beside it: c146's kerb (surveyed) or the strip of the other way
  const footY = (side: 'north' | 'south', x: number, z: number) => {
    const w = walls[side]
    const s = w.path.project(x, z)
    if (w.f) return w.f.at(s, w.f.half(s) + T0.thickness * 0.7, 0)[1] - 0.1
    return w.path.at(s)[1] - 0.1
  }
  // the at-grade road beside each wall: the level of its left kerb is the level of the rim
  const beside = (side: 'north' | 'south') => {
    const [id, kerb] = T0.rims[side]
    const g = frame(city, id, height)
    if (!g.f) throw new Error(`portalTrench: way ${id} has no surveyed kerbs`)
    const f: RoadFrame = g.f
    /** Its kerb at the station of a plan point. */
    const at = (x: number, z: number): Point => {
      const s = Math.min(Math.max(g.path.project(x, z), 0), f.end)
      return f.at(s, kerb * f.half(s), 0)
    }
    return { g, f, at, kerb }
  }
  const rim = { north: beside('north'), south: beside('south') }

  for (const side of ['north', 'south'] as const) {
    const other = side === 'north' ? 'south' : 'north'
    const inner = resample(T0[side], 2)
    const back = backOf(inner, T0.thickness, T0[other][T0[other].length - 1][1], edge)
    const n = inner.length
    // levels: the foot on the road, the top on the rim
    const foot = inner.map(([x, z]) => footY(side, x, z))
    const kerbs = inner.map(([x, z]) => rim[side].at(x, z))
    const top = kerbs.map((k) => k[1])
    const P = (i: number, y: number): Point => [inner[i][0], y, inner[i][1]]
    const B = (i: number, y: number): Point => [
      back[Math.min(i, back.length - 1)][0],
      y,
      back[Math.min(i, back.length - 1)][1],
    ]
    // wall face, coping
    for (let i = 1; i < n; i++) {
      poles.quad(P(i - 1, foot[i - 1]), P(i - 1, top[i - 1]), P(i, top[i]), P(i, foot[i]), tile, 0.66)
      poles.quad(P(i - 1, top[i - 1]), B(i - 1, top[i - 1]), B(i, top[i]), P(i, top[i]), coping)
    }
    // the rim deck: from the back of the wall to the kerb of the road beside the cut, level with that kerb. The north
    // one is the third lane of c113 (asphalt); the south one is concrete.
    const kerbLine = rimKerb(rim[side], inner, edge)
    const nb = back.length
    const lenB = [0],
      lenK = [0]
    for (let i = 1; i < nb; i++)
      lenB.push(lenB[i - 1] + Math.hypot(back[i][0] - back[i - 1][0], back[i][1] - back[i - 1][1]))
    for (let i = 1; i < kerbLine.length; i++)
      lenK.push(
        lenK[i - 1] +
          Math.hypot(kerbLine[i][0] - kerbLine[i - 1][0], kerbLine[i][2] - kerbLine[i - 1][2]),
      )
    const kerbAt = (u: number): Point => {
      const d = u * lenK[lenK.length - 1]
      let k = 1
      while (k < lenK.length - 1 && lenK[k] < d) k++
      const f = (d - lenK[k - 1]) / (lenK[k] - lenK[k - 1] || 1)
      const a = kerbLine[k - 1],
        b = kerbLine[k]
      return [lerp(a[0], b[0], f), lerp(a[1], b[1], f), lerp(a[2], b[2], f)]
    }
    const deck = side === 'north' ? asphalt : coping
    for (let i = 1; i < nb; i++) {
      const [u0, u1] = [lenB[i - 1] / lenB[nb - 1], lenB[i] / lenB[nb - 1]]
      const [k0, k1] = [kerbAt(u0), kerbAt(u1)]
      const y0 = k0[1],
        y1 = k1[1]
      // the rim floor goes to a batch that casts no shadow (the poles do, and the floor would stripe itself)
      ground.quad([back[i - 1][0], y0, back[i - 1][1]], k0, k1, [back[i][0], y1, back[i][1]], deck)
    }
    // the end of the wall at the edge, in concrete
    const e: Point = [edge + 0.03, 0, 0]
    poles.quad(
      [e[0], foot[n - 1], inner[n - 1][1]],
      [e[0], top[n - 1], inner[n - 1][1]],
      [e[0], top[n - 1], back[nb - 1][1]],
      [e[0], foot[n - 1], back[nb - 1][1]],
      coping,
      0.8,
    )
    cap(
      poles,
      height,
      back[nb - 1][1],
      kerbLine[kerbLine.length - 1][2],
      edge,
      top[n - 1],
      kerbLine[kerbLine.length - 1][1],
    )

    // the parapet on the wall top, with a pipe rail and posts, as the west portal's header carries
    /** A point on the wall top `t` metres behind the inner face (negative: in front of it). */
    const lift = (i: number, y: number, t = 0.2): Point => {
      const ox = back[Math.min(i, nb - 1)][0] - inner[i][0],
        oz = back[Math.min(i, nb - 1)][1] - inner[i][1]
      const l = Math.hypot(ox, oz)
      return [inner[i][0] + (ox / l) * t, y, inner[i][1] + (oz / l) * t]
    }
    for (let i = 1; i < n; i++) {
      const a = lift(i - 1, top[i - 1]),
        b = lift(i, top[i])
      const angle = Math.atan2(b[2] - a[2], b[0] - a[0])
      const len = Math.hypot(b[0] - a[0], b[2] - a[2])
      poles.box(
        (a[0] + b[0]) / 2,
        (a[1] + b[1]) / 2 + parapet / 2,
        (a[2] + b[2]) / 2,
        len + 0.02,
        parapet,
        0.25,
        stone,
        angle,
      )
      const r0: Point = [a[0], a[1] + parapet + 0.2, a[2]],
        r1: Point = [b[0], b[1] + parapet + 0.2, b[2]]
      poles.beam(r0, r1, 0.09, steel, 0.09)
      poles.beam([a[0], a[1] + parapet - 0.02, a[2]], r0, 0.06, steel)
      obs.add('barrier', [a[0], a[1], a[2]], [b[0], b[1], b[2]], 0.5, 0, parapet)
    }
    // yellow pipes on the wall, 8 cm in front of the tile
    for (const row of T0.pipes[side]) {
      for (let i = 1; i < n; i++) {
        if (top[i - 1] - foot[i - 1] < row + 0.3 || top[i] - foot[i] < row + 0.3) continue
        const pipe = (k: number): Point => {
          const l = lift(k, 0, -0.08)
          return [l[0], foot[k] + row, l[2]]
        }
        poles.beam(pipe(i - 1), pipe(i), 0.09, pipeYellow, 0.09)
      }
    }
    // the black and yellow kerb at the foot: the south wall stands on a plain strip; the north one on c146
    for (let i = 1; i < n; i++) {
      const a = lift(i - 1, foot[i - 1], -0.3),
        b = lift(i, foot[i], -0.3)
      const len = Math.hypot(b[0] - a[0], b[2] - a[2])
      const m = Math.max(1, Math.round(len / 0.57))
      const angle = Math.atan2(b[2] - a[2], b[0] - a[0])
      for (let k = 0; k < m; k++) {
        const f = (k + 0.5) / m
        poles.box(
          lerp(a[0], b[0], f),
          lerp(a[1], b[1], f) + 0.325,
          lerp(a[2], b[2], f),
          len / m + 0.005,
          0.45,
          0.5,
          k % 2 ? black : amber,
          angle,
          0.8,
          false,
        )
      }
    }
  }
  divider(poles, obs, north)
}

/** The kerb of the road beside a cut (its left one), from the face to the edge, carried on to the plane x = edge. */
function rimKerb(beside: Beside, inner: number[][], edge: number) {
  const { f, g, kerb } = beside
  // stations from the kerb next to the first wall point to the end of the road nearest the edge
  const first = g.path.project(inner[0][0], inner[0][1])
  const last = [0, f.end].reduce((a, b) =>
    Math.abs(g.path.at(a)[0] - edge) < Math.abs(g.path.at(b)[0] - edge) ? a : b,
  )
  const pts = f
    .cuts(Math.min(first, last), Math.max(first, last))
    .map((s) => f.at(s, kerb * f.half(s), 0))
  if (first > last) pts.reverse()
  // stop at the edge: a square road end may reach past it, or stop short of it
  const out: Point[] = []
  for (const p of pts) {
    const q = out[out.length - 1]
    if (p[0] > edge && q) {
      const k = (edge - q[0]) / (p[0] - q[0])
      out.push([edge, lerp(q[1], p[1], k), lerp(q[2], p[2], k)])
      return out
    }
    out.push(p)
  }
  const [a, b] = [out[out.length - 2], out[out.length - 1]]
  if (b[0] < edge - 1e-6) {
    const k = (edge - b[0]) / (b[0] - a[0])
    out.push([edge, b[1] + (b[1] - a[1]) * k, b[2] + (b[2] - a[2]) * k])
  }
  return out
}

/** The section the model edge shows beside a cut: ground colour from the section's top face up to the rim. */
function cap(
  poles: Batch,
  height: Height,
  z0: number,
  z1: number,
  edge: number,
  y0: number,
  y1: number,
) {
  const layers = strata('east', height)
  const [a, b] = z0 < z1 ? [z0, z1] : [z1, z0]
  const zs = [a]
  for (let z = Math.ceil((a + 1e-6) / 2.5) * 2.5; z < b - 1e-6; z += 2.5) zs.push(z)
  zs.push(b)
  const x = edge + 0.02
  const rimAt = (z: number) => lerp(y0, y1, (z - z0) / (z1 - z0))
  for (let i = 1; i < zs.length; i++) {
    const [p, q] = [zs[i - 1], zs[i]]
    const lowP = height(edge, p) - 0.05,
      lowQ = height(edge, q) - 0.05
    const topP = rimAt(p),
      topQ = rimAt(q)
    // the fill ends where the section says it does, the sand below
    const fillP = Math.min(Math.max(layers(p)[1], lowP), topP),
      fillQ = Math.min(Math.max(layers(q)[1], lowQ), topQ)
    poles.quad([x, lowP, p], [x, fillP, p], [x, fillQ, q], [x, lowQ, q], unitColors[1])
    poles.quad([x, fillP, p], [x, topP, p], [x, topQ, q], [x, fillQ, q], unitColors[0])
  }
}

/** The divider between the two carriageways where c146's own kerb is open (the strip of the other way overlaps it): a
 * striped kerb with a W-beam guardrail on posts. */
function divider(poles: Batch, obs: Obstacles, way: { f?: RoadFrame }) {
  const f = way.f
  if (!f) return
  const stations = f.stations
  for (let i = 0; i + 1 < stations.length; i++) {
    const [s0, s1] = [stations[i], stations[i + 1]]
    if (f.closed((s0 + s1) / 2, -1)) continue
    const at = (s: number, h: number): Point => f.at(s, -f.half(s), h)
    const m = Math.max(1, Math.round((s1 - s0) / 0.57))
    for (let k = 0; k < m; k++) {
      const a = at(s0 + ((s1 - s0) * k) / m, 0),
        b = at(s0 + ((s1 - s0) * (k + 1)) / m, 0)
      const angle = Math.atan2(b[2] - a[2], b[0] - a[0])
      poles.box(
        (a[0] + b[0]) / 2,
        (a[1] + b[1]) / 2 + 0.225,
        (a[2] + b[2]) / 2,
        Math.hypot(b[0] - a[0], b[2] - a[2]) + 0.005,
        0.45,
        0.6,
        k % 2 ? black : amber,
        angle,
        0.8,
        false,
      )
    }
    // the W-beam on top, posts every 2 m
    const p = at(s0, 0.45),
      q = at(s1, 0.45)
    poles.beam([p[0], p[1] + 0.35, p[2]], [q[0], q[1] + 0.35, q[2]], 0.08, 0xb8c0c2, 0.3)
    const posts = Math.max(1, Math.round((s1 - s0) / 2))
    for (let k = 0; k <= posts; k++) {
      const c = at(s0 + ((s1 - s0) * k) / posts, 0.45)
      poles.beam(c, [c[0], c[1] + 0.45, c[2]], 0.08, 0x8f9a9c)
    }
    obs.add('barrier', at(s0, 0), at(s1, 0), 0.6, 0, 0.9)
  }
}
