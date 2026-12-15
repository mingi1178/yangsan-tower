import { Path } from '../sim/path'
import type { City, Point, Street } from '../model'
import { Batch } from './batch'
import type { Obstacles } from './collision'
import { halfWidth } from './surveyedRoad'
import { length, mix3, move, signedYaw } from './transport'

/** Outer screens turn onto the ramp where the carriageways split. Use
 * drive-edge masks for every side except the divider between parallel ways. */
export function screens(city: City, poles: Batch, glass: Batch, mark: Batch, obs: Obstacles) {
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
      const theta = signedYaw(p, q)
      // the surveyed kerb, not the nominal width, and the wall ends at x -137 (street views)
      const offset = (v: Point, k: number) => move(v, theta, 0, 0, half(r, k) - 0.124)
      wall(offset(p, j), offset(q, j + 1), avenue ? 4.49 : ramp ? 5.84 : 7.93, j, avenue, avenue)
    }
  }
  const byId = (id: number) => city.roads.find((r) => r.id === id)!
  // Link the deck edges across the mapped variable-width median. Recomputing
  // its centre from the opposite roadway avoids a constant offset on bends.
  function divide(west: Street, east: Street, high: boolean) {
    if (!west || !east) return
    const path = new Path(east.points)
    let prior: Point[] = []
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
      const apart = sep - hw - he
      const fits = west.widths
        ? apart > 1.2 && apart < 4
        : sep <= 15.8 && sep >= (west.width + east.width) * 0.46
      if (!fits) {
        prior = []
        continue
      }
      const l = mix3(p, q, (hw - 0.1) / sep)
      const r = mix3(q, p, (he - 0.1) / sep)
      l[1] -= 0.055
      r[1] -= 0.055
      if (prior.length) {
        poles.quad(prior[0], prior[1], r, l, high ? 0x777870 : 0x655e52)
        if (high && p[0] > -252) wall(prior[2], c, 4.11, i, i % 6 === 2)
        else poles.beam(prior[2], c, 0.35, 0xd4d3ca, 0.95)
        if (!high)
          for (const t of [0.15, 0.46, 0.77]) {
            const d = mix3(prior[2], c, t)
            mark.box(d[0], d[1] + 0.531, d[2], 0.46, 0.051, 0.31, 0xdba334, signedYaw(prior[2], c))
          }
      }
      prior = [l, r, c]
    }
  }
  function joined(ids: number[]) {
    const parts = ids.map(byId)
    return { ...parts[0], points: parts.flatMap((q, i) => (i ? q.points.slice(1) : q.points)) }
  }
  const west = joined([275739729, 305952973, 305952970, 305952977])
  west.points = west.points.filter(([x]) => x <= 173)
  divide(west, joined(outer), true)
  divide(byId(659444609), byId(659444610), false)
}
