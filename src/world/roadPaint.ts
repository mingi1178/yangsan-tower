import type { Height, Point } from '../model'
import { type Batch, lerp } from './batch'
import { read, roadFrame, type SurveyedRoad } from './surveyedRoad'

const white = 0xf6f3e6,
  yellow = 0xe9b63c,
  red = 0xa4584b,
  seam = 0xb4b1a6

// Strokes of the two digits in a box one unit wide and one unit high, read
// by a driver: from left and bottom to right and top.
const five = [
  [0, 1, 1, 1],
  [0, 0.5, 0, 1],
  [0, 0.5, 1, 0.5],
  [1, 0, 1, 0.5],
  [0, 0, 1, 0],
]
const zero = [
  [0, 1, 1, 1],
  [0, 0, 0, 1],
  [1, 0, 1, 1],
  [0, 0, 1, 0],
]

/** Everything painted on a surveyed carriageway, where the survey found it. */
export function paintSurvey(paint: Batch, r: SurveyedRoad, ground?: Height) {
  const f = roadFrame(r, ground)
  const { marks } = r
  type Offset = (s: number) => number
  function ribbon(from: number, to: number, t: Offset, width: number, h: number, color: number) {
    const cuts = f.cuts(from, to)
    for (let i = 1; i < cuts.length; i++) {
      const a = cuts[i - 1],
        b = cuts[i]
      if (b - a > 0.01) paint.line(f.at(a, t(a), h), f.at(b, t(b), h), width, 0, color)
    }
  }
  const tints: Record<string, number> = { green: 0x4f8a5b, grey: 0x9a9a96 }
  for (const [a, b, t, u, tint] of (marks.red ?? []) as [number, number, number, number, string?][]) {
    // On the pavement of a bridge the paint lies on the raised top, like the joints.
    if (tint && !tints[tint]) throw new Error(`red tint ${tint}`)
    const h = Math.min(Math.abs(t), Math.abs(u)) > f.half((a + b) / 2) + 0.4 && t * u > 0 ? 0.222 : 0.02
    const cuts = f.cuts(a, b)
    for (let i = 1; i < cuts.length; i++) {
      const [p, q] = [cuts[i - 1], cuts[i]]
      if (q - p > 0.01)
        paint.quad(
          f.at(p, t, h),
          f.at(p, u, h),
          f.at(q, u, h),
          f.at(q, t, h),
          (tint && tints[tint]) || red,
        )
    }
  }
  for (const [a, t, b, u] of marks.joints ?? []) {
    // The seam of the deck continues up onto both pavements.
    const n = 16
    const place = (j: number) => {
      const s = lerp(a, b, j / n),
        v = lerp(t, u, j / n)
      return f.at(s, v, Math.abs(v) > f.half(s) + 0.4 ? 0.222 : 0.024)
    }
    for (let j = 0; j < n; j++) {
      paint.line(place(j), place(j + 1), 0.82, 0, seam)
      const raise = ([x, y, z]: Point): Point => [x, y + 0.008, z]
      paint.line(raise(place(j)), raise(place(j + 1)), 0.11, 0, 0x50524f)
    }
  }
  // dash is [paint, period]: the paint length and the distance from one paint start to the next (not the gap).
  const [dash, period] = marks.dash ?? [3.4, 8]
  // Where one broken line continues another, its rhythm carries on.
  const ends: number[][] = []
  const lines = [...(marks.lines ?? [])].sort((p, q) => p[1][0][0] - q[1][0][0])
  for (const [style, rows] of lines) {
    const from = rows[0][0],
      to = rows[rows.length - 1][0],
      t = (s: number) => read(rows, s)
    if (style === 'white' || style === 'yellow') {
      // Follow every bend of the measured line and of the road.
      for (let i = 1; i < rows.length; i++)
        ribbon(rows[i - 1][0], rows[i][0], t, 0.15, 0.04, style === 'white' ? white : yellow)
      continue
    }
    const [piece, step, width] = style === 'dash' ? [dash, period, 0.15] : [1.1, 2.1, 0.35]
    const join = ends.find(
      ([s, v, w]) => Math.abs(s - from) < 0.1 && Math.abs(v - t(from)) < 0.3 && w === step,
    )
    let s = join ? join[3] : from
    for (; s < to - 1; s += step) {
      const a = Math.max(from, s),
        b = Math.min(to, s + piece)
      if (b - a > 0.05) ribbon(a, b, t, width, 0.04, white)
    }
    ends.push([to, t(to), step, s - step])
  }
  for (const side of [-1, 1]) {
    for (const [from, to, a, b, count] of marks.edges?.[f.name(side)] ?? [])
      for (let j = 0; j < count; j++) {
        const spread = count > 1 ? (j - 0.5) * 0.27 : 0
        const gap = (s: number) => lerp(a, b, (s - from) / (to - from)) + spread
        ribbon(from, to, (s) => side * (f.half(s) - gap(s)), count > 1 ? 0.12 : 0.15, 0.034, yellow)
      }
  }
  for (const [a, b, t, u, tint] of (marks.zebra ?? []) as [number, number, number, number, string?][]) {
    const n = Math.max(1, Math.round((u - t + 0.46) / 0.92))
    for (let j = 0; j < n; j++) {
      const v = (t + u) / 2 + (j - (n - 1) / 2) * 0.92
      ribbon(a, b, () => v, 0.46, 0.037, tint ? yellow : white)
    }
  }
  for (const [a, t, b, u] of marks.stop ?? [])
    paint.line(f.at(a, t, 0.037), f.at(b, u, 0.037), 0.5, 0, white)
  for (const rows of marks.hatch ?? []) {
    const last = rows[rows.length - 1][0]
    for (let s = rows[0][0] + 0.7; s < last; s += 2.3) {
      const wide = read(rows, s, 2) - read(rows, s)
      const e = Math.min(last, s + wide * 1.5)
      if (wide > 0.4)
        paint.line(f.at(s, read(rows, s, 2), 0.036), f.at(e, read(rows, e), 0.036), 0.15, 0, yellow)
    }
  }
  for (const [shape, s, t, way] of marks.arrows ?? []) {
    // Distance behind the tip and offset to the right of the driver.
    const at = (back: number, v: number) => f.at(s - way * back, t + way * v, 0.042)
    const bar = (a: number, b: number, v: number, w: number) =>
      paint.quad(at(a, v - w / 2), at(a, v + w / 2), at(b, v + w / 2), at(b, v - w / 2), white)
    const straight = shape.includes('S')
    if (straight) {
      bar(5, 1.6, 0, 0.17)
      paint.tri(at(0, 0), at(1.75, -0.43), at(1.75, 0.43), white)
    }
    if (shape === 'U') {
      bar(5, 0.75, 0.38, 0.17)
      paint.quad(at(0.75, 0.47), at(0.45, 0.4), at(0.45, -0.42), at(0.75, -0.49), white)
      bar(2.2, 0.6, -0.42, 0.17)
      paint.tri(at(3.7, -0.42), at(2.1, -0.85), at(2.1, 0.01), white)
    }
    for (const [letter, v] of [
      ['L', -1],
      ['R', 1],
    ] as const) {
      if (!shape.includes(letter)) continue
      const bend = straight ? 2.6 : 1.05
      if (!straight) bar(5, bend, 0, 0.17)
      paint.quad(
        at(bend + 0.55, 0),
        at(bend + 0.1, 0),
        at(bend - 0.2, v * 0.6),
        at(bend + 0.25, v * 0.6),
        white,
      )
      paint.tri(at(bend - 0.75, v * 1.05), at(bend - 0.75, v * 0.42), at(bend + 0.95, v * 0.6), white)
    }
  }
  for (const [s, t, u, way] of marks.speed ?? []) {
    const lanes = Math.max(1, Math.round(Math.abs(u - t) / 3.05))
    for (let j = 0; j < lanes; j++) {
      const middle = lerp(t, u, (j + 0.5) / lanes)
      for (const [digit, v] of [
        [five, -0.95],
        [zero, 0.15],
      ] as const)
        for (const [x, y, x1, y1] of digit) {
          // A digit is 0.8 m wide and, drawn out for the driver, 3.2 m long.
          const at = (a: number, b: number) =>
            f.at(s + way * (b - 0.5) * 3.2, middle + way * (v + a * 0.8), 0.041)
          const across = y === y1
          if (across) paint.line(at(x - 0.09, y), at(x1 + 0.09, y1), 0.34, 0, white)
          else paint.line(at(x, y), at(x1, y1), 0.15, 0, white)
        }
    }
  }
}
