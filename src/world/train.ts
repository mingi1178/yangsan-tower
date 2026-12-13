import * as T from 'three'
import { Batch, surface } from './batch'
import { litSurface } from './signs'
import { metroCab, band, trim } from './metroCab'
import { slidingLeaves, placeLeaves } from './metroDoors'
import { TrainRun, CAR_SPAN, COACHES, DOORS, HALF } from '../sim/train'
import type { Point } from '../model'

const graphite = 0x293237,
  silver = 0xc7c9c7,
  slate = 0x57636a,
  white = 0xf3f2ee
const glass = 0x243f4a

function slidingDoor() {
  const d = new Batch()
  d.box(0, 2.208, 1.251, 0.762, 2.159, 0.042, 0xb1b9b7)
  for (const k of [-1, 1]) {
    d.box(k * 0.373, 2.208, 1.271, 0.022, 2.163, 0.037, graphite)
    d.box(k * 0.19, 1.698, 1.28, 0.083, 0.044, 0.01, 0xa2aead)
  }
  d.box(0, 2.59, 1.282, 0.52, 0.94, 0.029, graphite)
  d.box(0, 2.59, 1.303, 0.45, 0.84, 0.018, 0x324d58)
  d.box(0, 2.877, 1.314, 0.44, 0.053, 0.011, 0x637a7c)
  return d
}

