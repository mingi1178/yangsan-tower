import * as T from 'three'
import type { Data, Point } from '../model'
import { Batch, pick, random, local, surface } from './batch'
import { towerParking, wayfinder } from './entryParking'
import { entryFrame } from './towerSite'
import { label } from './signs'
import { photoSpot, brickMaterial, cycleRacks } from './court'
import { leaves } from './trees'
import { strip } from './transport'

export function grounds(parent: T.Scene, data: Data, plant: T.Group, entry: T.Group) {
  const pavers = new Batch(),
    garden = new Batch(),
    fixtures = new Batch()
  const rand = random(7204),
    stone = 0xb9b6a7,
    brick = 0xb7876c
  const sprays = new Batch()
  const bed = (x: number, z: number, w: number, d: number) => {
    pavers.box(x, 0.12, z, w, 0.22, d, 0x9c9c88)
    pavers.box(x, 0.26, z, w - 0.25, 0.11, d - 0.24, 0x544d40)
    for (let j = 0; j < (w - 0.4) * (d - 0.39) * 5; j++) {
      const u = x + (rand() - 0.5) * (w - 0.49),
        v = z + (rand() - 0.5) * (d - 0.41)
      const col = pick([0x485331, 0x607338, 0x384e2b, 0x516539], rand())
      const y = 0.32 + 0.46 * rand()
      garden.cylinder(u, 0.28, v, 0.12, y * 0.7, col, 5, 0.23)
      for (let i = 0; i < 4; i++) {
        const a = i * 2.398 + j
        const q = (s: number, dy: number, o: number) => local(u, 0.32 + y * dy, v, a, s, o)
        sprays.quad(
          q(-0.33, -0.23, 0.15),
          q(-0.35, 0.86, -0.11),
          q(0.36, 1, -0.12),
          q(0.33, 0, 0.17),
          col,
          0.51,
          1.42,
        )
      }
    }
  }
  const path = new Batch()
  path.box(54.25, 0.062, 23.57, 77.1, 0.157, 2.62, 0xbba991)
  path.add(plant, surface(), 'service-walk')
  // Cut the brick paving against the bend in the road. Keep the crossing
  // between the ramp and the parking aisle free of planters and benches.
  const court = new Batch()
  const pt = (u: number, v: number): Point => [u, 0.195, v]
  court.quad(pt(-12.4, 11.4), pt(-9.68, 21.7), pt(12.3, 21.7), pt(12.3, 11.4), brick)
  court.quad(pt(-9.68, 21.7), pt(-4.72, 32.12), pt(7.04, 32.12), pt(7.04, 21.7), brick)
  court.quad(pt(7.04, 21.7), pt(7.04, 31.19), pt(11.2, 31.19), pt(11.2, 21.7), brick)
  court.quad(pt(11.2, 21.7), pt(11.2, 23), pt(12.3, 23), pt(12.3, 21.7), brick)
  court.add(entry, brickMaterial(), 'paving', false)
  for (const [[x, z], [a, c]] of [
    [
      [-12.4, 11.4],
      [-9.68, 21.7],
    ],
    [
      [-9.68, 21.7],
      [-4.72, 32.12],
    ],
    [
      [-4.72, 32.12],
      [7.08, 32.12],
    ],
    [
      [7.08, 32.12],
      [7.08, 31.21],
    ],
    [
      [7.08, 31.21],
      [11.2, 31.21],
    ],
  ])
    pavers.line([x, 0.002, z], [a, 0.002, c], 0.172, 0.202, stone)
  photoSpot(entry)
  cycleRacks(entry)
  towerParking(entry)
  wayfinder(parent)
  bed(-9.34, 16.14, 5.41, 1.64)
  bed(11.34, 16.6, 1.22, 11.52)
  bed(-10.18, 20.33, 2.56, 1.42)
  // The conifers separate the ramp and the photo area. Narrow at the
  // top with organic sprays that catch the sun from either direction.
  const rng = random(8312)
  for (const [x, z, h, r] of [
    [-6.44, 14.69, 4.5, 0.99],
    [-7.85, 15.44, 3.64, 1.13],
    [-9.21, 14.66, 5.71, 1.54],
    [-8.88, 17.63, 4.74, 1.21],
    [-10.13, 18.67, 6.28, 1.36],
    [6.45, 14.93, 3.59, 0.72],
    [6.81, 16.32, 3.29, 0.76],
    [6.83, 18.7, 3.88, 0.94],
    [7.29, 20.63, 3.27, 0.79],
    [6.81, 21.96, 4.68, 0.94],
    [11.24, 14.08, 6.24, 1.86],
    [11.42, 17.54, 5.41, 1.27],
  ]) {
    garden.cylinder(x, 0.061, z, 0.086, h * 0.93, 0x71553f, 8, 0.022)
    for (let j = 0; j < 42; j++) {
      const k = j / 42,
        b = j * 2.39,
        w = r * (0.98 - k * 0.59) * (0.86 + 0.34 * rng()),
        y = 0.69 + k * (h - 0.925) + 0.28 * rng()
      const pt = (u: number, d: number, l = 0): Point => local(x, y + d, z, b, u, l)
      garden.beam(pt(0, -0.38), pt(w * 0.85, 0), 0.037, 0x584734)
      const base = 0.94 * w + 0.08
      for (let l = -1; l <= 1; l++) {
        const a = l * 0.19,
          slant = 0.31 + rng() * 0.26
        const leaf = pick([0x305336, 0x346242, 0x345c3a, 0x416640, 0x315a38, 0x395c3b], rng())
        sprays.quad(
          pt(0, -0.29, a - 0.26),
          pt(0.26 * base, 0.29, a - 0.19),
          pt(base + 0.22, slant, a + 0.18),
          pt(base + 0.22, -0.063, a + 0.33),
          leaf,
          0.63,
          1.41,
        )
        sprays.quad(
          pt(0.55 * base, -0.16, a - 0.41),
          pt(base * 0.75, 0.424, a - 0.23),
          pt(base, 0.47, a + 0.18),
          pt(0.54 * base, -0.18, a + 0.397),
          leaf,
          0.67,
          1.31,
        )
      }
    }
  }
  for (const [x, z, w, d] of [
    [-8, 14.03, 4.54, 4.4],
    [6.52, 15.74, 1.51, 6.61],
    [6.96, 20.84, 1.63, 4.37],
  ]) {
    pavers.box(x, 0.156, z, w, 0.118, d, 0x847c5a)
    for (let i = 0; i < w * d * 18; i++) {
      const px = x + (rng() - 0.5) * w,
        pz = z + (rng() - 0.5) * d,
        h = 0.23 + rng() * 0.19,
        leaf = pick([0x677c2b, 0x9aab41, 0x7a892b, 0xb7ab4e, 0x86a041], rng())
      sprays.quad(
        [px - 0.12, 0.21, pz],
        [px - 0.1, h, pz + 0.04],
        [px + 0.11, h + 0.09, pz - 0.05],
        [px + 0.11, 0.21, pz + 0.04],
        leaf,
        0.45,
        1.16,
      )
    }
  }
  // Bench tucked against the right-hand planted bed.
  for (let j = 0; j < 5; j++) pavers.box(5.987 + j * 0.099, 0.632, 20.31, 0.079, 0.064, 1.99, 0x9d7043)
  for (const k of [-1, 1]) {
    pavers.box(6.18, 0.549, 20.31 + k * 0.79, 0.496, 0.078, 0.096, 0x333938)
    pavers.box(6.18, 0.373, 20.31 + k * 0.79, 0.194, 0.39, 0.112, 0x404440)
    pavers.box(6.18, 0.233, 20.31 + k * 0.79, 0.442, 0.058, 0.173, 0x424543)
  }
  // Clipped evergreen hedge at the closed end of the parking aisle.
  for (let j = 0; j < 122; j++) {
    const u = 12.1 + 11.58 * rng(),
      v = 15.48 - 0.96 * rng(),
      h = 0.74 + rng() * 0.62
    const green = pick([0x385529, 0x314c2b, 0x507d3d, 0x445f33, 0x608342], rng())
    if (j % 3 === 0) garden.cylinder(u, 0.035, v, 0.28, h * 0.89, green, 6, 0.38)
    for (let k = 0; k < 3; k++) {
      const angle = k * 1.16 + u
      const side = (w: number, x: number, y: number) => local(u, y, v, angle, w, x)
      sprays.quad(
        side(-0.58, 0, h - 0.81),
        side(-0.53, 0.31, h + 0.26),
        side(0.53, 0.31, h + 0.24),
        side(0.58, 0, h - 0.81),
        green,
        0.34,
        1.25,
      )
    }
  }
  sprays.add(entry, surface({ map: leaves(), alphaTest: 0.34 }), 'evergreen-border')
  // A tall swan-neck street lamp and a low blue marker flank the
  // planted side of the cycle stands in the south-east ground views.
  const lamp = (t: number): Point => [
    -14.6 - 1.61 * (1 - Math.cos(t)),
    9.37 + 1.46 * Math.sin(t),
    12.65 + 0.62 * (1 - Math.cos(t)),
  ]
  pavers.cylinder(-14.6, -0.25, 12.65, 0.118, 9.7, 0xabb2ad, 10, 0.059)
  pavers.cylinder(-14.6, 0, 12.65, 0.176, 1.39, 0x869195, 10, 0.128)
  for (let i = 0; i < 10; i++) pavers.beam(lamp(i * 0.157), lamp((i + 1) * 0.157), 0.096, 0xa8b1b4)
  pavers.box(-16.21, 10.78, 13.27, 0.89, 0.172, 0.418, 0x868e94, -0.367)
  pavers.box(-16.21, 10.67, 13.27, 0.733, 0.119, 0.33, 0xfdf3d3, -0.367)
  pavers.box(-11.48, 1.016, 22.73, 0.412, 2.32, 0.253, 0x20528b)
  pavers.box(-11.64, 1.09, 22.73, 0.091, 2.18, 0.269, 0xbac8d2)
  pavers.box(-11.48, 2.193, 22.73, 0.438, 0.046, 0.268, 0x6f919e)
  for (const [i, letter] of [...'양산타워'].entries())
    label(entry, [-11.432, 1.93 - i * 0.216, 22.866], 0.202, 0.186, 0, letter, '', '', '#f0f9ff', 0.05)
  for (const [x, z] of [
    [11.58, 20.84],
    [-5.83, 31.36],
    [24.61, 32.29],
    [24.45, 50.78],
  ]) {
    pavers.cylinder(x, -0.1, z, 0.106, 4.36, 0x51595e, 9, 0.081)
    pavers.cylinder(x, 4.19, z, 0.248, 0.41, 0xf8e3bb, 10, 0.309)
    pavers.cylinder(x, 4.61, z, 0.36, 0.113, 0x4a5054, 10, 0.107)
  }
  pavers.add(entry, surface(), 'entry-court')
  garden.add(entry, surface(), 'planting')
  // The atlas and the lap markings share the post-construction alignment.
  const point = (x: number, z: number, dy = 0): Point => [x, data.height(x, z) + dy, z]
  const lane = data.city.inlineLoop.map(([x, z]) => point(x, z, 0.096))
  strip(fixtures, lane, 4.86, 0, 0, 0xb8403e)
  for (const s of [-2.19, -0.71, 0.71, 2.19]) strip(fixtures, lane, 0.098, 0.052, s, 0xe9c4a1)
  for (const p of data.city.sports) {
    const [x, z] = p.xz,
      a = p.angle
    if (Math.abs(x) > 210 || Math.abs(z) > 270 || p.kind === 'skateboard') continue
    if (p.kind === 'yard') continue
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
  for (const [x, z] of [[-153, 123]]) {
    const y = data.height(x, z)
    fixtures.cylinder(x, y - 0.32, z, 0.21, 12.95, 0x9baba9, 8, 0.1)
    fixtures.box(x, y + 12, z, 3.32, 0.175, 0.27, 0x465358)
    for (let j = -1; j <= 1; j++) fixtures.box(x + j * 0.94, y + 12.38, z, 0.78, 0.57, 0.33, 0xdde3de)
  }
  fixtures.add(parent, surface(), 'sports-park')
  const lines = new Batch()
  const markBay = (x: number, z: number, a: number, l: number, pitch: number) => {
    const pieces = Math.ceil(l / 3)
    for (const side of [-1, 1]) {
      let prev: Point | undefined
      for (let j = 0; j <= pieces; j++) {
        const p = local(x, 0, z, a, l * (j / pieces - 0.5), side * pitch * 0.5)
        p[1] = data.height(p[0], p[2]) + 0.068
        if (prev) lines.line(prev, p, 0.093, 0, 0xecece3)
        prev = p
      }
    }
  }
  for (const [x, z, a] of data.city.bays) {
    const [u, v] = entryFrame(x, z)
    if (u > 6 && u < 24 && v > 15 && v < 55) continue
    markBay(x, z, a, 4.98, 2.64)
  }
  for (const [x, z, a, kind] of data.city.yard)
    markBay(x, z, a, [5.01, 11.93, 6.83][kind], [2.988, 3.518, 3.278][kind])
  lines.add(parent, surface(), 'parking-lines', false)
}
