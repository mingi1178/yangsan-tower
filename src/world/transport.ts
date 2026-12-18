import * as T from 'three'
import { residentialLane } from './beomguStreet'
import wolri from '../../data/overrides/wolri-street.json'
import drives from '../../data/overrides/drive-through.json'
import schoolFields from '../../data/overrides/playfields.json'
import { sapMain, paintSap } from './sapRoad'
import { busStreet, terminalStreet } from './terminalStreet'
import { paintSinju, sinjuRoad } from './sinjuRoad'
import { yangju, paintYangju } from './yangjuRoad'
import { geumoStreet, paintGeumo } from './geumoRoad'
import { cheongun, paintCheongun, sideCrossings } from './boulevard'
import { rampId } from './memorial'
import { cycleSurface, cycleRuns } from './cycleway'
import { trails } from './trails'
import { stairways, uncovered } from './leveeStairs'
import type { City, Height, Point, Street } from '../model'
import type { Obstacles } from './collision'
import { Batch, clamp, local, surface } from './batch'
import { drop, express, length, signedYaw, move, mix3, onDeck, sections, strip } from './roadSurface'
import { parkCrossings, paintParkCrossing } from './roadMarkings'
import { footbridge, footbridgeWays } from './footbridge'
import { roadFrame, surveyed, type SurveyedRoad } from './surveyedRoad'
import { paintSurvey } from './roadPaint'
import { furnishRoad } from './roadDeck'
import { walledBanks } from './trenches'
import { portalRoofs, trenchWays } from './portals'
import { sapnyangBridge, sapnyangWay } from './sapnyangBridge'

export { length, signedYaw, move, mix3, sections, strip } from './roadSurface'

// Chainages follow the surveyed centre lines. Keep the lane arrows on
// the actual gradient, including the turn into the ordering lane.
const driveMarkings: Record<string, number[][]> = drives.markings
function paintDrive(batch: Batch, p: Point[], ground: Height, w: number, [arrows, stops]: number[][]) {
  let along = 0
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1],
      b = p[i],
      l = length(a, b)
    if (l < 0.01) continue
    const angle = signedYaw(a, b)
    const at = (s: number, v: number) => {
      const t = move(mix3(a, b, (s - along) / l), angle, 0, 0.049, v)
      t[1] = Math.max(t[1], ground(t[0], t[2]) + 0.157)
      return t
    }
    for (const s of arrows)
      if (s >= along && s < along + l) {
        const ink = 0xfff7de
        batch.quad(
          at(s - 1.17, -0.146),
          at(s - 1.17, 0.146),
          at(s + 0.182, 0.146),
          at(s + 0.182, -0.146),
          ink,
        )
        batch.tri(at(s + 0.182, -0.643), at(s + 0.182, 0.643), at(s + 1.215, 0), ink)
      }
    for (const s of stops)
      if (s >= along && s < along + l) {
        const u = w * 0.392
        batch.quad(at(s - 0.127, -u), at(s - 0.127, u), at(s + 0.127, u), at(s + 0.127, -u), 0xffecbb)
      }
    along += l
  }
  for (const side of [-1, 1])
    strip(batch, p.slice(1, -1), 0.089, 0.027, side * (w * 0.5 - 0.155), 0xf3cf7e, ground)
}

export const isWalk = (r: Street) =>
  ['footway', 'path', 'steps', 'pedestrian', 'cycleway'].includes(r.kind)
