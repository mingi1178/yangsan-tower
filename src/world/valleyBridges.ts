import type { Height, Point } from '../model'
import { Batch, clamp, lerp, local, TAU } from './batch'
import type { Lamp } from './night'

const white = 0xf1eee6,
  zinc = 0x89959a,
  pearl = 0xc8d3d6,
  concrete = 0xc5c2b8,
  mist = 0xe2edfa,
  warm = 0xffe3a7
const sides = [-1, 1]

/** Longitudinal metres towards the station side (east), then metres across.
 * Keep lateral measurements separate from the height sampled on each bank. */
function crossing(x: number, z: number, degrees: number, level: Height) {
  const a = (degrees * Math.PI) / 180
  const p = (u: number, v: number, y: number) => local(x, y, z, a, u, v)
  const bank = (u: number, v = 0) => {
    const [x, , z] = p(u, v, 0)
    return level(x, z)
  }
  return { a, p, bank }
}

type Crossing = ReturnType<typeof crossing>
interface Parts {
  civil: Batch
  trim: Batch
  lit: Batch
  lamps: Lamp[]
  low: boolean
}

// Routes are in the static extension, outside the central walkable square.
// Support spacing and elevations are inferred from photographs, not surveyed.
export function valleyBridges(
  civil: Batch,
  trim: Batch,
  lit: Batch,
  level: Height,
  low: boolean,
  lamps: Lamp[],
) {
  const parts = { civil, trim, lit, lamps, low }
  swans(crossing(589.29, -2184.95, 12.02, level), parts)
  saedeul(crossing(30.56, -1334.2, 29.94, level), parts)
  yeongdae(crossing(427.66, -1957.12, 20.62, level), parts)
}

// Handrails are thin bands with single-faced balusters. Keep the handrail
// continuous at the forks, without a fence across the entrance of a branch.
function railing(
  { trim, lit, low }: Parts,
  at: (s: number, h: number) => Point,
  length: number,
  wood = false,
  lamps = false,
) {
  const n = Math.max(1, Math.round(length / (low ? 3.6 : 1.84)))
  trim.beam(at(0, 1.193), at(1, 1.193), 0.136, wood ? 0x984c29 : zinc, 0.099)
  if (!low) trim.beam(at(0, 0.397), at(1, 0.397), 0.054, pearl, 0.084)
  if (lamps) lit.beam(at(0, 0.983), at(1, 0.983), 0.057, mist, 0.065)
  for (let i = 0; i < n; i++) {
    const s = i / n,
      d = 0.056 / length
    trim.quad(at(s - d, 0.045), at(s + d, 0.045), at(s + d, 1.203), at(s - d, 1.203), white)
    if (wood && !low) {
      for (const f of [0.25, 0.5, 0.75]) {
        const t = s + f / n
        trim.quad(at(t - 0.5 * d, 0.093), at(t + 0.5 * d, 0.093), at(t + d, 1.11), at(t, 1.11), pearl)
      }
    }
  }
}

