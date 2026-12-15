import * as T from 'three'
import type { Point } from '../model'
import { Batch } from './batch'
import { label } from './signs'
import site from '../../data/overrides/station.json'

// Namyangsan from Megi-ro, the plaza at Exit 1 and the east bank. Heights are
// metres above the rail and good to a third of a metre. Five roofs of one
// curvature stand at three levels. Towards the street the shoulders continue
// the eaves of the wings, towards the river those of the hall.
interface Bay {
  /** Crest of the roof and its distance from the axis, towards the river. */
  crest: number
  axis: number
}
const wing: Bay = { crest: 9.09, axis: -2 }
const shoulder: Bay = { crest: 11.43, axis: 4.4 }
const hall: Bay = { crest: 13.24, axis: -2 }
export const BAYS = [wing, shoulder, hall, shoulder, wing]
const CURVE = 0.015
export const EAVE = 11.45
/** The rounded casing of the eaves begins here. */
const CASING = 8.3
const FRONT = 10.1
/** Underside of the cladding of the concourse, and of the northern wing. */
export const SKIRT = -6.14
export const APRON = -2.05
/** Underside of the floor of the concourse. The cladding hides its girders. */
export const FLOOR = -5.24
const { roof } = site
/** Walls between and at the ends of the bays. Every roof overhangs them. */
export const WALLS = [
  roof[0] + 2.4,
  roof[1] + 1.1,
  roof[2] + 1.2,
  roof[3] - 1.2,
  roof[4] - 1.1,
  roof[5] - 2.4,
]
// Panels, windows and the glass of the hall keep to a grid of 1.5 m on either side
// of the footbridge, with eight narrower bays above its mouth.
const grid = (i: number) => (Math.abs(i) < 4 ? 4.55 + 1.36 * i : (i < 0 ? 5.1 : 4) + 1.5 * i)
// Courses of the cladding on either side. Every line carries a thin shelf.
const WEST = [SKIRT, -5.05, -4.03, -3.03, APRON, -1.11, -0.18, 0.82, 1.82, 2.78, 3.69, 4.6, 5.48]
const CROWN = [5.48, 6.45, 7.4, 8.35, 9.2]
const WING = [-2.3, -1.35, -0.28, 0.8, 1.87, 3.5, 3.8]
const SHOULDER = [-1.85, -0.98, -0.1, 0.84, 1.78, 2.72, 3.66, 4.6, 5.55, 6.85, 8.1]
const panel = 0xd8d6d2,
  joint = 0xa8a49c,
  fin = 0xe4e1db,
  casing = 0xb7b0a5,
  white = 0xe9eae6,
  inox = 0xb7c3c8,
  blue = 0x2a5f86,
  teal = 0x559dab,
  dark = 0x2b3a44

interface Kit {
  station: T.Group
  b: Batch
  frame: Batch
  glazing: Batch
  lamp: Batch
}
const vault = (bay: Bay, v: number) => bay.crest - CURVE * (v - bay.axis) ** 2
const soffit = (bay: Bay, side: number) => vault(bay, side * EAVE) - 0.75
/** Lower chord of the trusses. It follows the soffits from eave to eave. */
export function ceiling(u: number, v = 0) {
  const k = Math.max(0, Math.min(BAYS.length - 1, roof.findIndex((end) => u < end) - 1))
  const west = soffit(BAYS[k], -1),
    east = soffit(BAYS[k], 1)
  return (west + east) / 2 - 0.1 + ((east - west) * v) / (2 * FRONT)
}

