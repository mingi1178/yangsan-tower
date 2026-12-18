import type { Height, Point } from '../model'
import { type Batch, clamp, lerp } from './batch'
import { BARE, read, roadFrame, type SurveyedRoad } from './surveyedRoad'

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

export type Red = [number, number, number, number, string?]
// Statistics of marks.red (668 rows on 28 roads): between boxes of one line 531 of 537 joins overlap by 0.3 m (the rest
// by 0.2 to 0.5 m); chained pieces are 0.3 to 0.5 m wide and 0.6 to 4.9 m long; the largest sideways step is 1.7 m and
// two lines side by side are at least 2.6 m apart (2.71 m measured). Wide boxes (coloured areas) and long pieces stay boxes.
const JOIN = 0.6,
  STEP = 2.0,
  THIN = 0.8,
  SHORT = 6.0,
  SAME_WIDTH = 0.3

/** Red rows that read one slanted or bent line in short pieces of constant offset (stairs when drawn as boxes). */
export function redChains(rows: Red[]): Red[][] {
  const thin = (r: Red) => r[3] - r[2] <= THIN && r[1] - r[0] <= SHORT,
    mid = (r: Red) => (r[2] + r[3]) / 2
  const order = [...rows].sort((p, q) => p[0] - q[0] || p[2] - q[2])
  const next = new Map<Red, Red>(),
    prev = new Map<Red, Red>(),
    taken = new Set<Red>()
  const follows = (p: Red, q: Red) =>
    q !== p &&
    !taken.has(q) &&
    thin(q) &&
    (q[4] ?? '') === (p[4] ?? '') &&
    q[0] > p[0] &&
    Math.abs(q[0] - p[1]) <= JOIN &&
    Math.abs(q[3] - q[2] - (p[3] - p[2])) <= SAME_WIDTH &&
    Math.abs(mid(q) - mid(p)) <= STEP
  // Two slanted lines side by side can be nearer across than along (a step above half their gap), so the nearest
  // centre is not the next piece. A piece with a predecessor expects the same sideways step again; the first piece
  // of a line takes the candidate whose own next step then changes the least.
  const cost = (p: Red, q: Red) => {
    const before = prev.get(p)
    if (before) return Math.abs(mid(q) - (2 * mid(p) - mid(before)))
    let ahead = Infinity
    for (const r of order)
      if (follows(q, r)) ahead = Math.min(ahead, Math.abs(mid(r) - (2 * mid(q) - mid(p))))
    return Math.abs(mid(q) - mid(p)) + (ahead === Infinity ? 0 : ahead)
  }
  for (const p of order) {
    if (!thin(p)) continue
    let best: Red | undefined,
      bestCost = Infinity
    for (const q of order) {
      if (!follows(p, q)) continue
      const c = cost(p, q)
      if (c < bestCost) [best, bestCost] = [q, c]
    }
    if (best) {
      next.set(p, best)
      prev.set(best, p)
      taken.add(best)
    }
  }
  return order
    .filter((p) => !taken.has(p))
    .map((p) => {
      const c = [p]
      for (let q = next.get(p); q; q = next.get(q)) c.push(q)
      return c
    })
}

/** The band through the centres of a chain: centre and width are linear between the pieces; the ends move on by at
 * most half a step. */
export function redBand(chain: Red[]) {
  const k = chain.map(([a, b, t, u]) => [(a + b) / 2, (t + u) / 2, u - t]),
    n = k.length
  const end = (p: number[], q: number[], s: number) => {
    const d = q[1] - p[1]
    return p[1] + clamp((d / (q[0] - p[0])) * (s - p[0]), -Math.abs(d) / 2, Math.abs(d) / 2)
  }
  const centre = (s: number) =>
    n < 2
      ? k[0][1]
      : s < k[0][0]
        ? end(k[0], k[1], s)
        : s > k[n - 1][0]
          ? end(k[n - 1], k[n - 2], s)
          : read(k, s, 1)
  const width = (s: number) => read(k, s, 2)
  return {
    from: chain[0][0],
    to: chain[n - 1][1],
    knots: k.map((x) => x[0]),
    lo: (s: number) => centre(s) - width(s) / 2,
    hi: (s: number) => centre(s) + width(s) / 2,
  }
}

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
  const rows = (marks.red ?? []) as Red[]
  for (const row of rows) if (row[4] && !tints[row[4]]) throw new Error(`red tint ${row[4]}`)
  // On the pavement of a bridge or a walk the paint lies on the raised top, like the joints.
  const paved = (s: number, side: number) =>
    f.closed(s, side) &&
    (f.kind(s, side) === 'walk' ||
      (f.kind(s, side) === 'deck' && Math.abs(f.rim(s, side)) - f.half(s) >= BARE))
  const lift = (s: number, lo: number, hi: number) =>
    lo * hi > 0 && Math.min(Math.abs(lo), Math.abs(hi)) > f.half(s) + 0.4 && paved(s, Math.sign(lo))
      ? 0.222
      : 0.02
  for (const chain of redChains(rows)) {
    const { from, to, knots, lo, hi } = redBand(chain)
    const color = (chain[0][4] && tints[chain[0][4]]) || red
    const cuts = [
      ...new Set([
        ...f.cuts(from, to),
        ...(chain.length > 1 ? knots.filter((k) => k > from && k < to) : []),
      ]),
    ]
    cuts.sort((p, q) => p - q)
    const single = lift((from + to) / 2, lo(from), hi(from))
    for (let i = 1; i < cuts.length; i++) {
      const [p, q] = [cuts[i - 1], cuts[i]]
      if (q - p <= 0.01) continue
      const h = chain.length > 1 ? lift((p + q) / 2, lo((p + q) / 2), hi((p + q) / 2)) : single
      paint.quad(f.at(p, lo(p), h), f.at(p, hi(p), h), f.at(q, hi(q), h), f.at(q, lo(q), h), color)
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
