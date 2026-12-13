import * as T from 'three'
import type { Data, Point } from '../model'
import { Batch, pick, random, local, surface } from './batch'
import { label } from './signs'
import { photoSpot, brickMaterial } from './court'
import { strip } from './transport'

export function grounds(parent: T.Scene, data: Data, plant: T.Group, entry: T.Group) {
  const pavers = new Batch(),
    garden = new Batch(),
    fixtures = new Batch(),
    parked = new Batch()
  const rand = random(7204),
    stone = 0xb9b6a7,
    brick = 0xb7876c
  const bed = (x: number, z: number, w: number, d: number) => {
    pavers.box(x, 0.12, z, w, 0.22, d, 0x9c9c88)
    pavers.box(x, 0.26, z, w - 0.25, 0.11, d - 0.24, 0x544d40)
    const n = Math.floor(w / 0.64)
    for (let i = 0; i < n; i++) {
      const u = x - w * 0.5 + 0.4 + i * 0.64,
        h = 0.4 + 0.6 * rand()
      garden.cylinder(
        u,
        0.32,
        z + rand() * 0.25 - 0.12,
        0.56,
        h,
        pick([0x588544, 0x4a7e36, 0x7b9d34], rand()),
        6,
        0.4,
      )
      if (i % 3 === 0)
        garden.cylinder(
          u,
          0.21 + h,
          z - 0.15,
          0.28,
          0.22,
          pick([0xe3948d, 0xf3d28a, 0xeab2c7], rand()),
          6,
          0.2,
        )
    }
  }
  const path = new Batch()
  path.box(46, 0.062, 8.25, 72, 0.157, 3.14, 0xbba991)
  path.box(7, 0.061, 8.28, 9.34, 0.15, 3.26, 0xbba991)
  path.add(plant, surface(), 'service-walk')
  // Entry axis extends to the north east. The parking row lies along the
  // river-facing side of the access lane, the plaza spans its inner end.
  const court = new Batch()
  court.box(-2.96, 0.08, 22.45, 23.52, 0.23, 22.08, brick)
  court.box(-9.6, 0.076, 36.99, 9.88, 0.232, 7.72, brick)
  court.add(entry, brickMaterial(), 'paving', false)
  pavers.box(-2.83, 0.094, 32.8, 23.74, 0.212, 1.64, stone)
  photoSpot(entry)
  for (const s of [-1, 1]) {
    const u = s < 0 ? -11.55 : 6.96
    bed(u, 26.53, 3.23, 1.56)
    pavers.box(u, 0.31, 25.21, 3.26, 0.252, 0.85, 0x574536)
    for (let j = 0; j < 4; j++) pavers.box(u, 0.59, 24.83 + j * 0.205, 3.52, 0.13, 0.163, 0xbd9160)
    for (const f of [-1, 1]) pavers.box(u + 1.27 * f, 0.38, 25.15, 0.24, 0.44, 0.92, 0x46535a)
  }
  bed(-9.55, 16.14, 5.81, 1.64)
  bed(9.77, 19.21, 2.05, 14.1)
  bed(-9.5, 29.3, 5.42, 1.38)
  bed(-10.4, 21.08, 3.62, 1.52)
  // Multi-stemmed shrubs sit outside the stair rails. Small angled leaf
  // clusters stay three-dimensional when walking around the entrance.
  for (const [x, z, h] of [
    [-6.6, 15.09, 4.5],
    [-8.19, 16.61, 3.44],
    [-9.21, 14.66, 4.88],
    [6.04, 13.96, 3.48],
    [8.49, 15.42, 4.65],
  ]) {
    garden.cylinder(x, 0.061, z, 0.112, h * 0.72, 0x71553f, 8, 0.062)
    for (let i = 0; i < 12; i++) {
      const a = i * 2.396,
        r = 0.35 + rand() * 0.51,
        y = h * (0.4 + rand() * 0.5),
        u = x + r * Math.cos(a),
        v = z + r * Math.sin(a)
      garden.beam([x, y - 0.76, z], [u, y, v], 0.064, 0x614430)
      garden.cylinder(u, y - 0.29, v, 0.488, 0.74, 0x326338, 6, 0.16)
      for (let j = 0; j < 28; j++) {
        const b = j * 2.37,
          dy = rand() - 0.5,
          rr = 0.34 + rand() * 0.44 - 0.18 * Math.abs(dy)
        const p = u + rr * Math.cos(b),
          q = v + rr * Math.sin(b),
          t = y + dy * 1.08
        const leaf = pick([0x4d812f, 0x579834, 0x286537, 0x759341, 0x378144], rand())
        garden.quad(
          [p - 0.13, t - 0.16, q],
          [p + 0.23 * Math.sin(b), t + 0.1, q + 0.16],
          [p + 0.18, t + 0.186, q - 0.08],
          [p - 0.03, t - 0.06, q - 0.183],
          leaf,
          0.61,
          1.06,
        )
      }
    }
  }
  // Kerbs and the short approach road. The final bays at the south-west
  // end give way to the forecourt. Leave enough room for the through lane.
  pavers.box(0.99, 0.055, 46.48, 11.83, 0.142, 39.02, 0x777d80)
  for (const x of [-4.68, 6.81]) pavers.box(x, 0.214, 46.57, 0.23, 0.22, 38.66, 0xc7c5b7)
  for (let j = 0; j <= 14; j++) pavers.box(3.91, 0.14, 27.87 + j * 2.625, 5.36, 0.017, 0.097, 0xf1efdf)
  pavers.box(1.17, 0.135, 46.1, 0.106, 0.02, 36.79, 0xe4e3cf)
  pavers.box(-0.24, 0.11, 29.92, 2.85, 0.17, 5.81, 0xbca184)
  for (const x of [-8.62, 9.56]) {
    for (const z of [19.8, 28.79, 36.92, 54.48]) {
      pavers.cylinder(x, -0.1, z, 0.106, 4.36, 0x51595e, 9, 0.081)
      pavers.cylinder(x, 4.19, z, 0.248, 0.41, 0xf8e3bb, 10, 0.309)
      pavers.cylinder(x, 4.61, z, 0.36, 0.113, 0x4a5054, 10, 0.107)
    }
  }
  label(entry, [5.62, 1.62, 28.51], 1.65, 1.53, 0, '양산타워', 'ENTRANCE', '#233d64')
  pavers.box(5.62, 1.37, 28.436, 1.72, 2.34, 0.135, 0x506372)
  pavers.add(entry, surface(), 'entry-court')
  garden.add(entry, surface(), 'planting')
  // Sports equipment on the surveyed courts and a double white stripe along the red oval.
  const point = (x: number, z: number, dy = 0): Point => [x, data.height(x, z) + dy, z]
  const oval = [
    [-64, -241],
    [-54, -248],
    [-39, -254],
    [81, -243],
    [89, -239],
    [94, -231],
    [93, -224],
    [89, -218],
    [84, -215],
    [-23, -152],
    [-37, -151],
    [-49, -153],
    [-62, -161],
    [-71, -172],
    [-77, -185],
    [-75, -216],
    [-73, -225],
    [-64, -241],
  ].map(([x, z]) => new T.Vector3(x, 0, z))
  const loop = new T.CatmullRomCurve3(oval.slice(0, -1), true)
  const lane = loop.getSpacedPoints(160).map((p) => point(p.x, p.z, 0.143))
  strip(fixtures, lane, 4.79, 0, 0, 0xc06e57, data.height)
  for (const s of [-2.13, 2.13]) strip(fixtures, lane, 0.119, 0.048, s, 0xfaf1d7, data.height)
  for (const p of data.city.sports) {
    const [x, z] = p.xz,
      a = p.angle
    if (Math.abs(x) > 210 || Math.abs(z) > 270 || p.kind === 'skateboard') continue
    const court = (u: number, v: number, h: number): Point => {
      const [x1, , z1] = local(x, 0, z, a, u, v)
      return point(x1, z1, h)
    }
    const w = p.kind === 'tennis' ? 23.77 : 13.4,
      d = p.kind === 'tennis' ? 10.97 : 6.1
    const line = (u: number, v: number, f: number, g: number, h = 0.23, col = 0xfff6e6) =>
      fixtures.line(court(u, v, h), court(f, g, h), 0.113, 0.021, col)
    for (const s of [-1, 1]) {
      line(-w * 0.5, d * 0.5 * s, w * 0.5, d * 0.5 * s)
      line(w * 0.5 * s, -d * 0.5, w * 0.5 * s, d * 0.5)
      line(w * 0.31 * s, -d * 0.5, w * 0.31 * s, d * 0.5)
      const [u, y, v] = court(0, s * (d / 2 + 0.22), 0.12)
      fixtures.cylinder(u, y, v, 0.07, 1.48, 0x4e5457, 6)
    }
    for (let j = 0; j < 8; j++)
      line(0, -d * 0.5, 0, d * 0.5, 0.85 + j * 0.093, j === 7 ? 0xffffee : 0x727f78)
    if (p.kind === 'yard') continue
    for (const i of [-1, 1])
      for (const j of [-1, 1]) {
        const [u, y, v] = court((p.w / 2 - 0.7) * i, (p.d / 2 - 0.8) * j, 0.02)
        fixtures.cylinder(u, y, v, 0.075, 2.88, 0x617970, 6)
        fixtures.beam(
          [u, y + 2.89, v],
          court((p.w / 2 - 0.7) * i, -(p.d / 2 - 0.8) * j, 2.91),
          0.077,
          0x708479,
        )
      }
  }
  for (const [x, z] of [
    [-77, -218],
    [-56, -252],
    [31, -250],
    [92, -209],
    [-31, -143],
    [-153, 123],
  ]) {
    const y = data.height(x, z)
    fixtures.cylinder(x, y - 0.32, z, 0.21, 12.95, 0x9baba9, 8, 0.1)
    fixtures.box(x, y + 12, z, 3.32, 0.175, 0.27, 0x465358)
    for (let j = -1; j <= 1; j++) fixtures.box(x + j * 0.94, y + 12.38, z, 0.78, 0.57, 0.33, 0xdde3de)
  }
  label(parent, [-103.7, 5.46, -121], 12.5, 2.51, 1.355, '남부유수지체육공원', '', '#26746b')
  fixtures.add(parent, surface(), 'sports-park')
  const lines = new Batch()
  const forecourt: Point[] = []
  for (let j = 0; j < 14; j++) {
    const [x, , z] = local(0, 0, 0, 2.48399317, -29.183 - j * 2.625, 2.15)
    forecourt.push([x, z, 2.48399317 + Math.PI / 2])
  }
  const other = data.city.bays.filter(([x, z]) => Math.hypot(x, z) > 69)
  for (const [x, z, a] of [...other, ...forecourt]) {
    const nearby = Math.hypot(x, z) < 68
    const y = nearby ? 0.13 : data.height(x, z)
    const car = (u: number, h: number, v: number) => local(x, y + h, z, a, u, v)
    for (const side of [-1, 1]) {
      const p = car(0, 0, side * 1.29)
      lines.box(p[0], data.height(p[0], p[2]) + 0.124, p[2], 4.98, 0.022, 0.094, 0xebe9dd, a)
    }
    if (rand() < (nearby ? 0.51 : 0.42) && (nearby || Math.hypot(x, z) > 100)) continue
    const color = pick(
      [0x424855, 0x8596a4, 0xd1d3d4, 0xf2f0e8, 0xfafaf7, 0x535658, 0xb65947, 0x435d76, 0x4b525e],
      rand(),
    )
    const h = rand() > 0.8 ? 1.79 : 1.43
    parked.box(...car(0, 0.22, 0), 3.16, 0.4, 1.64, 0x30393e, a)
    parked.box(...car(0, 0.67, 0), 4.33, 0.73, 1.81, color, a)
    parked.box(...car(-0.17, (h + 1) / 2, 0), 2.78, h - 1, 1.65, 0x334b5a, a)
    parked.box(...car(-0.22, h, 0), 2.46, 0.114, 1.64, color, a)
    if (Math.hypot(x, z) < 340) {
      for (const sign of [-1, 1]) {
        parked.box(...car(2.17, 0.77, sign * 0.59), 0.08, 0.14, 0.51, 0xe5e4d5, a)
        parked.box(...car(-2.17, 0.77, sign * 0.62), 0.08, 0.18, 0.54, 0xba3025, a)
      }
    }
  }
  lines.add(parent, surface(), 'parking-lines', false)
  parked.add(parent, surface(), 'parked-cars')
}
