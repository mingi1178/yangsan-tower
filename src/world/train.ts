import * as T from 'three'
import { Batch, surface } from './batch'
import { litSurface, label } from './signs'
import { TrainRun, CAR_SPAN, COACHES, HALF } from '../sim/train'
import type { Point } from '../model'

const graphite = 0x293237,
  silver = 0xc7c9c7,
  slate = 0x57636a,
  white = 0xf3f2ee
const sash = 0x6eb253,
  green = 0x166b52,
  glass = 0x243f4a

/** Coaches are assembled lengthwise on X, floor relative to railhead. */
function car(cab: -1 | 0 | 1, roofUnit: boolean, mat: T.Material, lit: T.Material) {
  const group = new T.Group()
  const b = new Batch(),
    lamps = new Batch()
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, c: number) =>
    b.box(x, y, z, w, h, d, c)
  box(0, 0.91, 0, 16.9, 0.46, 2.52, slate)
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
  box(0, 2.29, 0, 16.87, 2.67, 2.69, silver)
  box(0, 3.65, 0, 16.82, 0.16, 2.58, 0xd7d9d5)
  box(0, 3.75, 0, 16.78, 0.12, 2.13, 0xd9dbda)
  for (const s of [-1, 1]) {
    box(0, 1.13, s * 1.34, 16.84, 0.13, 0.027, 0x8e969d)
    box(0, 1.87, s * 1.35, 16.87, 0.31, 0.031, sash)
    box(0, 2.108, s * 1.351, 16.87, 0.064, 0.032, green)
    box(0, 3.49, s * 1.345, 16.77, 0.056, 0.042, 0xe7f0e9)
    for (const x of [-6.4, -2.12, 2.12, 6.4]) {
      box(x, 2.19, s * 1.363, 1.61, 2.18, 0.034, slate)
      for (const f of [-1, 1]) {
        const d = x + f * 0.383
        box(d, 2.19, s * 1.39, 0.71, 2.12, 0.036, 0xc1c4c4)
        box(d, 2.56, s * 1.414, 0.52, 0.97, 0.02, 0x354248)
        lamps.box(d, 2.56, s * 1.428, 0.44, 0.88, 0.019, 0x38525f)
        box(d, 1.54, s * 1.421, 0.17, 0.062, 0.014, slate)
      }
      box(x, 1.076, s * 1.395, 1.64, 0.071, 0.122, white)
    }
    for (const x of [-4.26, 0, 4.26]) {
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
  if (cab) {
    const f = cab
    const end = (dx: number, y: number, z: number, w: number, h: number, d: number, c: number) =>
      box(f * dx, y, z, w, h, d, c)
    end(8.43, 2.28, 0, 0.36, 2.59, 2.57, 0xd8d9d5)
    end(8.48, 0.77, 0, 0.14, 0.5, 2.35, slate)
    end(8.52, 1.45, 0, 0.21, 0.62, 2.63, sash)
    end(8.54, 1.818, 0, 0.19, 0.082, 2.65, green)
    end(8.55, 2.63, 0, 0.18, 1.49, 2.49, graphite)
    for (const side of [-1, 1]) {
      end(8.65, 2.59, side * 0.6, 0.037, 1.22, 1.12, glass)
      end(8.69, 3.07, side * 0.6, 0.04, 0.25, 0.99, 0x21272b)
      end(8.64, 1.413, side * 0.79, 0.14, 0.32, 0.56, 0x48645a)
      lamps.box(f * 8.73, 1.408, side * 0.79, 0.05, 0.224, 0.436, f === -1 ? 0xee4935 : 0xffefd3)
      end(8.67, 0.76, side * 0.793, 0.22, 0.32, 0.74, 0xb2bbba)
      b.beam([f * 8.71, 1.89, side * 0.11], [f * 8.71, 2.25, side * 1.04], 0.036, 0x121f25)
    }
    end(8.69, 2.57, 0, 0.032, 1.49, 0.048, 0xd7ddd8)
    end(8.65, 1.24, 0, 0.12, 0.235, 0.34, 0x316797)
    end(8.66, 0.58, 0, 0.31, 0.27, 0.4, 0x252b30)
    label(
      group,
      [f * 8.73, 3.07, f * 0.55],
      0.84,
      0.21,
      (-f * Math.PI) / 2,
      '양 산',
      '',
      '#182221',
      '#ffab46',
      0.86,
    )
    label(
      group,
      [f * 8.73, 3.07, -f * 0.55],
      0.81,
      0.22,
      (-f * Math.PI) / 2,
      '2호선',
      '',
      '#182221',
      '#aee777',
      0.77,
    )
    label(
      group,
      [f * 8.64, 1.019, 0.76],
      0.51,
      0.125,
      (-f * Math.PI) / 2,
      f === 1 ? '2227' : '2927',
      '',
      '#dddddc',
      '#293443',
    )
  }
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

export function createTrain(parent: T.Scene, run: TrainRun) {
  const mat = surface(),
    lighting = litSurface(0.27)
  const group = new T.Group()
  group.name = 'Busan Metro 2'
  const plain = car(0, false, mat, lighting),
    power = car(0, true, mat, lighting)
  group.add(
    car(1, false, mat, lighting),
    power,
    plain,
    plain.clone(),
    power.clone(),
    car(-1, false, mat, lighting),
  )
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
    const s = run.sample(t)
    for (let i = 0; i < COACHES; i++) {
      const u = s + HALF - CAR_SPAN * (i + 0.5)
      place(group.children[i], run.path.at(u - 5.9), run.path.at(u + 5.9))
    }
  }
  update(0)
  return { group, run, lighting, update }
}
