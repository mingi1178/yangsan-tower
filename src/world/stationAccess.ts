import { parkedCycles } from './parkedCycles'
import * as T from 'three'
import type { Height, Point } from '../model'
import type { Obstacles } from './collision'
import { Batch, random, TAU } from './batch'
import { label } from './signs'
import { footbridge, leveeExit, ochre, steel, streetExit } from './stationExits'
import { APRON, BAYS, EAVE, FLOOR, SKIRT, WALLS } from './stationShell'
import data from '../../data/overrides/station.json'

export const stationDatum = data
const c = Math.cos(data.angle),
  s = Math.sin(data.angle),
  rail = data.rail
// Along +x towards Yangsan, +z towards the river. y=0 is the shared rail datum.
export function stationPoint(x: number, y: number, z: number): Point {
  return [data.x + c * x + s * z, rail + y, data.z - s * x + c * z]
}
/** Batches of the station and its ground, measured from the rail. */
export interface Access {
  group: T.Group
  b: Batch
  f: Batch
  g: Batch
  l: Batch
  low: boolean
  ground: (x: number, z: number) => number
  solid: (kind: string, x: number, z: number, w: number, d: number, y: number, h: number) => void
}
const strip = 0x79878a,
  concrete = 0xb5b0a4
/** Rows of columns towards the street and the river. */
const ROWS = [-4.1, 5.6]

export function stationAccess(
  group: T.Group,
  b: Batch,
  f: Batch,
  g: Batch,
  l: Batch,
  height: Height,
  obs: Obstacles,
  low: boolean,
) {
  const kit: Access = {
    group,
    b,
    f,
    g,
    l,
    low,
    ground(x, z) {
      const [u, , v] = stationPoint(x, 0, z)
      return height(u, v) - rail
    },
    solid(kind, x, z, w, d, y, h) {
      obs.add(kind, stationPoint(x - w / 2, 0, z), stationPoint(x + w / 2, 0, z), d, y, h)
    },
  }
  BAYS.forEach(({ crest }, i) => {
    const mid = (WALLS[i] + WALLS[i + 1]) / 2,
      w = WALLS[i + 1] - WALLS[i],
      over = data.roof[i + 1] - data.roof[i]
    kit.solid('station', mid, 0, w, 20.8, i < 4 ? SKIRT : APRON, crest)
    kit.solid('vault', (data.roof[i] + data.roof[i + 1]) / 2, 0, over, 2 * EAVE, crest - 4.5, crest)
  })
  undercroft(kit)
  footbridge(kit)
  leveeExit(kit)
  streetExit(kit)
  cycleStands(kit, obs)
}

/** The concourse stands on columns over the car park. Read from five places on
 * Megi-ro. */
