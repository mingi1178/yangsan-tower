import * as T from 'three'
import type { Height, Point, Street } from '../model'
import works from '../../data/overrides/levee-works.json'
import { type Batch, clamp } from './batch'
import { undug } from './leveeGates'
import { hidden, nearPaving } from './leveeStairs'
import { LIFT, length, mix3, move, sections, signedYaw } from './roadSurface'

const BORDER = 0.35
/** The ground texture keeps the colour of the paving this far beside a path. */
const SOFT_EDGE = 0.9

interface Track {
  road: Street
  points: Point[]
  /** Half the width of the paving on each segment. */
  half: number[]
  box: [number, number, number, number]
}
/** The slab over the drain outlet has edges of its own and no grass beside it. */
const onSlab = ({ id }: Street, [, , z]: Point) =>
  works.outfall.some(({ way, ring }) => way === id && z > ring[0][1] && z < ring[2][1])
const paving = ({ surface }: Street, segment: number) =>
  surface!.filter(([start]) => start <= segment).at(-1) ?? surface![0]
function track(road: Street): Track {
  const { points } = road
  const [x, z] = [0, 2].map((k) => points.map((p) => p[k]))
  return {
    road,
    points,
    half: points.slice(1).map((_, i) => (paving(road, i)[3] ?? road.width) / 2),
    box: [Math.min(...x), Math.min(...z), Math.max(...x), Math.max(...z)],
  }
}

/** How far a place lies outside the paving of a path. The ends are cut square, so
 * a place beyond them is not beside the path, unless `around` asks for the plain
 * distance. Beyond ten metres the answer is only a large number. */
function outside({ points, half, box }: Track, x: number, z: number, around = false) {
  let gap = Infinity
  if (x < box[0] - 10 || z < box[1] - 10 || x > box[2] + 10 || z > box[3] + 10) return gap
  const last = points.length - 1
  for (let i = 1; i <= last; i++) {
    const [ax, , az] = points[i - 1],
      [bx, , bz] = points[i]
    const dx = bx - ax,
      dz = bz - az
    const t = ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)
    if (!around && ((i === 1 && t < 0) || (i === last && t > 1))) continue
    const k = clamp(t, 0, 1)
    gap = Math.min(gap, Math.hypot(x - ax - dx * k, z - az - dz * k) - half[i - 1])
  }
  return gap
}

const ends = ({ points }: Track) => [points[0], points[points.length - 1]]
/** Does path a end in the side of path b? */
const joins = (a: Track, b: Track) =>
  ends(a).some((p) => outside(b, p[0], p[2]) < 0 && ends(b).every((q) => length(p, q) > 0.7))
const extent = ({ points }: Track) =>
  points.reduce((sum, p, i) => sum + (i ? length(points[i - 1], p) : 0), 0)

/** Order in which paths claim the ground. A branch comes after the path that it
 * leaves, unless the paving of the branch is known to run on beyond the fork. */
function ranked(roads: Street[]) {
  const over = ({ road }: Track) => Number(road.over ?? false)
  const left = roads.map(track).sort((a, b) => over(b) - over(a) || extent(b) - extent(a))
  const waits = new Map(
    left.map((a) => [a, over(a) ? [] : left.filter((b) => b !== a && !over(b) && joins(a, b))]),
  )
  const order: Track[] = []
  while (left.length) {
    const next = left.findIndex((a) => waits.get(a)!.every((b) => order.includes(b)))
    order.push(...left.splice(Math.max(next, 0), 1))
  }
  return order
}

/** Vertical relief of the ground as a normal, so that a verge is lit like the lawn. */
function slope(ground: Height, x: number, z: number): Point {
  const s = 1.25
  const dx = (ground(x + s, z) - ground(x - s, z)) / (2 * s),
    dz = (ground(x, z + s) - ground(x, z - s)) / (2 * s),
    n = Math.hypot(dx, 1, dz)
  return [-dx / n, 1 / n, -dz / n]
}

