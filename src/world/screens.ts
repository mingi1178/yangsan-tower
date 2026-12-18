import { Path } from '../sim/path'
import type { City, Height, Point, Street } from '../model'
import { Batch } from './batch'
import type { Obstacles } from './collision'
import { northWays, southWays } from './roadDeck'
import { halfWidth, insideRoad, read, roadFrame, surveyed } from './surveyedRoad'
import { length, mix3, move, signedYaw } from './transport'
import { trenchRise, trenchStations, trenches } from './trenches'

/** The outer noise screens of the expressway: the four surveyed ways, the stretch they cover, and the leaning top. */
export const OUTER_SCREEN = {
  ways: [305952988, 305952974, 305952991, 305952980],
  from: -253,
  to: 175,
  inset: 0.124,
  height: 7.93,
  rise: 0.94,
  lean: 1.018,
}
const halfOf = (r: Street, k: number) => {
  if (!r.widths) return r.width / 2
  const w = r.widths[k]
  if (w === undefined) throw new Error(`way ${r.id}: no surveyed width at point ${k}`)
  return w / 2
}
/** Whether segment j of an outer expressway way carries the outer screen. */
export function outerScreened(r: Street, j: number) {
  const x = r.points[j][0]
  if (!OUTER_SCREEN.ways.includes(r.id) || x < OUTER_SCREEN.from || x >= OUTER_SCREEN.to) return false
  // The right kerb of the surveyed EAST is 10.4 m from its axis and then falls to 5.8 m at the c042 exit nose (x -17 to 10): the
  // exit lane runs through that gore, and the ramp's own screen (37377948) stands on its far side.
  if (r.id === 305952974 && x > -17 && x < 10) return false
  return ((r.edge?.[j] ?? 15) & 2) !== 0 || (x > 88 && x < 132)
}
/** The foot line (a, b) of the outer screen on segment j of a surveyed way. */
export function outerScreenLine(r: Street, j: number): [Point, Point] {
  const theta = signedYaw(r.points[j], r.points[j + 1])
  const offset = (v: Point, k: number) => move(v, theta, 0, 0, halfOf(r, k) - OUTER_SCREEN.inset)
  return [offset(r.points[j], j), offset(r.points[j + 1], j + 1)]
}

/** Outer screens turn onto the ramp where the carriageways split. Use
 * drive-edge masks for every side except the divider between parallel ways. */