function swans({ a, p, bank }: Crossing, parts: Parts) {
  const { trim, lit, civil, lamps, low } = parts
  const top = 11.34
  const at = (u: number, v: number, h = 0) => p(u, 0.47 + v, top + h)
  // Two outer paths crest on either side of the straight, three metre deck.
  // Each of the widened centres is a small outlook, not a fourth through path.
  for (const route of [0, -1, 1]) {
    const wing = route !== 0
    const stations = wing
      ? [-37.9, -33, -29.68, -21, -15, -9, -5, 0, 5, 9, 15, 21, 29.68, 33, 37.9]
      : [-137.3, -119, -77, -38.58, -30.36, -20, 0, 20, 29, 37.22, 76, 112, 137.86]
    function path(s: number, w: number, h = 0) {
      if (!wing) return at(s, w * 1.5, h)
      const f = 1 - (s / 37.9) ** 2
      if (Math.abs(s) >= 29.68) {
        const spread = (37.9 - Math.abs(s)) / 8.22
        return at(s - 0.68, route * 1.5 + (route + w) * 1.36 * spread, h)
      }
      const platform = Math.max(0, 1 - (s / 9) ** 2)
      return at(
        s - 0.68,
        route * 7.43 * f + w * (1.36 + 1.28 * platform),
        h + 2.48 * (1 - (s / 29.68) ** 2) ** 2,
      )
    }
    for (let j = 1; j < stations.length; j++) {
      const l = stations[j - 1],
        r = stations[j]
      const t = (s: number, w: number, h = 0): Point => {
        const left = path(l, w, h),
          right = path(r, w, h)
        return [lerp(left[0], right[0], s), lerp(left[1], right[1], s), lerp(left[2], right[2], s)]
      }
      const count = low ? 1 : Math.ceil((r - l) / 0.67)
      for (let i = 0; i < count; i++)
        civil.quad(
          t(i / count, -1),
          t(i / count, 1),
          t((i + 1) / count, 1),
          t((i + 1) / count, -1),
          [0x995e47, 0x9f6452, 0xa56a58, 0x9b6451][i % 4],
        )
      civil.quad(t(0, -1, -0.497), t(1, -1, -0.497), t(1, 1, -0.497), t(0, 1, -0.497), 0x7a8182)
      for (const side of sides) {
        const opening = wing ? side !== route && (l < -29.68 || r > 29.68) : l === -38.58 || r === 37.22
        if (opening) continue
        civil.beam(t(0, side, -0.239), t(1, side, -0.239), 0.206, white, 0.61)
        railing(parts, (s, h) => t(s, side, h), r - l, true, true)
      }
      if (!wing && r - l > 16) lamps.push({ bulb: t(0.5, 0, 2.85), height: 2.85 })
    }
  }
  for (let u = -130; u < 137; u += 7.8) {
    for (const [v, w, d] of [
      [0, 0.507, 1.62],
      [0, 1.362, 0.57],
    ]) {
      trim.box(...at(u, v, 0.009), w, 0.014, d, 0x6e4135, a, 0.84, false)
    }
  }
  // White cross-ribs carry the two curved decks. Under-tension chords sag
  // below the straight walk, with a transverse rod at every connection.
  for (let i = -8; i <= 8; i++) {
    const u = i * 3.93,
      f = 1 - (u / 37.9) ** 2,
      h = Math.max(0, 1 - (u / 29.68) ** 2) ** 2 * 2.48
    trim.beam(at(u - 0.68, -7.43 * f, -0.38), at(u - 0.68, 7.43 * f, -0.38), 0.214, pearl, 0.35)
    for (const s of sides) {
      const edge = at(u - 0.68, s * 7.43 * f, h - 0.36)
      trim.beam(edge, at(u - 0.68, s * 7.43 * f, -0.46), 0.162, white)
      trim.beam(edge, at(u - 0.68, s * 1.22, -0.48), 0.125, white)
    }
  }
  for (const [l, r, d] of [
    [-119, -77, 2.05],
    [-77, -38.56, 2.41],
    [-38.56, 37.22, 3.19],
    [37.22, 76, 2.41],
    [76, 112, 2.22],
  ]) {
    const n = low ? 8 : 16
    for (const side of sides) {
      const under = (f: number) => at(lerp(l, r, f), side * 0.57, -0.43 - 4 * d * f * (1 - f))
      for (let i = 1; i <= n; i++) {
        trim.beam(under((i - 1) / n), under(i / n), 0.114, zinc)
        if (i < n) trim.beam(under(i / n), at(lerp(l, r, i / n), side * 1.49, -0.24), 0.126, pearl)
      }
    }
  }
  for (const u of [-119, -77, -38.56, 37.22, 76, 106, 126.5]) {
    const major = Math.abs(u) < 40
    const floor = bank(u, 0.47) - 1.18
    civil.cylinder(
      ...p(u, 0.47, floor),
      major ? 1.63 : 1.13,
      top - floor - 1.36,
      concrete,
      12,
      major ? 1.35 : 1.04,
    )
    civil.cylinder(...at(u, 0, -1.54), 1.226, 1.05, white, 12, major ? 2.55 : 1.94)
    if (!major) continue
    civil.box(...at(u, 0, -0.83), 3.401, 0.842, 7.21, pearl, a)
    civil.cylinder(...p(u, 0.47, floor - 0.87), 3.89, 1.947, 0xa2aba6, 12)
    const outward = Math.sign(u)
    const tip = at(u + outward * 10.29, 0, 23.39)
    for (const side of sides) {
      const leg = (f: number, w: number, edge: number) =>
        at(
          u + outward * 10.29 * f + w * (1.26 - 0.98 * f),
          side * (2.86 * (1 - f) + 0.34 * f) + edge * (0.588 - 0.39 * f),
          lerp(-0.67, 23.39, f),
        )
      for (const s of sides) {
        civil.quad(leg(0, -1, s), leg(0, 1, s), leg(1, 1, s), leg(1, -1, s), white)
        lit.quad(leg(0, s, -1), leg(0, s, 1), leg(1, s, 1), leg(1, s, -1), pearl)
      }
      lit.beam(leg(0, -0.82, side), leg(1, -0.82, side), 0.299, 0xffcddc)
      for (const span of [9.41, 16.27, 23.24, 30.28, 37.41]) {
        const hook = leg(1 - 0.026 * (span / 7), 0, side)
        trim.beam(hook, at(u + outward * span, side * 1.67, 0.085), 0.089, pearl)
        const along = u - outward * span,
          f = 1 - ((along + 0.68) / 37.9) ** 2
        trim.beam(
          hook,
          at(
            along,
            side * (7.43 * f + 1.38),
            2.48 * Math.max(0, 1 - ((along + 0.68) / 29.68) ** 2) ** 2 + 0.074,
          ),
          0.089,
          pearl,
        )
      }
      // Curving ribs over each short span echo a swan's upturned feathers.
      for (let j = 0; j < 8; j++) {
        const run = 6.47 + j * 3.799
        const rise = 1.79 + Math.sin((j * Math.PI) / 7) * 2.47
        const lip = (t: number) =>
          at(u + outward * (run + 1.18 * t * t), side * (1.67 + 0.83 * t), rise * t)
        trim.beam(lip(0), lip(0.72), 0.112, white)
        trim.beam(lip(0.72), lip(1), 0.112, white)
        if (j) trim.beam(lip(1), at(u + outward * (run - 3.799), side * 1.73, 0.119), 0.082, zinc)
        trim.beam(lip(1), at(u + outward * (run + 4.03), side * 1.73, 0.119), 0.082, zinc)
      }
      lamps.push({ bulb: at(u, side * 2.06, 3.72), height: 3.72 })
    }
    civil.box(...tip, 1.73, 0.47, 1.21, pearl, a)
  }
  // The path crosses roads at both ends. The east stair turns back on
  // itself next to a glazed lift. The west landing descends to the levee.
  const core = bank(139.5, 6) - 0.36
  civil.cylinder(...p(139.5, 6, core), 1.91, top - core + 2.96, 0x4d7881, 18)
  civil.cylinder(...at(139.5, 5.53, 2.87), 2.181, 0.433, white, 18)
  civil.box(...at(138.76, 2.5, -0.212), 2.772, 0.46, 4.05, pearl, a)
  for (const e of [1, -1]) {
    const steps = e > 0 ? 45 : 38
    const ground = bank(e > 0 ? 143.3 : -147, e > 0 ? 6.2 : 17.5) + 0.035
    const stair = (f: number, s: number, h: number) => {
      const theta = -Math.PI * 0.57 + f * TAU * 1.086
      const radius = 3.687 + 0.914 * s
      return e > 0
        ? p(139.5 + radius * Math.cos(theta), 6 + radius * Math.sin(theta), lerp(top, ground, f) + h)
        : at(-137.3 - 9.7 * f + 0.825 * s, 17.03 * f + 0.473 * s, lerp(0, ground - top, f) + h)
    }
    for (let j = 0; j < steps; j++) {
      const l = j / steps,
        r = (j + 1) / steps
      const dy = (top - ground) / steps
      civil.quad(stair(l, -1, 0), stair(l, 1, 0), stair(r, 1, dy), stair(r, -1, dy), 0xaca89c)
      civil.quad(stair(r, -1, 0), stair(r, 1, 0), stair(r, 1, dy), stair(r, -1, dy), zinc)
      for (const s of sides) {
        civil.beam(stair(l, s, -0.08), stair(r, s, -0.08), 0.199, pearl, 0.46)
        trim.beam(stair(l, s, 1.17), stair(r, s, 1.17), 0.089, white)
        if (j % 3 === 0) trim.beam(stair(l, s, 0), stair(l, s, 1.17), 0.09, white)
      }
    }
  }
}