/** Grass beside the paths. It carries the texture of the ground around it. */
class Verge {
  private pos: number[] = []
  private normal: number[] = []
  private uv: number[] = []
  private idx: number[] = []
  constructor(private ground: Height) {}
  /** Bank from the edge a→b of a path to the ground. `out` points away from it.
   * Beside another paving it is only the face of the edge. */
  add(a: Point, b: Point, out: [Point, Point], steep: boolean) {
    const first = this.pos.length / 3
    // The face takes its colour from under the path.
    const reach = steep ? -0.3 : SOFT_EDGE
    const rows = [a, b].map((p, i) => {
      const [ux, , uz] = out[i]
      const run = steep ? 0.02 : 0.55 + 2.2 * Math.max(0, p[1] - this.ground(p[0], p[2]))
      const x = p[0] + ux * run,
        z = p[2] + uz * run
      const toe: Point = [x, Math.min(p[1] - 0.04, this.ground(x, z) - 0.07), z]
      return { p, toe, ux, uz, n: slope(this.ground, x, z) }
    })
    for (const { p, toe, ux, uz, n } of rows)
      for (const q of [p, toe]) {
        this.pos.push(...q)
        this.normal.push(...n)
        this.uv.push(0.5 + (q[0] + ux * reach) / 2000, 0.5 - (q[2] + uz * reach) / 2000)
      }
    const [{ p, toe }, { p: q }] = rows
    const up = (toe[2] - p[2]) * (q[0] - p[0]) - (toe[0] - p[0]) * (q[2] - p[2]) > 0
    const [i, j, k, l] = up ? [0, 1, 2, 3] : [0, 2, 1, 3]
    this.idx.push(...[i, j, k, l, k, j].map((v) => first + v))
  }
  mesh(parent: T.Object3D, material: T.Material) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new T.Float32BufferAttribute(this.normal, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.idx)
    const mesh = new T.Mesh(g, material)
    mesh.name = 'path-verges'
    mesh.receiveShadow = true
    parent.add(mesh)
    return mesh
  }
}

/** Surveyed riverside paths in the colours of their successive pavings. A path
 * ends at the edge of those that claimed the ground before it. */
export function trails(
  parent: T.Object3D,
  top: Batch,
  roads: Street[],
  ground: Height,
  lawn: T.Material,
) {
  const verge = new Verge(undug(ground, roads))
  const order = ranked(roads)
  for (const [i, path] of order.entries())
    ribbon(top, verge, path, order.slice(0, i), order.slice(i + 1), ground)
  return verge.mesh(parent, lawn)
}