/** Coaches are assembled lengthwise on X, floor relative to railhead. */
function car(
  cab: -1 | 0 | 1,
  roofUnit: boolean,
  mat: T.Material,
  lit: T.Material,
  destination: string,
) {
  const group = new T.Group()
  const b = new Batch(),
    lamps = new Batch()
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, c: number) =>
    b.box(x, y, z, w, h, d, c)
  box(0, 0.86, 0, 16.9, 0.36, 2.52, slate)
  box(0, 0.58, 0, 8.73, 0.6, 2.35, graphite)
  for (const t of [-1, 1]) {
    box(t * 5.9, 0.56, 0, 2.98, 0.53, 2.12, 0x1d292f)
    box(t * 5.9, 0.72, 0, 1.97, 0.17, 2.24, 0x5c605b)
    box(t * 8.2, 0.58, 0, 1.6, 0.28, 0.57, 0x171c21)
    if (cab !== t) {
      box(t * 8.47, 2.28, 0, 0.74, 2.53, 2.03, 0x3f484d)
      for (let j = 0; j < 3; j++) box(t * (8.48 + j * 0.11), 2.34, 0, 0.068, 2.63, 2.17, 0x616669)
    }
  }
  // Axles, tyres and suspension at both bogies.
  for (const z of [-1, 1])
    for (const bogie of [-5.9, 5.9]) {
      for (const a of [bogie - 1.031, bogie + 1.031]) {
        const disc = (j: number, r: number, d: number): Point => [
          a + r * Math.sin((j * Math.PI) / 6),
          0.391 + r * Math.cos((j * Math.PI) / 6),
          z * d,
        ]
        for (let j = 0; j < 12; j++) {
          b.quad(
            disc(j, 0.39, 0.636),
            disc(j, 0.39, 0.805),
            disc(j + 1, 0.39, 0.805),
            disc(j + 1, 0.39, 0.636),
            0x596163,
          )
          b.tri(disc(j, 0.39, 0.805), disc(j + 1, 0.39, 0.805), [a, 0.391, z * 0.829], 0x313a3b)
        }
        box(a, 0.445, z * 1.106, 0.37, 0.31, 0.238, slate)
        box(a, 0.448, z * 1.237, 0.22, 0.167, 0.052, 0x8c9798)
      }
      box(bogie, 0.559, z * 1.13, 2.919, 0.118, 0.121, 0x505c63)
      box(bogie, 0.733, z * 1.119, 1.21, 0.194, 0.236, 0x334048)
    }
  const lo = cab === -1 ? -8.25 : -8.435,
    hi = cab === 1 ? 8.25 : 8.435
  box(0, 1.034, 0, 16.853, 0.15, 2.69, 0x959e9d)
  lamps.box(0, 1.11, 0, 16.46, 0.024, 2.427, 0x736e64)
  box(0, 3.487, 0, 16.87, 0.176, 2.661, 0xbfc4c3)
  box(0, 3.717, 0, 16.83, 0.154, 2.086, 0xcdd1d0)
  for (const f of [-1, 1]) {
    box(f * 8.219, 2.269, 0, 0.071, 2.381, 2.616, 0xb4bdbb)
    for (const [y, z, u, v] of [
      [3.482, 1.345, 3.654, 1.307],
      [3.654, 1.307, 3.77, 1.162],
      [3.77, 1.162, 3.796, 1.018],
    ]) {
      b.quad([lo, y, z * f], [lo, u, v * f], [hi, u, v * f], [hi, y, z * f], 0xd9dbd7)
    }
    for (const x of [-4.26, 0, 4.26]) {
      lamps.box(x, 1.546, f * 0.925, 2.335, 0.196, 0.48, 0x508299)
      lamps.box(x, 1.828, f * 1.134, 2.335, 0.611, 0.108, 0x387286)
      for (const side of [-1.14, 1.14]) b.cylinder(x + side, 1.13, f * 0.695, 0.023, 2.27, 0xaac4c2, 6)
    }
    lamps.box(0, 3.363, f * 0.75, 16.191, 0.073, 0.197, 0xfff2d4)
    lamps.box(0, 3.113, f * 0.647, 16.17, 0.035, 0.035, 0x909b97)
    for (const x of DOORS) {
      for (const k of [-1, 1]) lamps.box(x + k * 0.33, 3.016, f * 0.647, 0.022, 0.205, 0.035, 0xc2a664)
      lamps.box(x, 2.898, f * 0.647, 0.693, 0.031, 0.046, 0xa68f55)
    }
  }
  for (const s of [-1, 1]) {
    const wall = (a: number, d: number) => {
      const x = (a + d) / 2,
        w = d - a
      box(x, 2.279, s * 1.352, w, 2.4, 0.062, silver)
      box(x, 1.174, s * 1.385, w, 0.063, 0.025, 0x9ba4a3)
      box(x, 1.792, s * 1.386, w, 0.13, 0.015, band)
      box(x, 1.949, s * 1.386, w, 0.065, 0.015, trim)
      box(x, 3.356, s * 1.384, w, 0.043, 0.024, 0xd2d6cf)
    }
    box((hi + lo) / 2, 3.416, s * 1.312, hi - lo, 0.228, 0.066, silver)
    box((hi + lo) / 2, 3.508, s * 1.348, hi - lo, 0.051, 0.037, 0x3b8f75)
    let last = lo
    for (const x of DOORS) {
      wall(last, x - 0.764)
      last = x + 0.764
      for (const f of [-1, 1]) {
        box(x + f * 0.793, 2.183, s * 1.346, 0.064, 2.237, 0.092, slate)
        if (s > 0) continue
        const d = x + f * 0.383
        box(d, 2.19, s * 1.292, 0.748, 2.12, 0.036, 0xbcc2c0)
        // Inside face of the opposite leaf, seen through the opening.
        lamps.box(d, 2.19, -1.265, 0.752, 2.12, 0.016, 0x8a8b81)
        lamps.box(d, 2.554, -1.24, 0.552, 1.004, 0.021, 0x20292c)
        lamps.box(d, 2.554, -1.221, 0.475, 0.913, 0.018, 0x273f4b)
        lamps.box(d, 2.86, -1.19, 0.475, 0.041, 0.016, 0x465f68)
        lamps.box(d, 1.9, -1.235, 0.29, 0.099, 0.026, 0xc99432)
        lamps.box(d - f * 0.36, 2.19, -1.221, 0.031, 2.109, 0.039, 0x333c40)
        box(d, 2.56, s * 1.313, 0.509, 0.97, 0.02, 0x354248)
        lamps.box(d, 2.56, s * 1.329, 0.449, 0.88, 0.019, 0x38525f)
      }
      if (s < 0) {
        lamps.box(x, 3.344, -1.213, 1.787, 0.204, 0.127, 0x253632)
        lamps.box(x, 3.344, -1.139, 1.359, 0.029, 0.013, 0x74a151)
        for (let i = -3; i <= 3; i++)
          lamps.box(x + 0.213 * i, 3.344, -1.122, 0.057, 0.064, 0.02, i === 1 ? 0xc05332 : 0xa7b592)
      }
      box(x, 3.366, s * 1.341, 1.633, 0.117, 0.118, 0x9ea6a4)
      box(x, 1.076, s * 1.369, 1.64, 0.071, 0.159, white)
      box(x, 1.114, s * 1.354, 1.535, 0.013, 0.095, 0xe9bd56)
    }
    wall(last, hi)
    for (const x of [-4.26, 0, 4.26]) {
      lamps.box(x, 2.62, s * 1.21, 2.527, 1.502, 0.027, 0x8d8b83)
      lamps.box(x, 2.61, s * 1.186, 2.132, 0.996, 0.02, 0x223036)
      lamps.box(x, 2.61, s * 1.167, 1.971, 0.899, 0.023, 0x334c54)
      lamps.box(x, 2.61, s * 1.145, 0.041, 0.949, 0.018, 0x93928a)
      box(x, 2.64, s * 1.373, 2.13, 1.09, 0.05, slate)
      lamps.box(x, 2.64, s * 1.408, 2.01, 0.98, 0.03, 0x436373)
      box(x, 2.63, s * 1.44, 0.043, 1.02, 0.032, 0x97a5ae)
      box(x, 2.93, s * 1.44, 2.06, 0.04, 0.032, 0x9aafb3)
      box(x, 2.11, s * 1.413, 2.03, 0.039, 0.07, 0xe2e3df)
      box(x, 3.28, s * 1.367, 0.61, 0.115, 0.05, 0xf8f9f2)
    }
    for (const f of [-1, 1]) box(f * 7.87, 2.65, s * 1.37, 0.69, 0.96, 0.04, glass)
    for (const x of [-4.96, 4.96]) {
      box(x, 3.99, s * 0.59, 2.78, 0.34, 0.88, 0xb6bdbe)
      for (let i = 0; i < 8; i++)
        box(x - 1.13 + i * 0.323, 4.168, s * 0.59, 0.154, 0.032, 0.72, 0x78888f)
    }
  }
  if (roofUnit) {
    box(2.39, 3.84, 0, 2.76, 0.14, 1.73, slate)
    for (const s of [-1, 1]) {
      const z = s * 0.45
      b.beam([3.6, 3.97, z], [1.51, 4.58, z], 0.093, graphite)
      b.beam([1.51, 4.58, z], [3.37, 5.11, z], 0.083, graphite)
      box(2.6, 4.04, z, 0.16, 0.33, 0.21, 0x8f6343)
    }
    box(3.37, 5.12, 0, 0.143, 0.068, 1.87, slate)
  }
  if (cab) metroCab(group, b, lamps, cab, destination)
  slidingLeaves(group, slidingDoor(), mat, 'metro-doors', DOORS, 0.764)
  b.add(group, mat, 'metro-car', false)
  lamps.add(group, lit, 'train-lanterns', false)
  const drop = new Batch()
  drop.box(0, 0.016, 0, 17.17, 0.01, 2.94, 0x202730)
  drop.add(
    group,
    new T.MeshBasicMaterial({
      vertexColors: true,
      opacity: 0.54,
      transparent: true,
      depthWrite: false,
    }),
    'contact',
    false,
    false,
  )
  return group
}

