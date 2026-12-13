import type { Building, Point, XZ } from '../model'
import { Batch, clamp, local } from './batch'

/**
 * Scan a surveyed polygon in the roof's local coordinates. Breaks coincide
 * with vertices and folds so even a concave roof follows the survey. This
 * avoids a bounding rectangle reaching into a neighbour or across a yard.
 */
export function planFor(b: Building, angle = b.finish!.axis) {
  const c = Math.cos(angle),
    s = Math.sin(angle)
  const axes = b.rings.map((ring) => ring.map(([x, z]): XZ => [c * x + s * z, c * z - s * x]))
  const X = axes[0].map((p) => p[0]),
    Z = axes[0].map((p) => p[1])
  const x = Math.min(...X),
    z = Math.min(...Z),
    w = Math.max(...X) - x,
    d = Math.max(...Z) - z
  const rings = axes.map((ring) => ring.map(([u, v]): XZ => [u - x, v - z]))
  const at = (u: number, y: number, v: number): Point =>
    local(c * x - s * z, y, s * x + c * z, angle, u, v)
  const edges = rings.flatMap((ring) => ring.map((a, i) => [a, ring[(i + 1) % ring.length]]))
  const spans = (v: number, cross = false) => {
    const axis = cross ? 0 : 1,
      other = 1 - axis
    return edges
      .filter(([a, b]) => a[axis] > v !== b[axis] > v)
      .map(
        ([a, b]) =>
          (t: number) =>
            a[other] + ((b[other] - a[other]) * (t - a[axis])) / (b[axis] - a[axis]),
      )
      .sort((a, b) => a(v) - b(v))
  }
  function rows(
    breaks: number[],
    emit: (z0: number, z1: number, l0: number, l1: number, r0: number, r1: number) => void,
  ) {
    const zs = [...new Set([...breaks, ...rings.flat().map((t) => t[1])])].sort((a, b) => a - b)
    for (let i = 1; i < zs.length; i++) {
      const lo = zs[i - 1],
        hi = zs[i]
      if (hi - lo < 1e-6) continue
      const extent = spans((hi + lo) / 2)
      for (let j = 0; j < extent.length; j += 2) {
        const l = extent[j],
          r = extent[j + 1]
        emit(lo, hi, l(lo), l(hi), r(lo), r(hi))
      }
    }
  }
  // Intersect every cross-section between the two extremes of a rack.
  // Checking just its centre allows the corners to extend past a setback.
  function inside(from: number, to: number): XZ[] {
    if (to <= from || from < 0 || to > d) return []
    const cuts = [
      ...new Set([
        from,
        to,
        ...rings
          .flat()
          .map((a) => a[1])
          .filter((v) => v > from && v < to),
      ]),
    ].sort((a, b) => a - b)
    let ranges: XZ[] = [[0, w]]
    for (let j = 1; j < cuts.length; j++) {
      const a = cuts[j - 1],
        b = cuts[j]
      const xs = spans((a + b) * 0.5)
      const next: XZ[] = []
      for (let i = 0; i < xs.length; i += 2) {
        const low = Math.max(xs[i](a), xs[i](b))
        const high = Math.min(xs[i + 1](a), xs[i + 1](b))
        for (const [p, q] of ranges) {
          const l = Math.max(low, p),
            r = Math.min(high, q)
          if (r > l) next.push([l, r])
        }
      }
      ranges = next
    }
    return ranges
  }
  return { angle, w, d, rings, at, spans, rows, inside }
}

export const roofColors: Record<string, number> = {
  pearl: 0xe9e9e6,
  frost: 0xcbdce0,
  cream: 0xdedac8,
  lead: 0x859290,
  blue: 0x316da9,
  cobalt: 0x4f80ac,
  sky: 0x659cc4,
  azure: 0x7bc0dc,
  mint: 0x6d9a84,
  teal: 0x447c79,
  terracotta: 0xac664e,
  red: 0x954542,
  slate: 0x555c62,
}

export type Plan = ReturnType<typeof planFor>

export function roofProfile(b: Building, plan: Plan) {
  const { w, d } = plan
  const { style, roof } = b.finish!
  const color = roofColors[roof]
  if (!color) throw new Error('지붕 색상 누락 ' + b.id + ' ' + roof)
  const arch = style === 'arch'
  const bays =
    style === 'saw'
      ? Math.max(2, Math.round(d / 16))
      : style === 'ridge' || b.finish!.rise || arch
        ? 1
        : style === 'fold'
          ? Math.max(1, Math.round(d / 21))
          : 0
  const pitch = d / (bays || 1)
  const rise =
    b.finish!.rise ?? (arch ? Math.min(3.07, d * 0.14) : bays ? clamp(pitch * 0.065, 0.45, 1.52) : 0)
  const eave = b.h - rise
  const div = bays * (arch ? 20 : 2)
  const levels = Array.from({ length: div + 1 }, (_, i) => (d * i) / (div || 1))
  const level = (i: number) => {
    const f = (i / (arch ? 20 : 2)) % 1
    return eave + rise * (arch ? 4 * f * (1 - f) : 1 - Math.abs(f * 2 - 1))
  }
  const y = (z: number) => {
    const t = clamp(z / d, 0, 1) * div,
      k = Math.floor(t)
    return level(k) + (level(k + 1) - level(k)) * (t - k)
  }
  return { w, d, levels, pitch, bays, y, eave, color, style }
}

