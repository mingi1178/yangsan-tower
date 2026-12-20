import * as T from 'three'
import { Batch, ink, random } from './batch'
import spur from '../../data/overrides/yard-daero-spur.json'
import { deliveries, yangju } from './yangjuRoad'
import { hasRecess, villaSite } from './villaSite'
import { terminalSpots } from './terminalSite'
import { memorialSpots } from './memorial'
import { sportsSpots } from './sportsSpots'
import { entryFrame, towerSite } from './towerSite'
import type { Data, Point } from '../model'

// Compact roof, glazing and lower body for the city view. The near pool
// shares the moving sedan/SUV design but never the animation attributes.
function distant(suv: boolean) {
  const b = new Batch(),
    flags: number[] = []
  const mark = (flag: number) => {
    while (flags.length < b.pos.length / 3) flags.push(flag)
  }
  const l = suv ? 2.38 : 2.29,
    w = suv ? 0.96 : 0.915,
    h = suv ? 1.77 : 1.46,
    y = suv ? 1.094 : 0.947
  const rect = (x: number, a: number, v: number, r: number): Point[] => [
    [x, v, -r],
    [a, v, -r],
    [a, v, r],
    [x, v, r],
  ]
  const shell = (a: Point[], c: Point[], col: number, flag: number) => {
    for (let i = 0; i < 4; i++) b.quad(a[i], c[i], c[(i + 1) % 4], a[(i + 1) % 4], col, 0.66)
    mark(flag)
  }
  const base = rect(-l + 0.03, l - 0.04, 0.19, w - 0.04),
    sill = rect(-l + 0.12, l - 0.12, y, w - 0.07)
  shell(base, sill, 0xffffff, 1)
  b.quad(sill[0], sill[3], sill[2], sill[1], 0xffffff)
  mark(1)
  // The glasshouse follows the near windscreen and backlight lines up to the roof.
  const [glassFoot, roof] = suv
    ? [rect(-2.077, 1.209, y, 0.865), rect(-1.7, 0.36, h, 0.738)]
    : [rect(-1.52, 1.14, y, 0.818), rect(-0.78, 0.33, h, 0.693)]
  shell(glassFoot, roof, 0x283949, 2)
  b.quad(roof[0], roof[3], roof[2], roof[1], 0xf9fafa)
  mark(1)
  for (const sign of [-1, 1]) {
    const z = sign * w
    for (const x of [-l * 0.613, l * 0.603]) {
      b.quad(
        [x - 0.31, 0.017, z],
        [x - 0.31, 0.62, z],
        [x + 0.31, 0.62, z],
        [x + 0.31, 0.017, z],
        0x1f2429,
      )
    }
  }
  mark(0)
  // Lamps lie on the slanted nose and tail, 1 cm proud, with the decal bias.
  const lampX = (front: boolean, v: number) => {
    const t = (v - 0.19) / (y - 0.19)
    return front ? l - 0.03 - 0.08 * t : -l + 0.02 + 0.09 * t
  }
  // Head lamps (part 3) and tail lamps (part 4): [front, y0, y1, z0, z1].
  const lamps: [boolean, number, number, number, number][] = suv
    ? [
        [true, 0.87, 0.97, 0.52, 0.88],
        [false, 0.87, 1.0, 0.62, 0.88],
      ]
    : [
        [true, 0.745, 0.835, 0.42, 0.84],
        [false, 0.745, 0.835, 0.04, 0.84],
      ]
  for (const [front, y0, y1, z0, z1] of lamps)
    for (const sign of [-1, 1]) {
      const x0 = lampX(front, y0),
        x1 = lampX(front, y1),
        col = front ? 0xd7e4ed : 0xc92f36
      b.quad([x0, y0, sign * z0], [x1, y1, sign * z0], [x1, y1, sign * z1], [x0, y0, sign * z1], col)
      mark(front ? 3.25 : 4.25)
    }
  // Rear indicators and the SUV roof rails, as on the near model.
  const [v0, v1, z0, z1] = suv ? [0.975, 1.0, 0.58, 0.7] : [0.775, 0.805, 0.44, 0.6]
  for (const sign of [-1, 1]) {
    const x0 = lampX(false, v0) - 0.008,
      x1 = lampX(false, v1) - 0.008
    b.quad([x0, v0, sign * z0], [x1, v1, sign * z0], [x1, v1, sign * z1], [x0, v0, sign * z1], 0xffc080)
    mark(5.25)
    if (suv) {
      const r = sign * 0.605
      b.quad(
        [-1.55, h + 0.02, r - 0.02],
        [0.1, h + 0.02, r - 0.02],
        [0.1, h + 0.02, r + 0.02],
        [-1.55, h + 0.02, r + 0.02],
        0x171d22,
      )
      mark(0)
    }
  }
  const g = b.geometry()
  g.setAttribute('part', new T.Float32BufferAttribute(flags, 1))
  return g
}