export function stationShell(station: T.Group, b: Batch, frame: Batch, glazing: Batch, lamp: Batch) {
  const k: Kit = { station, b, frame, glazing, lamp }
  BAYS.forEach((bay, i) => {
    covering(k, bay, i ? Math.min(roof[i], WALLS[i]) : roof[0], Math.max(roof[i + 1], WALLS[i + 1]))
    trusses(k, WALLS[i], WALLS[i + 1])
  })
  const [south, first, left, right, second, north] = WALLS
  body(k, south, second, north)
  const lean = (from: number, reach: number) => (t: number) => from + reach * t
  const bow = (from: number, reach: number) => (t: number) => from + reach * (1 - Math.sqrt(1 - t * t))
  const apron = WEST.slice(WEST.indexOf(APRON))
  // Street side. The louvres run on across two strips of windows. Over the
  // wings the upper strip leans at its inner end, over the shoulders it curves.
  facade(k, -1, south, first, WEST, wing, [
    { low: -4.03, high: APRON, ends: [lean(grid(-56), 0), lean(grid(-40), 0)], bars: [-3.55] },
    { low: 1.82, high: 5.48, ends: [lean(grid(-58), 0), lean(grid(-41), -2.3)], bars: [2.25] },
  ])
  facade(k, -1, first, left, WEST, shoulder, [
    { low: -5.05, high: APRON, ends: [lean(grid(-38), 0), lean(grid(-16), 0)], bars: [-3.55] },
    { low: -0.18, high: 5.48, ends: [lean(grid(-38), 0), bow(grid(-16), -2.7)], bars: [2.25] },
  ])
  facade(k, -1, right, second, WEST, shoulder, [
    { low: -5.05, high: APRON, ends: [lean(grid(16), 0), lean(grid(37), 0)], bars: [-3.55] },
    { low: -0.18, high: 5.48, ends: [bow(grid(16), 2.7), lean(grid(37), 0)], bars: [2.25] },
  ])
  facade(k, -1, second, north, apron, wing, [
    { low: 1.82, high: 5.48, ends: [lean(grid(40), 2.3), lean(grid(62), 0)], bars: [2.25] },
  ])
  // River side. Only a slit lights the wings.
  const slit = (from: number, to: number): Pane => ({
    low: 1.87,
    high: 3.5,
    ends: [lean(from, 0), lean(to, 0)],
    bars: [2.7],
  })
  const inner = (pane: Pane, end: 0 | 1, reach: number): Pane => {
    pane.ends[end] = lean(pane.ends[end](0), reach)
    return pane
  }
  facade(k, 1, south, first, WING, wing, [inner(slit(south + 3.1, first - 1.9), 1, -1.5)])
  facade(k, 1, first, left, SHOULDER, shoulder, [
    { low: -0.1, high: 5.55, ends: [lean(first + 3.4, 0), bow(left - 0.6, -3)] },
  ])
  facade(k, 1, right, second, SHOULDER, shoulder, [
    { low: -0.1, high: 5.55, ends: [bow(right + 0.6, 3), lean(second - 3.4, 0)] },
  ])
  facade(k, 1, second, north, WING, wing, [inner(slit(second + 1.9, north - 2.1), 0, 1.5)])
  // At the south end the cladding returns round the corner in full height.
  for (let j = 1; j < 5; j++) {
    const [y0, y1] = [WEST[j - 1], Math.min(WEST[j], WING[0])]
    b.quad(
      [south, y0, FRONT],
      [south, y1, FRONT],
      [south + 4.4, y1, FRONT],
      [south + 4.4, y0, FRONT],
      panel,
    )
    frame.box(south + 2.2, y0, FRONT + 0.15, 4.4, 0.07, 0.31, fin)
  }
  streetFront(k, left, right)
  riverFront(k, left, right)
  gable(k, first, wing, shoulder)
  gable(k, left, shoulder, hall)
  gable(k, right, shoulder, hall)
  gable(k, second, wing, shoulder)
  portal(k, south, -1, WEST)
  portal(k, north, 1, apron)
}