export function screens(
  city: City,
  poles: Batch,
  glass: Batch,
  mark: Batch,
  obs: Obstacles,
  height: Height,
) {
  const half = halfOf
  const wall = (a: Point, b: Point, h: number, id: number, clear: boolean, green = false) => {
    const angle = signedYaw(a, b),
      len = length(a, b)
    if (len < 0.042) return
    const edge = (y: number, depth: number, w: number, c: number) =>
      poles.beam(move(a, 0, 0, y, 0), move(b, 0, 0, y, 0), w, c, depth)
    const tinted = clear || id % 7 === 0
    const steel = green ? 0x567569 : 0x617573
    obs.add('noise-wall', a, b, 0.237, 0.37, h)
    edge(0.86, 1.07, 0.289, 0x7f8e8c)
    const low = green ? 1.2 : h * 0.42
    edge(low * 0.5 + 0.51, Math.max(0.2, low - 0.98), 0.196, 0x687d79)
    if (tinted)
      glass.quad(
        move(a, 0, 0, low, 0),
        move(a, 0, 0, h, 0),
        move(b, 0, 0, h, 0),
        move(b, 0, 0, low, 0),
        green ? 0x54766e : 0x628985,
      )
    else edge((h + low) * 0.5, h - low, 0.16, id % 4 === 0 ? 0xbebbb0 : 0xcac7bc)
    const n = Math.max(1, Math.round(len / 2.58))
    for (let j = 0; j < n; j++) {
      const main = j === 0
      poles.box(
        ...move(mix3(a, b, j / n), 0, 0, h * 0.5 + 0.33, 0),
        main ? 0.124 : 0.073,
        h - 0.56,
        main ? 0.281 : 0.226,
        steel,
        angle,
      )
    }
    for (let i = 1; i < 4; i++) edge((low * i) / 4, 0.054, 0.268, 0x445659)
    if (tinted) for (let i = 1; i < 4; i++) edge(low + ((h - low) * i) / 4, 0.075, 0.21, steel)
    edge(low, 0.095, 0.29, steel)
    edge(h, 0.132, 0.24, 0xa2aeab)
    if (h > 6) {
      const foot = (q: Point) => move(q, angle, 0, h, 0)
      const top = (q: Point) => move(q, angle, 0, h + OUTER_SCREEN.rise, -OUTER_SCREEN.lean)
      poles.quad(foot(a), top(a), top(b), foot(b), tinted ? 0x627876 : 0xd4d5c9, 0.59, 1)
      poles.beam(top(a), top(b), 0.114, 0xc1c6c2, 0.144)
      for (let i = 0; i < n; i++) {
        const q = mix3(a, b, i / n)
        poles.beam(foot(q), top(q), 0.097, steel, 0.18)
      }
    }
  }

  // The aerial shows both rows continuing across the portal. It is an
  // underpass, so a break in the projected road edges is not an opening here.
  const outer = OUTER_SCREEN.ways
  // every surveyed way of the two carriageways, in travel order (EAST towards the north-east, WEST back)
  const eastways = [305952968, ...outer, 275739734, 1177509825, 1177509854, 1177509831]
  const westways = [
    1177509830, 1177509855, 1177509853, 275739730, 275739729, 305952973, 305952970, 305952977,
    305952967,
  ]
  for (const r of city.roads) {
    const express = outer.includes(r.id),
      ramp = r.id === 37377948,
      avenue = r.id === 659444609
    if (!express && !ramp && !avenue) continue
    for (let j = 0; j < r.points.length - 1; j++) {
      const p = r.points[j],
        q = r.points[j + 1]
      if (
        express
          ? !outerScreened(r, j)
          : (avenue && p[0] < -137) || (ramp && p[0] > 71) || !((r.edge?.[j] ?? 15) & 2)
      )
        continue
      const theta = signedYaw(p, q)
      // the surveyed kerb, not the nominal width, and the wall ends at x -137 (street views)
      const offset = (v: Point, k: number) => move(v, theta, 0, 0, half(r, k) - OUTER_SCREEN.inset)
      wall(
        offset(p, j),
        offset(q, j + 1),
        avenue ? 4.49 : ramp ? 5.84 : OUTER_SCREEN.height,
        j,
        avenue,
        avenue,
      )
    }
  }
  const deckWays = new Set([892218811, 1500221268])
  const byId = (id: number) => city.roads.find((r) => r.id === id)!
  // Link the deck edges across the mapped variable-width median. Recomputing
  // its centre from the opposite roadway avoids a constant offset on bends.
  // A surveyed pair (`rail`) has a flush strip between its two yellow lines with a
  // steel W-beam guard rail on posts. Only the decks carry a low plinth under it.
  // `concrete` is the expressway median: one concrete barrier on the line between the two left kerb
  // faces, with a noise wall on it where `concrete(p)` says so. It is not the W-beam of `rail`.
  function divide(
    west: Joined,
    east: Joined,
    high: boolean,
    rail = false,
    concrete?: (p: Point) => boolean,
  ) {
    if (!west || !east) return
    const path = new Path(east.points)
    let prior: Point[] = []
    // Expressway faces are 0.4 to 2 m apart and a few overlap by survey noise (0.65 m at most, the error of two
    // kerbs: road_survey.py refuses more). The carriageways part where the gap passes 4.5 m. The c042 nose has
    // 4.09 m: the survey axis of 305952974 lies 0.79 m beyond the kerb middle there, so the face is 0.79 m
    // farther from the other side than the picture shows, and 4 m cut a hole of 9 m out of the wall.
    const OVERLAP = 0.7,
      PART = 4.5
    const faceGap = (i: number) => {
      const p = west.points[i],
        along = path.project(p[0], p[2])
      return length(p, path.at(along)) - half(west, i) - halfWidth(east, along)
    }
    if (concrete) {
      // The wall may end where the carriageways part, but no row inside it may drop out.
      const ok = west.points.map((_, i) => faceGap(i) > -OVERLAP && faceGap(i) < PART)
      for (let i = ok.indexOf(true); i < ok.lastIndexOf(true); i++) {
        const p = west.points[i]
        if (!ok[i] && concrete(p))
          throw new Error(
            `screens: median wall between ways ${west.id} (s ${west.station[i].toFixed(1)}) and ${east.id} (s ${path.project(p[0], p[2]).toFixed(1)}) ` +
              `has faces ${faceGap(i).toFixed(2)} m apart at (${p[0].toFixed(1)}, ${p[2].toFixed(1)}) (${-OVERLAP} to ${PART} m allowed)`,
          )
      }
    }
    for (const [i, p] of west.points.entries()) {
      const along = path.project(p[0], p[2])
      const q = path.at(along)
      const sep = length(p, q),
        c = mix3(p, q, 0.5)
      // the kerb faces of surveyed roads, otherwise the nominal widths
      const hw = half(west, i),
        he = halfWidth(east, along)
      // a surveyed pair has a kerbed median only where the faces are over 1.2 m apart
      // (the painted wedge at the c034 mouth is flush); the expressway pair has no survey
      // a surveyed pair runs between the real kerb faces, at the level of both roads
      const lf = rail ? west.face(west.station[i]) : p,
        rf = rail ? east.face(along) : q
      const apart = rail ? Math.hypot(lf[0] - rf[0], lf[2] - rf[2]) : sep - hw - he
      const fits = concrete
        ? apart > -OVERLAP && apart < PART
        : rail
          ? apart > 0.2 && apart < 4 && !west.open(west.station[i]) && !east.open(along)
          : west.widths
            ? apart > 1.2 && apart < 4
            : sep <= 15.8 && sep >= (west.width + east.width) * 0.46
      if (!fits) {
        // A row may drop out of a surveyed pair only where a run is open; any other gap is a survey slip.
        if (rail && !west.open(west.station[i]) && !east.open(along))
          throw new Error(
            `screens: rail row ${i} at (${p[0].toFixed(1)}, ${p[2].toFixed(1)}) has faces ${apart.toFixed(2)} m apart (0.2 to 4 m allowed)`,
          )
        prior = []
        continue
      }
      const l = rail ? lf : mix3(p, q, (concrete ? hw : hw - 0.1) / sep)
      const r = rail ? rf : mix3(q, p, (concrete ? he : he - 0.1) / sep)
      if (concrete) {
        for (let k = 0; k < 3; k++) c[k] = (l[k] + r[k]) / 2
      } else if (rail) {
        c[0] = (l[0] + r[0]) / 2
        c[1] = (l[1] + r[1]) / 2
        c[2] = (l[2] + r[2]) / 2
      } else {
        l[1] -= 0.055
        r[1] -= 0.055
      }
      if (prior.length) {
        const plinth = rail && (west.deck(west.station[i]) || east.deck(along))
        // the median is on the left of the northbound way, so the strip is wound the other way round
        if (rail) poles.quad(prior[1], prior[0], l, r, 0x747877)
        else if (!concrete || apart > 0.05)
          poles.quad(prior[0], prior[1], r, l, high ? 0x777870 : 0x655e52)
        if (rail) guardRail(prior[2], c, apart, plinth, i)
        else if (concrete?.(p)) wall(prior[2], c, 4.11, i, i % 6 === 2)
        else if (!(
          concrete &&
          apart >= 1.2 &&
          west.leftKind(west.station[i]) === 'deck' &&
          east.leftKind(along) === 'deck'
        ))
          poles.beam(prior[2], c, 0.35, 0xd4d3ca, 0.95)
        if (!high && !rail)
          for (const t of [0.15, 0.46, 0.77]) {
            const d = mix3(prior[2], c, t)
            mark.box(d[0], d[1] + 0.531, d[2], 0.46, 0.051, 0.31, 0xdba334, signedYaw(prior[2], c))
          }
      }
      prior = [l, r, c]
    }
  }
  /** A galvanised W-beam on both sides of posts every 2 m, with an amber reflector every 4 m. */
  function guardRail(a: Point, b: Point, apart: number, plinth: boolean, id: number) {
    const angle = signedYaw(a, b),
      len = length(a, b)
    if (len < 0.05) return
    const foot = plinth ? 0.15 : 0
    // the beams sit against the posts, close in where the strip is narrow
    const off = Math.min(0.09, Math.max(0.03, (apart - 0.14) / 2 - 0.04))
    if (plinth) poles.line(a, b, Math.max(0.3, apart - 0.06), foot, 0x98968c)
    for (const k of [-1, 1]) {
      const at = (q: Point, h: number): Point => move(q, angle, 0, foot + h, k * off)
      poles.beam(at(a, 0.62), at(b, 0.62), 0.07, 0xaab2b1, 0.31)
      for (const h of [0.52, 0.72]) poles.beam(at(a, h), at(b, h), 0.09, 0x8e9898, 0.05)
    }
    const n = Math.max(1, Math.round(len / 2))
    for (let j = 0; j < n; j++) {
      const q = mix3(a, b, j / n)
      poles.box(
        ...move(q, angle, 0, foot + 0.4, 0),
        0.1,
        0.8,
        Math.min(0.14, off * 2 + 0.04),
        0x838d8e,
        angle,
      )
      if ((id + j) % 2 === 0)
        poles.box(...move(q, angle, 0, foot + 0.84, 0), 0.1, 0.05, 0.06, 0xe8b432, angle)
    }
    obs.add(
      'median',
      move(a, 0, 0, foot, 0),
      move(b, 0, 0, foot, 0),
      Math.min(0.4, apart),
      0,
      foot + 0.82,
    )
  }
  type Joined = ReturnType<typeof joined>
  function joined(ids: number[]) {
    const parts = ids.map(byId)
    const points = parts.flatMap((q, i) => (i ? q.points.slice(1) : q.points))
    const widths = parts.every((q) => q.widths)
      ? parts.flatMap((q, i) => (i ? q.widths!.slice(1) : q.widths!))
      : undefined
    // station of every point along the joined chain, and the part that holds a station
    const station: number[] = [0],
      start: number[] = []
    for (const q of parts) {
      start.push(station[station.length - 1])
      for (let j = 1; j < q.points.length; j++)
        station.push(station[station.length - 1] + length(q.points[j - 1], q.points[j]))
    }
    const at = (s: number) => {
      let k = start.length - 1
      while (k > 0 && start[k] > s) k--
      return [parts[k], s - start[k]] as const
    }
    // a surveyed median side is open where a pocket or a crossing breaks the kerb
    const leftKind = (s: number) => {
      const [q, local] = at(s)
      let k = 'kerb'
      for (const [from, v] of q.marks?.sides?.left ?? []) if (from <= local + 0.01) k = v
      return k
    }
    const open = (s: number) => leftKind(s) === 'open'
    const deck = (s: number) => deckWays.has(at(s)[0].id)
    // the kerb face on the median side (`side` -1), at the level of the road there
    const frames = new Map<Street, ReturnType<typeof roadFrame>>()
    const face = (s: number): Point => {
      const [q, local] = at(s)
      if (!surveyed(q)) throw new Error(`screens: no surveyed kerb on way ${q.id} at s ${s.toFixed(1)}`)
      if (!frames.has(q)) frames.set(q, roadFrame(q, q.raised ? undefined : height))
      const f = frames.get(q)!
      // a station off either end of the way would be clamped onto it; 0.01 m is rounding
      if (!(local >= -0.01 && local <= f.end + 0.01))
        throw new Error(
          `screens: s ${s.toFixed(2)} is ${local.toFixed(2)} m along way ${q.id}, which is ${f.end.toFixed(2)} m long`,
        )
      const u = Math.min(Math.max(local, 0), f.end)
      return f.at(u, -f.half(u), 0)
    }
    return { ...parts[0], points, widths, station, leftKind, open, deck, face }
  }
  // The median of the expressway: a noise wall on the concrete barrier from the river decks (x -535)
  // to the viaduct (x 173), a low barrier elsewhere. Both are read from the aerial and street views.
  divide(joined(westways), joined(eastways), true, false, ([x]) => x > -535 && x <= 173)
  divide(joined([659444609]), joined([659444610]), false)
  divide(joined(northWays), joined(southWays), false, true)

  // c016 (south carriageway, one-way east) and c017 (north, one-way west), the surveyed pair
  // of 청운로 east of 양산대로. The stretches run along c016, from the median limits read on the
  // aerial and the street views; an open run of either left side (the 양산역로 junction, the U-turn
  // gap, the white-block gap) breaks a stretch. The kerb faces are -0.7 to 6 m apart.
  const MEDIAN_MAX = 6,
    MEDIAN_MIN = -0.7
  const orange = 0xd2472c,
    amber = 0xe8b432,
    black = 0x23282a
  type Island = [from: number, to: number, kind: 'planted' | 'posts' | 'rail' | 'cut']
  function island(west: Joined, east: Joined, stretches: Island[]) {
    const path = new Path(east.points),
      own = new Path(west.points)
    for (const [from, to, kind] of stretches) {
      const n = Math.max(1, Math.ceil((to - from) / 1.5))
      let prior: Point[] = []
      for (let i = 0; i <= n; i++) {
        const s = from + ((to - from) * i) / n
        const l = west.face(s)
        const along = path.project(l[0], l[2])
        const r = east.face(along)
        if (west.open(s) || east.open(along)) {
          prior = []
          continue
        }
        // signed along the left normal of the west way: negative where the faces have crossed
        const tan = own.tangent(s),
          apart = (r[0] - l[0]) * tan[2] - (r[2] - l[2]) * tan[0]
        if (apart < MEDIAN_MIN || apart > MEDIAN_MAX)
          throw new Error(
            `screens: ${kind} median between ways ${west.id} (s ${s.toFixed(1)}) and ${east.id} (s ${along.toFixed(1)}) has faces ${apart.toFixed(2)} m apart (${MEDIAN_MIN} to ${MEDIAN_MAX} m allowed) at (${l[0].toFixed(1)}, ${l[2].toFixed(1)})`,
          )
        const c = mix3(l, r, 0.5)
        if (prior.length) {
          const [pl, pr, pc] = prior
          const top = kind === 'planted' ? 0.1 : 0.03
          const lift = (p: Point): Point => [p[0], p[1] + top, p[2]]
          const up = (p: Point): Point => [p[0], p[1] + top + 0.012, p[2]]
          if (apart > 0.05) {
            // the median is on the left of c016, so the strip is wound as for the expressway rail
            const color = kind === 'planted' ? 0x5d7a43 : kind === 'posts' ? 0xb9a888 : 0x747877
            poles.quad(lift(pr), lift(pl), lift(l), lift(r), color)
          }
          if (kind === 'cut' && apart > 0.05) {
            // a low yellow and black striped kerb band across the strip
            const m = Math.max(1, Math.round(length(pc, c) / 0.57))
            for (let k = 0; k < m; k++) {
              const x0 = mix3(pl, l, k / m),
                x1 = mix3(pl, l, (k + 1) / m),
                y0 = mix3(pr, r, k / m),
                y1 = mix3(pr, r, (k + 1) / m)
              // 1.2 cm over the strip: on a slope the two triangulations of the strip would cut through the bands
              poles.quad(up(y0), up(x0), up(x1), up(y1), (i + k) % 2 ? black : amber)
            }
          }
          if (kind === 'rail' || kind === 'cut') guardRail(pc, c, Math.max(apart, 0.3), false, i)
        }
        prior = [l, r, c]
      }
      if (kind !== 'posts') continue
      // orange delineators on the flush yellow strip, every 3 m, with two white bands
      const count = Math.max(1, Math.round((to - from) / 3))
      for (let i = 0; i <= count; i++) {
        const s = from + ((to - from) * i) / count
        const l = west.face(s)
        const r = east.face(path.project(l[0], l[2]))
        if (west.open(s) || east.open(path.project(l[0], l[2]))) continue
        const c = mix3(l, r, 0.5)
        poles.cylinder(c[0], c[1], c[2], 0.11, 0.05, black, 8)
        poles.cylinder(c[0], c[1] + 0.04, c[2], 0.045, 0.71, orange, 7, 0.038)
        for (const h of [0.44, 0.6]) poles.cylinder(c[0], c[1] + h, c[2], 0.049, 0.075, 0xf4f1e6, 7)
      }
    }
  }
  const surveyedFrame = (way: number) => {
    const r = byId(way)
    if (!surveyed(r)) throw new Error(`screens: way ${way} has no surveyed kerbs`)
    return roadFrame(r, r.raised ? undefined : height)
  }
  /** A retaining wall with a coping and a steel pipe rail along one side of a surveyed road that runs in a cut.
   * The wall stands up to the kerb of the at-grade road `beside` it (its edge on `beside[1]`) or to the ground behind it,
   * whichever is higher, and the coping runs back to that kerb so no slot opens over the cut. */
  function trench(
    way: number,
    side: -1 | 1,
    [from, to]: [number, number],
    minWall: number,
    beside: readonly [number, -1 | 1],
  ) {
    const f = surveyedFrame(way)
    insideRoad(way, 'screens: trench', from, to, f.end)
    const g = surveyedFrame(beside[0]),
      gp = new Path(g.r.points)
    const n = trenchStations(from, to).length - 1
    type Station = {
      foot: Point
      top: Point
      back: Point
      rail: Point
      rise: number
      s: number
      h: number
    }
    let prior: Station | undefined
    // The kerb of the road beside the cut at the foot of a station, and how high the wall stands there.
    const rising = trenchRise(f, g, gp, side, beside, height)
    // The wall stands only where the higher of the ground behind the road and the kerb of the at-grade road beside it is
    // over half a metre above the road; the other stations draw nothing. Say how many may do so (`minWall` of the n + 1 must have a wall).
    let walled = 0
    for (let i = 0; i <= n; i++) {
      const s = from + ((to - from) * i) / n
      const { h, foot, e, near, rise } = rising(s)
      if (rise < 0.5) {
        prior = undefined
        continue
      }
      const top: Point = [foot[0], foot[1] + rise, foot[2]]
      const back = near ? ([e[0], top[1], e[2]] as Point) : f.at(s, side * (h + 0.78), 0)
      back[1] = top[1]
      const rail: Point = [foot[0], foot[1] + rise + 0.9, foot[2]]
      const here = { foot, top, back, rail, rise, s, h }
      if (prior) {
        const [a, b] = side > 0 ? [prior, here] : [here, prior]
        poles.quad(a.foot, a.top, b.top, b.foot, 0xf1e9d6, 0.66)
        poles.quad(a.top, a.back, b.back, b.top, 0xbdbab0)
        for (const k of [1, 0.5]) {
          const lift = (q: Point): Point => [q[0], q[1] - 0.9 * (1 - k), q[2]]
          poles.beam(lift(prior.rail), lift(rail), 0.06, 0xaab2b1, 0.06)
        }
        // three yellow pipes 8 cm in front of the tile, where the wall is tall enough
        for (const row of [1.2, 2.4, 3.6]) {
          if (prior.rise < row + 0.3 || rise < row + 0.3) continue
          const pipe = (st: Station): Point => {
            const q = f.at(st.s, side * (st.h + 0.24), 0)
            return [q[0], st.foot[1] + row, q[2]]
          }
          poles.beam(pipe(prior), pipe(here), 0.09, 0xe8b432, 0.09)
        }
        obs.add('barrier', prior.top, top, 0.5, 0, 0.9)
      }
      prior = here
      walled++
    }
    if (walled < minWall)
      throw new Error(
        `screens: trench on way ${way} side ${side} has a wall at ${walled} of ${n + 1} stations between s ${from} and ${to} (at least ${minWall} wanted)`,
      )
    // posts of the pipe rail every 3 m
    const posts = Math.max(1, Math.round((to - from) / 3))
    for (let i = 0; i <= posts; i++) {
      const s = from + ((to - from) * i) / posts
      const { h, rise } = rising(s)
      if (rise < 0.5) continue
      const q = f.at(s, side * (h + 0.55), rise - 0.05)
      poles.cylinder(q[0], q[1], q[2], 0.04, 0.95, 0xaab2b1, 6)
    }
  }
  /** Yellow and black bands across the top of a kerb. */
  function stripeKerb(way: number, side: -1 | 1, [from, to]: [number, number]) {
    const f = surveyedFrame(way)
    insideRoad(way, 'screens: striped kerb', from, to, f.end)
    // the bands lie on a kerb: every 2 m of the stretch must be a kerb side of the survey
    for (let s = from; s <= to + 0.01; s += 2) {
      const kind = f.kind(Math.min(s, to), side)
      if (kind !== 'kerb')
        throw new Error(
          `screens: striped kerb on way ${way} at s ${s.toFixed(1)} has a ${kind} side, not a kerb`,
        )
    }
    const m = Math.max(1, Math.round((to - from) / 0.57))
    for (let k = 0; k < m; k++) {
      const a = from + ((to - from) * k) / m,
        b = from + ((to - from) * (k + 1)) / m
      const at = (u: number, t: number) => f.at(u, side * (f.half(u) + t), 0.141)
      poles.quad(at(a, 0), at(a, 0.3), at(b, 0.3), at(b, 0), k % 2 ? black : amber)
    }
  }
  /** Orange delineator posts along the double yellow line that parts c017 from the c063 ramp beside it. */
  function delineators(way: number, [from, to]: [number, number]) {
    const f = surveyedFrame(way)
    const yellow = (f.marks.lines ?? []).filter(
      ([kind, rows]) => kind === 'yellow' && rows[0][0] <= from + 20,
    )
    if (yellow.length !== 2)
      throw new Error(`screens: way ${way} has ${yellow.length} yellow lines at its c063 pair`)
    const n = Math.round((to - from) / 2.9)
    for (let i = 0; i <= n; i++) {
      const s = from + ((to - from) * i) / n
      const t = (read(yellow[0][1], s) + read(yellow[1][1], s)) / 2
      const c = f.at(s, t, 0)
      poles.cylinder(c[0], c[1], c[2], 0.11, 0.05, black, 8)
      poles.cylinder(c[0], c[1] + 0.04, c[2], 0.045, 0.71, orange, 7, 0.038)
      for (const h of [0.44, 0.6]) poles.cylinder(c[0], c[1] + h, c[2], 0.049, 0.075, 0xf4f1e6, 7)
    }
  }
  // the cut down to the 다방지하차도: the walls stand on the outer side of both carriageways
  // 44 of 76 stations and 42 of 46 have a wall today: it stands up to the at-grade road beside the cut, and the
  // stations at the shallow west end of the cut (the ground under 0.5 m above the road) have none
  for (const { way, side, span, minWall, beside } of trenches)
    trench(way, side, [...span], minWall, beside)
  // yellow and black striped kerb along the right kerb of both full cuts
  stripeKerb(275735653, 1, [381, 530])
  stripeKerb(170417862, 1, [0, 90])
  delineators(170417862, [100, 178])
  island(joined([488866617, 275735653]), joined([170417862, 800631678]), [
    [0, 148, 'planted'],
    [150, 247.1, 'posts'],
    [352.1, 598, 'planted'],
    [598, 700, 'rail'],
    [700, 798, 'cut'],
  ])
}
