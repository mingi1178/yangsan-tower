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
    glazing = new Batch()
  const ivory = 0xe0e4e5,
    silver = 0xc2cacd,
    rib = 0x8695a1,
    steel = 0x516171,
    glass = 0x486c78
  const sign = litSurface(0.08)
  const roof: XZ[] = [
    [-11.51, 6.54],
    [86.89, 5.66],
    [86.26, -1.75],
    [84.47, -50.21],
    [29.14, -46.53],
    [11.39, -38.61],
    [-3.22, -32.77],
    [-7.8, -26.9],
    [-10.54, -17.81],
    [-11.52, -10.03],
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
    const curtain = i >= 3 && i < 9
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
  walls.box(37, 15.4, -15.9, 82, 34, 21.7, ivory)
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
  // North-west recess, seen across Dabangcheon. The visitor portal is on the
  // adjacent, north-east end facing the short approach way 471335246.
  for (const side of [-1, 1]) {
    walls.box(side * 8.06, 15.62, 4.44, 4.48, 34, 2.68, ivory)
    for (let j = 0; j < 21; j++) metal.box(side * 8.06, 1.47 * j, 5.84, 4.48, 0.048, 0.05, silver)
    metal.box(side * 5.84, 16.94, 5.34, 0.18, 30, 0.71, steel)
  }
  walls.box(0, 31.01, 5.7, 20.46, 3.04, 0.64, ivory)
  walls.box(0, 1.36, 5.77, 12, 2.91, 0.39, 0xb7b9bc)
  const entry = new T.Group()
  entry.name = 'tower-entry-ne'
  entry.rotation.y = -Math.PI / 2
  entry.position.z = -1.72
  group.add(entry)
  const lobby = entrance(entry, sign)
  // Sheet seams and roof monitors.
  for (let i = -6; i < 85; i += 1.53) {
    const z = i < 29 ? -28.16 - (i + 6) * 0.5 : -45.8
    if (Math.abs(i) > 6.1) metal.box(i, 33.024, (z + 5.42) / 2, 0.043, 0.051, 5.42 - z, 0xbec5c9)
  }
  for (let j = 0; j < 8; j++) {
    const x = 23.68 + j * 5.61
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
  for (let i = 0; i < 6; i++) metal.box(-24.135, 6, -22.5 + 1.6 * i, 0.14, 9.68, 0.12, ivory)
  for (let i = 0; i < 5; i++) metal.box(-24.12, 1.3 + i * 2.32, -18.5, 0.14, 0.127, 8.31, ivory)
  metal.box(-19, 11.17, -18.6, 10.1, 0.47, 10.86, ivory)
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
  return { group, entry, sign, lobby }
}

/** u is visitor's right as seen from the forecourt, v points toward parking. */
function entrance(entry: T.Group, sign: T.Material) {
  const tile = new Batch(),
    trim = new Batch(),
    glass = new Batch(),
    crest = new Batch()
  const pale = 0xe3e1dd,
    edge = 0xb9bec3,
    bronze = 0x9d6e4b
  for (const s of [-1, 1]) {
    tile.box(s * 6.27, 15.98, 8.73, 3.94, 33.8, 5.66, pale)
    for (let j = 0; j < 23; j++) trim.box(s * 6.27, 1.4 * j + 0.3, 11.581, 3.97, 0.025, 0.05, edge)
    for (let j = -1; j <= 1; j++) trim.box(s * 6.27 + j * 1.86, 16.1, 11.58, 0.022, 32, 0.04, 0xc2c3c5)
    trim.box(s * 4.34, 16.9, 9.35, 0.135, 21.42, 4.58, 0x7a838b)
    trim.box(s * 8.19, 16.47, 11.63, 0.152, 32.8, 0.15, edge)
  }
  tile.box(0, 30.02, 10.44, 16.49, 5.25, 2.26, pale)
  trim.box(0, 32.62, 11.28, 16.86, 0.38, 1.5, 0xc0cad3)
  for (let k = 0; k < 4; k++) trim.box(0, 27.7 + k * 1.38, 11.603, 16.32, 0.036, 0.04, edge)
  label(entry, [0, 30.51, 11.68], 11.12, 2.09, 0, '양 산 타 워', '', '', '#795b32', 0.19)
  for (let i = 0; i < 24; i++) {
    const arc = (k: number): Point => [
      k * 0.467 - 5.6,
      29.08 - 0.32 * Math.sin((k / 24) * TAU + 0.23),
      11.75,
    ]
    crest.beam(arc(i), arc(i + 1), 0.123, i < 5 || i > 19 ? 0xda8032 : 0x274e87, 0.235, true)
  }
  // Recessed doors and a tapered bronze canopy, measured in perspective
  // against the stair width. Front edge and lower fascia are separate.
  const soffit = new Batch(),
    strips = new Batch()
  trim.box(0, 3.04, 9.58, 10.08, 5.68, 2.56, 0x293d47)
  glass.box(0, 3.32, 10.937, 8.58, 2.95, 0.12, 0x456566)
  for (let i = -4; i < 4; i++) {
    const x = 1.05 * i + 0.525
    const side = i < -2 || i > 1
    glass.box(x, 3.01, 11.018, 0.99, 2.09, 0.026, side ? 0x687873 : 0x4e6565)
    glass.box(x, 3.83, 11.038, 0.978, 0.158, 0.028, 0x86a293)
    glass.box(x, 3.25, 11.037, 0.17, 1.13, 0.03, 0x89a59a)
    glass.box(x + 0.272, 2.118, 11.041, 0.286, 0.514, 0.02, side ? 0x334c52 : 0x304c45)
    glass.box(x - 0.262, 3, 11.045, 0.032, 1.827, 0.019, 0xa3ab94)
    glass.box(x - 0.353, 3.33, 11.046, 0.154, 0.44, 0.03, side ? 0x386486 : 0x325353)
    trim.box(x, 2.89, 11.082, 0.923, 0.027, 0.022, 0xad9c77)
  }
  label(entry, [3.85, 4.07, 11.127], 0.6, 0.46, 0, '안내', '', '#b42627', '#fff5ef', 0.24)
  label(
    entry,
    [-2.82, 2.941, 11.131],
    0.856,
    1.68,
    0,
    '양산타워',
    'YANGSAN',
    '#245073',
    '#e1eae0',
    0.36,
  )
  for (let i = -4; i <= 4; i++) {
    trim.box(i * 1.051, 3.35, 11.026, 0.063, 3.13, 0.09, 0xc2b8a8)
    if (i < 4) glass.box(i * 1.05 + 0.526, 2.81, 11.062, 0.963, 0.042, 0.035, 0xa1c4cb)
  }
  for (const y of [1.83, 3.98, 4.59]) trim.box(0, y, 11.048, 8.47, 0.101, 0.095, 0x9cabb3)
  for (const x of [-0.17, 0.17]) trim.box(x, 2.75, 11.12, 0.037, 1.07, 0.07, 0xe5e6d7)
  label(
    entry,
    [0, 4.32, 11.101],
    4.78,
    0.43,
    0,
    '양산타워에 오신 것을 환영합니다',
    '',
    '#172733',
    '#93daac',
    0.69,
  )
  for (const s of [-1, 1]) {
    trim.box(s * 4.65, 2.65, 11.16, 0.75, 4.31, 1.06, 0xd4d2ce)
    trim.beam([s * 4.63, 1.38, 12.15], [s * 5.12, 5.06, 12.15], 3.39, bronze, 0.75, true)
    // Handrails sit on the sloping stone edge outside the painted risers.
    tile.line([s * 5.47, 1.82, 12.32], [s * 5.47, 0.12, 16.06], 0.24, 0.442, 0xbc9680)
    for (const y of [0.67, 0.89, 1.11])
      trim.beam([s * 5.47, 1.82 + y, 12.31], [s * 5.47, 0.21 + y, 16.02], 0.056, 0x8a9594)
    for (let i = 0; i < 4; i++)
      trim.cylinder(s * 5.47, 2.04 - i * 0.553, 12.37 + 1.158 * i, 0.045, 0.944, 0x969e9e, 7)
  }
  tile.box(0, 0.952, 11.65, 10.77, 1.86, 1.39, 0xc7c9cd)
  for (let i = 0; i < 11; i++) {
    const y = 1.803 - i * 0.153,
      z = 12.46 + i * 0.326
    tile.box(0, y, z, 10.72, 0.154, 0.33, 0xd5dadd)
    trim.box(0, y - 0.023, z + 0.171, 10.686, 0.108, 0.026, 0x90b9d9)
    trim.box(0, y + 0.055, z + 0.175, 10.68, 0.029, 0.03, 0xe9e5d6)
    const offset = i < 4 ? 1.69 : 1.69 + 0.257 * (i - 3)
    for (const s of [-1, 1])
      trim.box(s * offset, y - 0.015, z + 0.195, 0.39 + i * 0.056, 0.122, 0.017, 0x265ca7)
  }
  const brow = (run: number, level: number, k: number): Point => [
    k * (5.627 + 0.41 * level),
    4.792 + level * 1.588,
    run,
  ]
  const l = brow(15.31, 0, -1),
    r = brow(15.31, 0, 1),
    a = brow(15.31, 1, -1),
    b = brow(15.31, 1, 1)
  const metal = 0xb38255
  trim.quad(r, b, a, l, metal, 0.94, 1)
  for (const i of [-1, 1]) {
    trim.quad(brow(10, 0, i), brow(10, 1, i), brow(15.31, 1, i), brow(15.31, 0, i), metal)
  }
  trim.quad(a, b, brow(10, 1, 1), brow(10, 1, -1), 0x74553c)
  trim.box(0, 6.375, 15.3, 12.16, 0.079, 0.104, 0x805235)
  trim.box(0, 5.011, 15.33, 11.34, 0.018, 0.033, 0x714a30)
  soffit.quad(r, l, brow(10, 0, -1), brow(10, 0, 1), 0xb7865e)
  for (let x = -5; x <= 5; x++) trim.box(x, 4.781, 12.93, 0.014, 0.014, 4.66, 0x594432)
  for (let i = 0; i < 6; i++) strips.cylinder((i - 2.5) * 1.85, 4.714, 13.4, 0.094, 0.067, 0xfff1bf, 8)
  strips.beam([-4.55, 4.81, 15.346], [-4.96, 6.19, 15.346], 0.044, 0xfff8dc, 0.143, true)
  strips.beam([-4.55, 4.76, 15.32], [-4.53, 4.76, 11.17], 0.09, 0xfffaed, 0.061, true)
  label(entry, [1.64, 5.836, 15.376], 4.93, 0.924, 0, '양 산 타 워', '', '', '#fcf5e0', 0.34)
  label(
    entry,
    [3.01, 5.25, 15.374],
    3.59,
    0.437,
    0,
    'Y A N G S A N   T O W E R',
    '',
    '',
    '#fff0db',
    0.38,
  )
  const glow = litSurface(0.1),
    under = litSurface(0.075),
    panes = litSurface(0.12)
  strips.add(entry, glow, 'entry-strips', false)
  soffit.add(entry, under, 'canopy-soffit')
  // Shallow ramp next to the stair, with a landing and parallel railings.
  tile.line([7.36, 1.44, 11.75], [7.36, 0.079, 24.22], 2.16, 0.18, 0xb3aea0)
  for (const s of [-1, 1]) {
    for (const dy of [0.51, 0.82, 1.15])
      trim.beam([7.36 + s, 1.44 + dy, 11.76], [7.36 + s, 0.079 + dy, 24.22], 0.072, 0x838b8d)
    for (let j = 0; j < 10; j++)
      trim.cylinder(7.36 + s, 1.44 - j * 0.151, 11.76 + j * 1.385, 0.05, 1.18, 0x747e80, 6)
  }
  tile.add(entry, surface(), 'lobby-panels')
  trim.add(entry, surface(), 'lobby-metal')
  glass.add(entry, panes, 'lobby-glass')
  crest.add(entry, sign, 'signs', false)
  const downlight = new T.PointLight(0xffefcd, 0, 18, 2)
  downlight.position.set(0, 4.43, 14.69)
  entry.add(downlight)
  return { glow, under, panes, downlight }
}