function bridge(
  batch: Batch,
  road: Street,
  girder: number,
  ground: Height,
  obstacles: Obstacles,
  inner = new Set<string>(),
) {
  const p = road.points,
    w = road.width
  const gangbyeon = road.id === 170472156
  const depth = gangbyeon ? 1.95 : girder
  const offsets = sections(p)
  // The pavements of a surveyed bridge widen its deck on both sides.
  const frame = surveyed(road) ? roadFrame(road) : undefined
  const rims = p.map((_, i) =>
    frame ? [-1, 1].map((side) => frame.rim(frame.stations[i], side)) : [-w / 2, w / 2],
  )
  let prev: Point[] = []
  let s = 0,
    next = 11
  // A wall closes the embankment below each end of the deck.
  const abutment = (q: Point, angle: number, toward: number, [near, far]: number[]) => {
    const w = far - near
    const face = move(q, angle, 0.5 * toward, 0, (near + far) / 2)
    const low = Math.min(
      ...[-0.5, 0, 0.5].map((f) => {
        const t = move(face, angle, 2.6 * toward, 0, f * w)
        return ground(t[0], t[2])
      }),
    )
    const h = q[1] - low + 0.6
    if (h < 1) return
    batch.box(face[0], q[1] - h / 2 - 0.05, face[2], 1.1, h, w + 0.5, 0xb3b0a4, angle, 0.62)
    obstacles.add(
      'abutment',
      move(face, angle, 0, 0, -w / 2),
      move(face, angle, 0, 0, w / 2),
      1.1,
      -h,
      0,
    )
  }
  for (const [i, c] of p.entries()) {
    const [a, k] = offsets[i]
    const [near, far] = rims[i]
    const l = move(c, a, 0, 0, near * k),
      r = move(c, a, 0, 0, far * k)
    const u = move(l, a, 0, -depth, 0),
      v = move(r, a, 0, -depth, 0)
    if (i && !onDeck(road, i - 1)) {
      prev = [l, r, u, v]
      if (i < p.length - 1 && onDeck(road, i)) {
        s = 0
        next = 30
        abutment(c, signedYaw(c, p[i + 1]), 1, rims[i])
      }
      continue
    }
    if (i) {
      if (i < p.length - 1 && !onDeck(road, i)) abutment(c, signedYaw(p[i - 1], c), -1, rims[i])
      const shift = (near + far) / 2
      obstacles.add(
        'deck',
        move(p[i - 1], a, 0, 0, shift),
        move(c, a, 0, 0, shift),
        far - near,
        -depth,
        0,
      )
      const face = gangbyeon ? 0x489782 : 0xbcbdb5
      if (!inner.has(`${i - 1}:-1`)) batch.quad(prev[2], prev[0], l, u, face, 0.56)
      if (!inner.has(`${i - 1}:1`)) batch.quad(v, r, prev[1], prev[3], face, 0.56)
      batch.quad(prev[2], u, v, prev[3], gangbyeon ? 0x366e60 : 0x898d87, 0.56, 0.56)
      if (gangbyeon) {
        for (const side of [-1, 1]) {
          const along = side > 0 ? [prev[1], r] : [prev[0], l]
          batch.beam(
            move(along[0], a, 0, -0.18, 0),
            move(along[1], a, 0, -0.18, 0),
            0.48,
            0xb9c5bf,
            0.36,
          )
          batch.beam(
            move(along[0], a, 0, -depth, 0),
            move(along[1], a, 0, -depth, 0),
            0.38,
            0x266c5f,
            0.11,
          )
        }
      }
      s += length(c, p[i - 1])
    }
    prev = [l, r, u, v]
    if (s >= next) {
      next += w < 6 ? 28 : 36
      if (
        ((road.edge?.[i - 1] ?? 15) & 4) === 0 ||
        (Math.abs(c[0] + 455) < 15 && Math.abs(c[2] + 298) < 64)
      )
        continue
      if (Math.abs(c[0] + 589) < 16 && Math.abs(c[2] - 647) < 18) continue
      const foot = ground(c[0], c[2]) - 0.5,
        h = c[1] - foot - depth
      if (h > 0.65) {
        obstacles.add(
          'bearing',
          move(c, a, 0, 0, -w * 0.43),
          move(c, a, 0, 0, w * 0.43),
          2.12,
          -depth - 1.1,
          -depth,
        )
        batch.box(c[0], c[1] - depth - 0.53, c[2], 2.1, 1.1, w * 0.86, 0xbcb9ac, a, 0.65)
        const piers = gangbyeon ? [-0.3, 0.361] : w >= 8 ? [-0.26, 0.26] : [0]
        for (const f of piers) {
          const q = move(c, a, 0, 0, w * f)
          const rad = w < 6 ? 0.65 : 0.87
          obstacles.add(
            'pier',
            move(q, a, -rad, 0, 0),
            move(q, a, rad, 0, 0),
            rad * 2,
            foot - c[1],
            -depth,
          )
          if (gangbyeon) {
            const splay = Math.min(h * 0.63, 1.35)
            batch.cylinder(q[0], foot, q[2], 1.09, h - splay, 0xb9b7ab, 16, 1.12, false)
            batch.cylinder(q[0], foot + h - splay, q[2], 1.12, splay, 0xc1bdb0, 16, 2.12, false)
            batch.box(q[0], c[1] - depth - 0.13, q[2], 3.85, 0.32, 4.6, 0x94a29b, a)
          } else batch.cylinder(q[0], foot, q[2], w < 6 ? 0.53 : 0.84, h, 0xb9b7ab, 8, 0.87, false)
        }
      }
    }
  }
}
/** Steel rail on the hard shoulder, and a wall where the road stands above
 * a lower street right beside it. */
