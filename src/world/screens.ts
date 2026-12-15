import { Path } from '../sim/path'
import type { City, Height, Point, Street } from '../model'
import { Batch } from './batch'
import type { Obstacles } from './collision'
import { northWays, southWays } from './roadDeck'
import { halfWidth, roadFrame, surveyed } from './surveyedRoad'
import { length, mix3, move, signedYaw } from './transport'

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
  const half = (r: Street, k: number) => (r.widths?.[k] ?? r.width) / 2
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
      const top = (q: Point) => move(q, angle, 0, h + 0.94, -1.018)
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
  const outer = [305952988, 305952974, 305952991, 305952980]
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
      if ((express && (p[0] < -253 || p[0] >= 175)) || (avenue && p[0] < -137) || (ramp && p[0] > 71))
        continue
      if (!((r.edge?.[j] ?? 15) & 2) && !(express && p[0] > 88 && p[0] < 132)) continue
      // The right kerb of the surveyed EAST is 10.4 m from its axis and then falls to 5.8 m at the c042 exit nose (x -17 to 10): the
      // exit lane runs through that gore, and the ramp's own screen (37377948) stands on its far side.
      if (r.id === 305952974 && p[0] > -17 && p[0] < 10) continue
      const theta = signedYaw(p, q)
      // the surveyed kerb, not the nominal width, and the wall ends at x -137 (street views)
      const offset = (v: Point, k: number) => move(v, theta, 0, 0, half(r, k) - 0.124)
      wall(offset(p, j), offset(q, j + 1), avenue ? 4.49 : ramp ? 5.84 : 7.93, j, avenue, avenue)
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
      const f = frames.get(q)!,
        u = Math.min(Math.max(local, 0), f.end)
      return f.at(u, -f.half(u), 0)
    }
    return { ...parts[0], points, widths, station, leftKind, open, deck, face }
  }
  // The median of the expressway: a noise wall on the concrete barrier from the river decks (x -535)
  // to the viaduct (x 173), a low barrier elsewhere. Both are read from the aerial and street views.
  divide(joined(westways), joined(eastways), true, false, ([x]) => x > -535 && x <= 173)
  divide(joined([659444609]), joined([659444610]), false)
  divide(joined(northWays), joined(southWays), false, true)
}
