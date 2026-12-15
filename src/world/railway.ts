import * as T from 'three'
import type { Height, Point, Route } from '../model'
import { Batch, surface } from './batch'
import { move, signedYaw, strip } from './transport'
import type { Obstacles } from './collision'
import { Path } from '../sim/path'
import { CAR_SPAN, COACHES, DOORS } from '../sim/train'
import { label, litSurface } from './signs'
import { slidingLeaves } from './metroDoors'
import { stationAccess, stationDatum } from './stationAccess'
import { ceiling, stationShell } from './stationShell'
import { Axis, cladding, messenger, viaduct } from './viaduct'

/** Where the line runs through Namyangsan, by z. The deck reaches a little way into both gables. */
function indoors() {
  const { z, angle, roof } = stationDatum
  const [north, south] = [roof[roof.length - 1], roof[0]].map((u) => z - u * Math.sin(angle))
  return [north + 2, south - 2]
}

const light = 0xe3e5e0,
  brass = 0x785f44,
  slate = 0x6b747a
export function railway(
  parent: T.Scene,
  routes: Pick<Route, 'mode' | 'width' | 'points'>[],
  height: Height,
  low: boolean,
  obstacles: Obstacles,
) {
  const group = new T.Group()
  group.name = 'Line 2'
  const way = new Batch(),
    panels = new Batch(),
    cables = new Batch(),
    hardware = new Batch()
  const [one, two] = routes.filter((r) => r.mode === 'rail').map((r) => new Path(r.points.slice(1, -1)))
  if (!one || !two) return null
  // A shared viaduct follows the middle of the two independently mapped centre lines.
  const axis = new Axis(one, two),
    carrier = messenger(axis)
  strip(way, axis.path.points, 9.8, -0.27, 0, 0x73726e)
  viaduct({ solid: way, panels, fine: cables, height, obstacles, plain: low }, axis, [indoors()])
  for (const path of [one, two]) {
    const p = path.points
    // Railhead Y is also the reference for bogies, wire height and the tracking controller.
    strip(hardware, p, 2.48, -0.188, 0, 0x77746d)
    for (const side of [-1, 1]) {
      strip(hardware, p, 0.158, 0.012, side * 0.718, 0xb9bbba)
      strip(hardware, p, 0.263, -0.084, side * 0.718, 0x484343)
      for (let i = 1; i < p.length; i++)
        hardware.line(
          move(p[i - 1], 0, 0, -0.166, 0),
          move(p[i], 0, 0, -0.166, 0),
          0.1,
          0.162,
          brass,
          side * 0.718,
        )
    }
    let prev: Point | undefined, prev2: Point | undefined
    for (let s = 0; s <= path.length; s += 4.2) {
      const a = path.at(s),
        l = move(a, 0, 0, 5.17, 0),
        r = move(a, 0, 0, carrier(a), 0)
      if (prev && prev2) {
        cables.beam(prev, l, 0.038, 0x444a4a)
        cables.beam(prev2, r, 0.025, 0x49494a)
      }
      cables.beam(l, r, 0.019, 0x53555a)
      prev = l
      prev2 = r
    }
    for (let s = 0.4; s < path.length; s += 0.79) {
      const a = path.at(s),
        az = signedYaw(path.at(s - 0.45), path.at(s + 0.45))
      hardware.box(...move(a, az, 0, -0.196, 0), 0.219, 0.116, 2.27, 0xb4b5ad, az, 0.72, false)
      if (!low)
        for (const f of [-1, 1]) {
          const q = move(a, az, 0, -0.089, f * 0.897)
          hardware.box(...q, 0.14, 0.092, 0.142, 0x424440, az, 0.73, false)
        }
    }
  }
  const deck = new T.Group()
  deck.name = 'paired-viaduct'
  way.add(deck, surface(), 'viaduct-structure')
  panels.add(deck, cladding(!low), 'viaduct-panels')
  group.add(deck)
  hardware.add(group, surface(), 'permanent-way', false)
  cables.add(group, surface(), 'catenary', false)
  parent.add(group)
  return makeStation(group, height, obstacles, low)
}

