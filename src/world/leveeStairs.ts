import type { Height, Point, Street, XZ } from '../model'
import works from '../../data/overrides/levee-works.json'
import { railing } from './architecturalKit'
import { type Batch, clamp, lerp, local, pick, random } from './batch'
import type { Obstacles } from './collision'
import { length, mix3, sections } from './roadSurface'

export type Site = {
  height: Height
  obstacles: Obstacles
  solid: Batch
  detail: Batch
}
/** One value everywhere, or a level that depends on the place. */
export type Level = number | Height
type Flight = {
  top: number[]
  foot: number[]
  w: number
  look: string
  cheek?: number
  rails?: number[]
  hedge?: number
  /** Length of the hedges, if they end before the flight. */
  hedgeTo?: number
  on?: number[]
  onWidth?: number
  onLook?: string
  /** Length at which a car park, a street or a paving takes over. */
  stop?: number
}
/** Mapped steps that have real treads here instead of a paved ribbon. */
export const stairways = new Set(works.stairs.map((s) => s.way))
/** Distance down a flight, past its foot on the aerial picture and from its axis. */
const within = ({ top, foot }: { top: number[]; foot: number[] }, x: number, z: number) => {
  const [u, v] = [foot[0] - top[0], foot[1] - top[1]],
    run = Math.hypot(u, v)
  const down = ((x - top[0]) * u + (z - top[1]) * v) / run
  return [down, down - run, Math.abs((z - top[1]) * u - (x - top[0]) * v) / run]
}
/** Whether a place lies on a flight or on the hedges beside it. */
export const onStairs = (x: number, z: number, margin = 0.3) =>
  works.stairs.some((s) => {
    const [down, past, off] = within(s, x, z)
    return down > -1 && past < margin && off < s.w / 2 + (s.cheek ?? 0) + (s.hedge ?? 0) + margin
  })

const RISE = 0.16
// The steepest flight, where the bank falls faster than one can climb.
const PITCH = 0.62
const tread: Record<string, number> = {
  pale: 0xcbccc7,
  block: 0xb9bab4,
  rough: 0xa5a79f,
  granite: 0xa0a5a0,
  stone: 0xa5a69c,
  brick: 0xa6715f,
  board: 0x8d7c69,
  worn: 0x9d9a8a,
}
const cheeks: Record<string, number> = { brick: 0x8f6052, rough: 0x8d8e86 }
const leaves = [0x4f6537, 0x5a703c, 0x637541]
const at = (level: Level, x: number, z: number) => (typeof level === 'number' ? level : level(x, z))

/** Add points so that a line can follow the ground. */
export function dense(path: number[][], step = 1.6): XZ[] {
  const line: XZ[] = []
  path.forEach(([x, z], i) => {
    if (i) {
      const [a, b] = path[i - 1]
      const n = Math.ceil(Math.hypot(x - a, z - b) / step)
      for (let j = 1; j < n; j++) line.push([lerp(a, x, j / n), lerp(b, z, j / n)])
    }
    line.push([x, z])
  })
  return line
}
/** Points beside a line, with mitred corners. Positive is to the right. */
export function beside(path: XZ[], offset: number): XZ[] {
  const line = path.map(([x, z]): Point => [x, 0, z])
  return sections(line).map(([angle, mitre], i) => {
    const [x, , z] = local(...line[i], angle, 0, offset * mitre)
    return [x, z]
  })
}

/** Distance from a place to an outline, negative inside it. */
export function gap(ring: number[][], x: number, z: number) {
  let inside = false,
    best = Infinity
  ring.forEach(([a, b], i) => {
    const [c, d] = ring.at(i - 1)!,
      [u, v] = [c - a, d - b]
    if (b > z !== d > z && x < a + ((z - b) * u) / v) inside = !inside
    const t = clamp(((x - a) * u + (z - b) * v) / (u * u + v * v), 0, 1)
    best = Math.min(best, Math.hypot(a + t * u - x, b + t * v - z))
  })
  return inside ? -best : best
}