function roadside(works: Batch, rails: Batch, r: Street, height: Height, obstacles: Obstacles) {
  const p = r.points,
    w = r.width,
    fast = express(r)
  for (let i = 0; i < p.length - 1; i++) {
    if (onDeck(r, i)) continue
    const a = p[i],
      b = p[i + 1],
      len = length(a, b),
      angle = signedYaw(a, b)
    if (len < 0.1) continue
    for (const side of [-1, 1]) {
      if (((r.edge?.[i] ?? 15) & (side < 0 ? 1 : 2)) === 0) continue
      const high = drop(r, i, side, height)
      const wall = high > 0.9
      if (wall) {
        const k = side * (w / 2 + 0.16)
        const top = (q: Point) => move(q, angle, 0, 0.06, k)
        const foot = (q: Point): Point => {
          const [x, , z] = move(q, angle, 0, 0, side * (w / 2 + 1.7))
          const [u, , v] = top(q)
          return [u, Math.min(q[1] - 0.3, height(x, z) - 0.5), v]
        }
        const face = [foot(a), top(a), top(b), foot(b)] as const
        if (side > 0) works.quad(face[0], face[1], face[2], face[3], 0xa9a79b, 0.66)
        else works.quad(face[3], face[2], face[1], face[0], 0xa9a79b, 0.66)
        works.line(move(a, 0, 0, 0.05, 0), move(b, 0, 0, 0.05, 0), 0.42, 0.3, 0xbdbab0, k)
      }
      if (!fast && !wall) continue
      const k = side * (w / 2 + (fast ? -0.06 : 0.12))
      const start = move(a, angle, 0, 0, k),
        end = move(b, angle, 0, 0, k)
      obstacles.add('barrier', start, end, 0.3, 0, 0.82)
      rails.line(move(a, 0, 0, 0.6, 0), move(b, 0, 0, 0.6, 0), 0.082, 0.31, 0xb9bfbd, k)
      rails.line(move(a, 0, 0, 0.6, 0), move(b, 0, 0, 0.6, 0), 0.104, 0.075, 0x8f9896, k)
      const n = Math.max(1, Math.round(len / 4))
      for (let j = 0; j < n; j++)
        rails.box(
          ...move(mix3(start, end, j / n), angle, 0, 0.32, side * 0.09),
          0.11,
          0.9,
          0.09,
          0x8c9492,
          angle,
        )
    }
  }
}
export function streets(
  parent: T.Object3D,
  city: City,
  height: Height,
  obstacles: Obstacles,
  lawn: T.Material,
) {
  const road = new Batch(),
    // Motorway ribbons, over the ramp ribbons that end on them at the same level.
    trunk = new Batch(),
    paint = new Batch(),
    works = new Batch(),
    rails = new Batch(),
    cycles = new Batch(),
    paths = new Batch()
  const riverside = (r: Street) => r.surface && !r.raised
  trails(
    parent,
    cycles,
    [...city.roads.filter((r) => riverside(r) && r.kind !== 'cycleway'), ...cycleRuns(city.roads)],
    height,
    lawn,
  )
  const hosts = sinkHosts(city.roads),
    carriers = new Set<number>()
  for (const r of city.roads) sunk(r, r.points, hosts, carriers)
  const decks = city.roads.filter(
    (r): r is SurveyedRoad => surveyed(r) && !!r.raised && !r.tunnel && !r.carried,
  )
  // the cuts that draw a wall of their own beside an at-grade road
  const banks = walledBanks(city, height)
  for (const r of city.roads.filter((r) => !riverside(r))) {
    const w = r.width,
      p = r.id === rampId ? r.points.slice(0, 4) : r.points
    if (r.tunnel || r.carried || stairways.has(r.id)) continue
    const walk = isWalk(r)
    const rangeAccess = r.id >= 663708116 && r.id <= 663708119
    const top = walk && r.id !== 892174895 ? paths : road
    // a plain strip in the open cut of a portal's trench is not draped over the ground around it
    const ground = r.raised || r.drive || (trenchWays.has(r.id) && !surveyed(r)) ? undefined : height
    const color = walk
      ? r.id === 892174895
        ? 0x9a7255
        : 0xc6b599
      : driveMarkings[r.id] || wolri.roads.includes(r.id) || rangeAccess
        ? 0x63686b
        : r.course
          ? 0x737879
          : w < 5 && !r.marks
            ? 0x989b97
            : r.kind === 'motorway'
              ? 0x64696b
              : 0x747877
    if (r.id === sapMain) {
      paintSap(paint, road, rails, r, obstacles)
      continue
    }
    if (r.id === busStreet) {
      terminalStreet(road, paint, works, height, obstacles)
      continue
    }
    if (surveyed(r)) {
      strip(
        r.kind === 'motorway' || carriers.has(r.id) ? trunk : road,
        sunk(r, p, hosts),
        r.widths,
        0,
        0,
        color,
        ground,
      )
      paintSurvey(paint, r, ground)
      // Sapnyang Bridge draws its own girders, piers, railing and deck edge.
      const own = r.id === sapnyangWay
      if (own) sapnyangBridge(parent, { works, rails, obstacles }, r, height)
      else if (r.raised) bridge(works, r, 1.25, height, obstacles, innerFaces(r, decks))
      furnishRoad(works, rails, r, height, obstacles, own, banks)
      continue
    }
    if (footbridgeWays.has(r.id)) {
      footbridge(road, works, rails, r, height, obstacles, city.roads)
      continue
    }
    for (const part of walk && !r.raised ? uncovered(p) : [p]) strip(top, part, w, 0, 0, color, ground)
    if (r.drive || r.walled) roadside(works, rails, r, height, obstacles)
    if (driveMarkings[r.id]) paintDrive(paint, p, height, w, driveMarkings[r.id])
    if (r.id === 229543651 || r.id === 672601505) sideCrossings(paint, r)
    if (r.id === sinjuRoad) {
      paintSinju(paint, r)
      continue
    }
    if (r.id === yangju) {
      paintYangju(paint, road, r)
      continue
    }
    if (r.id === geumoStreet) {
      paintGeumo(paint, rails, r, obstacles)
      continue
    }
    if (r.id === cheongun) {
      paintCheongun(paint, r)
      continue
    }
    if (r.raised) {
      bridge(works, r, walk ? 0.48 : 1.25, height, obstacles)
      for (let i = 1; i < p.length; i++) {
        const a = p[i - 1],
          b = p[i]
        if (!onDeck(r, i - 1)) continue
        for (const side of [-1, 1]) {
          const k = side * (w / 2 - 0.12)
          if (!walk) {
            if (((r.edge?.[i - 1] ?? 15) & (side < 0 ? 1 : 2)) === 0) continue
            const angle = signedYaw(a, b),
              start = move(a, angle, 0, 0, k),
              end = move(b, angle, 0, 0, k)
            obstacles.add('barrier', start, end, 0.37, 0, 0.87)
            works.line(a, b, 0.39, 0.25, 0xb3b0a4, k)
            works.line(move(a, 0, 0, 0.247, 0), move(b, 0, 0, 0.247, 0), 0.246, 0.55, 0xcdc9be, k)
            rails.line(move(a, 0, 0, 0.55, 0), move(b, 0, 0, 0.55, 0), 0.264, 0.083, 0x92948d, k)
            if (i % 2 === 0)
              rails.box(
                ...move(start, angle, 0, 0.795, 0),
                0.16,
                0.11,
                0.22,
                side < 0 ? 0xf4c359 : 0xfff7db,
                angle,
              )
          } else {
            if (r.id === 892174895) {
              if (i === p.length - 1) continue
              for (const h of [0.19, 0.53, 0.775])
                rails.line(move(a, 0, 0, h, 0), move(b, 0, 0, h, 0), 0.037, 0.042, 0x584940, k)
              const mid = move(mix3(a, b, 0.5), signedYaw(a, b), 0, 0.5, k)
              works.box(...mid, 0.063, 1, 0.063, 0x48443f)
              if (i === p.length - 2)
                works.box(...move(b, signedYaw(a, b), 0, 0.5, k), 0.11, 1.05, 0.11, 0x48443f)
            }
            works.line(move(a, 0, 0, 1, 0), move(b, 0, 0, 1, 0), 0.08, 0.11, 0x514f47, k)
            const q = move(a, signedYaw(a, b), 0, 0.51, k)
            works.box(...q, 0.1, 1.02, 0.1, 0x4d5552)
          }
        }
      }
    }
    if (r.course) {
      let travelled = 0
      for (let j = 1; j < p.length; j++) {
        const a = p[j - 1],
          b = p[j],
          len = length(a, b),
          ang = signedYaw(a, b)
        const flags = r.edge?.[j - 1] ?? 15
        if (len < 0.037) continue
        for (const sign of [-1, 1]) {
          if (!(flags & (sign < 0 ? 1 : 2))) continue
          strip(paint, [a, b], 0.125, 0.046, sign * 1.736, r.one ? 0xf3efdf : 0xe7b947, ground)
          const pt = (s: number) => {
            const c = move(mix3(a, b, s / len), ang, 0, -0.083, sign * 2.06)
            c[1] = Math.max(c[1], height(c[0], c[2]) + 0.024)
            return c
          }
          for (let t = 0; t < len - 0.001;) {
            const n = Math.floor((travelled + t + 0.0001) / 1.372)
            const end = Math.min(len, (n + 1) * 1.372 - travelled)
            works.line(pt(t), pt(end), 0.208, 0.227, n % 2 === 0 ? 0xebaf28 : 0x373d42)
            t = end
          }
        }
        if (r.one && len > 2.74 && flags % 4 !== 0 && j % 8 === 4) {
          const v = (s: number, side: number) => move(mix3(a, b, s), ang, 0, 0.061, side)
          paint.line(v(0.15, 0), v(0.611, 0), 0.147, 0, 0xfdfde9)
          paint.tri(v(0.596, -0.451), v(0.596, 0.451), v(0.899, 0), 0xfdfde9)
        }
        if ((r.id === 663391181 || r.id === 663391182) && j === p.length - 2)
          paint.line(move(a, ang, 0, 0.062, -1.7), move(a, ang, 0, 0.062, 1.7), 0.35, 0, 0xfdfde9)
        travelled += len
      }
    }
    if (rangeAccess || [663708114, 663708115, 664007100].includes(r.id)) {
      for (const side of [-1, 1]) paintLine(side, 0.124, (w / 2 - 0.33) * side, 0xfff6e5)
      continue
    }
    if (walk || w < 5) continue
    // No centre stripe between the house forecourts. Keep the yellow
    // centre and edge markings at the south gateway on Beomgu 3-gil.
    if (residentialLane(r.id)) continue
    if (parkCrossings.has(r.id)) {
      paintParkCrossing(r, height, paths, paint)
      continue
    }
    if (r.id === 229543613) for (const s of [-1, 1]) paintLine(s, 0.112, s * (w / 2 - 0.139), 0xf1c55b)
    function paintLine(side: number, width: number, offset: number, color: number) {
      const bit = side === 0 ? 8 : side < 0 ? 1 : 2
      if (!r.edge) {
        strip(paint, p, width, 0.036, offset, color, ground)
        return
      }
      let start = 0
      for (let t = 0; t < p.length; t++) {
        if (t === p.length - 1 || !(r.edge[t] & bit) || !(r.edge[t] & 8)) {
          if (t > start) strip(paint, p.slice(start, t + 1), width, 0.035, offset, color, ground)
          start = t + 1
        }
      }
    }
    if (w > 8 || r.raised || express(r)) {
      for (const side of [-1, 1]) paintLine(side, 0.14, (w / 2 - 0.48) * side, 0xfff5eb)
    }
    if (r.id === 659270475) {
      // Broken amber centre line on the river access road. Return the
      // curb around the visitor entrance instead of fencing off the lane.
      let phase = 0
      for (let i = 1; i < p.length; i++) {
        const a = p[i - 1],
          d = p[i],
          l = length(a, d)
        if (l < 0.01) continue
        const at = (t: number) => mix3(a, d, t / l)
        for (let s = -phase; s < l; s += 5.24) {
          const j = Math.max(0, s),
            k = Math.min(l, s + 2.86)
          if (j >= k) continue
          const marker = at(0.5 * (j + k))
          if (Math.abs(marker[2] - 5.3) < 2.82 && Math.abs(marker[0] - 47) < 8) continue
          strip(paint, [at(j), at(k)], 0.141, 0.027, 0, 0xf5b15a, ground)
        }
        phase = (phase + l) % 5.24
        if (Math.abs(a[2]) > 95 || Math.abs(a[0]) > 99) continue
        const angle = signedYaw(a, d)
        const edge = (s: number, side: number, h = 0) =>
          move(at(s), angle, 0, h, (w / 2 + 0.093) * side)
        for (const side of [-1, 1]) {
          if (side > 0 && d[2] > -46.8 && a[2] < -33.6) continue
          for (let j = 0; j < l; j += 1.09) {
            const a1 = edge(j, side, -0.176),
              d1 = edge(Math.min(l, j + 1.081), side, -0.176)
            works.line(a1, d1, 0.208, 0.304, 0xb3b3a8)
          }
        }
        if (a[2] < 5.31 && d[2] >= 5.31) {
          const t = ((5.31 - a[2]) * l) / (d[2] - a[2])
          for (let j = -3; j <= 3; j++)
            paint.box(...move(at(t), angle, 0, 0.031, j * 0.807), 2.98, 0.016, 0.424, 0xf4f1e3, angle)
        }
      }
    } else if (r.lanes > 1) {
      const inv = w / Math.min(r.lanes, 6)
      for (let j = 1; j < Math.min(6, r.lanes); j++) {
        const h = -w / 2 + j * inv
        if (!r.one && Math.abs(h) < 0.2) paintLine(0, 0.187, h, 0xf3bc52)
        else {
          let phase = 0
          for (let i = 1; i < p.length; i++) {
            const a = p[i - 1],
              b = p[i],
              len = length(a, b)
            if (len < 0.05 || !((r.edge?.[i - 1] ?? 15) & 8)) continue
            for (let k = -phase; k < len; k += 9) {
              const left = Math.max(0, k),
                right = Math.min(len, k + 4.6)
              if (left < right)
                strip(
                  paint,
                  [mix3(a, b, left / len), mix3(a, b, right / len)],
                  0.14,
                  0.055,
                  h,
                  0xfff7df,
                  ground,
                )
            }
            phase = (phase + len) % 9
          }
        }
      }
    }
  }
  portalRoofs(city, height, road, paint)
  road.add(parent, asphalt(), 'streets', false)
  // A ramp that ends on the mainline lies at its level, and their two greys flickered. A stronger
  // polygon offset puts the mainline on top wherever they overlap, at any distance.
  trunk.add(parent, asphalt(-1.5, -2), 'trunk-streets', false)
  const bikeLights = cycleSurface()
  cycles.add(parent, bikeLights.mat, 'cycleways', false)
  paths.add(parent, pavers(), 'paths', false)
  paint.add(
    parent,
    surface({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -3 }),
    'paint',
    false,
  )
  works.add(parent, surface(), 'bridges')
  rails.add(parent, surface(), 'barrier-trim', false)
  return bikeLights
}
export function lots(parent: T.Object3D, city: City, height: Height) {
  const b = new Batch()
  for (const p of city.sports) {
    const [x, z] = p.xz
    // Replaced by the common track and four badminton courts in nambu.ts.
    if (x > -138 && x < -97 && z < -461 && z > -733) continue
    if (p.kind === 'yard' && schoolFields.some((f) => Math.hypot(x - f.x, z - f.z) < 4)) continue
    const field = p.kind === 'yard' || p.kind === 'soccer'
    if (p.kind === 'baseball' || p.kind === 'skateboard') continue
    const w = Math.min(field ? 65 : 25, p.w - 2),
      d = Math.min(field ? 39 : 13, p.d - 2)
    if (w < 6 || d < 3) continue
    const q = (i: number, j: number): Point => {
      const [u, , v] = local(x, 0, z, p.angle, i, j)
      return [u, height(u, v) + 0.14, v]
    }
    if (x > 20 && x < 150 && z < -200 && z > -270) {
      const under = (s: number, t: number, dy: number, c: number) => {
        const pt = (i: number, j: number): Point => {
          const p = q(i * s * 0.5, j * t * 0.5)
          p[1] -= dy
          return p
        }
        b.quad(pt(-1, -1), pt(-1, 1), pt(1, 1), pt(1, -1), c)
      }
      under(p.w + 0.5, p.d + 0.5, 0.087, field ? 0xa17e60 : 0xb25948)
      under(w - 0.61, d - 0.53, 0.046, field ? 0xccaa81 : 0x639d79)
      for (const s of [-1, 1]) {
        b.line(q(w * s * 0.5, -d / 2), q(w * s * 0.5, d / 2), 0.15, 0, 0xf4e7c8)
        b.line(q(-w / 2, d * s * 0.5), q(w / 2, d * s * 0.5), 0.15, 0, 0xf4e7c8)
      }
      continue
    }
    const line = (i: number, j: number, k: number, l: number) =>
      b.line(q(i, j), q(k, l), 0.18, 0, 0xfaf4d9)
    for (let k = -1; k <= 1; k += 2) {
      line(-w / 2, (d * k) / 2, w / 2, (d * k) / 2)
      line((w * k) / 2, -d / 2, (w * k) / 2, d / 2)
      if (field) {
        const s = clamp(d * 0.24, 2, 7)
        line((w / 2 - s) * k, -d / 4, (w / 2 - s) * k, d / 4)
        line((w * k) / 2, -d / 4, (w / 2 - s) * k, -d / 4)
        line((w * k) / 2, d / 4, (w / 2 - s) * k, d / 4)
        b.line(q((w * k) / 2, -3), q((w * k) / 2, 3), 0.1, 2, 0xedece1)
      } else line(-w / 2, d * k * 0.32, w / 2, d * k * 0.32)
    }
    line(0, -d / 2, 0, d / 2)
  }
  b.add(parent, surface(), 'courts', false)
}