function undercroft({ group, b, f, l, low, ground, solid }: Access) {
  const cap = SKIRT - 0.06,
    girder = -5.65
  const black = 0x31302c
  for (const v of ROWS) b.box(-11, (FLOOR + girder) / 2, v, 147.6, FLOOR - girder, 1.4, concrete)
  for (let i = 0; i < 21; i++) {
    // The span by the footbridge is wider than the others. The lobby of Exit 3
    // takes in three pairs, the last one stands clear of the viaduct's pier.
    const x = i === 0 ? 97.6 : i === 4 ? 62.4 : i < 11 ? 98.7 - 8.83 * i : -1.2 - 9.06 * (i - 11)
    if (i > 0 && i < 4) continue
    const square = i > 16,
      r = i < 5 ? 0.8 : square ? 0.62 : 0.66,
      top = i ? cap : APRON + 0.1
    for (const z of ROWS) {
      const y = ground(x, z)
      if (square) b.box(x, (y - 0.5 + top) / 2, z, 2 * r, top - y + 0.5, 2 * r, 0xd4ba8a)
      else b.cylinder(x, y - 0.5, z, r, top - y + 0.5, i < 5 ? ochre : 0xd6aa5a, 14)
      solid('station-pier', x, z, 2 * r, 2 * r, y - 0.5, top)
      if (i < 5) continue
      // Black diagonals warn the drivers.
      const rim = (t: number, h: number): Point => {
        const out = r + 0.012
        if (!square) return [x + out * Math.cos(t * TAU), y + h, z + out * Math.sin(t * TAU)]
        const e = (((t * 4) % 1) * 2 - 1) * out
        const [u, v] = [
          [e, -out],
          [out, e],
          [-e, out],
          [-out, -e],
        ][Math.floor(t * 4) % 4]
        return [x + u, y + h, z + v]
      }
      const stripes = 14,
        parts = low ? 2 : 4
      for (let j = 0; j < stripes * parts; j++) {
        const k = j % parts
        const [t0, t1] = [k, k + 1].map((n) => (Math.floor(j / parts) + (1.9 * n) / parts) / stripes)
        const [h0, h1] = [k, k + 1].map((n) => (1.35 * n) / parts)
        b.quad(
          rim(t0, h0),
          rim(t1, h1),
          rim(t1 + 0.5 / stripes, h1),
          rim(t0 + 0.5 / stripes, h0),
          black,
        )
      }
    }
    if (!i) continue
    // Girders along both rows deepen towards the columns. A cross beam tapers
    // towards the edge over the street.
    for (const z of ROWS) {
      b.box(x, (cap + girder) / 2, z, 2 * r, girder - cap, 1.4, concrete)
      for (const k of [-1, 1]) {
        // The end walls cut the outermost ones short.
        const reach = Math.max(r, Math.min(3.6, k < 0 ? x + 85 : 62.8 - x))
        const at = (u: number, y: number, v: number): Point => [x + k * u, y, z + v]
        b.quad(
          at(r, cap, -0.7),
          at(reach, girder, -0.7),
          at(reach, girder, 0.7),
          at(r, cap, 0.7),
          concrete,
          0.7,
          0.8,
        )
        for (const v of [-0.7, 0.7])
          b.tri(at(r, cap, v), at(r, girder, v), at(reach, girder, v), concrete)
      }
    }
    const w = 0.6
    b.box(x, (FLOOR + girder) / 2 - 0.1, 0.75, 2 * w, FLOOR - girder + 0.2, 9.7, concrete)
    const root = [x - w, x + w].map((u): Point => [u, cap, -4.8])
    const tip = [x - w, x + w].map((u): Point => [u, FLOOR - 0.3, -9.9])
    b.quad(root[0], tip[0], tip[1], root[1], concrete, 0.7, 0.8)
    for (const k of [0, 1]) {
      const u = root[k][0]
      b.quad(root[k], [u, FLOOR, -4.8], [u, FLOOR, -9.9], tip[k], concrete, 0.8)
    }
    for (const z of [-7.4, 1]) l.box(x + 4.5, FLOOR - 0.12, z, 4.2, 0.09, 0.16, 0xe2ebc9)
  }
  // White railings close the car park along the walk. Each bay rises in an arch.
  const white = 0xe6e8e6,
    z = -10.35
  const bay = 1.95
  for (let x = 28.9; x > -73; x -= bay) {
    const mid = x - bay / 2
    if ([1.8, 7.2].some((pier) => Math.abs(pier - mid) < 1.4)) continue
    const y = ground(mid, z)
    for (const u of [x, x - bay]) f.box(u, y + 0.6, z, 0.11, 1.2, 0.11, white)
    for (const h of [0.2, 0.72]) f.box(mid, y + h, z, bay, 0.06, 0.05, white)
    const arch = (j: number): Point => [
      mid + 0.72 * Math.cos((j * Math.PI) / 6),
      y + 0.72 + 0.36 * Math.sin((j * Math.PI) / 6),
      z,
    ]
    for (let j = 0; j < 6; j++) f.beam(arch(j), arch(j + 1), 0.05, white)
    for (let j = -4; j <= 4; j++)
      f.beam([mid + j * 0.21, y + 0.2, z], [mid + j * 0.21, y + 0.72, z], 0.03, white)
  }
  // Ways into and out of the car park.
  const sign = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    text: string,
    bg: string,
    fg = '#ffffff',
  ) => {
    f.box(x, y, z + 0.06, w + 0.08, h + 0.08, 0.09, strip)
    label(group, [x, y, z], w, h, Math.PI, text, '', bg, fg, 0.3)
  }
  sign(32.5, -6.7, -9.5, 3.7, 0.55, '진입금지', '#b8484a')
  // Board on the last column beside the way in, with an arrow on a blue disc.
  const gate = -82.74,
    face = -4.8
  b.box(gate, -7.64, face, 1.25, 2.08, 0.1, 0xf0c92f)
  label(
    group,
    [gate + 0.34, -6.86, face - 0.06],
    0.42,
    0.42,
    Math.PI,
    'P',
    '',
    '#1d4f9e',
    '#ffffff',
    0.3,
  )
  label(group, [gate, -7.3, face - 0.06], 0.9, 0.46, Math.PI, '입구', '', '', '#c2382c', 0.3)
  const disc = (i: number, r: number, v: number): Point => [
    gate + r * Math.cos((i * TAU) / 16),
    -8.08 + r * Math.sin((i * TAU) / 16),
    v,
  ]
  for (let i = 0; i < 16; i++) {
    f.tri(disc(0, 0, face - 0.06), disc(i, 0.46, face - 0.06), disc(i + 1, 0.46, face - 0.06), 0xc2382c)
    f.tri(disc(0, 0, face - 0.07), disc(i, 0.4, face - 0.07), disc(i + 1, 0.4, face - 0.07), 0x1d4f9e)
  }
  const tip = disc(14, 0.28, face - 0.08)
  for (const [i, r] of [
    [6, 0.28],
    [0.6, 0.2],
    [11.4, 0.2],
  ])
    f.beam(disc(i, r, face - 0.08), tip, 0.08, 0xffffff, 0.02)
  const hut = ground(39.6, -6.2)
  b.box(39.6, hut + 1.25, -6.2, 4.7, 2.5, 2.4, 0xb9bdba)
  solid('station-hut', 39.6, -6.2, 4.7, 2.4, hut, hut + 2.5)
}