/** White sheets between two grey casings, which bend down over the eaves. */
function covering({ b, frame }: Kit, bay: Bay, from: number, to: number) {
  const at = (u: number, v: number, y = 0): Point => [u, vault(bay, v) + y, v]
  const slices = 12,
    step = (2 * CASING) / slices
  for (let i = 0; i < slices; i++) {
    const v = i * step - CASING
    b.quad(at(from, v), at(from, v + step), at(to, v + step), at(to, v), 0xe8e9e5)
    for (const u of [from + 0.06, to - 0.06])
      frame.beam(at(u, v, -0.1), at(u, v + step, -0.1), 0.12, white, 0.3)
  }
  const seams = Math.round((to - from) / 1.45)
  for (let j = 1; j < seams; j++) {
    const u = from + (j * (to - from)) / seams
    for (let i = 0; i < slices; i += 2)
      frame.beam(at(u, i * step - CASING, 0.02), at(u, (i + 2) * step - CASING, 0.02), 0.05, 0xc3c6c4)
  }
  for (const side of [-1, 1]) {
    const low = soffit(bay, side)
    const top = (v: number) => vault(bay, side * v)
    const section: [number, number][] = [
      [CASING, top(CASING) + 0.04],
      [10.7, top(10.7) + 0.04],
      [11.22, top(11.22) - 0.08],
      [EAVE, low + 0.4],
      [11.25, low + 0.08],
      [10.7, low],
      [CASING, low + 0.28],
    ]
    const edge = (u: number, i: number): Point => [u, section[i][1], side * section[i][0]]
    for (let i = 1; i < section.length; i++)
      b.quad(
        edge(from, i - 1),
        edge(from, i),
        edge(to, i),
        edge(to, i - 1),
        i === 1 ? 0xcbc7bf : casing,
      )
    // White plates close the casing at both ends of the roof.
    for (const u of [from, to])
      for (let i = 2; i < section.length; i++) b.tri(edge(u, 0), edge(u, i - 1), edge(u, i), white)
    for (let j = 2; j < seams; j += 2) {
      const u = from + (j * (to - from)) / seams
      for (let i = 2; i < 6; i++) frame.beam(edge(u, i - 1), edge(u, i), 0.035, 0x8f897f, 0.02)
    }
  }
}

function trusses({ frame }: Kit, from: number, to: number) {
  const n = Math.round((to - from) / 5.8),
    mid = (from + to) / 2
  const bay = BAYS[WALLS.indexOf(from)]
  const chord = (u: number, v: number): Point => [u, ceiling(mid, v), v]
  // Lighting beams along both edges of the platforms hang from the trusses.
  const hang = (v: number) => Math.min(6.08, ceiling(mid, v) - 0.16)
  for (const v of [-9.8, -4.64, 4.64, 9.8]) frame.box(mid, hang(v), v, to - from, 0.18, 0.32, 0xb1b9bd)
  for (let j = 0; j < n; j++) {
    const u = from + ((j + 0.5) * (to - from)) / n
    frame.beam(chord(u, -FRONT), chord(u, FRONT), 0.11, 0xbdbfb8)
    for (let i = -4; i < 4; i++) {
      const v = (i * FRONT) / 4,
        crown: Point = [u, vault(bay, v + FRONT / 8) - 0.07, v + FRONT / 8]
      frame.beam(chord(u, v), crown, 0.08, 0xc8c9bd)
      frame.beam(crown, chord(u, v + FRONT / 4), 0.08, 0xc8c9bd)
    }
    for (const v of [-4.64, 4.64])
      frame.box(
        u,
        (hang(v) + ceiling(mid, v)) / 2,
        v,
        0.06,
        ceiling(mid, v) - hang(v) + 0.1,
        0.06,
        0xb1b9bd,
      )
  }
}

/** Concourse under the platforms. Towards the river its foot stands back. */
function body({ b, frame, glazing }: Kit, south: number, end: number, north: number) {
  const fill = (u0: number, u1: number, y0: number, y1: number, v0: number, v1: number, c: number) =>
    b.box((u0 + u1) / 2, (y0 + y1) / 2, (v0 + v1) / 2, u1 - u0, y1 - y0, v1 - v0, c)
  const cream = 0xcac5b9,
    recess = 6.3
  fill(south + 0.1, end, FLOOR, -0.35, 0.1 - FRONT, recess, cream)
  fill(south + 0.1, end, SKIRT, FLOOR, recess - 0.3, recess, cream)
  fill(end - 0.3, end, SKIRT, FLOOR, 0.1 - FRONT, recess - 0.3, cream)
  fill(south + 0.1, end, WING[0] + 0.15, -0.35, recess, FRONT - 0.1, cream)
  fill(end, north - 0.1, APRON + 0.08, -0.35, 0.1 - FRONT, FRONT - 0.1, 0xd6d1c4)
  glazing.quad(
    [south + 0.2, SKIRT + 0.3, recess + 0.03],
    [south + 0.2, WING[0] + 0.12, recess + 0.03],
    [end - 0.1, WING[0] + 0.12, recess + 0.03],
    [end - 0.1, SKIRT + 0.3, recess + 0.03],
    0x27323a,
  )
  for (let u = south + 3; u < end; u += 3)
    frame.box(u, (SKIRT + WING[0]) / 2, recess + 0.06, 0.12, WING[0] - SKIRT, 0.06, 0x59646a)
  // A water pipe hangs along the street side of the car park.
  frame.beam([south + 1, SKIRT - 0.2, -9.5], [end - 1, SKIRT - 0.2, -9.5], 0.17, 0xd5d0c6)
}