// Saedeul-gyo. Megi-ro runs underneath the western end. A subtle camber,
// three transverse hoops, circular rail insets and twin green steel girders
// distinguish this crossing from the narrower suspension bridge upstream.
function saedeul({ a, p, bank }: Crossing, parts: Parts) {
  const { lit, trim, civil, low, lamps } = parts
  const start = -141.94,
    end = 140.82,
    east = bank(end) + 0.165
  const deck = (u: number) => {
    const s = clamp((u + 87) / (end + 87), 0, 1)
    return lerp(9.44, east, s * s * (1.72 - 0.72 * s))
  }
  const at = (u: number, v: number, h = 0) => p(u, v, deck(u) + h)
  const n = 28
  for (let j = 0; j < n; j++) {
    const u = lerp(start, end, j / n),
      v = lerp(start, end, (j + 1) / n)
    civil.line(at(u, 0, -0.426), at(v, 0, -0.426), 8, 0.426, 0x938973)
    for (const s of sides) {
      civil.line(at(u, 3.937 * s, -0.466), at(v, 3.937 * s, -0.466), 0.349, 0.554, concrete)
      civil.line(at(u, 2.58 * s, -1.705), at(v, 2.58 * s, -1.705), 0.962, 1.367, 0x589f92)
      trim.line(at(u, 2.58 * s, -1.795), at(v, 2.58 * s, -1.795), 1.118, 0.164, 0x468079)
      railing(parts, (f, h) => at(lerp(u, v, f), 3.967 * s, h), v - u)
      for (const t of [0.25, 0.75]) {
        const x = lerp(u, v, t)
        const ink = u < -48 ? 0xe6c684 : u > 48 ? 0xc7ebae : 0xe3b4df
        if (!low)
          for (let i = 0; i < 8; i++) {
            const r = (j: number) =>
              at(
                x + 0.487 * Math.cos((TAU * j) / 8),
                3.985 * s,
                0.635 + 0.495 * Math.sin((TAU * j) / 8),
              )
            trim.beam(r(i), r(i + 1), 0.067, 0x547c8d)
          }
        lit.line(at(x - 1.26, 3.992 * s, 0.176), at(x + 1.26, 3.992 * s, 0.176), 0.096, 0.078, ink)
      }
    }
    for (let j = 0; j < 6; j++) {
      const l = lerp(u, v, j / 6),
        r = lerp(u, v, (j + 1) / 6)
      for (const side of sides)
        trim.tri(
          at(l, -0.43 * side, 0.021),
          at(r, -0.43 * side, 0.021),
          at(side > 0 ? l : r, 0.43 * side, 0.021),
          side === 1 ? 0xceccc2 : [0xa46458, 0x58798b, 0x72a384][j % 3],
        )
    }
  }
  for (const x of [-141.9, -115, -91, -61, -31, -1, 29, 63.24, 91, 115]) {
    const ground = bank(x) - 1.304,
      y = deck(x) - 2.485
    civil.cylinder(...p(x, 0, ground), 0.97, y - ground + 0.103, concrete, 12, 0.966)
    civil.box(...p(x, 0, y + 0.327), 1.97, 0.809, 6.642, concrete, a)
    civil.box(...at(x, 0, -1.078), 1.614, 1.26, 6.517, 0x669389, a)
    lamps.push({ bulb: p(x, 0, bank(x) + 3.09), height: 3.09 })
  }
  for (const x of [-70, -11.1, 49.95]) {
    const hoop = (f: number) =>
      at(x, 4.373 * Math.cos(Math.PI * f), 0.032 + 6.762 * Math.sin(Math.PI * f))
    for (let j = 0; j < 20; j++) {
      lit.beam(hoop(j / 20), hoop((j + 1) / 20), 0.762, white, 0.435)
      const led = (t: number) =>
        at(x + 0.397, 4.375 * Math.cos(Math.PI * t), 6.77 * Math.sin(Math.PI * t))
      lit.beam(led(j / 20), led((j + 1) / 20), 0.091, mist, 0.129)
    }
    for (const s of sides) {
      civil.box(...at(x, s * 4.132, -0.212), 3.238, 0.741, 1.25, white, a)
      civil.beam(at(x, s * 4.223, -0.47), at(x + 0.272, s * 3.134, 5.904), 0.521, white, 0.28)
      for (const q of sides)
        trim.beam(at(x, s * 3.287, 4.965), at(x + q * 12.956, s * 3.978, 0.078), 0.104, white)
    }
    lamps.push({ bulb: at(x, 0, 6.277), height: 6.277 })
  }
  // Between the portal arches the centre strip carries light standards.
  for (const x of [-129, -100, -40.62, 19.35, 80.3, 110.25, 135.2]) {
    for (const s of sides) trim.box(...at(x, 0.267 * s, 1.82), 0.16, 3.66, 0.159, zinc, a)
    trim.cylinder(...at(x, 0, 3.662), 0.651, 0.174, zinc, 9)
    lit.cylinder(...at(x, 0, 3.538), 0.596, 0.127, warm, 9)
    lamps.push({ bulb: at(x, 0, 3.549), height: 3.549 })
  }
  // Return ramp to the lower park, following the two changes of direction
  // in the mapped path west of the arterial.
  const route = [
    [-141.94, 0, 9.44],
    [-143.2, -19.22, 7.765],
    [-175.45, -19.28, 5.38],
    [-190.2, 18.94, bank(-190.2, 18.94) + 0.12],
  ]
  for (let i = 1; i < route.length; i++) {
    const [x, z, y] = route[i - 1],
      [u, v, w] = route[i]
    const walk = (t: number, h = 0) => p(lerp(x, u, t), lerp(z, v, t), lerp(y, w, t) + h)
    civil.line(walk(0, -0.402), walk(1, -0.402), 3.78, 0.413, concrete)
    civil.cylinder(...walk(0, -0.488), 1.921, 0.497, concrete, 10)
    const rot = a + Math.atan2(v - z, u - x)
    for (const s of sides)
      railing(parts, (t, h) => local(...walk(t, h), rot, 0, s * 1.781), Math.hypot(u - x, v - z))
    for (const f of [0, 0.5]) {
      const floor = bank(lerp(x, u, f), lerp(z, v, f)) - 1.03
      civil.cylinder(...walk(f, floor - walk(f)[1]), 0.611, walk(f)[1] - floor - 0.256, concrete, 9)
    }
  }
  civil.line(at(end, 0, -0.597), p(157.43, 0, bank(157.43) - 0.512), 7.991, 0.606, 0xafaa9e)
}