/** Operator capacities are for the entire exit. The rows of Exit 1 stand below
 * the head of its stair, those of Exit 3 below the viaduct north of the station.
 * The rows of Exit 2 and the fraction occupied are estimates, independent of
 * animated cyclists. */
function cycleStands({ group, f, low, ground }: Access, obs: Obstacles) {
  const rows = [
    [17, 1.35, -35.5, 0.41],
    [17, 1.35, -37.7, 0.41],
    [48, -62, 8.8, 0.578],
    [48, 20, 8.8, 0.578],
    [42, 103, -6.9, 0.519],
    [43, 103, -3.7, 0.519],
    [42, 103, 0.3, 0.519],
    [43, 103, 3.5, 0.519],
  ]
  const r = random(242)
  const slots: T.Matrix4[] = []
  const bicycle = new T.Object3D()
  for (const [count, x0, z0, step] of rows) {
    const x1 = x0 + step * (count - 1)
    const y0 = ground(x0, z0),
      y1 = ground(x1, z0)
    const sign = z0 < 0 ? -1 : 1
    obs.add(
      'cycle-stand',
      stationPoint(x0 - 0.28, y0, z0),
      stationPoint(x1 + 0.28, y1, z0),
      1.97,
      -0.33,
      1.14,
    )
    for (const d of [0.31, 0.79])
      f.beam([x0 - 0.3, y0 + 0.126, z0 - sign * d], [x1 + 0.3, y1 + 0.126, z0 - sign * d], 0.083, strip)
    for (let i = 0; i < count; i++) {
      const a = x0 + step * i,
        y = ground(a, z0)
      const foot: Point = [a, y - 0.05, z0 - 0.735 * sign]
      const up: Point = [a, y + 0.57, z0 - 0.731 * sign]
      f.beam(foot, up, 0.044, steel)
      f.beam(up, [a, y + 0.16, z0 - 0.244 * sign], 0.045, strip)
      if (r() > 0.31) continue
      bicycle.position.set(a + 0.036, y + 0.015, z0)
      bicycle.rotation.set(-0.061, sign * Math.PI * 0.5 + 0.047 * r(), 0.008)
      bicycle.updateMatrix()
      slots.push(bicycle.matrix.clone())
    }
  }
  group.add(parkedCycles(slots, low, 'station-parked-bikes'))
}