/** A strip of windows. Both ends are given from the bottom (0) to the top (1). */
interface Pane {
  low: number
  high: number
  ends: [(t: number) => number, (t: number) => number]
  bars?: number[]
}

/** Pale panels between projecting shelves, with a strip of dark glass under the eave. */
function facade(
  k: Kit,
  side: number,
  from: number,
  to: number,
  lines: number[],
  bay: Bay,
  panes: Pane[],
) {
  const { b, frame, glazing, lamp } = k
  const mid = (from + to) / 2,
    w = to - from
  const at = (u: number, y: number, out = 0): Point => [u, y, side * (FRONT + out)]
  const sheet = (
    batch: Batch,
    y0: number,
    y1: number,
    a: number[],
    z: number[],
    out: number,
    c: number,
  ) => batch.quad(at(a[0], y0, out), at(a[1], y1, out), at(z[1], y1, out), at(z[0], y0, out), c)
  const top = lines[lines.length - 1]
  const joints = Array.from({ length: 130 }, (_, i) => grid(i - 65)).filter(
    (u) => u > from + 0.1 && u < to - 0.1,
  )
  for (const u of joints)
    sheet(b, lines[0], top, [u - 0.02, u - 0.02], [u + 0.02, u + 0.02], 0.012, joint)
  for (let j = 1; j < lines.length; j++) {
    const y0 = lines[j - 1],
      y1 = lines[j]
    const pane = panes.find((p) => p.low < y1 - 0.01 && p.high > y0 + 0.01)
    if (!pane) {
      sheet(b, y0, y1, [from, from], [to, to], 0, panel)
      continue
    }
    const t = [y0, y1].map((y) => (y - pane.low) / (pane.high - pane.low))
    const [a, z] = pane.ends.map((end) => t.map(end))
    sheet(b, y0, y1, [from, from], a, 0, panel)
    sheet(b, y0, y1, z, [to, to], 0, panel)
    // The glass reaches behind the panels, no gap shows from the platform.
    sheet(
      glazing,
      y0,
      y1,
      a.map((u) => u - 0.04),
      z.map((u) => u + 0.04),
      0.02,
      blue,
    )
  }
  for (const y of lines.slice(0, -1)) frame.box(mid, y, side * (FRONT + 0.15), w, 0.07, 0.31, fin)
  for (const { low, high, ends, bars = [] } of panes) {
    const [a, z] = ends.map((end) => end(0))
    for (const u of joints) {
      // A curved or leaning end cuts the last mullions short.
      let t = 0
      while (t < 1 && u > ends[0](t) + 0.1 && u < ends[1](t) - 0.1) t += 0.125
      if (t > 0)
        sheet(
          frame,
          low,
          low + (high - low) * t,
          [u - 0.03, u - 0.03],
          [u + 0.03, u + 0.03],
          0.03,
          0x1d3140,
        )
    }
    for (const y of bars) {
      const t = (y - low) / (high - low)
      const u0 = ends[0](t),
        u1 = ends[1](t)
      frame.box((u0 + u1) / 2, y, side * (FRONT + 0.15), u1 - u0, 0.07, 0.31, fin)
    }
    // A line of light behind the glass. By day it passes for one more louvre.
    const light = [ends[0](0.7) + 1.5, ends[1](0.7) - 1.5]
    lamp.box(
      (light[0] + light[1]) / 2,
      low + (high - low) * 0.7,
      side * (FRONT + 0.045),
      light[1] - light[0],
      0.06,
      0.02,
      0xb9c4b4,
    )
    // Posts and rails seen from the platform.
    if (low < -1) continue
    for (let u = Math.max(a, ends[0](1)) + 0.4; u < Math.min(z, ends[1](1)); u += 2.6)
      frame.box(u, (low + high) / 2, side * (FRONT - 0.09), 0.07, high - low, 0.09, inox)
    for (const y of [low, (low + high) / 2, high])
      frame.box((a + z) / 2, y, side * (FRONT - 0.1), z - a, 0.06, 0.09, inox)
  }
  clerestory(k, side, from, to, top, top + 0.35, soffit(bay, side) + 0.03)
}