// Far field trucks keep a separate cab, windscreen and high cargo box.
// Only the cab gets the instance colour. The axle blocks ground the silhouette.
function distantTruck() {
  const b = new Batch()
  b.box(2.28, 0.913, 0, 1.91, 1.21, 2.065, 0xffffff)
  b.box(2.23, 2.348, 0, 1.99, 0.268, 2.087, 0xffffff)
  const painted = b.pos.length / 3
  b.box(2.246, 1.855, 0, 2.035, 0.729, 2.079, 0x283949)
  b.box(-0.96, 1.92, 0, 4.57, 2.25, 2.135, 0xdfdfd9)
  b.box(-0.82, 0.55, 0, 4.7, 0.49, 2.02, 0x363c41)
  for (const x of [-2.01, 1.974]) b.box(x, 0.42, 0, 0.789, 0.829, 2.224, 0x21262c)
  const g = b.geometry()
  g.setAttribute(
    'part',
    new T.Float32BufferAttribute(
      new Float32Array(g.getAttribute('position').count).fill(1, 0, painted),
      1,
    ),
  )
  return g
}

// Occupancy and colours are illustrative. Leave the blue bay and walking
// access empty. The last few cars face the aisle, as in the ground photo.
const longRow = [
  0xeff2ef, 0xd8d9d7, 0, 0x27343c, 0x15212c, 0xbec8cf, 0x30343c, 0xf4f3f0, 0, 0x717881, 0x1b2425,
  0xf8f7f5, 0, 0, 0,
]
const shortRow = [0, 0x42474c, 0xedece5, 0x232f3a, 0x10161c, 0]
const palette = [
  0x424855, 0x8596a4, 0xd1d3d4, 0xf2f0e8, 0xfafaf7, 0x535658, 0xa44b40, 0x435d76, 0x222935,
]

