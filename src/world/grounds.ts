import * as T from 'three'
import type { Data, Point } from '../model'
import { Batch, TAU, pick, random, local, surface } from './batch'
import { label } from './signs'
import { strip } from './transport'

export function grounds(parent: T.Scene, data: Data, plant: T.Group) {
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
  pavers.box(0, 0.075, 12.09, 27, 0.225, 11.12, brick)
  pavers.box(0, 0.115, 15.97, 32, 0.18, 2.65, stone)
  pavers.box(46, 0.078, 11.38, 65, 0.22, 6.17, 0xb39882)
  for (let i = 0; i < 19; i++) {
    pavers.box(-13 + i * 1.45, 0.191, 11.1, 0.022, 0.008, 6.4, 0x996c57)
  }
  for (let i = 0; i < 9; i++) pavers.box(0, 0.193, 8 + i * 0.85, 26, 0.009, 0.022, 0x946855)
  for (const side of [-1, 1]) {
    bed(side * 10, 10.12, 5.92, 1.63)
    pavers.box(side * 8.8, 0.29, 13.3, 3.36, 0.18, 1.19, 0x64534a)
    for (let j = 0; j < 5; j++)
      pavers.box(side * 8.8, 0.58, 12.8 + j * 0.21, 3.52, 0.13, 0.17, 0xba8e60)
    for (const f of [-1, 1]) pavers.box(side * 8.8 + f * 1.3, 0.34, 13.3, 0.23, 0.6, 1.05, 0x465459)
    for (let i = 0; i < 5; i++)
      pavers.box(side * 6.45, 1.26 - i * 0.2, 10.5 - i * 0.79, 0.31, 1.02, 0.29, stone)
  }
  // The small heart at the foot of the entry stair appears in the ground-level reference.
  const heart = (a: number): Point => [
    -5.4 + 1.67 * Math.sin(a) ** 3,
    2.06 + 0.1 * (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)),
    11.63,
  ]
  for (let i = 0; i < 44; i++)
    pavers.beam(heart((i * TAU) / 44), heart(((i + 1) * TAU) / 44), 0.32, 0xc63735, 0.29, true)
  for (let i = 0; i < 5; i++) bed(20 + i * 12, 7.31, 2.19, 1.12)
  pavers.add(plant, surface(), 'entry-court')
  garden.add(plant, surface(), 'planting')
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
  for (const [x, z, a] of data.city.bays) {
    const y = data.height(x, z)
    const car = (u: number, h: number, v: number) => local(x, y + h, z, a, u, v)
    for (const side of [-1, 1]) {
      const p = car(0, 0, side * 1.29)
      lines.box(p[0], data.height(p[0], p[2]) + 0.124, p[2], 4.98, 0.022, 0.094, 0xebe9dd, a)
    }
    if (rand() < 0.42 && Math.hypot(x, z) > 100) continue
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