/** A raised ramp lies on a raised ramp at least this much wider as on a mainline (c043 on 1177509853). */
const WIDER = 1.0
export const sinkHosts = (roads: Street[]) =>
  roads.filter(
    (r) =>
      (r.kind === 'motorway' || (r.kind === 'motorway_link' && r.raised)) &&
      surveyed(r) &&
      !r.tunnel &&
      !r.carried,
  )

/** Where a point lies inside a road's ribbon (`away` from its axis against half its width less `margin`) at its level
 * (`level`); gives the width of that road there. */
function inside(p: Point, m: Street, margin: number, level: number) {
  for (let j = 1; j < m.points.length; j++) {
    const a = m.points[j - 1],
      b = m.points[j]
    const dx = b[0] - a[0],
      dz = b[2] - a[2]
    const t = Math.min(
      1,
      Math.max(0, ((p[0] - a[0]) * dx + (p[2] - a[2]) * dz) / (dx * dx + dz * dz || 1)),
    )
    const away = Math.hypot(p[0] - a[0] - dx * t, p[2] - a[2] - dz * t)
    const wide = m.widths![j - 1] * (1 - t) + m.widths![j] * t
    if (away < wide / 2 - margin && Math.abs(p[1] - (a[1] + (b[1] - a[1]) * t)) < level) return wide
  }
  return 0
}