/** Dark glass over a heavier sill. Slanting struts prop the eave on it. */
function clerestory(
  { frame, glazing }: Kit,
  side: number,
  from: number,
  to: number,
  base: number,
  sill: number,
  head: number,
) {
  const mid = (from + to) / 2,
    w = to - from,
    face = side * FRONT
  frame.box(mid, (base + sill) / 2, side * (FRONT + 0.15), w, sill - base, 0.33, fin)
  glazing.quad([from, sill, face], [from, head, face], [to, head, face], [to, sill, face], dark)
  const n = Math.round(w / 1.45)
  for (let j = 0; j <= n; j++) {
    const u = from + (j * w) / n
    frame.box(u, (sill + head) / 2, side * (FRONT + 0.03), 0.06, head - sill, 0.07, 0xa4abaa)
    if (j % 3 !== 1) continue
    const size = j % 6 === 1 ? 0.2 : 0.09
    frame.beam([u, sill - 0.05, side * (FRONT + 0.2)], [u, head + 0.05, side * 11.05], size, white)
  }
  frame.box(mid, sill + 0.33, side * (FRONT + 0.03), w, 0.05, 0.06, 0xa4abaa)
}

/** Glass of the hall over the street. Slender tubes bow out in front of it,
 * except over the footbridge where the name of the station stands. */
function streetFront(k: Kit, left: number, right: number) {
  const { station, b, frame, glazing, lamp } = k
  const modules = 14,
    from = grid(-modules),
    to = grid(modules),
    mid = (from + to) / 2
  const base = WEST[1],
    head = CROWN[CROWN.length - 1]
  const lines = [...WEST, ...CROWN.slice(1)]
  for (const [a, z] of [
    [left, from],
    [to, right],
  ]) {
    for (let j = 1; j < lines.length; j++)
      b.quad(
        [a, lines[j - 1], -FRONT],
        [a, lines[j], -FRONT],
        [z, lines[j], -FRONT],
        [z, lines[j - 1], -FRONT],
        panel,
      )
    for (const y of lines.slice(0, -1)) frame.box((a + z) / 2, y, -FRONT - 0.15, z - a, 0.07, 0.31, fin)
    frame.box((a + z) / 2, (SKIRT + head) / 2, -FRONT - 0.01, 0.04, head - SKIRT, 0.02, joint)
  }
  const plate = (
    batch: Batch,
    a: number,
    z: number,
    y0: number,
    y1: number,
    out: number,
    c: number,
    s = 1,
  ) =>
    batch.quad(
      [a, y0, -FRONT - out],
      [a, y1, -FRONT - out],
      [z, y1, -FRONT - out],
      [z, y0, -FRONT - out],
      c,
      s,
    )
  plate(b, from, to, SKIRT, base, 0, panel)
  const bare = 5.07,
    lintel = 0.35
  plate(glazing, from, mid - bare, base, lintel, 0, teal, 0.72)
  plate(glazing, mid + bare, to, base, lintel, 0, teal, 0.72)
  plate(glazing, from, to, lintel, head, 0, teal, 0.9)
  frame.box(mid, SKIRT, -FRONT - 0.06, to - from, 0.07, 0.14, fin)
  // Pale panels close the front round the mouth of the footbridge.
  plate(b, mid - bare, mid + bare, base, lintel, 0, 0xdad6cf)
  for (const y of [-1.11, -0.2]) frame.box(mid, y, -FRONT - 0.03, 2 * bare, 0.03, 0.02, joint)
  for (const y of [-3.55, ...lines.slice(2, -1)])
    frame.box(mid, y, -FRONT - 0.015, to - from, 0.035, 0.02, 0x2f5f61)
  const bulge = (y: number) => 0.95 * (1 - ((y - 2.05) / 7.12) ** 2)
  const tube = (u: number, y: number): Point => [u, y, -FRONT - 0.06 - bulge(y)]
  for (let i = -modules; i <= modules; i++) {
    const u = grid(i)
    frame.box(u, (base + head) / 2, -FRONT - 0.015, 0.04, head - base, 0.02, 0x3a6c6d)
    if (Math.abs(i) < 4) continue
    // The innermost ones end below the name and the badge.
    const top = Math.abs(i) === 4 ? 6.3 : head - 0.05
    const n = 8,
      rise = (top - base) / n
    for (let j = 0; j < n; j++)
      frame.beam(tube(u, base + j * rise), tube(u, base + (j + 1) * rise), 0.15, 0xf0f2f0)
    for (const y of [-2.05, -0.18, 1.82, 3.69, 5.48, 7.4])
      if (y < top) frame.beam([u, y, -FRONT], tube(u, y), 0.06, 0xe6eae8)
  }
  for (const i of [-9, 9]) lamp.box(grid(i), -2.6, -FRONT - 0.03, 13.5, 0.07, 0.02, 0xc4d8cc)
  clerestory(k, -1, left, right, head, head + 0.32, soffit(hall, -1) + 0.03)
  badge(k, 10.7, 7.4, -1)
  const name = [3.4, 7.5, -FRONT - 0.25] as Point
  // The letters are broader than high.
  label(station, name, 12.4, 3.65, Math.PI, '남 양 산 역', '', '', '#ffffff', 1.18).scale.y = 0.82
  label(
    station,
    [3.4, 6.05, -FRONT - 0.25],
    12.4,
    1.2,
    Math.PI,
    'Namyangsan Stn.    南梁山驛',
    '',
    '',
    '#ffffff',
    1.18,
  )
}