function makeStation(parent: T.Group, height: Height, obstacles: Obstacles, low: boolean) {
  const station = new T.Group()
  const { x, z, rail, angle } = stationDatum
  station.position.set(x, rail, z)
  station.rotation.y = angle
  station.name = '남양산역'
  const b = new Batch(),
    platformGlass = new Batch(),
    glazing = new Batch(),
    lamp = new Batch(),
    frame = new Batch()
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, c: number) =>
    b.box(x, y, z, w, h, d, c)
  stationShell(station, b, frame, glazing, lamp)
  stationAccess(station, b, frame, glazing, lamp, height, obstacles, low)
  const indoor = litSurface(0.19)
  const platform = new Batch()
  const destinations: T.Matrix4[][] = [[], []]
  const gates = new Map<number, (open: number) => void>()
  const psd = litSurface(0.14)
  psd.transparent = true
  psd.opacity = 0.42
  psd.depthWrite = false
  psd.forceSinglePass = true
  const nameplates: T.Matrix4[] = []
  const wayfinding: T.Matrix4[] = []
  const instance = (x: number, y: number, z: number, yaw: number) =>
    new T.Matrix4().makeRotationY(yaw).setPosition(x, y, z)
  for (const f of [-1, 1]) {
    // The southernmost 13 m start on the transition curve. Ease the
    // platform edge back there while keeping the stop boards on the straight.
    box(13.95, 0.36, 6.89 * f, 171.9, 1.49, 6.32, 0xc2cacc)
    box(-78.5, 0.36, 6.95 * f, 13, 1.49, 6.2, 0xc2cacc)
    const nose = (x: number, y: number, z: number): Point => [x, y, f * z]
    b.tri(nose(-85, 1.105, 3.85), nose(-72, 1.105, 3.73), nose(-72, 1.105, 3.85), 0xc2cacc)
    b.quad(
      nose(-85, -0.385, 3.85),
      nose(-72, -0.385, 3.73),
      nose(-72, 1.105, 3.73),
      nose(-85, 1.105, 3.85),
      0xabb3b5,
    )
    // Narrow falloff of the platform light across the tile floor.
    for (const [left, right, a, d] of [
      [3.86, 6.39, 0.52, 1],
      [6.39, 9, 0.99, 0.83],
      [9, 10.05, 0.83, 0.47],
    ]) {
      platform.quad(
        [-85, 1.11, left * f],
        [-85, 1.11, right * f],
        [99.9, 1.11, right * f],
        [99.9, 1.11, left * f],
        0xc2c7c3,
        a,
        d,
      )
    }
    platform.box(7.4, 1.14, 4.46 * f, 184.8, 0.044, 0.51, 0xe4ba47)
    for (let i = -84; i <= 96; i += 3.38)
      if (Math.abs(i % 10.14) < 1.7) {
        const top = ceiling(i, 8.65 * f)
        box(i, (0.675 + top) / 2, 8.65 * f, 0.31, top - 0.675, 0.37, light)
      }
    for (let i = -80; i < 96; i += 8.2) {
      const accent = Math.round(i + 80) % 5 === 0
      if (Math.abs(i % 15.9) < 8.7) {
        for (const direction of [-1, 1])
          wayfinding.push(instance(i + direction * 0.067, 3.98, f * 8.59, (direction * Math.PI) / 2))
        frame.box(i, 3.98, f * 8.59, 0.118, 0.666, 2.81, 0x40505a)
        for (const z of [7.71, 9.49]) {
          const top = Math.min(5.81, ceiling(i, z * f))
          frame.box(i, (3.97 + top) / 2, z * f, 0.067, top - 3.97, 0.067, 0x9faaa9)
        }
      }
      const hung = Math.min(5.71, ceiling(i, 8.94 * f) - 0.16)
      lamp.box(i, hung, f * 8.94, 6.26, 0.086, 0.17, accent ? 0xcfd8c9 : 0xf7eacf)
      if (Math.abs(i) < 18 || Math.abs(i + 52) < 4) continue
      const p = i + 1.12
      frame.box(p, 2.37, 9.91 * f, 0.73, 2.29, 0.24, accent ? 0x415771 : 0x818987)
      frame.box(p, 2.92, 9.706 * f, 0.62, 0.26, 0.173, 0xb8c7c9)
      if (Math.abs(i % 4) > 2) continue
      frame.box(p, 1.62, 9.286 * f, 3.16, 0.092, 0.547, 0x7b8584)
      for (const d of [-1.12, 1.12]) frame.box(p + d, 1.368, 9.36 * f, 0.113, 0.502, 0.424, 0x97a2a2)
      frame.box(p, 1.85, 9.573 * f, 3.14, 0.39, 0.081, 0x8e9796)
    }
    // The 24 pairs on either side share the four door centres of each coach.
    // Segmented glass, narrow silver rails and yellow tactile strips remain
    // readable looking lengthwise down the platform.
    const centres: number[] = []
    let edge = -78
    const fixedPane = (end: number) => {
      const mid = (edge + end) / 2,
        span = end - edge
      platformGlass.box(mid, 2.47, f * 3.925, span, 2.32, 0.025, 0x456572)
      box(mid, 1.29, f * 3.924, span, 0.31, 0.075, slate)
      frame.box(mid, 3.32, f * 3.942, span, 0.24, 0.083, 0x506478)
      frame.box(mid, 2.24, f * 3.943, span, 0.061, 0.075, 0x93b0b3)
    }
    platform.box(4, 3.82, f * 3.948, 164, 0.55, 0.229, 0xe9eae2)
    box(4, 3.61, f * 3.813, 164, 0.076, 0.058, 0x649450)
    box(4, 3.63, f * 4.09, 164, 0.088, 0.154, 0x5c994f)
    for (let c = 0; c < COACHES; c++) {
      const coach = stationDatum.stop + (c - (COACHES - 1) / 2) * CAR_SPAN
      for (const centre of DOORS) {
        const s = coach + centre
        centres.push(s)
        fixedPane(s - 0.87)
        edge = s + 0.87
        for (const k of [-1, 1]) frame.box(s + k * 0.903, 2.35, 3.928 * f, 0.117, 2.44, 0.101, 0xc5cfd0)
        for (const k of [-1, 1]) {
          const q = s + k * 0.9
          frame.box(q, 1.144, 5.13 * f, 0.16, 0.029, 0.37, 0x356b7d)
          frame.box(q, 3.63, 4.135 * f, 0.151, 0.108, 0.074, 0xf1b840)
        }
        destinations[f === 1 ? 0 : 1].push(instance(s, 3.829, f * 4.15, f === 1 ? 0 : Math.PI))
        frame.box(s, 3.828, 4.11 * f, 1.46, 0.237, 0.06, 0x32785b)
      }
    }
    fixedPane(86)
    // The sliding plane is towards the platform, clear of the fixed posts.
    const metal = new Batch(),
      pane = new Batch()
    pane.box(0, 2.374, 4.04 * f, 0.835, 2.256, 0.017, 0x425e70)
    for (const k of [-1, 1]) {
      metal.box(k * 0.402, 2.35, 4.039 * f, 0.056, 2.4, 0.065, 0xccd4d5)
      metal.box(k * 0.427, 2.35, 4.039 * f, 0.015, 2.4, 0.069, 0x192c36)
    }
    metal.box(0, 1.243, 4.04 * f, 0.862, 0.196, 0.068, 0x65737e)
    metal.box(0, 3.462, 4.04 * f, 0.862, 0.153, 0.068, 0xb2bcbf)
    metal.box(0, 2.186, f * 4.045, 0.798, 0.062, 0.038, 0xb4c5bd)
    metal.box(0, 3.246, f * 4.043, 0.075, 0.166, 0.024, 0xf5b044)
    const bars = slidingLeaves(station, metal, indoor, 'platform-doors-' + f, centres, 0.87)
    const glass = slidingLeaves(station, pane, psd, 'door-glass-' + f, centres, 0.87)
    const slide = (open: number) => {
      bars(open)
      glass(open)
    }
    slide(0)
    gates.set(f, slide)
    for (let i = -77.73; i < 86; i += 1.48)
      if (Math.abs(i) > 52.5) frame.box(i, 2.62, f * 3.924, 0.1, 2.46, 0.159, 0xe3e6e1)
    for (let i = -84; i < 99; i += 3.14) {
      frame.box(i, 1.119, 7.12 * f, 0.017, 0.023, 6.11, 0x939e9d)
      if (!low)
        for (let j = 0; j < 11 && i + j * 0.285 < 99.8; j++)
          frame.box(i + j * 0.285, 1.179, 4.46 * f, 0.18, 0.018, 0.051, 0xf1cf5f)
    }
    for (let i = 5.07; i < 10.12; i += 1.43) frame.box(7.4, 1.119, i * f, 184.8, 0.023, 0.022, 0x96a2a0)
    for (let i = -70; i < 97; i += 22) {
      if (Math.abs(i) < 68) {
        nameplates.push(instance(i, 3.866, 3.799 * f, f === 1 ? Math.PI : 0))
        nameplates.push(instance(i, 3.866, 4.163 * f, f === 1 ? 0 : Math.PI))
      }
      lamp.box(i, 5.57, 6.23 * f, 10.22, 0.13, 0.37, 0xffedc3)
    }
  }
  const signsAt = (sign: T.Mesh, matrices: T.Matrix4[]) => {
    const batch = new T.InstancedMesh(sign.geometry, sign.material, matrices.length)
    batch.name = sign.name
    matrices.forEach((matrix, i) => batch.setMatrixAt(i, matrix))
    station.remove(sign)
    station.add(batch)
  }
  signsAt(
    label(
      station,
      [0, 0, 0],
      3.41,
      0.408,
      0,
      '242   남양산    Namyangsan',
      '',
      '#ebece7',
      '#234943',
      0.28,
    ),
    nameplates,
  )
  signsAt(
    label(
      station,
      [0, 0, 0],
      2.68,
      0.58,
      0,
      '나가는 곳   ↓   1 · 2 · 3',
      'Way out',
      '#2c4549',
      '#ffe585',
      0.72,
    ),
    wayfinding,
  )
  for (const i of [0, 1])
    signsAt(
      label(
        station,
        [0, 0, 0],
        1.46,
        0.231,
        0,
        i === 0 ? '양산 방면  →' : '장산 방면  →',
        '',
        '#276849',
        '#f1f7f4',
        0.69,
      ),
      destinations[i],
    )
  platform.add(station, indoor, 'platform-floor', false)
  platformGlass.add(station, psd, 'platform-screen-glass', false)
  b.add(station, surface(), 'station-shell')
  frame.add(station, surface(), 'station-trusses')
  const windows = litSurface(0.085)
  glazing.add(station, windows, 'wind-screens')
  const signs = litSurface(0.75)
  lamp.add(station, signs, 'platform-lights', false)
  parent.add(station)
  return { station, windows, signs, gates, indoor }
}