export function createTrain(parent: T.Scene, run: TrainRun, gates: (open: number) => void) {
  const mat = surface(),
    lighting = litSurface(0.27)
  const group = new T.Group()
  group.name = 'Busan Metro 2'
  const build = (cab: -1 | 0 | 1, motor = false) => car(cab, motor, mat, lighting, run.destination)
  const plain = build(0),
    power = build(0, true)
  group.add(build(1), power, plain, plain.clone(), power.clone(), build(-1))
  const doors = group.children.map((c) => c.getObjectByName('metro-doors') as T.InstancedMesh)
  let open = -1
  const limits = [new T.Plane(new T.Vector3(0, 0, 1), 1000), new T.Plane(new T.Vector3(0, 0, -1), 1000)]
  group.traverse((o) => {
    if (o instanceof T.Mesh) o.material.clippingPlanes = limits
  })
  parent.add(group)
  const axis = new T.Vector3()
  const place = (car: T.Object3D, a: Point, b: Point) => {
    car.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2)
    axis.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize()
    car.rotation.order = 'YXZ'
    car.rotation.set(0, -Math.atan2(axis.z, axis.x), Math.asin(axis.y), 'YXZ')
    car.visible = Math.abs(car.position.z) < 1010
  }
  const update = (t: number) => {
    if (open !== run.openFraction) {
      open = run.openFraction
      gates(open)
      for (const panel of doors) placeLeaves(panel, DOORS, 0.764, open)
    }
    const s = run.sample(t)
    for (let i = 0; i < COACHES; i++) {
      const u = s + HALF - CAR_SPAN * (i + 0.5)
      place(group.children[i], run.path.at(u - 5.9), run.path.at(u + 5.9))
    }
  }
  update(0)
  return { group, run, lighting, update }
}