/** A ramp ribbon that lies on a mainline ribbon at the same level, 3 cm lower: the depth buffer
 * cannot tell the two greys apart from far above (stripes), and the offset of the mainline only
 * decides where the two differ by under a few millimetres. A raised ramp more than WIDER narrower
 * lies under a raised ramp the same way; `carriers` collects those hosts. */
export function sunk(r: Street, points: Point[], hosts: Street[], carriers?: Set<number>) {
  if (r.kind !== 'motorway_link' || !r.widths) return points
  return points.map((p, i): Point => {
    for (const m of hosts) {
      const link = m.kind !== 'motorway'
      if (m === r || (link && !r.raised)) continue
      for (let j = 1; j < m.points.length; j++) {
        const a = m.points[j - 1],
          b = m.points[j]
        const dx = b[0] - a[0],
          dz = b[2] - a[2]
        const t = Math.min(
          1,
          Math.max(0, ((p[0] - a[0]) * dx + (p[2] - a[2]) * dz) / (dx * dx + dz * dz || 1)),
        )
        const away = Math.hypot(p[0] - a[0] - dx * t, p[2] - a[2] - dz * t)
        const wide = m.widths![j - 1] * (1 - t) + m.widths![j] * t
        if (link && wide < r.widths![i] + WIDER) continue
        if (
          away < (wide + r.widths![i]) / 2 - 0.05 &&
          Math.abs(p[1] - (a[1] + (b[1] - a[1]) * t)) < 0.12
        ) {
          if (link) carriers?.add(m.id)
          return [p[0], p[1] - 0.03, p[2]]
        }
      }
    }
    return p
  })
}

