import type { City, Point } from '../model'
import { frame, type Frame } from './architecturalKit'
import { type Kit, type Labelling, patch, wallAt, steel, shade } from './buildingKit'

function learner({ at, box }: Frame, y: number, label: Labelling, school: Labelling) {
  box(-0.185, y + 1.481, 0, 0.41, 0.083, 1.025, 0x45484a)
  box(-0.185, y + 1.625, 0, 0.348, 0.26, 0.996, 0xfff1d1)
  for (const s of [-1, 1]) {
    patch(
      label,
      wallAt(at(-0.185 + 0.182 * s, 0, s * 0.49), at(-0.185 + 0.182 * s, 0, -s * 0.49)),
      0,
      0.98,
      y + 1.507,
      y + 1.744,
      0,
    )
    const f = wallAt(at(-1.26 * s, 0, s * 0.913), at(1.08 * s, 0, s * 0.913))
    patch(school, f, 0, 2.34, y + 0.604, y + 0.881, 0.011)
  }
}
function container(k: Kit, { at, box }: Frame, y: number, id: number) {
  const color = [0xb45a3e, 0xe0dcca, 0xc96b38, 0x566e87, 0x903f33, 0xe7e8e3, 0x566975][id % 7]
  const dark = 0x272e35
  box(0, y + 0.914, 0, 11.22, 0.304, 2.4, shade)
  box(0, y + 2.332, 0, 11.408, 2.602, 2.46, color)
  for (const sign of [-1, 1]) {
    const wall = wallAt(at(-sign * 5.7, 0, sign * 1.235), at(sign * 5.7, 0, sign * 1.235))
    for (let j = 0; j < 32; j++) {
      const u = 0.228 + j * 0.352
      patch(k.detail, wall, u, u + 0.089, y + 1.171, y + 3.52, 0.012, color, 0.49, 0.68)
    }
    box(0, y + 1.098, sign * 1.221, 11.5, 0.097, 0.079, steel)
    box(0, y + 3.572, sign * 1.221, 11.5, 0.093, 0.079, steel)
    box(3.11, y + 0.439, sign * 0.993, 0.15, 0.93, 0.174, shade)
    box(3.11, y + 0.05, sign * 0.993, 0.374, 0.049, 0.284, dark)
    box(-5.738, y + 2.283, sign * 0.226, 0.059, 2.246, 0.073, steel)
    box(-5.738, y + 2.283, sign * 1.142, 0.059, 2.567, 0.086, steel)
    box(-5.738, y + 0.832, sign * 0.908, 0.067, 0.134, 0.483, 0xe44226)
    for (const u of [-4.34, -3.36, -2.38]) {
      const point = (j: number, r: number, v: number): Point =>
        at(u + Math.cos((j * Math.PI) / 6) * r, y + 0.466 + Math.sin((j * Math.PI) / 6) * r, v * sign)
      for (let j = 0; j < 12; j++) {
        k.detail.quad(
          point(j, 0.457, 0.711),
          point(j, 0.457, 1.148),
          point(j + 1, 0.457, 1.148),
          point(j + 1, 0.457, 0.711),
          dark,
        )
        k.detail.quad(
          point(j, 0.457, 1.148),
          point(j, 0.257, 1.148),
          point(j + 1, 0.257, 1.148),
          point(j + 1, 0.457, 1.148),
          dark,
        )
        k.detail.tri(point(j, 0, 1.146), point(j, 0.261, 1.146), point(j + 1, 0.261, 1.146), steel)
      }
    }
  }
}
export function yards(k: Kit, city: City) {
  const label = k.name('도로주행', '#fff2dc', '#a43122', 143, 37)
  const school = k.name('남양산자동차운전전문학원', '#ffba31', '#202b34', 243, 33)
  for (const [id, [x, z, angle, kind, occupied]] of city.yard.entries()) {
    if (!occupied) continue
    const f = frame(k.solid, x, z, angle)
    const y = k.height(x, z) + 0.014
    if (kind === 0) learner(f, y, label, school)
    if (kind === 1) container(k, f, y, id)
    const l = [2.129, 5.52, 3.11][kind]
    k.obstacles.add(
      'parked',
      f.at(-l, y, 0),
      f.at(l, y, 0),
      [1.81, 2.47, 2.17][kind],
      -0.1,
      [1.73, 3.61, 3.05][kind],
    )
  }
  for (const [x, z] of [
    [513.22, -32.42],
    [551.14, -58.87],
    [559.6, -18.43],
    [531.85, -15.52],
  ]) {
    const y = k.height(x, z)
    k.pool((u, v) => [x + u, k.height(x + u, z + v) + 0.218, z + v], 15.9, 15.9, 0xc5bea5, 0.176)
    k.solid.cylinder(x, y - 0.219, z, 0.159, 11.511, shade, 7, 0.098)
    k.solid.cylinder(x, y + 11.067, z, 0.769, 0.116, steel, 10)
    for (let j = 0; j < 8; j++) {
      const a = j * Math.PI * 0.25
      const { box } = frame(k.solid, x, z, a)
      box(0.791, y + 11.46, 0, 0.33, 0.465, 0.41, shade)
      k.lights.box(
        x + Math.cos(a) * 0.981,
        y + 11.46,
        z + Math.sin(a) * 0.981,
        0.052,
        0.431,
        0.38,
        0xfff6d9,
        a,
      )
    }
  }
}