const floors = works.pads.map(({ ring }) => {
  const [x, z] = [0, 1].map((k) => ring.map((p) => p[k]))
  return { ring, box: [Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z)] }
})
/** Whether a place is on a paving, or at most this far from the area around one. */
export const nearPaving = (x: number, z: number, margin: number) =>
  floors.some(
    ({ box: [a, b, c, d] }) => x > a - margin && z > b - margin && x < c + margin && z < d + margin,
  )
const onPaving = (x: number, z: number) =>
  nearPaving(x, z, 0) && floors.some(({ ring }) => gap(ring, x, z) < 0)
const onTreads = (x: number, z: number) =>
  works.stairs.some((s) => {
    const [down, past, off] = within(s, x, z)
    return down > 1 && past < 1 && off < s.w / 2
  })
/** Whether a paving or the treads beside it hide a path here. The path runs on
 * a little below the edge of a paving. */
export const hidden = (x: number, z: number) =>
  onTreads(x, z) ||
  (onPaving(x, z) &&
    Array.from({ length: 8 }, (_, k) => (k * Math.PI) / 4).every((a) =>
      onPaving(x + 0.7 * Math.cos(a), z + 0.7 * Math.sin(a)),
    ))
/** The parts of a path that stay visible beside the pavings. */
export function uncovered(path: Point[]): Point[][] {
  if (!path.some(([x, , z]) => nearPaving(x, z, 60))) return [path]
  const fine = path.flatMap((p, i) => {
    if (!i) return [p]
    const n = Math.ceil(length(path[i - 1], p) / 0.7)
    return Array.from({ length: n }, (_, j) => mix3(path[i - 1], p, (j + 1) / n))
  })
  if (!fine.some(([x, , z]) => hidden(x, z))) return [path]
  const parts: Point[][] = [[]]
  for (const p of fine)
    if (!hidden(p[0], p[2])) parts.at(-1)!.push(p)
    else if (parts.at(-1)!.length) parts.push([])
  return parts.filter((part) => part.length > 1)
}

/** Level of the nearest place on a mapped path, and the distance to it. */
export function along(points: Point[], x: number, z: number): [level: number, away: number] {
  let best = Infinity,
    y = 0
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]],
      [dx, dz] = [b[0] - a[0], b[2] - a[2]]
    const t = clamp(((x - a[0]) * dx + (z - a[2]) * dz) / (dx * dx + dz * dz), 0, 1)
    const away = Math.hypot(a[0] + t * dx - x, a[2] + t * dz - z)
    if (away < best) [best, y] = [away, lerp(a[1], b[1], t)]
  }
  return [y, best]
}

/** Level above a mapped path, named by its way and a place on it. */
export function above(roads: Street[], { by: [way, x, z], up }: { by: number[]; up: number }) {
  const levels = roads.filter((road) => road.id === way).map(({ points }) => along(points, x, z))
  return levels.reduce((a, b) => (b[1] < a[1] ? b : a))[0] + up
}