// Yeongdae-gyo. The approach merges into the arterial at both ends.
// The centre span has six traffic lanes, raised footways and two bows.
function yeongdae({ p, bank, a }: Crossing, parts: Parts) {
  const { civil, trim, lit, lamps, low } = parts
  const west = -107.94,
    east = 134.17
  const banks = [bank(west, -0.15) + 0.17, bank(east, 0.37) + 0.19]
  const centre = (u: number) =>
    clamp(0.295 - u * 0.0112, -0.584, 1.19) +
    (u < -91 ? (u + 91) * 0.079 : u > 93 ? (u - 93) * 0.021 : 0)
  const deck = (u: number) => {
    if (u < -69) return lerp(banks[0], 6.458, clamp((u - west) / (-69 - west), 0, 1))
    if (u > 69) return lerp(6.458, banks[1], clamp((u - 69) / (east - 69), 0, 1))
    return 7.43 - 0.972 * (u / 69) ** 2
  }
  const at = (u: number, v: number, h = 0) => p(u, v + centre(u), deck(u) + h)
  const steps = [west, -91, -69, -55, -34, -18, 0, 18, 34, 55, 69, 91, 114, east]
  // Road surface and markings use the same intervals, even over the crest.
  for (let j = 1; j < steps.length; j++) {
    const l = steps[j - 1],
      r = steps[j]
    const strip = (v: number, h: number, w: number, c: number, start = l, end = r) => {
      civil.quad(
        at(start, v - w / 2, h),
        at(start, v + w / 2, h),
        at(end, v + w / 2, h),
        at(end, v - w / 2, h),
        c,
      )
    }
    const main = l >= -91 && r <= 91
    // A second, nearly coincident asphalt plane flickers at telephoto range.
    civil.line(at(l, 0, -0.941), at(r, 0, -0.941), 33.38, 0.941, 0x646869)
    const near = Math.max(l, -90.8),
      far = Math.min(r, 117.1)
    if (far > near) civil.line(at(near, 0, -0.027), at(far, 0, -0.027), 0.73, 0.495, 0xaeaaa0)
    if (l === west || r === east) {
      // Leave the zebra clear of the median and lane markings on each end.
      const u = l === west ? -94.49 : 121.01
      for (let k = -11; k <= 11; k++) strip(k * 1.002, 0.05, 0.459, white, u - 1.973, u + 1.973)
      const sign = l === west ? -1 : 1
      const line = u - sign * 3.825
      strip(5.99 * sign, 0.051, 11.04, white, line - 0.206, line + 0.206)
      for (const signV of sides) {
        const post = (v: number, h: number) => at(u, v * signV, h)
        civil.beam(post(12.656, 0.13), post(12.656, 6.922), 0.157, zinc)
        trim.beam(post(12.66, 6.537), post(4.3, 6.537), 0.126, zinc)
        trim.beam(post(12.66, 5.88), post(10.26, 6.537), 0.105, zinc)
        for (const v of [5.1, 9.12]) {
          trim.box(...post(v, 6.18), 0.275, 0.593, 1.591, 0x313b40, a)
          lit.box(
            ...at(u - signV * 0.152, v * signV - 0.524 * signV, 6.18),
            0.066,
            0.237,
            0.245,
            0x68dcaa,
            a,
          )
        }
      }
    }
    for (const s of sides) {
      const x = (v: number) => v * s
      if (far > near) {
        strip(x(0.86), 0.04, 0.161, 0xefbc51, near, far)
        strip(x(11.38), 0.04, 0.169, white, near, far)
        for (const lane of [4.382, 7.889]) {
          for (let q = Math.floor(near / 9) * 9; q < far; q += 9)
            if (q + 4.1 > near)
              strip(x(lane), 0.041, 0.14, white, Math.max(q, near), Math.min(q + 4.1, far))
        }
      }
      const from = Math.max(l, -98.43),
        until = Math.min(r, 124.23)
      civil.line(at(from, x(14.356), -0.114), at(until, x(14.356), -0.114), 4.768, 0.315, 0xbfb6a4)
      civil.line(
        at(near, x(12.066), 0.036),
        at(Math.max(near, far), x(12.066), 0.036),
        0.324,
        0.256,
        concrete,
      )
      if (main) {
        civil.line(at(l, x(8.271), -1.811), at(r, x(8.271), -1.811), 12.69, 1.338, 0x607e79)
        civil.line(at(l, x(16.532), -0.968), at(r, x(16.532), -0.968), 0.523, 1.24, white)
        railing(parts, (t, h) => at(lerp(l, r, t), x(16.524), h + 0.213), r - l, false, true)
        trim.line(at(l, x(12.38), 0.722), at(r, x(12.38), 0.722), 0.15, 0.283, zinc)
        for (let q = 0; q < r - l; q += 4.31) {
          trim.beam(at(l + q, x(12.37), 0.21), at(l + q, x(12.37), 0.89), 0.17, zinc)
        }
      }
      if (!main)
        for (const v of [8.6, 14.47]) {
          civil.quad(
            at(l, x(v), -0.94),
            at(r, x(v), -0.94),
            p(r, x(v) + centre(r), bank(r, x(v)) - 1.622),
            p(l, x(v) + centre(l), bank(l, x(v)) - 1.622),
            concrete,
          )
        }
    }
  }
  for (const u of [-91, -55, -18, 18, 55, 91]) {
    for (const s of sides) {
      const z = s * 8.167
      const floor = bank(u, z) - 1.773
      civil.cylinder(...p(u, z + centre(u), floor), 1.494, deck(u) - floor - 2.724, concrete, 12)
      civil.cylinder(...at(u, z, -3.541), 1.64, 1.096, concrete, 12, 2.485)
      civil.box(...at(u, z, -2.168), 2.331, 1.053, 15.517, concrete, a)
    }
  }
  for (const s of sides) {
    for (const u of [-96, -79, -62, -45, -28, -11, 11, 28, 45, 62, 79, 96, 113]) {
      const m = (v: number, h: number) => at(u, v * s, h)
      civil.beam(m(12.858, 0.166), m(12.858, 8.93), 0.181, zinc)
      trim.beam(m(12.858, 7.518), m(12.11, 9.524), 0.149, zinc)
      trim.beam(m(12.11, 9.524), m(10.723, 9.735), 0.17, zinc)
      trim.line(m(10.883, 9.594), m(9.825, 9.571), 0.393, 0.196, zinc)
      lit.line(m(10.781, 9.482), m(9.885, 9.459), 0.387, 0.118, warm)
      lamps.push({ bulb: m(10.363, 9.579), height: 9.579 })
    }
    const n = low ? 22 : 44
    const bow = (f: number, d = 0) => {
      const q = 2 * f - 1
      return at(q * 55.64, s * (16.39 + 3.085 * (1 - q * q) + d), 0.209 + 6.806 * (1 - q * q))
    }
    for (let j = 0; j < n; j++) {
      const t = j / n,
        k = (j + 1) / n
      lit.beam(bow(t), bow(k), 1.056, white, 0.937)
      lit.beam(bow(t, 0.564), bow(k, 0.564), 0.117, 0xffe6ee, 0.29)
      if (!j) continue
      const along = t * 111.28 - 55.64
      trim.beam(at(along, s * 16.742, 0.16), bow(t), 0.108, pearl)
    }
    for (const e of sides) {
      for (let j = 0; j < 16; j++) {
        const arc = (t: number) =>
          at(e * (4.43 + 51.296 * t), s * (16.67 - 1.79 * t), 0.41 + 6.12 * Math.sin(1.637 * t))
        lit.beam(arc(j / 16), arc((j + 1) / 16), 0.685, white, 0.538)
        lit.beam(arc(j / 16), arc((j + 1) / 16), 0.117, mist, 0.645)
        if (j % 2 === 0)
          trim.beam(arc(j / 16), at(e * (4.43 + (51.296 * j) / 16), s * 16.328, 0.3), 0.121, pearl)
      }
    }
  }
}
