import * as T from 'three'
import type { City, Point } from '../model'
import type { TrialRun } from '../sim/yangsanLine'
import { Batch, surface } from './batch'
import { move, signedYaw } from './transport'
import { label } from './signs'

const pearl = 0xecece6,
  cast = 0xc0c2b9,
  frame = 0x70838c,
  glass = 0x345464

/** Keep the shell and the two over-runs in the perspective backdrop.
 * The overview ends at the exact cut through the main guideway. */
export function stationApproach(site: City['yangsanLine'], run: TrialRun, lamps: T.Material) {
  const host = new T.Group(),
    deck = new Batch(),
    panes = new Batch(),
    trim = new Batch()
  host.name = '양산시청역 · 진입부'
  const { path } = run
  const rail = (points: Point[], branch = false) => {
    for (let j = 1; j < points.length; j++) {
      const q = points[j - 1],
        t = points[j],
        a = signedYaw(q, t)
      const at = (p: Point, y: number) => move(p, a, 0, y, 0)
      const throat = q[2] < -850 && q[2] > -901
      deck.line(at(q, -2.164), at(t, -2.164), 3.239, 1.766, 0xacb1a9)
      deck.line(at(q, -0.432), at(t, -0.432), 4.98, 0.318, cast)
      for (const k of [-1, 1]) {
        if (!throat || (branch ? k < 0 : k > 0))
          deck.line(at(q, -0.401), at(t, -0.401), 0.244, 0.99, pearl, k * 2.36)
        trim.line(at(q, -0.128), at(t, -0.128), 0.498, 0.129, 0xb8b7ac, k * 0.79)
        trim.line(at(q, 0.19), at(t, 0.19), 0.127, 0.224, frame, k * 1.477)
      }
    }
  }
  rail(site.northern)
  rail(site.points.slice(0, site.inside[0] + 1))
  rail(site.points.slice(site.inside[1]))
  // The passing track opens on the east, inside the station envelope.
  rail([...site.siding].reverse(), true)
  for (const s of [21, 56, 135, 159, 194, run.last + 19, run.last + 47, run.last + 71]) {
    const q = path.at(s),
      a = signedYaw(path.at(s - 1), path.at(s + 1))
    const across = s < 206 ? -4.02 : 0
    deck.cylinder(...move(q, a, 0, -q[1] - 2.54, across), 1.064, q[1] - 0.37, cast, 13, 0.994)
    deck.box(...move(q, a, 0, -2.51, across), 2.59, 1.271, across ? 12.82 : 4.393, cast, a)
  }

  const [x, z, s] = site.station
  const centre: Point = [x, path.at(s)[1], z]
  const az = signedYaw(path.at(s - 18), path.at(s + 18))
  const p = (u: number, h: number, v: number) => move(centre, az, u, h, v)
  const box = (u: number, h: number, v: number, w: number, dy: number, d: number, c: number) =>
    deck.box(...p(u, h, v), w, dy, d, c, az)

  box(0, -1.544, 0, 46.8, 2.81, 18.47, 0xc9cac3)
  box(0, -4.61, 0, 41.55, 4.62, 15.92, 0xbfc4c1)
  box(0, -4.357, 0, 41.73, 2.294, 16.11, glass)
  box(0, 0.373, -1.676, 46.1, 0.904, 6.547, 0xb8b4a5)
  for (const u of [-16.05, -0.7, 15.57]) {
    box(u, -10.53, -0.836, 3.133, 10.2, 4.874, cast)
    box(u, -7.1, 0, 3.296, 1.37, 11.34, cast)
  }
  for (const sign of [-1, 1]) {
    const v = 9.11 * sign
    box(0, 2.233, v, 46.68, 4.66, 0.193, glass)
    for (let i = -11; i < 11; i++) {
      const u = (i + 0.5) * 2.098
      panes.box(
        ...p(u, 2.105, v + sign * 0.124),
        1.961,
        1.47,
        0.036,
        i % 4 === 1 ? 0x6b8887 : 0x405862,
        az,
      )
      panes.box(...p(u, 3.755, v + sign * 0.124), 1.96, 0.091, 0.036, 0xe0dec3, az)
      panes.box(
        ...p((i + 0.5) * 1.889, -4.304, sign * 8.068),
        1.661,
        1.454,
        0.036,
        i % 5 === 0 ? 0x263b49 : 0x546e77,
        az,
      )
    }
    for (const y of [0.68, 2.99, 4.38]) box(0, y, v, 0.1 + 46.8, 0.126, 0.318, pearl)
    for (let i = -11; i <= 11; i++) {
      box(2.098 * i, 2.2, v, 0.11, 4.71, 0.295, 0xaab7ba)
      box(1.889 * i, -4.116, 8.141 * sign, 0.105, 2.83, 0.119, frame)
    }
    box(0, 0.223, v, 46.8, 1.112, 0.54, pearl)
    box(0, 4.705, v, 46.8, 0.69, 0.595, pearl)
    const edge = (q: number, u: number): Point =>
      p(u, 4.78 + 2.593 * Math.cos((q * Math.PI) / 2), q * 9.51 * sign)
    for (let i = 0; i < 11; i++) {
      const a = i / 11,
        b = (i + 1) / 11
      deck.quad(edge(a, -23.65), edge(a, 23.65), edge(b, 23.65), edge(b, -23.65), pearl, 0.935, 1)
      for (const u of [-23.6, 23.6]) trim.beam(edge(a, u), edge(b, u), 0.249, frame)
    }
  }
  box(0, 7.421, 0, 12.11, 0.12, 5.327, glass)
  for (let i = -4; i <= 4; i++) box(i * 1.5, 7.504, 0, 0.052, 0.074, 5.38, frame)
  box(0, 2.057, 9.46, 10.711, 1.819, 0.263, 0x284250)
  label(host, p(0, 2.068, 9.639), 9.12, 1.588, az, '양산시청역', 'Yangsan City Hall', '#284250')
  // East concourse. The aerial gives the two glazed flights and their
  // landings. Panel spacing, door bays and finishes are modelled estimates.
  const aluminium = 0xb0bcbd,
    ink = 0x294150,
    stone = 0x929994,
    teal = 0x47958f
  const east = az + Math.PI
  box(0, -7.3, -12.7, 23.45, 13.219, 5.954, cast)
  box(0, -3.497, -11.898, 13.113, 3.728, 10.329, glass)
  box(0, -1.51, -12.316, 15.796, 0.37, 10.821, pearl)
  for (let i = -4; i < 4; i++) {
    panes.box(
      ...p((i + 0.5) * 1.606, -3.469, -17.09),
      1.504,
      2.667,
      0.071,
      [0x315159, 0x65848b, 0x386071, 0x426877][(i + 4) & 3],
      az,
    )
    box(i * 1.606, -3.475, -17.171, 0.072, 3.494, 0.136, aluminium)
  }
  box(6.424, -3.475, -17.171, 0.072, 3.494, 0.136, aluminium)
  for (const h of [-1.946, -2.722, -4.849, -5.273]) box(0, h, -17.172, 13.22, 0.109, 0.179, aluminium)
  box(0, -5.418, -17.117, 13.315, 0.238, 0.326, pearl)
  box(0, -1.76, -17.717, 15.884, 0.188, 0.157, teal)
  box(0, -7.69, -15.781, 22.88, 2.09, 0.235, stone)
  // Recessed glazing behind the projecting lintel. Facing the lower plaza.
  box(0, -10.343, -15.879, 14.551, 4.666, 0.131, ink)
  for (let i = -6; i < 6; i++) {
    const u = (i + 0.5) * 1.193
    panes.box(
      ...p(u, -10.418, -15.962),
      1.122,
      2.987,
      0.056,
      Math.abs(u) < 2.2 ? 0x557580 : 0x2d424a,
      az,
    )
    box(u, -10.45, -16.016, 1.119, 0.143, 0.068, aluminium)
    box(i * 1.193, -10.221, -16.047, 0.085, 3.693, 0.143, aluminium)
  }
  box(7.16, -10.221, -16.047, 0.085, 3.693, 0.143, aluminium)
  box(0, -9.288, -16.043, 14.421, 0.098, 0.152, aluminium)
  for (const side of [-1, 1]) {
    const v = side * 9.46
    for (let f = -1; f < 2; f++)
      box(side * 9.47 + f * 1.48, -9.286, -15.813, 0.067, 5.458, 0.083, stone)
    for (const y of [-7.61, -8.65, -9.69, -10.73, -11.77]) box(v, y, -15.787, 4.318, 0.047, 0.22, stone)
    for (let k = 0; k < 8; k++) box(v, -10.62 + k * 0.12, -15.983, 2.189, 0.091, 0.13, 0x515b5a)
    box(7.438 * side, -10.321, -16.327, 0.59, 5.316, 0.796, aluminium)
    box(7.438 * side, -11.547, -16.357, 0.684, 1.16, 0.862, stone)
    for (let k = 0; k < 3; k++)
      panes.box(...p(side * (k + 0.5) * 2.36, -8.225, -17.289), 1.33, 0.105, 0.287, 0xfff4cb, az)
    box(side * 0.17, -10.71, -16.131, 0.057, 0.777, 0.085, pearl)
  }
  box(0, -7.991, -16.995, 15.875, 0.424, 2.537, pearl)
  box(0, -7.945, -18.288, 15.945, 0.419, 0.203, teal)
  box(0, -6.713, -16.185, 10.627, 1.753, 1.103, ink)
  label(
    host,
    p(0, -6.708, -16.773),
    10.432,
    1.454,
    east,
    '양산시청역',
    'Yangsan City Hall',
    '#294150',
    '#ffffff',
    0.43,
  )
  for (const sign of [-1, 1]) {
    // Level vestibule at each foot and three short flights. Keep the
    // stairs behind the mullions and the underside visible from the street.
    const floor = sign > 0 ? -11.291 : -11.926
    const lift = (-5.718 - floor) / 36
    const edge = (q: number, h: number, v: number = 0) => p((41 - q) * sign, h, -12.18 + v)
    const line = (
      q1: number,
      q2: number,
      h1: number,
      h2: number,
      w: number,
      d: number,
      t: number,
      c: number,
    ) => deck.beam(edge(q1, h1, d), edge(q2, h2, d), w, c, t)
    const slope = (q: number) => floor + (Math.max(0, q - 3) * (-5.718 - floor)) / 27.42
    const foot = (a: number, h: number, v: number, w: number, t: number, d: number, c: number) =>
      box((41 - a) * sign, h, -12.18 + v, w, t, d, c)
    foot(1.648, floor - 0.604, 0, 3.398, 1.16, 4.263, stone)
    foot(1.631, floor + 3.417, 0, 3.72, 0.354, 4.751, pearl)
    foot(0, floor + 3.128, 0, 0.418, 0.484, 4.62, ink)
    label(
      host,
      edge(-0.239, floor + 3.125),
      3.931,
      0.396,
      az - (sign * Math.PI) / 2,
      '양산시청역',
      '',
      '#294150',
      '#ffffff',
      0.495,
    )
    foot(-0.025, floor + 2.875, 0, 0.237, 0.08, 4.617, teal)
    panes.box(...edge(0.716, floor + 3.184), 0.25, 0.109, 3.441, 0xfff1ca, az)
    foot(3.114, floor + 1.581, 0, 0.284, 3.316, 4.106, glass)
    for (let k = -1; k <= 1; k++) {
      panes.box(...edge(2.924, floor + 1.36, k * 1.206), 0.09, 2.518, 1.122, 0x51767e, az)
      foot(2.856, floor + 1.201, k * 1.206, 0.076, 0.144, 1.114, pearl)
    }
    line(3, 30.48, slope(3) + 3.414, slope(30.48) + 3.414, 4.741, 0, 0.36, pearl)
    line(3.12, 30.518, slope(3) - 0.291, slope(30.518) - 0.291, 4.316, 0, 0.55, stone)
    for (const side of [-1, 1]) {
      for (const [lo, hi] of [
        [0, 3],
        [3, 30.46],
      ]) {
        for (const [h, offset, w, t, c] of [
          [0.25, 2.071, 0.221, 0.631, aluminium],
          [0.822, 2.221, 0.119, 0.077, teal],
          [2.349, 2.197, 0.106, 0.052, aluminium],
          [3.102, 2.177, 0.173, 0.264, aluminium],
          [3.377, 2.363, 0.068, 0.092, frame],
        ]) {
          line(lo, hi, slope(lo) + h, slope(hi) + h, w, offset * side, t, c)
        }
        const n = lo > 0 ? 13 : 2
        for (let i = 0; i < n; i++) {
          const k = lo + ((hi - lo) * i) / n,
            m = k + (hi - lo) / n
          const g = side * 2.11
          deck.quad(
            edge(k, slope(k) + 0.477, g),
            edge(m, slope(m) + 0.477, g),
            edge(m, slope(m) + 3.097, g),
            edge(k, slope(k) + 3.097, g),
            glass,
          )
          const r = g + side * 0.054
          panes.quad(
            edge(k + 0.037, slope(k) + 0.866, r),
            edge(m - 0.057, slope(m) + 0.866, r),
            edge(m - 0.057, slope(m) + 2.972, r),
            edge(k + 0.037, slope(k) + 2.972, r),
            [0x30525e, 0x4f737e, 0x608594, 0x43636d][i % 4],
          )
          foot(k, slope(k) + 1.792, g, 0.085, 2.993, 0.221, aluminium)
        }
      }
      for (let j = 0; j < 3; j++) {
        const d = 3.071 + j * 9.147
        const h = floor + lift * j * 12
        line(d, d + 6.11, h + 1, h + lift * 12 + 1, 0.095, 1.574 * side, 0.095, pearl)
        line(
          d + 6.11,
          d + 9.147,
          h + lift * 12 + 1,
          h + lift * 12 + 1,
          0.095,
          1.574 * side,
          0.095,
          pearl,
        )
      }
    }
    for (let j = 0; j < 3; j++) {
      for (let i = 0; i < 12; i++) {
        foot(
          3.316 + j * 9.147 + i * 0.511,
          floor + lift * (j * 12 + i + 1) - 0.401,
          0,
          0.514,
          0.797,
          3.955,
          cast,
        )
      }
      foot(10.694 + j * 9.147, floor + lift * (j + 1) * 12 - 0.42, 0, 3.059, 0.84, 3.955, cast)
      const u = 8.89 + j * 8.417
      foot(u, (slope(u) - 13.123) * 0.5, 0, 0.892, 13.123 + slope(u), 1.094, cast)
      foot(u, slope(u) - 0.804, 0, 1.234, 0.554, 3.787, aluminium)
    }
  }

  // On the aerial the curve disappears into a covered section just
  // beside the interchange. Hide the turnback beyond this aperture.
  const end = path.at(path.length),
    a = signedYaw(path.at(path.length - 12), end)
  const point = (s: number, h: number, r = 0) => move(end, a, s, h, r)
  // A portal with cheek walls, a parapet and an inspection path. Its
  // exposed concrete roof fits below the slip road. The closed end stays
  // beyond the full bogie excursion during turnback.
  const wall = 0x969c99
  for (const sign of [-1, 1]) {
    deck.box(...point(-5.84, -0.604, sign * 3.625), 34.8, 10.726, 1.37, wall, a)
    deck.box(...point(-23.278, -0.276, sign * 3.762), 1.215, 10.808, 1.676, cast, a)
    deck.box(...point(-5.86, 0.462, sign * 2.846), 33.6, 0.456, 0.193, 0x53595b, a)
    const outer = (s: number, h: number, t = 0) => point(s, h, sign * (4.29 + t))
    for (let i = 0; i < 6; i++) {
      const u = -23.42 + i * 5.88
      trim.beam(outer(u, -4, 0.034), outer(u, 4.88, 0.034), 0.056, 0x626c6b)
      trim.beam(outer(u, 5.214, -0.317), outer(u, 6.31, -0.317), 0.084, frame)
      if (i) panes.box(...point(u, 4.127, sign * 2.341), 1.72, 0.084, 0.185, 0xffead4, a)
    }
    for (const h of [5.764, 6.245])
      trim.beam(outer(-23.56, h, -0.317), outer(11.47, h, -0.317), 0.052, frame)
    for (const h of [-1.71, 0.401, 2.466])
      trim.beam(outer(-23.56, h, 0.032), outer(11.47, h, 0.032), 0.062, 0x767976)
    for (const i of [-1, 1]) {
      const lo = i > 0 ? 11.4 : -23.41,
        hi = lo + i * 14.41
      for (const r of [0, 0.335])
        deck.quad(
          outer(lo, -4.32, r),
          outer(lo, i > 0 ? 4.58 : 1.14, r),
          outer(hi, -0.264, r + 1.67),
          outer(hi, -4.32, r + 1.67),
          cast,
        )
      deck.beam(outer(lo, i > 0 ? 4.58 : 1.14, 0.153), outer(hi, -0.264, 1.823), 0.457, 0xb4b3aa)
    }
  }
  deck.box(...point(-5.93, 4.791), 35.38, 0.887, 9.254, cast, a)
  deck.box(...point(-5.964, 5.263), 35.291, 0.15, 8.983, 0x8a938e, a)
  deck.box(...point(-23.673, 4.721), 0.662, 1.324, 9.576, 0xc8cac0, a)
  deck.box(...point(4, 1.832), 0.322, 6.84, 6.63, 0x16201d, a)
  for (let s = -22; s < 3; s += 4) {
    deck.box(...point(s, 4.225), 0.147, 0.284, 6.327, frame, a)
    for (const side of [-1, 1]) deck.box(...point(s, 1.735, side * 2.86), 0.158, 5.237, 0.151, frame, a)
  }
  deck.add(host, surface({ side: T.DoubleSide }), '시청역 · 외관')
  panes.add(host, lamps, '시청역 · 역사 조명', false)
  trim.add(host, surface(), '시청역 · 난간', false)
  return host
}