/** Glass of the hall towards the river. Beside the block of Exit 2 it runs down
 * to the foot of the concourse behind white posts. */
function riverFront(k: Kit, left: number, right: number) {
  const { station, b, frame, glazing, lamp } = k
  const plate = (batch: Batch, a: number, z: number, y0: number, y1: number, c: number) =>
    batch.quad([a, y0, FRONT], [a, y1, FRONT], [z, y1, FRONT], [z, y0, FRONT], c)
  const a = grid(-14),
    z = grid(14),
    end = 15.8,
    head = 7.6,
    base = 2.2
  // Seen from the tower, surfaces a few centimetres apart would flicker. None
  // of these lies behind another.
  plate(b, left, a, SKIRT, head, panel)
  plate(b, z, right, SKIRT, head, panel)
  plate(b, a, end, SKIRT, 0.2, panel)
  plate(b, end, z, SKIRT, SKIRT + 0.6, panel)
  plate(glazing, a, z, base, head, teal)
  plate(glazing, end, z, SKIRT + 0.6, base, 0x23435a)
  frame.box((left + end) / 2, base - 0.55, FRONT + 0.16, end - left, 1.1, 0.32, white)
  plate(frame, a, end, 0.2, base, 0x59646a)
  for (let i = -14; i <= 14; i++) {
    const u = grid(i)
    frame.box(u, (base + head) / 2, FRONT + 0.06, 0.06, head - base, 0.08, 0x9fb9ba)
    if (u > end) frame.box(u, (SKIRT + head) / 2, FRONT + 0.16, 0.16, head - SKIRT, 0.2, white)
  }
  for (let y = base + 0.9; y < head - 0.3; y += 0.9)
    frame.box((a + z) / 2, y, FRONT + 0.05, z - a, 0.05, 0.05, 0x9fb9ba)
  // The shelves of the shoulder run on to the glass.
  for (let y = SKIRT; y < head; y += 0.94)
    frame.box((z + right) / 2, y, FRONT + 0.15, right - z, 0.07, 0.31, fin)
  lamp.box((a + z) / 2, 3.5, FRONT + 0.06, z - a - 2, 0.07, 0.02, 0xc4d8cc)
  clerestory(k, 1, left, right, head, head + 0.5, soffit(hall, 1) + 0.03)
  badge(k, -5.2, 6.1, 1)
  label(station, [2.25, 6.2, FRONT + 0.2], 11.6, 4.1, 0, '남양산역', '', '', '#ffffff', 1.18)
}