/** A wall or kerb along a line. Both levels may follow the ground. */
export function wall(
  b: Batch,
  path: XZ[],
  w: number,
  top: Level,
  foot: Level,
  color: number,
  cap = color,
) {
  const edges = [-w / 2, w / 2].map((offset) =>
    beside(path, offset).map(([x, z]): [Point, Point] => [
      [x, at(foot, x, z), z],
      [x, at(top, x, z), z],
    ]),
  )
  const [left, right] = edges
  let s = 0
  for (let i = 1; i < path.length; i++) {
    const run = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1])
    for (const [[a, d], [p, q]] of [
      [left[i - 1], left[i]],
      [right[i], right[i - 1]],
    ])
      b.quad(a, d, q, p, color, 0.7, 0.78, run, d[1] - a[1], s, a[1])
    b.quad(left[i - 1][1], right[i - 1][1], right[i][1], left[i][1], cap, 1, 1, run, w, s)
    s += run
  }
  for (const [p, q] of [
    [left[0], right[0]],
    [right.at(-1)!, left.at(-1)!],
  ])
    b.quad(q[0], q[1], p[1], p[0], color, 0.66, 0.74)
}
export function fence(k: Site, kind: string, path: XZ[], w: number, top: Level, foot: Level) {
  for (let i = 1; i < path.length; i++) {
    const [[a, b], [c, d]] = [path[i - 1], path[i]]
    const start: Point = [a, at(top, a, b), b],
      end: Point = [c, at(top, c, d), d]
    k.obstacles.add(kind, start, end, w, Math.min(at(foot, a, b), at(foot, c, d)) - start[1], 0)
  }
}
function hedge(k: Site, path: XZ[], w: number, h: number, seed: number) {
  const r = random(seed),
    line = dense(path, 0.9),
    lift = line.map(() => h + (r() - 0.5) * 0.16)
  const nearest = (x: number, z: number) => {
    const gap = line.map(([u, v]) => (u - x) ** 2 + (v - z) ** 2)
    return lift[gap.indexOf(Math.min(...gap))]
  }
  const top = (x: number, z: number) => k.height(x, z) + nearest(x, z),
    foot = (x: number, z: number) => k.height(x, z) - 0.1
  for (let i = 1; i < line.length; i++)
    wall(k.solid, [line[i - 1], line[i]], w * (0.94 + 0.12 * r()), top, foot, pick(leaves, r()))
  fence(k, 'hedge', path, w, top, foot)
}

/** Levels down a flight, each sample 0.1 m after the one before. The flight
 * rests on the highest ground across its width, never rises towards the foot
 * and leaves a bank that falls too steeply. It runs on to the end of the
 * slope, because the modelled bank may be flatter than the real one. */
function profile(
  height: Height,
  place: (d: number, v: number) => Point,
  w: number,
  run: number,
  stop = run + 14,
) {
  const ground = (d: number) =>
    Math.max(
      ...[-0.5, 0, 0.5].map((v) => {
        const [x, , z] = place(d, v * w)
        return height(x, z)
      }),
    )
  let end = Math.min(run, stop)
  while (end + 0.5 <= stop && ground(end) - ground(end + 0.5) > 0.05) end += 0.5
  if (end + 0.5 > stop) end = stop
  const level: number[] = []
  for (let d = 0; d <= end + 4; d += 0.1) level.push(ground(d) + 0.14)
  for (let i = Math.round(end * 10) - 1; i >= 0; i--) level[i] = Math.max(level[i], level[i + 1])
  for (let i = 1; i < level.length; i++) level[i] = Math.max(level[i], level[i - 1] - PITCH * 0.1)
  // A steep flight meets the level ground a little later.
  const limit = Math.min(level.length - 1, Math.round(stop * 10))
  let last = Math.round(end * 10)
  while (last < limit && level[last] - level[last + 1] > 0.01) last++
  return level.slice(0, last + 1)
}
function straighten(points: Point[], slack = 0.05): Point[] {
  const [a, b] = [points[0], points.at(-1)!]
  const off = points.map((p, i) => Math.abs(p[1] - lerp(a[1], b[1], i / (points.length - 1))))
  const far = off.indexOf(Math.max(...off))
  if (off[far] < slack) return [a, b]
  return [...straighten(points.slice(0, far + 1)), ...straighten(points.slice(far)).slice(1)]
}

