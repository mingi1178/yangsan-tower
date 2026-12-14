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
  rail(site.points.slice(0, site.inside[0] + 1))
  rail(site.points.slice(site.inside[1]))
  // The passing track opens on the east, inside the station envelope.
  rail([...site.siding].reverse(), true)
  for (const s of [21, 56, 135, 159, 194, run.last + 19, run.last + 47, run.last + 71]) {
    const q = path.at(s),
      a = signedYaw(path.at(s - 1), path.at(s + 1))
    const across = s < 181 ? -3.9 : 0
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
  // Street-side concourse beside the island platform.
  box(0, -7.3, -12.7, 23.45, 13.219, 5.954, cast)
  box(0, -3.497, -11.898, 13.113, 3.728, 10.329, glass)
  box(0, -1.51, -12.316, 15.796, 0.37, 10.821, pearl)
  for (const sign of [-1, 1]) {
    const foot = p(41 * sign, -10.127, -12.18)
    const landing = p(10.72 * sign, -3.921, -12.18)
    deck.beam(foot, landing, 4.356, glass, 4.416)
    deck.beam(
      [foot[0], foot[1] + 2.21, foot[2]],
      [landing[0], landing[1] + 2.21, landing[2]],
      4.67,
      pearl,
      0.412,
    )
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