/** Sign of the operator beside the name. */
function badge({ b, frame }: Kit, u: number, y: number, side: number) {
  const v = side * (FRONT + 0.22)
  b.box(u, y, v, 1.85, 1.85, 0.16, 0xe0a236)
  const bar = (du: number, dy: number, w: number, h: number, c = 0x3a3f44) =>
    frame.box(u + du, y + dy, v + side * 0.09, w, h, 0.02, c)
  bar(0, 0.16, 1.1, 1.05)
  bar(0, 0.3, 0.86, 0.5, 0xe0a236)
  bar(0, 0.3, 0.12, 0.5)
  for (const d of [-1, 1])
    frame.beam(
      [u + d * 0.25, y - 0.4, v + side * 0.09],
      [u + d * 0.6, y - 0.72, v + side * 0.09],
      0.1,
      0x3a3f44,
    )
}

/** End wall of a roof above the next, lower one. */
function gable({ frame, glazing }: Kit, u: number, lower: Bay, upper: Bay) {
  const n = 10,
    step = (2 * FRONT) / n
  const foot = (v: number): Point => [u, vault(lower, v) - 0.1, v]
  const head = (v: number): Point => [u, Math.max(foot(v)[1], vault(upper, v) - 0.06), v]
  for (let i = 0; i < n; i++) {
    const v = i * step - FRONT
    if (head(v + step / 2)[1] - foot(v + step / 2)[1] < 0.2) continue
    glazing.quad(foot(v), head(v), head(v + step), foot(v + step), upper === hall ? 0x4d7579 : 0x556f80)
    frame.beam(foot(v), head(v), 0.12, white)
    if (upper === hall) frame.beam(foot(v), head(v + step), 0.08, white)
  }
  for (const v of [-FRONT, 0]) frame.beam(head(v), head(v + FRONT), 0.16, white)
}

/** Wall at the end of the tracks. The courses run round its corners. */
function portal({ b, frame, glazing }: Kit, u: number, out: number, lines: number[]) {
  const gap = 3.55,
    lintel = 6.9
  const plate = (batch: Batch, v0: number, v1: number, y0: number[], y1: number[], c: number, d = 0) =>
    batch.quad(
      [u + out * d, y0[0], v0],
      [u + out * d, y1[0], v0],
      [u + out * d, y1[1], v1],
      [u + out * d, y0[1], v1],
      c,
    )
  const flat = (batch: Batch, v0: number, v1: number, y0: number, y1: number, c: number, d = 0) =>
    plate(batch, v0, v1, [y0, y0], [y1, y1], c, d)
  const under = (v: number) => vault(wing, v) - 0.3
  if (lines[0] < APRON) flat(b, -gap, gap, lines[0], -0.35, panel)
  for (const [side, top, low, high] of [
    [-1, 5.48, 1.82, 5.48],
    [1, 3.95, 1.82, 3.6],
  ]) {
    const v0 = side < 0 ? -FRONT : gap,
      v1 = side < 0 ? -gap : FRONT,
      mid = (v0 + v1) / 2
    flat(b, v0, v1, lines[0], top, panel)
    flat(glazing, side * 5.9 - 1.2, side * 5.9 + 1.2, low, high, blue, 0.02)
    for (const y of lines)
      if (y < top - 0.1) frame.box(u + out * 0.15, y, mid, 0.31, 0.07, v1 - v0, fin)
    frame.box(u + out * 0.15, top + 0.17, mid, 0.33, 0.35, v1 - v0, fin)
    for (const v of [-1.2, 0, 1.2])
      frame.box(u + out * 0.03, (low + high) / 2, side * 5.9 + v, 0.03, high - low, 0.05, 0x1d3140)
    const n = 4
    for (let i = 0; i < n; i++) {
      const a = v0 + (i * (v1 - v0)) / n,
        z = a + (v1 - v0) / n
      plate(glazing, a, z, [top + 0.3, top + 0.3], [under(a), under(z)], 0x3b5b70)
    }
    for (const v of [v0, mid, v1])
      frame.box(u + out * 0.06, (top + under(v)) / 2, v, 0.16, under(v) - top, 0.16, white)
    frame.box(u + out * 0.05, top + 1.2, mid, 0.08, 0.07, v1 - v0, white)
  }
  for (const v of [-gap, 0])
    plate(glazing, v, v + gap, [lintel, lintel], [under(v), under(v + gap)], 0x3b5b70)
  frame.box(u + out * 0.06, lintel, 0, 0.18, 0.2, 2 * gap, white)
  for (const v of [-gap, gap])
    frame.box(u + out * 0.06, (under(v) - 0.3) / 2, v, 0.2, under(v) + 0.3, 0.2, white)
}
