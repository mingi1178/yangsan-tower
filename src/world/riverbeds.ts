import * as T from 'three'
import type { Height, Point } from '../model'
import { Batch, clamp, lerp } from './batch'
import { orient, projectedHeight, rings, seam } from './valleyGrid'

const end = 3040
const banks = [
  [-0.28, 0.389],
  [-0.48, 0.15],
  [0.127, 0.555],
]
type Row = { r: number; q: number[]; y: number[]; level: number }
type Section = { first: number; last: number; rows: Row[] }
const lift = (side: number, r: number, q: number, y: number): Point => {
  const [x, z] = orient(side, r, q)
  return [x, y, z]
}
const fade = (x: number) => {
  const f = clamp(x, 0, 1)
  return f * f * (3 - 2 * f)
}

// The finer survey, the inner ground and the coarse ridge use different column
// counts. Connect the first and the last ring on matching radial lines. Pairing
// by index would stretch a single hillside across several hundred metres of
// river in the last 5 m.
function splice(...rows: Row[]) {
  const knots = rows
    .flatMap((row) => row.q.map((q) => q / row.r))
    .sort((a, b) => a - b)
    .filter((u, i, list) => !i || u - list[i - 1] > 1e-6)
  return rows.map((row): Row => {
    const q = knots.map((u) => u * row.r)
    let j = 1
    const y = q.map((v) => {
      while (j < row.q.length - 1 && v > row.q[j]) j++
      return lerp(row.y[j - 1], row.y[j], (v - row.q[j - 1]) / (row.q[j] - row.q[j - 1]))
    })
    return { ...row, q, y }
  })
}

// Cross sections do not have uniform width. Locate the actual quadrilateral,
// then use the same first-to-third diagonal as Batch.quad. Sampling the old
// coarse DEM here would sink riverside paths below their rendered surface.
function sample(strip: Section, r: number, q: number) {
  const rows = strip.rows
  let a = 0,
    b = rows.length - 1
  while (b - a > 1) {
    const m = (a + b) >> 1
    if (rows[m].r <= r) a = m
    else b = m
  }
  const near = rows[a],
    far = rows[b]
  const t = (r - near.r) / (far.r - near.r)
  let i = 0,
    j = near.q.length - 1
  while (j - i > 1) {
    const k = (i + j) >> 1
    if (lerp(near.q[k], far.q[k], t) <= q) i = k
    else j = k
  }
  const d = q - lerp(near.q[i], far.q[j], t)
  const h = lerp(near.y[i], far.y[j], t)
  return d > 0
    ? h + (d * (near.y[j] - near.y[i])) / (near.q[j] - near.q[i])
    : h + (d * (far.y[j] - far.y[i])) / (far.q[j] - far.q[i])
}

/** Subdivide just the three banks, using the edge levels of the surrounding
 * terrain rings. The two other edges of the patch land at 1000 and 3040 m
 * in both quality settings. Coordinates are local metres, not image UVs. */