/** Treads, side walls, hedges and rails of one flight. Returns its foot. */
export function stair(k: Site, s: Flight, seed: number): XZ {
  const [x0, z0] = s.top,
    [x1, z1] = s.foot,
    angle = Math.atan2(z1 - z0, x1 - x0),
    r = random(seed)
  const place = (d: number, v: number, y = 0) => local(x0, y, z0, angle, d, v)
  const level = profile(k.height, place, s.w, Math.hypot(x1 - x0, z1 - z0), s.stop)
  const length = (level.length - 1) / 10,
    n = Math.max(1, Math.round((level[0] - level.at(-1)!) / RISE)),
    rise = (level[0] - level.at(-1)!) / n
  const color = tread[s.look],
    loose = s.look === 'stone' || s.look === 'worn'
  let from = 0
  for (let j = 0; j <= n; j++) {
    const y = level[0] - j * rise
    const next = j < n ? level.findIndex((h) => h < y - rise + 0.001) / 10 : length
    const to = next < 0 ? length : next
    if (to - from < 0.02 && j < n) continue
    const shade = 0.93 + 0.12 * r(),
      drop = j < n ? rise + 0.1 : 0.6
    const face = (a: number, b: number, dy: number, tone: number) => {
      const back = from - 0.02,
        front = to + (loose ? 0.08 * r() : 0.02)
      k.solid.quad(
        place(back, a, y + dy),
        place(back, b, y + dy),
        place(front, b, y + dy),
        place(front, a, y + dy),
        color,
        tone,
        tone,
      )
      k.solid.quad(
        place(front, b, y + dy - drop),
        place(front, b, y + dy),
        place(front, a, y + dy),
        place(front, a, y + dy - drop),
        color,
        tone * 0.84,
        tone * 0.94,
      )
      for (const v of [a, b])
        k.solid.quad(
          place(back, v, y - rise - 0.3),
          place(back, v, y + dy),
          place(front, v, y + dy),
          place(front, v, y - rise - 0.3),
          color,
          tone * 0.72,
          tone * 0.82,
        )
    }
    if (loose) {
      // Two or three irregular slabs lie side by side.
      const cuts = [-0.5, -0.16 + (r() - 0.5) * 0.2, 0.2 + (r() - 0.5) * 0.2, 0.5].map((v) => v * s.w)
      for (let i = 1; i < cuts.length; i++)
        face(cuts[i - 1] + 0.02, cuts[i] - 0.02, (r() - 0.5) * 0.05, 0.84 + 0.28 * r())
    } else face(-s.w / 2, s.w / 2, 0, shade)
    from = to
  }
  // Side walls and rails leave the edge of the path at the top free.
  const line = straighten(level.map((y, i) => place(i / 10, 0, y)).slice(3))
  const along = (v: number, dy: number): Point[] =>
    line.map(([x, y, z]) => local(x, y + dy, z, angle, 0, v))
  if (s.cheek)
    for (const side of [-1, 1]) {
      const path = along((side * (s.w + s.cheek)) / 2, rise + 0.06)
      for (let i = 1; i < path.length; i++) {
        const [a, b] = [path[i - 1], path[i]]
        const down = Math.max(a[1] - k.height(a[0], a[2]), b[1] - k.height(b[0], b[2])) + 0.25
        k.solid.line(
          [a[0], a[1] - down, a[2]],
          [b[0], b[1] - down, b[2]],
          s.cheek,
          down,
          cheeks[s.look] ?? 0xc3c4bd,
        )
        k.obstacles.add('stair-wall', a, b, s.cheek, -down, 0)
      }
    }
  for (const side of s.rails ?? []) {
    const path = along((side * (s.w + (s.cheek ?? -0.1))) / 2, s.cheek ? rise + 0.06 : 0.05)
    for (let i = 1; i < path.length; i++) {
      railing(k.detail, path[i - 1], path[i], 1, 1.4)
      k.obstacles.add('rail', path[i - 1], path[i], 0.08, 0, 1.05)
    }
  }
  if (s.hedge) {
    const v = (s.w + s.hedge) / 2 + (s.cheek ?? 0) + 0.06
    for (const side of [-1, 1]) {
      const [a, b] = [0.4, s.hedgeTo ?? length - 0.3].map((d) => place(d, side * v))
      hedge(
        k,
        [
          [a[0], a[2]],
          [b[0], b[2]],
        ],
        s.hedge,
        0.85,
        seed + side,
      )
    }
  }
  const [x, , z] = place(length, 0)
  return [x, z]
}