function ribbon(
  top: Batch,
  verge: Verge,
  path: Track,
  owners: Track[],
  others: Track[],
  ground: Height,
) {
  const all = [...owners, ...others]
  const clear = ([x, , z]: Point, near = owners) =>
    !hidden(x, z) && near.every((o) => outside(o, x, z) > -0.04)
  /** A branch runs on until its outer edge meets the path that it joins. */
  const merge = (before: Point, end: Point, half: number): Point => {
    const near = owners.filter((o) => outside(o, end[0], end[2]) < 0)
    if (!near.length) return end
    const angle = signedYaw(before, end)
    for (let d = 0; d < 5; d += 0.25) {
      const p = move(end, angle, d, 0, 0)
      if ([-1, -0.5, 0, 0.5, 1].every((t) => !clear(move(p, angle, 0, 0, t * half), near))) return p
    }
    return end
  }
  const { half } = path,
    course = path.points.slice(),
    last = half.length
  course[0] = merge(course[1], course[0], half[0])
  course[last] = merge(course[last - 1], course[last], half[last - 1])
  // Short steps near another path or a paving, so that its edge is followed.
  const points: Point[] = [course[0]],
    segment: number[] = []
  half.forEach((half, i) => {
    const a = course[i],
      b = course[i + 1],
      span = length(a, b),
      mid = mix3(a, b, 0.5)
    const reach = half + span / 2 + 0.5
    const close =
      nearPaving(mid[0], mid[2], reach) || all.some((o) => outside(o, mid[0], mid[2], true) < reach)
    const n = close ? Math.ceil(span / 0.7) : 1
    for (let k = 1; k <= n; k++) {
      points.push(k === n ? b : mix3(a, b, k / n))
      segment.push(i)
    }
  })
  const frames = sections(points)
  const at = (i: number, t: number): Point => {
    const [angle, k] = frames[i]
    const p = move(points[i], angle, 0, 0, t * k)
    p[1] = Math.max(p[1], ground(p[0], p[2]) + LIFT)
    return p
  }
  /** Part of the cross-section that no earlier path and no levee paving covers, if any. */
  const free = (i: number, w: number): [number, number] | undefined => {
    const near = owners.filter((o) => outside(o, points[i][0], points[i][2]) < w + 0.3)
    const open = (t: number) => clear(at(i, t), near)
    if (!near.length && [-w, 0, w].every(open)) return [-w, w]
    const n = 16
    const samples = Array.from({ length: n + 1 }, (_, j) => open(((2 * j) / n - 1) * w))
    let best: [number, number] = [0, -1]
    for (let j = 0; j <= n; j++) {
      let k = j
      while (k <= n && samples[k]) k++
      if (k - 1 - j > best[1] - best[0]) best = [j, k - 1]
      j = Math.max(j, k)
    }
    if (best[1] < best[0]) return
    // Bisect between the last covered sample and the first free one.
    const border = (inside: number, beyond: number) => {
      let [a, b] = [((2 * inside) / n - 1) * w, ((2 * beyond) / n - 1) * w]
      if (beyond < 0 || beyond > n) return a
      for (let step = 0; step < 5; step++) {
        const m = (a + b) / 2
        if (open(m)) a = m
        else b = m
      }
      return a
    }
    const range: [number, number] = [border(best[0], best[0] - 1), border(best[1], best[1] + 1)]
    return range[1] - range[0] > 0.1 ? range : undefined
  }
  let along = 0
  for (let i = 1; i < points.length; i++) {
    const [, tone, trim] = paving(path.road, segment[i - 1])
    const w = path.half[segment[i - 1]]
    const step = length(points[i - 1], points[i])
    const [before, after] = [free(i - 1, w), free(i, w)]
    const open = before ?? after
    along += step
    if (!open) continue
    // The whole width runs on up to the other paving. A part of it tapers off
    // along the side on which it lies.
    const whole = open[0] === -w && open[1] === w
    const tip = open[0] === -w ? -w : open[1] === w ? w : (open[0] + open[1]) / 2
    const end: [number, number] = whole ? open : [tip, tip]
    const a = before ?? end,
      b = after ?? end
    const corner = (j: number, t: number): Point => {
      const p = at(j, t)
      if (!whole || (j === i ? after : before)) return p
      const q = at(j === i ? i - 1 : i, t)
      let [reach, shut] = [0, 1]
      for (let k = 0; k < 6; k++) {
        const m = (reach + shut) / 2
        if (clear(mix3(q, p, m))) reach = m
        else shut = m
      }
      return mix3(q, p, reach)
    }
    const band = (from: number, to: number, color: number) => {
      const [p, q] = [clamp(from, ...a), clamp(to, ...a)],
        [r, s] = [clamp(from, ...b), clamp(to, ...b)]
      if (q - p < 0.005 && s - r < 0.005) return
      top.quad(
        corner(i - 1, p),
        corner(i - 1, q),
        corner(i, s),
        corner(i, r),
        color,
        1,
        1,
        step,
        Math.max(q - p, s - r),
        along - step,
        Math.min(p, r),
      )
    }
    if (trim == null) band(-w, w, tone)
    else {
      band(-w, BORDER - w, trim)
      band(BORDER - w, w - BORDER, tone)
      band(w - BORDER, w, trim)
    }
    if (onSlab(path.road, mix3(points[i - 1], points[i], 0.5))) continue
    for (const [side, k] of [
      [-1, 0],
      [1, 1],
    ])
      if (a[k] === side * w && b[k] === side * w) {
        const out = [i - 1, i].map((j): Point => move([0, 0, 0], frames[j][0], 0, 0, side))
        const from = corner(i - 1, a[k]),
          to = corner(i, b[k])
        const [x, z] = [0, 2].map((c) => (from[c] + to[c] + (out[0][c] + out[1][c]) * 0.5) / 2)
        const paved = all.some((o) => outside(o, x, z) < 0)
        verge.add(from, to, out as [Point, Point], paved)
      }
  }
}