/** Faces (`segment:side`) of a deck side that runs inside another deck at its level: the other deck covers it,
 * and a face would stand above a ramp drawn 3 cm under it (1177509853 in c043). Only kerbs profiles.py opened. */
export function innerFaces(r: SurveyedRoad, decks: SurveyedRoad[]) {
  const f = roadFrame(r),
    faces = new Set<string>()
  for (let i = 1; i < r.points.length; i++) {
    const s = (f.stations[i - 1] + f.stations[i]) / 2
    for (const side of [-1, 1]) {
      if (f.closed(s, side)) continue
      const k = f.at(s, side * f.half(s))
      if (decks.some((m) => m !== r && inside(k, m, 0.1, 0.12))) faces.add(`${i - 1}:${side}`)
    }
  }
  return faces
}

export function asphalt(factor = -1, units = -1) {
  const mat = surface({ polygonOffset: true, polygonOffsetFactor: factor, polygonOffsetUnits: units })
  mat.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec3 streetXYZ;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nstreetXYZ=position;')
    s.fragmentShader =
      'varying vec3 streetXYZ;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 point=streetXYZ.xz;
      float depth=length(vViewPosition);
      if(depth<230.){
        vec2 f=point*42.;
        vec3 p=fract(floor(f).xyx*vec3(.1031,.1030,.0973));
        p+=dot(p,p.yzx+33.33);
        float aggregate=fract((p.x+p.y)*p.z);
        float fine=1.-smoothstep(.24,1.3,max(fwidth(f.x),fwidth(f.y)));
        float stains=sin(.17*point.x+cos(.4*point.y))*sin(.35*point.y+.82*point.x);
        diffuseColor.rgb*=1.+.31*(aggregate-.5)*fine+.035*stains*(1.-smoothstep(65.,200.,depth));
      }
    `,
      )
  }
  return mat
}

export function pavers(sidewalk = false) {
  const mat = surface({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })
  mat.defines = sidewalk ? { SIDEWALK: 1 } : {}
  mat.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec2 paving;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      #ifdef SIDEWALK
        paving=position.xz;
      #else
        paving=uv;
      #endif
    `,
      )
    s.fragmentShader =
      'varying vec2 paving;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      float d=length(vViewPosition);
      if(d<105.){
        #ifdef SIDEWALK
          vec2 tiles=paving*vec2(2.,2.);
        #else
          vec2 tiles=paving*vec2(6.25,3.125);
        #endif
        vec2 aa=min(fwidth(tiles),vec2(.422))+.001;
        tiles.y+=mod(floor(tiles.x),2.)*.5;
        vec2 delta=abs(fract(tiles)-.5);
        vec2 joint=smoothstep(vec2(.47,.482)-aa*.55,vec2(.47,.482)+aa*.55,delta);
        vec3 p=fract(floor(tiles).xyx*vec3(.1031,.1030,.0973));
        p+=dot(p,p.yzx+33.33);
        float tint=fract((p.x+p.y)*p.z);
        float grit=fract(sin(dot(floor(paving*144.),vec2(8.127,4.943)))*4131.);
        float mortar=max(joint.x,joint.y);
        float f=mix(.795+.32*tint,.42,mortar*.8);
        diffuseColor.rgb*=mix(1.,f+(.086*grit-.043)*(1.-smoothstep(2.,14.,d)),1.-smoothstep(15.,83.,d));
      }
    `,
      )
  }
  return mat
}
