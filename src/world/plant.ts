import * as T from 'three'
import { Batch, TAU, local, surface } from './batch'
import { label, litSurface, polar } from './signs'
import type { Point, XZ } from '../model'

/** The stack occupies the recessed corner of the recovery centre.
 * Local +X runs south-west, parallel to the long surveyed wall of OSM 471335245. */
export function recoveryCentre(scene: T.Scene) {
  const group = new T.Group()
  group.rotation.y = -2.48399317
  group.name = 'recovery-centre-471335245'
  const walls = new Batch(),
    metal = new Batch(),
    glazing = new Batch(),
    emblems = new Batch()
  const ivory = 0xe0e4e5,
    silver = 0xc2cacd,
    rib = 0x8695a1,
    steel = 0x516171,
    glass = 0x486c78
  const sign = litSurface(0.08)
  const roof: XZ[] = [
    [-10.14, 5.66],
    [86.89, 5.66],
    [86.26, -1.75],
    [84.47, -50.21],
    [29.14, -46.53],
    [11.39, -38.61],
    [-3.22, -32.77],
    [-13.84, -28.9],
    [-17.11, -14.13],
    [-16.35, -2.66],
  ]
  const top = roof.map(([x, z]) => new T.Vector2(x, z))
  for (const [i, j, k] of T.ShapeUtils.triangulateShape(top, [])) {
    const point = (index: number, h: number): Point => [top[index].x, h, top[index].y]
    walls.tri(point(i, 33), point(k, 33), point(j, 33), 0xdfe1dd)
    walls.tri(point(i, 32.31), point(j, 32.31), point(k, 32.31), 0x859098)
  }
  for (const [i, [x, z]] of roof.entries()) {
    const [u, v] = roof[(i + 1) % roof.length]
    const a = Math.atan2(v - z, u - x),
      len = Math.hypot(v - z, u - x)
    const pt = (dx: number, y: number, off = 0) => local(x, y, z, a, dx, off)
    const bar = (
      b: Batch,
      dx: number,
      y: number,
      w: number,
      h: number,
      d: number,
      c: number,
      off = 0.02,
    ) => b.box(...pt(dx, y, off), w, h, d, c, a)
    bar(metal, len / 2, 32.74, len + 0.22, 1.07, 0.57, ivory)
    bar(metal, len / 2, 32.17, len, 0.17, 0.49, steel)
    bar(metal, len / 2, 33.31, len + 0.23, 0.13, 0.72, silver)
    if (i === 0 || i === 1 || i === 9) continue
    const curtain = i === 3 || i === 4 || i === 5
    const count = Math.ceil(len / (curtain ? 2.05 : 3.2)),
      step = len / count
    for (let n = 0; n < count; n++) {
      const s = (n + 0.5) * step
      bar(walls, s, 15.35, step + 0.03, 34, 0.43, curtain ? 0x566370 : ivory, -0.29)
      if (curtain) {
        bar(glazing, s, 15.4, step - 0.07, 22, 0.35, i === 3 ? 0x596d74 : 0x687982, 0.056)
        bar(metal, s - step / 2, 16, 0.115, 32, 0.32, 0xa7b4b8, 0.3)
        bar(metal, s - step / 2 + 0.37, 16, 0.09, 32, 0.43, 0x919fa8, 0.32)
        if (n % 3 === 1) bar(metal, s, 8.23, step - 0.2, 1.02, 0.5, steel, 0.48)
      } else if ((n + i) % 4 === 0) {
        for (let j = 0; j < 6; j++) bar(metal, s, 5 + j * 4.13, step * 0.55, 0.82, 0.2, glass, 0.02)
      }
    }
    for (let j = 1; j < 24; j++)
      bar(metal, len / 2, j * 1.33, len, 0.046, 0.047, curtain ? rib : 0xb0b8bd, curtain ? 0.275 : 0)
  }
  // Long wall with panelled stair cores, translucent curtain screen and a recessed lobby.
  walls.box(48, 15.55, -0.07, 76, 34, 10.7, 0xc6d1d7)
  walls.box(34, 15.4, -15.9, 88, 34, 21.7, ivory)
  for (let j = 0; j < 25; j++) {
    const y = 1.29 * j + 0.42
    metal.box(48, y, 5.35, 76, 0.042, 0.12, rib)
    if (j % 3 === 1)
      for (let k = 0; k < 5; k++)
        metal.box(17 + ((k * 17 + j * 7) % 62), y + 0.63, 5.39, 3.05, 0.68, 0.11, 0xa3b6ca)
  }
  for (let i = 0; i < 33; i++) {
    const x = 23.3 + i * 1.5
    glazing.box(x, 16.1, 5.6, 1.48, 22, 0.3, 0x516371)
    metal.box(x - 0.74, 16.27, 5.86, 0.065, 22.4, 0.26, rib)
  }
  for (let j = 0; j < 14; j++) metal.box(47.5, 5.3 + j * 1.62, 5.85, 49.5, 0.11, 0.16, 0x768a8e, 0, 0.7)
  for (let i = 0; i < 6; i++) {
    const x = 24.6 + i * 9.16
    walls.box(x, 4.35, 6.19, 6.35, 8.6, 2.3, 0xe0e2e2)
    metal.box(x, 7.93, 7.24, 6.77, 0.43, 0.76, rib)
    metal.box(x, 2.68, 7.45, 5.3, 5.36, 0.27, 0x536568)
    for (let j = 0; j < 10; j++) metal.box(x, 0.65 + 0.44 * j, 7.62, 5.18, 0.13, 0.16, 0x79878e)
  }
  // The two main entrances, sign and stairs fit under the open north-west shaft portal.
  for (const side of [-1, 1]) {
    walls.box(side * 8.08, 15.62, 1.76, 4.41, 34, 8.25, ivory)
    for (let j = 0; j < 21; j++) metal.box(side * 8.08, 1.47 * j, 5.93, 4.43, 0.047, 0.05, silver)
    for (let j = 0; j < 5; j++)
      metal.box(side * 8.08 + (j - 2) * 0.83, 16.35, 5.91, 0.025, 31.9, 0.06, 0x9caeb9)
    metal.box(side * 5.91, 16.94, 5.34, 0.19, 23.15, 0.71, steel)
  }
  walls.box(0, 30.1, 5.93, 20.66, 4.49, 0.78, ivory)
  walls.box(0, 30.05, 6.34, 18.7, 3.8, 0.12, 0xd8e1e3)
  label(group, [0, 30.36, 6.46], 11.85, 2.26, 0, '양 산 타 워', '', '', '#505f6b', 0.16)
  emblems.box(0, 28.92, 6.48, 11.59, 0.21, 0.11, 0x337d8e)
  emblems.box(4.63, 28.92, 6.49, 2.37, 0.21, 0.14, 0xee8e49)
  glazing.box(0, 3.17, 6.52, 12.43, 5.3, 1.64, 0x355260)
  for (let j = -5; j <= 5; j++) metal.box(j * 1.06, 3.12, 7.4, 0.087, 4.86, 0.17, 0xc4ced2)
  for (let j = 0; j < 9; j++) walls.box(0, 1.43 - j * 0.16, 7.79 + j * 0.31, 12, 0.25, 0.32, 0xc4c8c9)
  walls.box(0, 6.21, 7.1, 16, 1.73, 4.8, 0x675545)
  label(group, [0, 6.22, 9.55], 5.7, 1.44, 0, '양 산 타 워', 'YANGSAN TOWER', '', '#fcf5df', 0.56)
  for (const x of [-6.48, 6.48]) {
    walls.box(x, 2.54, 8.83, 0.55, 5.45, 0.56, silver)
    metal.beam([x, 2.72, 7.75], [x, 1.06, 10.68], 0.08, 0x788a91)
  }
  // Sheet seams and six raised monitor roofs.
  for (let i = -6; i < 85; i += 1.53) {
    const z = i < 29 ? -28.16 - (i + 6) * 0.5 : -45.8
    if (Math.abs(i) > 6.1) metal.box(i, 33.024, (z + 5.42) / 2, 0.043, 0.051, 5.42 - z, 0xbec5c9)
  }
  for (let j = 0; j < 6; j++) {
    const x = 40.8 + j * 5.61
    walls.box(x, 33.61, -17.95, 2.91, 1.17, 22.6, 0x939e9f)
    metal.box(x, 34.22, -17.95, 3.3, 0.18, 22.89, 0xe7e9e5)
    for (let i = 0; i < 6; i++)
      metal.box(x - 1.49, 33.15 + i * 0.14, -17.95, 0.18, 0.071, 22.3, 0x49545b)
  }
  for (let j = 0; j < 36; j++) {
    const a = (j * TAU) / 36
    metal.box(...polar(6.49, a, 33.4), 0.13, 0.81, 0.13, 0x8d9ca1, a)
    metal.beam(polar(6.49, a, 33.82), polar(6.49, a + TAU / 36, 33.82), 0.063, steel)
  }
  // South-west white gable and lower service annex.
  const angle = -1.611
  const p = (u: number, y: number, v: number) => local(85.38, y, -22.04, angle, u, v)
  walls.box(...p(0, 16, 0), 55, 33.24, 0.64, ivory, angle)
  for (let i = 0; i < 23; i++) {
    const y = 0.69 + 1.4 * i
    metal.box(...p(0, y, 0.34), 54.77, 0.043, 0.05, 0xa8bac4, angle)
    if (i % 3 === 0)
      for (let j = 0; j < 4; j++)
        metal.box(...p(((i * 7 + j * 11) % 44) - 21, y + 0.68, 0.35), 4.3, 1.29, 0.084, 0xb0c2d2, angle)
  }
  label(group, p(2, 21, 0.47), 17, 4.32, angle, '양 산 시', 'Y A N G S A N', '', '#3c6c82', 0.1)
  walls.box(93.41, 7.47, -21.5, 19.4, 16.12, 40, ivory)
  for (let i = 0; i < 14; i++) metal.box(103.15, 1 + i, -21.5, 0.21, 0.111, 40, rib)
  for (let i = 0; i < 5; i++) walls.box(92.6, 16, -6 - i * 7, 12, 0.96, 2.65, 0xb8c3c0)
  walls.box(-19, 5.5, -18.6, 9.8, 11.19, 10.48, silver)
  glazing.box(-24, 6, -18.5, 0.2, 9.5, 8, glass)
  label(group, [48, 19.5, 6.17], 17.4, 6.5, 0, '양산시', 'Y A N G S A N', '', '#f8faff', 0.37)
  walls.add(group, surface(), 'recovery-shell')
  metal.add(group, surface(), 'roof-and-screens')
  glazing.add(
    group,
    new T.MeshPhongMaterial({ vertexColors: true, shininess: 45, specular: 0x9ba9b6 }),
    'plant-glass',
  )
  emblems.add(group, sign, 'signs', false)
  scene.add(group)
  const b = new Batch()
  // Industrial tanks to the west and a separate smaller exhaust, placed in plan.
  for (const [x, z] of [
    [-112.1, 100.65],
    [-133.61, 117.56],
  ]) {
    b.cylinder(x, -1, z, 12.03, 23.5, 0xe4e3e1, 44)
    for (const y of [1, 6, 12, 18, 22.63]) b.cylinder(x, y, z, 12.13, 0.15, 0xadb5b7, 44, 12.17, false)
    for (let j = 0; j < 40; j++) {
      const pt = (k: number, y: number): Point => [
        x + 11.79 * Math.cos((k * TAU) / 40),
        y,
        z + 11.79 * Math.sin((k * TAU) / 40),
      ]
      b.beam(pt(j, 23.67), pt(j + 1, 23.67), 0.087, 0xd6ad48)
      b.beam(pt(j, 22.53), pt(j, 23.67), 0.075, 0xd6ad48)
      b.beam(pt(j, 1.3 + j * 0.52), pt(j + 1, 1.3 + (j + 1) * 0.52), 0.85, 0xa1aab0, 0.13)
    }
  }
  b.cylinder(-78, 1, 129, 3.16, 49, 0xe2e1db, 24, 2.52)
  for (const y of [42, 46, 49]) b.cylinder(-78, y, 129, 2.83, 0.47, 0xddbb65, 24)
  for (let i = 0; i < 4; i++)
    b.box(
      -78 + 2.92 * Math.cos((i * TAU) / 4),
      25,
      129 + 2.92 * Math.sin((i * TAU) / 4),
      0.13,
      50,
      0.14,
      0xb2a781,
    )
  b.add(scene, surface(), 'plant-utilities')
  return { group, sign }
}