export function parkingFleet(
  scene: T.Scene,
  data: Data,
  paint: T.Material,
  shadow: T.Material,
  build: (kind: number, near: boolean) => T.BufferGeometry,
) {
  const randomise = random(116913)
  const spots: { matrix: T.Matrix4; color: T.Color; kind: number; x: number; z: number }[] = []
  function park(x: number, z: number, angle: number, kind: number, paintCode: number, plaza = false) {
    const m = new T.Matrix4().makeRotationY(-angle)
    const a = kind === 2 ? 2 : 1.41,
      b = kind === 2 ? 1 : 0.89,
      dx = Math.cos(angle),
      dz = Math.sin(angle)
    const h = (i: number, j: number) =>
      data.height(x + i * a * dx - j * b * dz, z + i * a * dz + j * b * dx)
    const along = plaza ? 0 : (h(1, 0) - h(-1, 0)) / (2 * a),
      across = plaza ? 0 : (h(0, 1) - h(0, -1)) / (2 * b)
    m.multiply(new T.Matrix4().makeRotationZ(Math.atan(along))).multiply(
      new T.Matrix4().makeRotationX(-Math.atan(across)),
    )
    const py = plaza ? 0.166 : (h(-1, 1) + h(-1, -1) + h(1, -1) + h(1, 1)) * 0.25 + 0.014
    m.setPosition(x, py, z)
    spots.push({ matrix: m, color: ink(paintCode), kind, x, z })
  }
  const { northwest, southeast, aisle } = towerSite
  for (const [x, z, yaw] of data.city.bays) {
    const [u, v] = entryFrame(x, z),
      plaza = u > 6 && u < 24 && v > 15 && v < 55
    const long = u > aisle.center
    const index = long
      ? Math.floor((v - northwest.start) / aisle.pitch)
      : v < southeast.start + southeast.accessibleWidth
        ? 0
        : 1 + Math.floor((v - southeast.start - southeast.accessibleWidth) / aisle.pitch)
    const paintCode = plaza
      ? (long ? longRow : shortRow)[index]
      : randomise() < 0.42
        ? 0
        : palette[Math.floor(randomise() * palette.length)]
    if (!paintCode) continue
    const angle =
      yaw +
      ((plaza ? (long ? [1, 6, 9, 11].includes(index) : index === 2) : randomise() < 0.31)
        ? Math.PI
        : 0)
    const kind = plaza
      ? Number(long ? [0, 3, 6, 9].includes(index) : [1, 3, 4].includes(index))
      : Number(randomise() > 0.7)
    park(x, z, angle, kind, paintCode, plaza)
  }
  for (const b of data.city.buildings)
    if (hasRecess(b)) {
      for (const { x, z, yaw, kind, paint, occupied } of villaSite(b).stalls)
        if (occupied) park(x, z, yaw, kind, palette[paint])
    }
  const cabins = [0x304569, 0xf3f5f9, 0xd8dad5, 0x7390a1, 0x454b59, 0xfafcf7, 0x993f37]
  for (const [x, z, yaw, kind, occupied] of data.city.yard) {
    if (!occupied || kind === 1) continue
    park(x, z, yaw, kind, kind === 0 ? 0xffb52d : cabins[Math.floor(randomise() * cabins.length)])
  }
  for (const [x, z, angle, colour] of spur.deliveries) park(x, z, (angle * Math.PI) / 180, 2, colour)
  for (const { x, z, angle, colour } of sportsSpots)
    if (colour)
      spots.push({
        matrix: new T.Matrix4().makeRotationY(-angle).setPosition(x, 0.053, z),
        color: ink(colour),
        kind: 0,
        x,
        z,
      })
  const shopping = data.city.roads.find((r) => r.id === yangju)
  if (shopping) spots.push(...deliveries(shopping))
  for (const hall of data.city.buildings) {
    const style = hall.finish?.style
    if (style !== 'memorial' && style !== 'terminal') continue
    const assigned = style === 'terminal' ? terminalSpots(hall) : memorialSpots(hall)
    for (const { x, y, z, colour, angle } of assigned)
      if (colour)
        spots.push({
          matrix: new T.Matrix4().makeRotationY(-angle).setPosition(x, y + 0.059, z),
          color: ink(colour),
          kind: 0,
          x,
          z,
        })
  }
  const group = new T.Group()
  group.name = 'parked-cars'
  const count = spots.length
  const types = ['sedan', 'suv', 'truck']
  const capacities = types.map((_, i) => spots.filter((s) => s.kind === i).length)
  const meshes = Array.from({ length: types.length * 2 }, (_, i) => {
    const near = i >= types.length
    const kind = i % types.length
    const count = capacities[kind]
    const g = near ? build(kind, true) : kind === 2 ? distantTruck() : distant(kind === 1)
    g.setAttribute('stop', new T.InstancedBufferAttribute(new Float32Array(count * 3).fill(-1), 3))
    g.setAttribute('spin', new T.InstancedBufferAttribute(new Float32Array(count), 1))
    const mesh = new T.InstancedMesh(g, paint, count)
    mesh.castShadow = near
    mesh.receiveShadow = true
    mesh.name = 'parked-' + types[kind] + (near ? '-close' : '')
    group.add(mesh)
    return mesh
  })
  const contact = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shadow, count)
  contact.name = 'parked-contact'
  const temp = new T.Matrix4(),
    unit = new T.Vector3(5.65, 1, 2.39),
    cargo = new T.Vector3(7.12, 1, 2.636)
  for (const [i, spot] of spots.entries()) {
    temp.copy(spot.matrix).scale(spot.kind === 2 ? cargo : unit)
    temp.elements[13] += 0.028
    contact.setMatrixAt(i, temp)
  }
  group.add(contact)
  scene.add(group)
  const prev = new T.Vector3(Infinity, 0, 0)
  let last = -1
  return (eye: T.Vector3, span: number, simple = false) => {
    contact.visible = span < 1650
    const close = simple ? (span > 150 ? 0 : 52) : span > 485 ? 0 : span > 0 ? 166 : 104
    if (last === close && (!close || prev.distanceToSquared(eye) < 36)) return
    last = close
    prev.copy(eye)
    for (const mesh of meshes) mesh.count = 0
    for (const s of spots) {
      const near = (eye.x - s.x) ** 2 + (eye.z - s.z) ** 2 + (span ? 0 : eye.y ** 2) < close * close
      const mesh = meshes[s.kind + (near ? types.length : 0)]
      const i = mesh.count++
      mesh.setMatrixAt(i, s.matrix)
      mesh.setColorAt(i, s.color)
    }
    for (const mesh of meshes) {
      mesh.visible = mesh.count > 0
      if (!mesh.visible) continue
      mesh.instanceMatrix.needsUpdate = true
      mesh.instanceColor!.needsUpdate = true
      mesh.computeBoundingSphere()
    }
  }
}