/** Emit the folded sheet and close the exposed gable above each wall. */
export function sheetRoof(b: Building, plan: Plan, roof: Batch, trim: Batch, tone: number) {
  const { w, d, angle, at, rows, rings, spans } = plan
  const { levels, pitch, bays, y, eave, color, style } = roofProfile(b, plan)
  const panel = style === 'array'
  rows(levels, (lo, hi, l0, l1, r0, r1) => {
    roof.quad(at(l0, y(lo), lo), at(l1, y(hi), hi), at(r1, y(hi), hi), at(r0, y(lo), lo), color)
  })
  for (const ring of rings)
    for (let i = 0; i < ring.length; i++) {
      const [u, v] = ring[i],
        [x, z] = ring[(i + 1) % ring.length]
      const cuts = [0, ...levels.map((k) => (k - v) / (z - v)).filter((k) => k > 0 && k < 1), 1].sort(
        (a, b) => a - b,
      )
      for (let j = 1; j < cuts.length; j++) {
        const point = (f: number, hi: boolean, offset = 0): Point => {
          const t = v + (z - v) * f
          return at(u + (x - u) * f, (hi ? y(t) : eave - 0.04) + offset, t)
        }
        const p = cuts[j - 1],
          q = cuts[j]
        if (bays)
          trim.quad(point(p, false), point(p, true), point(q, true), point(q, false), tone, 0.84, 1)
        if (style !== 'memorial' && Math.hypot(x - u, z - v) * (q - p) > 0.026)
          trim.beam(
            point(p, true, bays ? -0.021 : 0.18),
            point(q, true, bays ? -0.021 : 0.18),
            bays ? 0.19 : 0.26,
            bays ? 0xb5c2c9 : tone,
            bays ? 0.18 : 0.47,
            true,
          )
      }
    }
  const rib = (v: number, width: number, col: number, pad = 0.22) => {
    const xs = spans(v)
    for (let i = 0; i < xs.length; i += 2) {
      const a = xs[i](v) + pad,
        q = xs[i + 1](v) - pad
      if (q - a < 0.15) continue
      trim.box(...at((a + q) * 0.5, y(v) + 0.049, v), q - a, 0.101, width, col, angle)
    }
  }
  for (let j = 0; j < bays; j++) rib(pitch * (j + 0.5), 0.318, 0x9daeb8)
  if (style === 'saw')
    for (let j = 0; j < bays; j++)
      for (const k of [0.26, 0.76]) rib((j + k) * pitch, 0.819, 0xacc4cb, 0.91)
  if (style === 'arch') {
    const count = Math.round(w / 10)
    for (let i = 0; i < count; i++) {
      const x = (w * (i + 0.5)) / count
      trim.box(...at(x, b.h + 0.162, d * 0.5), 0.934, 0.32, 2.86, 0x767e82, angle)
      trim.box(...at(x, b.h + 0.38, d * 0.5), 1.051, 0.14, 2.96, 0xc7cbce, angle)
    }
  }
  if (panel) {
    for (let v = 1; v < d - 0.67; v += 3.26) {
      const from = Math.max(0.38, v - 1.5),
        to = Math.min(d - 0.38, v + 1.51)
      for (const [left, right] of plan.inside(from, to)) {
        const a = left + 0.61,
          q = right - 0.61
        if (q - a < 0.76) continue
        const h = b.h + 0.26
        trim.quad(at(a, h + 0.31, from), at(a, h, to), at(q, h, to), at(q, h + 0.31, from), 0x253b53)
        trim.beam(at(a, h + 0.31, from), at(q, h + 0.31, from), 0.093, 0x899396)
        for (let x = a; x < q; x += 2.1)
          trim.beam(at(x, h + 0.315, from), at(x, h + 0.013, to), 0.039, 0x81909f)
      }
    }
  } else if (bays) {
    // Cross seams and arched cover strips follow the roof in each occupied span.
    const step = style === 'arch' ? 2.55 : 3.1
    for (let u = step * 0.5; u < w - 0.1; u += step) {
      const zs = spans(u, true)
      for (let i = 0; i < zs.length; i += 2) {
        const a = zs[i](u),
          q = zs[i + 1](u)
        for (let j = 1; j < levels.length; j++) {
          const z0 = Math.max(a, levels[j - 1]),
            z1 = Math.min(q, levels[j])
          if (z1 - z0 < 0.04) continue
          roof.quad(
            at(u - 0.035, y(z0) + 0.019, z0),
            at(u - 0.035, y(z1) + 0.019, z1),
            at(u + 0.035, y(z1) + 0.019, z1),
            at(u + 0.035, y(z0) + 0.019, z0),
            0x96a6ae,
          )
        }
      }
    }
  }
  return eave
}