export function riverbeds(raw: ArrayBuffer, height: Height, low: boolean) {
  const survey: number[][][] = JSON.parse(new TextDecoder().decode(raw))
  const { count, distances } = rings(low)
  const fallback = projectedHeight(height, low)
  const border = seam(height, low)
  const land = new Batch(),
    water = new Batch()
  if (
    !distances.includes(end) ||
    survey.length !== 3 ||
    survey.some((s) => s.length !== (end - 1000) / 5 + 1)
  )
    throw new Error('하천 단면 개수와 지형 경계가 다릅니다.')
  const strips = survey.map((pairs, side): Section => {
    const [first, last] = banks[side].map((b) => Math.round((1 + b) * count * 0.5))
    const left = (first * 2) / count - 1,
      right = (last * 2) / count - 1
    const n = last - first
    // The first five marks on either bank form the toe and the grassy slope.
    const marks = [40, 22, 10, 4, 1.26]
    const widths = [0, 0.056, 0.162, 0.34, 0.5, 0.66, 0.838, 0.944, 1]
    const extra = n - 2 * marks.length - widths.length + 1
    const nl = Math.floor(extra * 0.5),
      nr = extra - nl
    if (nl < 1) throw new Error('하천 단면의 여유 폭이 부족합니다.')
    const rows: Row[] = []
    const emit = (r: number) => {
      const index = (r - 1000) / 5
      const [lo, hi, level] = pairs[Math.floor(index)].map(
        (v, i) => 0.1 * lerp(v, pairs[Math.ceil(index)][i], index % 1),
      )
      const a = r * left,
        b = r * right
      const q: number[] = []
      for (let i = 0; i < nl; i++) q.push(lerp(a, lo - 40, i / nl))
      for (const d of marks) q.push(lo - d)
      for (const f of widths) q.push(lerp(lo, hi, f))
      for (const d of marks.slice().reverse()) q.push(hi + d)
      for (let i = 1; i <= nr; i++) q.push(lerp(hi + 40, b, i / nr))
      const taper = fade((r - 2780) / 255)
      const y = q.map((v, i) => {
        const actual = r === end ? lerp(a, b, i / n) : v
        q[i] = actual
        const base = fallback(...orient(side, r, actual))
        const outside = Math.max(lo - v, v - hi)
        if (outside >= 40 || r === end) return base
        const river =
          outside <= 0
            ? level - Math.min(0.78, -outside * 0.58)
            : level + Math.min(3.18, Math.sqrt(outside) * 0.81)
        // The edge of the detailed parcel already has an excavated stream.
        const h = lerp(river, base, fade((outside - 3) / 37))
        // The low east-bank cycle path enters the southern reach beside
        // the water. Ease the embankment, preserving the original bed.
        const approach = side === 2 && v < lo ? 11 + 35 * fade(outside / 6) : 11
        return lerp(base, h, (1 - taper) * fade((r - 1000) / approach))
      })
      rows.push({ q, y, r, level })
    }
    // Keep all radial ring seams. The additional stations resolve short
    // bends and embankments without tessellating the adjacent mountains.
    const values = new Set(distances.filter((r) => r <= end))
    for (let r = 1000; r < end; r += low ? 15 : 10) values.add(r)
    for (let r = 1000; r <= 1030; r += 5) values.add(r)
    values.add(end - 5)
    for (let i = 1; i < pairs.length - 1; i++) {
      if (pairs[i].some((q, j) => Math.abs(2 * q - pairs[i - 1][j] - pairs[i + 1][j]) > 21))
        values.add(i * 5 + 1000)
    }
    for (const r of [...values].sort((a, b) => a - b)) emit(r)
    const surveyed = rows.slice(0, -1)
    const edge = border[side].filter(({ u }) => u > left - 1e-6 && u < right + 1e-6)
    const rim = { ...rows[0], q: edge.map(({ u }) => u * 1000), y: edge.map(({ near }) => near) }
    rows.push(...splice(surveyed[surveyed.length - 1], rows.pop()!))
    rows.splice(0, 1, ...splice(rim, rows[1]))
    for (let k = 1; k < rows.length; k++) {
      const prev = rows[k - 1],
        next = rows[k]
      if (prev.r === next.r) continue
      const corner = (row: Row, i: number) => lift(side, row.r, row.q[i], row.y[i])
      for (let i = 0; i < prev.q.length - 1; i++) {
        const a = corner(prev, i),
          b = corner(prev, i + 1),
          c = corner(next, i + 1),
          d = corner(next, i)
        land.quad(a, b, c, d, 0xffffff)
      }
    }
    // The terrain lies below the flat sheet. The UV contains bank depth
    // and a negative sentinel to distinguish it from the central plane.
    const j = nl + marks.length
    for (let k = 1; k < surveyed.length; k++) {
      const prev = surveyed[k - 1],
        next = surveyed[k]
      const sheet = (row: Row, i: number) => {
        const at = lift(side, row.r, row.q[j + i], row.level)
        const taper = fade((row.r - 2780) / 255)
        if (taper > 0) at[1] = lerp(row.level, fallback(at[0], at[2]), taper)
        return at
      }
      const depth = (row: Row, i: number) => {
        const u = row.q[j + i]
        return fade(Math.min(u - row.q[j], row.q[j + widths.length - 1] - u) / 30)
      }
      for (let i = 0; i < widths.length - 1; i++) {
        water.quad(sheet(prev, i), sheet(prev, i + 1), sheet(next, i + 1), sheet(next, i), 0xffffff)
        const u = water.uv.length - 8
        water.uv.splice(
          u,
          8,
          depth(prev, i),
          -1,
          depth(prev, i + 1),
          -1,
          depth(next, i + 1),
          -1,
          depth(next, i),
          -1,
        )
      }
    }
    return { first, last, rows }
  })
  const ground: Height = (x, z) => {
    const r = Math.max(Math.abs(x), Math.abs(z))
    if (r < 1000 || r >= end) return fallback(x, z)
    const side = r === -z ? 0 : r === x ? 1 : r === z ? 2 : 3
    if (side === 3) return fallback(x, z)
    const strip = strips[side]
    const q = side === 0 ? x : side === 1 ? z : -x
    const j = (q / r + 1) * count * 0.5
    return j < strip.first || j >= strip.last ? fallback(x, z) : sample(strip, r, q)
  }
  const cut = (side: number, i: number, r: number) =>
    side < 3 && r <= end && i >= strips[side].first && i < strips[side].last
  const add = (host: T.Group, material: T.MeshPhongMaterial) => {
    const sheet = water.add(host, material, 'outer-rivers', false, true)
    sheet.userData.skipMirror = true
  }
  return { ground, cut, land, add }
}
