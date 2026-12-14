import { lightPools, type Lamp } from './night'
import * as T from 'three'
import type { Height, Point } from '../model'
import { Batch, TAU, surface, lerp, local } from './batch'
import { move, signedYaw, mix3, pavers } from './transport'
import { label } from './signs'
import { valleyStreets, type OuterStreets } from './valleyStreets'
import { valleyBridges } from './valleyBridges'
import { municipalStadium } from './municipalStadium'

interface RailContext {
  north: [Point[], Point[]]
  south: [Point[], Point[]]
  central: Point[][]
}
const pearl = 0xe2e6e4,
  ivory = 0xf5f4ed,
  metal = 0x7c8d91,
  concrete = 0xbcbeb7,
  zinc = 0x9da9ae,
  shell = 0xc6d2d4,
  steel = 0x48636d,
  glass = 0x335762,
  mint = 0x3c887e,
  strip = 0xffebb1

// Static rail structures in perspective. Inside the detailed area the
// operator's train, stop and catenary geometry stay on the simulation paths.
export function regionalRail(
  host: T.Group,
  level: Height,
  raw: ArrayBuffer,
  low: boolean,
  night: { value: number },
  streets: OuterStreets,
) {
  const data: RailContext = JSON.parse(new TextDecoder().decode(raw))
  const lamps: Lamp[] = []
  const civil = new Batch(),
    trim = new Batch(),
    lit = new Batch(),
    plaza = new Batch()
  function pier(base: Point, a: number, width: number, h: number, side = 0) {
    const [x, y, z] = move(base, a, 0, 0, side)
    const floor = level(x, z) - 1.21
    civil.cylinder(x, floor, z, 1.058, y - h - floor, concrete, 9, 0.985)
    civil.cylinder(x, y - h - 1.681, z, 1.017, 1.54, 0xadb2ab, 9, 1.67)
    civil.box(
      ...move(base, a, 0, -h - 0.525, side * 0.5),
      2.567,
      1.086,
      width + Math.abs(side),
      concrete,
      a,
    )
  }
  function mainline(pair: [Point[], Point[]], north: boolean) {
    const [a, b] = pair
    const centre = a.map((p, i) => mix3(p, b[i], 0.5))
    let step = 12.25
    const extent = (i: number) => Math.hypot(a[i][0] - b[i][0], a[i][2] - b[i][2]) * 0.5 + 2.846
    const angle = (i: number) =>
      signedYaw(centre[Math.max(0, i - 1)], centre[Math.min(i + 1, a.length - 1)])
    for (let i = 1; i < a.length; i++) {
      const m = centre[i],
        q = centre[i - 1]
      const at = (j: number, y: number, side = 0) => move(centre[j], angle(j), 0, y, side)
      const ang = angle(i),
        w = extent(i),
        v = extent(i - 1)
      civil.quad(
        at(i - 1, -0.267, -v),
        at(i - 1, -0.267, v),
        at(i, -0.267, w),
        at(i, -0.267, -w),
        0x777973,
      )
      const station = north ? (m[2] > -1444 && m[2] < -1278) || m[0] > 679 : m[2] > 1925
      if (!station) {
        for (const sign of [-1, 1]) {
          const u = sign * w,
            p = sign * v
          const p0 = at(i - 1, -0.265, p),
            p1 = at(i, -0.265, u)
          civil.quad(
            p0,
            p1,
            at(i, -1.443, 0.795 * u),
            at(i - 1, -1.443, 0.795 * p),
            0x929694,
            0.97,
            0.78,
          )
          civil.line(at(i - 1, -0.166, p), at(i, -0.166, u), 0.386, 1.177, pearl)
          civil.line(at(i - 1, -1.38, p * 0.791), at(i, -1.38, u * 0.791), 0.423, 1.36, 0xafb6b1)
          const side = sign > 0 ? a : b
          const k = (j: number, h: number, u = 0) => move(side[j], angle(j), 0, h, u)
          for (const r of [-0.721, 0.721])
            trim.line(k(i - 1, -0.127, r), k(i, -0.127, r), 0.166, 0.168, metal)
          // Twin catenary wires form an unbroken line to the station throat.
          if (!low) trim.line(k(i - 1, 5.461), k(i, 5.461), 0.063, 0.074, 0x424b4a)
        }
        civil.line(at(i - 1, -1.776), at(i, -1.776), (v + w) * 0.82, 0.77, concrete)
      }
      step += Math.hypot(m[0] - q[0], m[2] - q[2])
      if (step > 34) {
        step -= 34
        if (station) continue
        // The frame carries the catenary on both approaches.
        const arms = (h: number, r: number) => at(i, h, r)
        for (const sign of [-1, 1]) {
          trim.beam(arms(-0.473, w * sign), arms(7.13, w * sign), 0.178, metal)
          trim.beam(arms(5.76, w * sign), arms(7.044, (w - 1.57) * sign), 0.123, metal)
          trim.beam(arms(6.872, (w - 2.845) * sign), arms(5.475, (w - 2.845) * sign), 0.078, metal)
        }
        trim.beam(arms(7.083, w), arms(7.083, -w), 0.254, metal)
        pier(m, ang, w * 1.64, 2.155)
      }
    }
  }
  mainline(data.north, true)
  mainline(data.south, false)
  const [primary, loop] = data.central
  for (const [k, route] of [primary, loop].entries()) {
    for (let j = 1; j < route.length; j++) {
      const a = route[j - 1],
        b = route[j],
        az = signedYaw(a, b)
      const span = (h: number, w: number, t: number, col: number, v = 0) =>
        civil.line(move(a, az, 0, h, 0), move(b, az, 0, h, 0), w, t, col, v)
      span(-2.142, 3.28, 1.745, 0xb4b7ae)
      span(-0.493, 4.969, 0.45, concrete)
      for (const side of [-1, 1]) {
        span(-0.158, 0.586, 0.216, metal, side * 0.796)
        if (!k && j > 40) span(-0.25, 0.184, 1.07, pearl, side * 2.357)
      }
      if (!k && j % 6 === 3 && (j < 10 || j > 23)) {
        const clearance = j > 41 ? 5.34 : j < 8 ? 7.82 : 12.524
        pier(b, az, clearance, 2.911, j > 41 ? 0 : -2.032)
      }
    }
  }
  // Measured from 164775422, 1380197709 and the paired track centrelines.
  // The station body has a glazing strip below the platform deck, a barrel
  // vault and a sequence of ribs. Keep the shadowed undercroft open.
  function station(
    x: number,
    y: number,
    z: number,
    deg: number,
    start: number,
    end: number,
    half: number,
    style: 'busan' | 'campus' | 'city' | 'agt',
  ) {
    const az = (deg * Math.PI) / 180
    const p = (u: number, h: number, v: number) => local(x, y + h, z, az, u, v)
    const box = (
      u: number,
      h: number,
      v: number,
      w: number,
      t: number,
      d: number,
      c: number,
      b = civil,
    ) => b.box(...p(u, h, v), w, t, d, c, az)
    const span = end - start,
      mid = (start + end) * 0.5
    const transfer = style === 'agt' || style === 'city'
    const hall = style === 'busan'
    const high = style === 'agt' ? 3.911 : 5.776
    const fascia = style === 'campus' ? 0x82a0a4 : style === 'agt' ? 0xd6dedc : pearl
    const bays = Math.ceil(span / 4.356)
    const unit = span / bays
    const under = style === 'campus' ? -4.91 : -5.732
    box(mid, -1.068, 0, span, 1.753, 2 * half, concrete)
    box(mid, -2.016, 0, span - 0.731, 0.31, 2 * half + 0.089, metal)
    box(mid, (under - 1.83) * 0.5, 0, span - 0.931, -1.83 - under, half * 1.611, glass)
    box(mid, under, 0, span - 0.74, 0.729, half * 1.677, 0xb6bbb6)
    const count = Math.ceil(span / 26.82)
    for (let i = 0; i < count; i++) {
      const u = lerp(start, end, (i + 0.5) / count)
      const b = p(u, 0, 0)
      const h = y - level(b[0], b[2]) + 1.322
      box(u, (-h + under) * 0.5, 0, 2.632, h + under, 4.096, concrete)
      box(u, under - 0.914, 0, 3.631, 1.33, half * 1.248, 0xb1b8b3)
    }
    const arcH = transfer ? 2.761 : 3.294
    const cover = (u: number, f: number, dh = 0) =>
      p(u, high + arcH * Math.sqrt(Math.max(0, 1 - f * f)) + dh, f * (half + 0.41))
    for (let j = 0; j < 14; j++) {
      const a = -Math.cos((j * Math.PI) / 14),
        b = -Math.cos(((j + 1) * Math.PI) / 14)
      civil.quad(
        cover(start - 0.643, a),
        cover(start - 0.643, b),
        cover(end + 0.643, b),
        cover(end + 0.643, a),
        fascia,
        0.921,
        1,
      )
      if (!transfer && j > 4 && j < 9)
        civil.quad(
          cover(start + 2, a, 0.058),
          cover(start + 2, b, 0.058),
          cover(end - 2, b, 0.058),
          cover(end - 2, a, 0.058),
          0x869b9f,
        )
      for (const u of [start - 0.638, end + 0.638]) trim.beam(cover(u, a), cover(u, b), 0.225, metal)
    }
    for (const side of [-1, 1]) {
      const v = side * half
      box(mid, high * 0.5, v, span, high, 0.259, glass)
      box(mid, high - 0.096, v, span + 0.996, 0.547, 0.847, pearl)
      box(mid, 0.123, v, span + 0.157, 0.784, 0.511, fascia)
      box(
        mid,
        high - 0.633,
        v + 0.139 * side,
        span + 0.109,
        0.173,
        0.363,
        style === 'agt' ? mint : metal,
      )
      for (let i = 0; i < bays; i++) {
        const u = start + (i + 0.5) * unit
        const pane = (i + 3) % 7 < 3 ? 0x567987 : i % 3 ? 0x3c5560 : 0x596f75
        box(u, high * 0.508, v + side * 0.157, unit - 0.162, high - 0.983, 0.051, pane, lit)
        box(
          u,
          under + 1.856,
          (half * 0.805 + 0.051) * side,
          unit - 0.331,
          1.914,
          0.114,
          i % 5 === 0 ? 0x6a8989 : 0x354f58,
          lit,
        )
        box(u - 0.5 * unit, high * 0.5, v + 0.177 * side, 0.108, high + 0.024, 0.248, metal, trim)
        if (i % 2 === 1) box(u, high - 0.625, v + 0.307 * side, unit * 0.51, 0.096, 0.055, strip, lit)
      }
      box(mid, 2.37, v + side * 0.227, span, 0.11, 0.099, metal, trim)
      box(mid, under + 1.188, half * 0.831 * side, span, 0.132, 0.109, pearl, trim)
    }
    if (!low)
      for (let i = 1; i < bays; i += 3)
        for (let j = 0; j < 14; j++) {
          const u = start + unit * i
          trim.beam(
            cover(u, -Math.cos((j * Math.PI) / 14)),
            cover(u, -Math.cos(((j + 1) * Math.PI) / 14)),
            0.096,
            zinc,
          )
        }
    if (transfer) {
      // Roof lights on the high platform roof and short AGT pavilion.
      const n = style === 'agt' ? 1 : 5
      for (let i = 0; i < n; i++) {
        const u = lerp(start, end, (i + 0.5) / n)
        const w = n === 1 ? 13 : span / n - 4.17
        box(u, high + arcH, 0, w, 0.291, 5.762, zinc)
        box(u, high + arcH + 0.148, 0, w - 0.22, 0.106, 5.114, steel)
        for (let j = 1; j < 5; j++)
          box(u + (j - 2.5) * w * 0.195, high + arcH + 0.232, 0, 0.131, 0.071, 5.132, zinc)
      }
      if (style === 'city') {
        const v = half + 0.376
        box(-28, 2.838, v, 14.74, 2.712, 0.376, glass)
        label(
          host,
          p(-28, 2.85, v + 0.229),
          13.962,
          2.013,
          az,
          '양산중앙역',
          'Yangsan Jungang',
          '#335762',
          '#ffffff',
          0.52,
        )
      }
      return
    }
    // Yangsan: a rectangular glazed hall with a projecting bridge.
    // Campus: an elliptical skylight and paired stair towers.
    const centre = hall ? 11.49 : 0
    const large = hall ? 19.71 : 15.134,
      outer = hall ? 14.88 : 10.723
    for (const side of [-1, 1]) {
      const edge = (u: number, h: number, offset = 0) =>
        p(centre + u, h, side * (outer + offset + 1.98 * (1 - (u / large) ** 2)))
      for (let j = 0; j < 16; j++) {
        const a = large * (j / 8 - 1),
          b = large * ((j + 1) / 8 - 1)
        for (const [f, t, c] of [
          [under, 0.22, 0x426372],
          [0.22, 5.923, j % 4 === 0 ? 0x558690 : 0x497681],
          [5.923, 8.331, 0x88a1aa],
        ]) {
          lit.quad(edge(a, f), edge(a, t), edge(b, t), edge(b, f), c, 0.516, 1.24)
          trim.beam(edge(a, t, 0.066), edge(b, t, 0.066), 0.152, pearl)
        }
        trim.beam(edge(a, under - 0.15, 0.11), edge(a, 8.925, 0.106), 0.197, metal)
        civil.quad(
          p(centre + a, 8.257, 0),
          edge(a, 8.257),
          edge(b, 8.257),
          p(centre + b, 8.257, 0),
          shell,
        )
        civil.quad(
          p(centre + a, under - 0.06, 0),
          edge(a, under - 0.06),
          edge(b, under - 0.06),
          p(centre + b, under - 0.06, 0),
          concrete,
        )
        for (const h of [1.812, -3.831, -1.73, 4.122, 6.886]) {
          trim.beam(edge(a, h, 0.132), edge(b, h, 0.132), 0.101, zinc)
        }
      }
      for (const sign of [-1, 1]) {
        const u = sign * large
        civil.quad(
          edge(u, under),
          edge(u, 8.26),
          p(centre + u, 8.26, 0),
          p(centre + u, under, 0),
          glass,
        )
      }
    }
    if (hall) {
      for (let i = -7; i <= 7; i++) {
        const u = centre + i * 2.61
        box(u, 9.38, 0, 2.634, 0.248, 29.295, i % 2 ? 0x63777c : 0x819494)
        box(u - 1.305, 9.541, 0, 0.115, 0.233, 29.469, pearl, trim)
      }
      for (let k = -6; k <= 6; k++) box(centre, 9.589, k * 2.407, 39.76, 0.182, 0.124, zinc, trim)
      for (const sign of [-1, 1]) box(centre, 8.796, sign * 14.53, 39.41, 1.12, 0.274, glass)
    } else {
      const crown = (j: number, h: number) =>
        p(16.12 * Math.cos((j * TAU) / 26), h, 11.215 * Math.sin((j * TAU) / 26))
      for (let j = 0; j < 26; j++) {
        civil.quad(crown(j, 7.25), crown(j, 9.461), crown(j + 1, 9.461), crown(j + 1, 7.25), zinc)
        trim.beam(crown(j, 9.54), crown(j + 1, 9.54), 0.264, pearl)
        civil.tri(crown(j, 9.468), crown(j + 1, 9.468), p(0, 10.16, 0), 0x476e7a)
        trim.beam(crown(j, 9.468), p(0, 10.157, 0), 0.123, zinc)
      }
    }
    const title = hall ? '양산역' : '부산대양산캠퍼스역'
    const english = hall ? 'Yangsan' : 'Pusan Nat’l Univ. Yangsan Campus'
    const w = hall ? 11.762 : 18.3
    box(centre, 4.058, outer + 2.223, w + 0.64, 2.641, 0.7, pearl)
    label(
      host,
      p(centre, 4.055, outer + 2.613),
      w,
      2.316,
      az,
      title,
      english,
      '#e5e5df',
      '#143c4f',
      0.409,
    )
    const reach = hall ? 56.676 : 35.361
    const foot = hall ? 8.823 : 4.611
    const h = under + 1.13
    box(foot, h - 0.411, (reach + outer) * 0.5, 6.174, 0.84, reach - outer, 0xb8c3c1)
    for (const side of [-1, 1]) {
      const u = foot + side * 2.993
      box(u, h + 0.349, (reach + outer) * 0.5, 0.19, 1.254, reach - outer, mint)
      box(u, h + 1.18, (reach + outer) * 0.5, 0.128, 0.127, reach - outer, metal)
      for (let v = outer; v <= reach; v += 4.28) box(u, h + 1.599, v, 0.164, 3.22, 0.153, zinc, trim)
      for (let j = 0; j < 5; j++) {
        const arc = (i: number, v: number) =>
          p(foot + (side * 3.339 * i) / 5, h + 2.761 + 1.049 * Math.cos((i * Math.PI) / 10), v)
        civil.quad(arc(j, outer), arc(j + 1, outer), arc(j + 1, reach), arc(j, reach), 0x82aeb4)
      }
    }
    for (let d = outer + 8.46; d < reach; d += 16.72) {
      const [dx, , dz] = p(foot, 0, d)
      const top = y + h - 0.69,
        bottom = level(dx, dz) - 0.984
      civil.cylinder(dx, bottom, dz, 0.643, top - bottom, concrete, 9)
      box(foot, h - 1.102, d, 5.13, 0.818, 1.41, concrete)
    }
    const land = (u: number, v: number, t = 0): Point => {
      const [x, , z] = p(u, 0, v)
      return [x, level(x, z) + 0.201 + t, z]
    }
    // Match the sloping plaza to both stair landing elevations. Leave
    // room between the two buildings on the east of Yangsan Station.
    const apron = (lo: number, hi: number, l: number, r: number, h: number, col: number) => {
      const n = Math.ceil((hi - lo) / 3.544),
        m = Math.ceil((r - l) / 3.575)
      plaza.grid(n, m, col, (a, b) => [
        land(lerp(lo, hi, a), lerp(l, r, b), h),
        0.926 + 0.041 * Math.sin(a * 54.33 + b * 46.7),
      ])
    }
    const walkEdge = hall ? 26.565 : 40.569
    apron(start - 6.14, end + 3.64, -14.841, walkEdge, 0.043, 0xbeb9ac)
    if (hall) {
      apron(-86, 95, 38.019, 45.996, 0.042, 0xbcb6a7)
      apron(0.69, 18.096, 45.931, 94.45, 0.039, 0xc2b5a3)
    }
    for (const u of [-81, -64, -43, -25, -9, 12, 33, 47, 66, 85]) {
      const v = walkEdge - 1.72
      const [x, y, z] = land(u, v)
      if (Math.abs(u - foot) < 6 || (!hall && Math.abs(u - foot) < 23)) continue
      trim.cylinder(x, y - 0.334, z, 0.112, 6.38, metal, 7, 0.086)
      trim.beam(land(u, v, 5.967), land(u, v + 2.12, 6.766), 0.106, metal)
      lamps.push({ bulb: land(u, v + 2.264, 6.734), height: 6.734 })
      lit.box(...land(u, v + 2.264, 6.734), 0.518, 0.124, 1.131, strip, az)
      trim.box(...land(u, v - 2.711, 0.11), 0.158, 0.017, 5.376, 0x777870, az)
    }
    for (const sign of [-1, 1]) {
      const u = centre + sign * (large - 4.65),
        v = outer + 2.692
      const [x, , z] = p(u, 0, v)
      const floor = level(x, z) - y - 0.75,
        top = h + 3.753
      box(u, (floor + top) * 0.5, v, 4.261, top - floor, 4.339, glass)
      box(u, top, v, 4.754, 0.465, 4.826, metal)
      for (const dx of [-2.107, -0.695, 0.696, 2.107]) {
        box(u + dx, (floor + top) * 0.5, v + 2.245, 0.098, top - floor, 0.17, zinc, trim)
      }
      for (let t = top - 1.313; t > floor; t -= 1.615)
        box(u, t, v + 2.31, 4.212, 0.123, 0.092, pearl, trim)
      for (let j = 0; j < 2; j++)
        box(u + j * 1.02 - 0.51, floor + 2.394, v + 2.397, 0.951, 2.868, 0.228, j ? zinc : metal)
      const span = hall ? 11.8 : 9.22
      box(centre + sign * 7.885, h - 0.325, outer + 1.52, span, 0.672, 3.41, concrete)
    }
    const turning = hall ? 56.212 : 32.517
    const runs = hall ? [3.53, 13.92] : [foot - 18.492, foot + 18.492]
    if (hall) box(8.72, h - 0.444, turning - 1.719, 14.918, 0.818, 3.323, shell)
    for (const [j, u] of runs.entries()) {
      const v = hall ? turning + 14.419 : turning
      const bottom = land(u, v, 0.102)[1] - y
      const at = (f: number, d = 0, up = 0) =>
        hall
          ? p(u + d, lerp(h, bottom, f) + up, lerp(turning, v, f))
          : p(lerp(foot, u, f), lerp(h, bottom, f) + up, v + d)
      const ang = hall ? az + Math.PI * 0.5 : az
      const count = Math.ceil((h - bottom) / 0.178)
      const length = hall ? 14.419 : Math.abs(u - foot)
      const div = length / count
      civil.beam(at(0, 0, -0.479), at(1, 0, -0.479), 4.178, 0x808f94, 0.629)
      for (let i = 0; i < count; i++) {
        const a = (i + 0.5) / count
        civil.box(...at(a, 0, -0.196), div + 0.003, 0.487, 4.076, concrete, ang)
        if (i % 9 === 0) trim.box(...at(a, 0, 0.073), 0.098, 0.039, 4.092, 0xe6bb5a, ang)
      }
      for (const k of [-1, 1]) {
        civil.beam(at(0, 2.04 * k, 0.094), at(1, 2.04 * k, 0.094), 0.138, pearl, 0.734)
        trim.beam(at(0, 2.014 * k, 1.113), at(1, 2.014 * k, 1.113), 0.097, metal)
        trim.beam(at(0, 2.014 * k, 0.802), at(1, 2.014 * k, 0.802), 0.074, metal)
        for (let i = 0; i <= 8; i++)
          trim.beam(at(i / 8, 2.017 * k, 0.374), at(i / 8, 2.017 * k, 1.144), 0.108, metal)
      }
      const position = hall ? [u + (j ? 1 : -1) * 2.971, v + 1.06] : [u, turning - 3.22]
      const mark = (dy: number) => land(position[0], position[1], dy)
      lamps.push({ bulb: mark(4.526), height: 4.526 })
      lamps.push({ bulb: at(0.25, 0, 3.18), height: 3.271 })
      lit.box(...at(0.125, 0, 0.102), 0.281, 0.135, 3.813, strip, ang)
      const [px, py, pz] = mark(-0.188)
      trim.cylinder(px, py, pz, 0.146, 4.942, metal, 8)
      trim.box(...mark(4.526), 1.064, 1.106, 0.24, 0x075690, ang - Math.PI * 0.5)
      trim.box(...mark(3.678), 1.249, 0.56, 0.259, 0xe2a027, ang - Math.PI * 0.5)
      trim.box(...mark(4.595), 0.521, 0.251, 0.294, ivory, ang - Math.PI * 0.5)
    }
  }
  station(197.64, 15.32, -1356.21, -59.39, -86.4, 99.15, 9.694, 'busan')
  station(-1266.9, 11.1, 2014.78, 109.69, -91.61, 92.14, 9.785, 'campus')
  station(768.82, 13.68, -1908.88, -11.5, -89.743, 90.07, 9.421, 'city')
  station(874.7, 16.27, -1954.14, 109.72, -22.62, 23.36, 9.115, 'agt')
  // Shared end of the platforms, above the crossing.
  civil.box(861.1, 10.8, -1929.875, 22.27, 6.175, 16.682, 0xa9b9b8, -0.205)
  civil.box(861.1, 13.34, -1929.875, 22.944, 1.226, 17.402, ivory, -0.205)

  municipalStadium(host, civil, trim, lit, level, low)
  valleyBridges(civil, trim, lit, level, low, lamps)
  const { asphalt, bike } = valleyStreets(host, streets, level, low, { civil, trim, lit, lamps })
  const stone = pavers(true),
    wall = surface()
  const shade = lightPools(lamps, night, new T.Vector3(-1950, -2520, 4710), low ? 832 : 1536)
  shade(asphalt)
  shade(bike)
  shade(stone)
  shade(wall)
  plaza.add(host, stone, '원경 · 역 광장', false)
  civil.add(host, wall, '원경 · 도시철도와 종합운동장', false)
  trim.add(host, surface(), '원경 · 전차선과 지붕 트러스', false)
  const glow = surface()
  glow.onBeforeCompile = (s) => {
    s.uniforms.darkness = night
    s.fragmentShader =
      'uniform float darkness;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        'outgoingLight+=darkness*diffuseColor.rgb*vec3(.93,.91,.73);\n#include <opaque_fragment>',
      )
  }
  lit.add(host, glow, '원경 · 역사와 운동장 조명', false)
  return shade
}
