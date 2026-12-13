import * as T from 'three'
import { Traffic, vehicles, paints } from '../sim/traffic'
import { Batch, ink, TAU } from './batch'
import { headlights } from './headlights'
import { canvasMap } from './architecture'
import { parkingFleet } from './parked'
import type { Point, Data } from '../model'

const chrome = 0xa9b3b7,
  glass = 0x263844,
  dark = 0x171d22
// The UV channel carries a material selector. Per-instance colour only
// affects painted panels; glass, rims and lamps keep their own finishes.
function buildBody(kind: number, near: boolean) {
  const b = new Batch(),
    spec = vehicles[kind]
  const l = spec.length * 0.5,
    w = spec.width * 0.5,
    h = spec.height
  const bus = kind === 3,
    truck = kind === 2,
    tall = truck || bus
  const flags: number[] = []
  const mark = (flag: number) => {
    while (flags.length < b.pos.length / 3) flags.push(flag)
  }
  const box = (
    x: number,
    y: number,
    z: number,
    a: number,
    r: number,
    c: number,
    color: number,
    id = 0,
  ) => {
    b.box(x, y, z, a, r, c, color)
    mark(id)
  }
  function loft(levels: number[][], col: number, id: number, closed = true) {
    let prev: Point[] = []
    for (const [height, back, front, width, trim] of levels) {
      const poly: Point[] = near
        ? []
        : [
            [back + trim, height, -width],
            [front - trim, height, -width],
            [front, height, -width + trim],
            [front, height, width - trim],
            [front - trim, height, width],
            [back + trim, height, width],
            [back, height, width - trim],
            [back, height, -width + trim],
          ]
      if (near) {
        // Chamfer the four corners along quarter ellipses. The nose
        // sweeps back further than the tail at the shoulder line.
        for (let i = 0; i < 4; i++) {
          const sx = i === 0 || i === 3 ? 1 : -1,
            sz = i < 2 ? 1 : -1
          const rx = trim * (sx > 0 ? 1.63 : 1.26)
          for (let j = 0; j <= 4; j++) {
            const a = ((i + j / 4) * Math.PI) / 2
            poly.push([
              (sx > 0 ? front : back) + rx * (Math.cos(a) - sx),
              height,
              width * sz + trim * (Math.sin(a) - sz),
            ])
          }
        }
      }
      const count = poly.length
      if (prev.length)
        for (let j = 0; j < count; j++)
          b.quad(prev[j], poly[j], poly[(j + 1) % count], prev[(j + 1) % count], col, 0.92, 1)
      prev = poly
    }
    if (closed) for (let j = 2; j < prev.length; j++) b.tri(prev[0], prev[j], prev[j - 1], col)
    mark(id)
  }
  const wheel = (x: number, z: number, rad: number) => {
    const side = Math.sign(z)
    const start = b.pos.length / 3
    if (!near) {
      box(x, rad, z * 0.902, rad * 1.8, rad * 1.84, 0.21, dark)
      return
    }
    const rim = (i: number, f: number, j: number): Point => [
      x + rad * f * Math.cos((TAU * i) / 14),
      rad + 0.008 + rad * f * Math.sin((TAU * i) / 14),
      z + side * j,
    ]
    for (let i = 0; i < 14; i++) {
      b.quad(
        rim(i, 1, -0.217),
        rim(i, 1, 0.024),
        rim(i + 1, 1, 0.024),
        rim(i + 1, 1, -0.217),
        dark,
        0.63,
      )
      b.quad(
        rim(i, 1, 0.024),
        rim(i, 0.696, 0.041),
        rim(i + 1, 0.696, 0.041),
        rim(i + 1, 1, 0.024),
        0x24292d,
      )
      b.tri(rim(i, 0.693, 0.042), rim(i + 1, 0.693, 0.042), rim(i, 0, 0.056), i % 2 ? chrome : 0x536067)
      b.tri(rim(i, 0.228, 0.059), rim(i + 1, 0.228, 0.059), rim(i, 0, 0.06), 0xb8c0c4)
    }
    mark(0)
    // Centre the animated rim on its axle in the vertex shader.
    for (let i = start; i < flags.length; i++) {
      flags[i] = 7
      b.uv[2 * i] = x
      b.uv[2 * i + 1] = rad + 0.008
    }
  }
  if (!tall) {
    const suv = kind === 1,
      top = h - 0.083,
      sill = suv ? 1.094 : 0.947,
      back = suv ? -1.77 : -1.19
    loft(
      [
        [0.195, -l + 0.166, l - 0.18, w - 0.095, 0.162],
        [0.322, -l + 0.052, l - 0.074, w - 0.036, 0.149],
        [0.458, -l - 0.017, l, w, 0.188],
        [0.624, -l + 0.012, l - 0.023, w, 0.207],
        [sill - 0.085, -l + 0.069, l - (suv ? 0.14 : 0.17), w - 0.034, 0.215],
        [sill - 0.027, -l + 0.139, l - 0.39, w - 0.076, 0.22],
        [sill, -l + 0.169, l - 0.81, w - 0.094, 0.225],
      ],
      0xffffff,
      1,
    )
    loft(
      [
        [sill - 0.04, -l + 0.39, l - 1.02, w - 0.09, 0.185],
        [top - 0.12, back - (suv ? 0.061 : 0.145), 0.756, w - 0.153, 0.193],
        [top, back, 0.613, w - 0.195, 0.14],
      ],
      glass,
      2,
    )
    loft(
      [
        [top, back - 0.015, 0.668, w - 0.161, 0.17],
        [h - 0.025, back + 0.012, 0.595, w - 0.214, 0.18],
        [h, back + 0.223, 0.414, w - 0.287, 0.166],
      ],
      0xfdfcfa,
      1,
    )
    // Recessed plate surround and bumper, with the wrap-around rear light
    // continuing over the bevel instead of projecting out of the body.
    const rear = -l - 0.015
    box(rear + 0.029, 0.534, 0, 0.096, 0.193, 0.711, 0x262c32)
    box(rear + 0.06, 0.754, 0, 0.067, 0.036, 1.23, 0x68212a, 4)
    if (near) {
      box(rear + 0.09, 0.298, 0, 0.113, 0.099, 1.403, 0x292c2e)
      box(rear + 0.051, 0.362, 0, 0.062, 0.015, 1.312, chrome)
      box(rear + 0.048, 0.678, 0, 0.044, 0.022, 1.354, 0x1e2227)
      for (const side of [-1, 1]) {
        box(rear + 0.018, 0.328, 0.581 * side, 0.077, 0.049, 0.22, 0x22272a)
        box(rear - 0.022, 0.328, 0.581 * side, 0.008, 0.041, 0.187, 0x68737a)
        box(rear - 0.029, 0.328, 0.581 * side, 0.006, 0.029, 0.162, 0x070b0e)
        box(rear + 0.024, 0.448, 0.611 * side, 0.044, 0.032, 0.135, 0xc42a28)
      }
    }
    box(
      l - 0.033,
      suv ? 0.562 : 0.448,
      0,
      0.144,
      suv ? 0.432 : 0.239,
      w * (suv ? 1.36 : 1.13),
      0x171b1d,
    )
    if (near) {
      box(l + 0.015, suv ? 0.782 : 0.734, 0, 0.047, 0.032, 1.44, chrome)
      box(l + 0.024, 0.34, 0, 0.05, 0.036, 1.42, 0x21262a)
      for (let i = -5; i <= 5; i++)
        box(l + 0.04, suv ? 0.561 : 0.448, i * 0.102, 0.017, suv ? 0.363 : 0.2, 0.015, 0x586063)
      box(l + 0.05, 0.681, 0, 0.018, 0.063, 0.113, chrome)
    }
    for (const s of [-1, 1]) {
      const a = rear + 0.048
      box(a + 0.032, 0.773, s * 0.499, 0.113, 0.157, 0.435, 0x58212a)
      box(a - 0.024, 0.798, s * 0.495, 0.022, 0.049, 0.439, 0xd12b28, 4)
      box(a - 0.027, 0.743, s * 0.632, 0.021, 0.075, 0.181, 0xd82b29, 4)
      b.beam([a, 0.796, 0.708 * s], [a + 0.185, 0.807, (w - 0.012) * s], 0.057, 0xbf2023, 0.072, true)
      mark(4)
      b.beam(
        [a + 0.185, 0.807, (w - 0.012) * s],
        [a + 0.414, 0.853, (w - 0.028) * s],
        0.044,
        0xb22225,
        0.071,
        true,
      )
      mark(4)
      box(l - 0.02, 0.738, 0.542 * s, 0.052, 0.094, 0.409, 0xabc5d1, 3)
      if (near) {
        b.beam([l, 0.729, 0.674 * s], [l - 0.284, 0.787, (w - 0.058) * s], 0.13, 0x62777c, 0.123, true)
        mark(2)
        b.beam(
          [l + 0.01, 0.774, 0.688 * s],
          [l - 0.253, 0.838, (w - 0.057) * s],
          0.063,
          0xe5f5fc,
          0.044,
          true,
        )
        mark(3)
        box(l - 0.013, 0.452, 0.724 * s, 0.051, 0.151, 0.151, dark)
        box(l + 0.021, 0.458, 0.724 * s, 0.031, 0.036, 0.142, 0xd3dad7)
        box(l - 0.006, 0.268, 0.635 * s, 0.052, 0.046, 0.358, chrome)
      }
      if (near) {
        box(a - 0.036, 0.741, s * 0.412, 0.02, 0.02, 0.219, 0xffc080, 5)
        box(a - 0.035, 0.805, s * 0.491, 0.018, 0.011, 0.413, 0xfd5452, 4)
        for (let k = 0; k < 4; k++)
          box(a - 0.039, 0.744, s * (0.592 + k * 0.032), 0.012, 0.046, 0.01, 0x8e272a)
        for (const hinge of [-1.08, 0.11, 1.18]) {
          b.beam(
            [hinge, 0.367, s * (w - 0.003)],
            [hinge - 0.02, sill - 0.09, s * (w - 0.031)],
            0.013,
            0x343c41,
            0.008,
          )
          mark(0)
        }
        // Deep wheel wells and painted, faceted arches.
        for (const axle of [-l * 0.613, l * 0.603]) {
          for (let j = 0; j < 11; j++) {
            const edge = (i: number, f: number): Point => [
              axle + Math.cos((i * Math.PI) / 11) * 0.372,
              0.321 + Math.sin((i * Math.PI) / 11) * 0.37,
              (w + f - 0.027 * Math.sin((i * Math.PI) / 11)) * s,
            ]
            b.beam(edge(j, 0.003), edge(j + 1, 0.003), 0.042, dark, 0.053)
            mark(0)
            b.beam(edge(j, 0.012), edge(j + 1, 0.012), 0.033, 0xdddddf, 0.023)
            mark(1)
          }
        }
        box(l + 0.007, 0.75, 0.57 * s, 0.025, 0.039, 0.42, 0xf5fcff, 3)
        box(0.939, sill + 0.116, (w + 0.062) * s, 0.216, 0.112, 0.212, 0xffffff, 1)
        box(0.821, sill + 0.118, (w + 0.071) * s, 0.019, 0.084, 0.154, glass, 2)
        box(0, 0.29, s * (w - 0.014), l * 1.74, 0.116, 0.068, 0x353c41)
        for (const k of [-1.04, 0.165]) box(k, sill - 0.124, s * w, 0.179, 0.039, 0.033, chrome)
        b.beam([-0.383, sill, (w - 0.026) * s], [-0.35, top, (w - 0.166) * s], 0.085, dark, 0.075)
        b.beam(
          [-l + 0.47, sill, (w - 0.04) * s],
          [back + 0.113, top, (w - 0.169) * s],
          0.078,
          0xc4ccd0,
          0.092,
        )
        b.beam([1.17, sill, (w - 0.037) * s], [0.533, top, (w - 0.161) * s], 0.085, chrome, 0.078)
        b.beam([-l + 0.55, sill, (w - 0.02) * s], [1.22, sill, (w - 0.02) * s], 0.047, chrome)
        mark(0)
        if (suv) box(-0.62, h + 0.063, s * 0.61, 1.92, 0.073, 0.067, dark)
      }
    }
    if (near) {
      const start = -l + 0.39,
        span = top - sill + 0.04
      for (let j = 0; j < 9; j++) {
        const t = 0.09 + j * 0.096
        box(
          start * (1 - t) + back * t - 0.005,
          sill - 0.04 + span * t,
          0,
          0.009,
          0.005,
          1.205 - 0.12 * t,
          0x65757d,
        )
      }
      box(back - 0.03, top + 0.023, 0, 0.137, 0.043, 1.206, 0xeeeef1, 1)
      box(back - 0.061, top - 0.017, 0, 0.037, 0.033, 0.402, 0xdb141b, 4)
      if (suv) {
        b.beam(
          [start - 0.052, sill + 0.091, 0.131],
          [start - 0.02, sill + 0.039, -0.298],
          0.032,
          dark,
          0.027,
        )
        mark(0)
      }
      box(rear + 0.018, 0.767, 0, 0.05, 0.067, 0.113, chrome)
      box(rear - 0.012, 0.763, 0, 0.013, 0.021, 0.068, 0x253843)
      box(rear + 0.087, sill - 0.033, 0, 0.098, 0.032, 1.374, 0xb4c1c4)
      b.beam([-0.722, h + 0.013, 0], [-0.924, h + 0.103, 0], 0.058, 0x393f41, 0.077, true)
      mark(0)
      for (const i of [-1, 0, 1]) box(l + 0.039, 0.48 + i * 0.084, 0, 0.017, 0.021, 0.886, chrome)
    }
  } else {
    box(0, 0.538, 0, l * 1.98, 0.364, w * 1.77, 0x363f46)
    if (bus) {
      loft(
        [
          [0.308, -l + 0.1, l - 0.04, w - 0.054, 0.194],
          [0.524, -l, l, w, 0.139],
          [1.42, -l, l, w, 0.139],
        ],
        0xffffff,
        1,
      )
      loft(
        [
          [1.42, -l + 0.014, l - 0.015, w, 0.14],
          [2.83, -l + 0.052, l - 0.16, w - 0.047, 0.14],
        ],
        glass,
        2,
      )
      box(-0.04, 2.902, 0, 2 * l - 0.12, 0.172, w * 1.94, 0xe4e7db)
      box(-0.62, 3.043, 0, 3.446, 0.13, 1.42, 0xb7c2c4)
      box(0, 0.88, 0, 2 * l - 0.2, 0.588, w * 2 + 0.028, 0xefefea)
      for (const sign of [-1, 1]) {
        for (let j = 0; j < 8; j++)
          box(-l + 0.27 + j * 1.23, 2.109, (w - 0.012) * sign, 0.054, 1.43, 0.07, 0x171c1d)
        box(0.044, 2.517, (w - 0.022) * sign, l * 1.91, 0.052, 0.079, 0x121822)
        if (sign === 1)
          for (const dx of [3.846, -0.571]) {
            box(dx, 1.457, w + 0.023, 1.18, 2.111, 0.043, glass, 2)
            box(dx, 1.6, w + 0.055, 0.073, 2.11, 0.029, dark)
          }
      }
      if (near) {
        const tail = -l - 0.014
        box(tail, 1.453, 0, 0.076, 0.131, w * 1.746, 0x171e23)
        box(tail, 2.683, 0, 0.136, 0.373, w * 1.77, 0x212725)
        box(tail, 2.081, 0, 0.131, 0.047, w * 1.78, 0x131a1e)
        box(tail, 0.401, 0, 0.091, 0.111, w * 1.81, 0x697277)
        box(tail, 0.978, 0, 0.052, 0.669, 1.59, 0xf0eee6)
        for (let j = 0; j < 7; j++)
          box(tail - 0.032, 0.842 + j * 0.061, 0, 0.021, 0.034, 1.36, 0x5a6465)
        box(tail - 0.048, 1.27, 0, 0.062, 0.079, 0.305, chrome)
        for (const s of [-1, 1]) {
          box(tail, 0.896, 0.978 * s, 0.084, 0.648, 0.182, 0x202529)
          for (let j = 0; j < 3; j++)
            box(
              tail - 0.072,
              0.721 + j * 0.183,
              0.978 * s,
              0.068,
              0.121,
              0.128,
              j === 2 ? 0xef7419 : 0xcc2e2c,
              j === 2 ? 5 : 4,
            )
          box(tail, 2.193, 0.882 * s, 0.126, 0.634, 0.076, 0x171e23)
          box(4.811, 2.292, s * 1.363, 0.179, 0.384, 0.121, 0x233238)
          b.beam([4.794, 2.683, s * 1.092], [4.82, 2.519, s * 1.396], 0.067, 0x232323)
          mark(0)
          for (let j = 0; j < 8; j++)
            box(-l + 0.736 + j * 1.198, 2.09, (w - 0.003) * s, 0.024, 1.29, 0.043, 0x3f4e52)
          for (const axle of [-l * 0.613, l * 0.603]) {
            for (let j = 0; j < 11; j++) {
              const edge = (i: number): Point => [
                axle + 0.497 * Math.cos((i * Math.PI) / 11),
                0.434 + 0.497 * Math.sin((i * Math.PI) / 11),
                s * (w + 0.018),
              ]
              b.beam(edge(j), edge(j + 1), 0.042, dark, 0.055)
              mark(0)
            }
          }
        }
        const x = tail - 0.085
        b.quad([x, 2.543, 0.766], [x, 2.832, 0.766], [x, 2.832, -0.766], [x, 2.543, -0.766], 0xffffff)
        mark(8)
      }
      box(l - 0.063, 2.589, 0, 0.133, 0.308, 1.97, dark)
      for (let k = -3; k <= 3; k++) box(l + 0.007, 2.59, k * 0.218, 0.038, 0.139, 0.17, 0xffbe2e, 5)
    } else {
      box(-0.96, 1.92, 0, 4.57, 2.248, 2.135, 0xdfdfd9)
      box(2.29, 1.267, 0, 1.93, 1.72, 2.06, 0xffffff, 1)
      box(2.23, 1.923, 0, 2.025, 0.85, 2.07, glass, 2)
      box(2.23, 2.398, 0, 1.98, 0.131, 2.09, 0xe6e9e9)
      box(2.06, 2.6, 0, 1.366, 0.29, 1.9, 0xdfe2dc)
      if (near) {
        // Recessed grille, mirrors and the framed cargo doors.
        box(l - 0.005, 1.221, 0, 0.046, 0.31, 1.377, 0x222c33)
        for (const y of [1.122, 1.241, 1.352]) box(l + 0.029, y, 0, 0.034, 0.026, 1.398, chrome)
        box(l + 0.021, 0.737, 0, 0.116, 0.297, 1.048, 0x5e6769)
        box(l + 0.049, 0.394, 0, 0.178, 0.111, 2.094, 0x43494b)
        box(-l - 0.05, 0.366, 0, 0.179, 0.113, 2.065, chrome)
        for (const side of [-1, 1]) {
          for (const y of [0.918, 1.929, 2.936])
            box(-l - 0.064, y, 0.953 * side, 0.057, 0.073, 0.219, chrome)
          box(-l - 0.054, 1.433, side * 0.489, 0.067, 0.051, 0.426, chrome)
          box(-l - 0.07, 1.441, side * 0.347, 0.038, 0.065, 0.163, dark)
          box(-l - 0.045, 0.881, side * 0.534, 0.063, 0.079, 0.88, 0xe4ac38)
          box(-l - 0.043, 2.989, side * 0.911, 0.041, 0.062, 0.177, 0xd33221, 4)
          box(2.79, 1.897, side * 1.093, 0.046, 0.072, 0.221, 0x2a373c)
          box(2.16, 1.487, side * 1.041, 1.205, 0.039, 0.025, 0x49545a)
          box(1.697, 1.307, side * 1.035, 0.19, 0.056, 0.029, 0x373c3b)
        }
      }
      for (const s of [-1, 1]) {
        box(-l, 0.97, s * 0.529, 0.041, 0.068, 0.91, chrome)
        box(-l, 1.941, s * 0.657, 0.059, 2.081, 0.06, 0x53636b)
        box(1.531, 1.943, s * 1.032, 0.349, 0.816, 0.039, 0xffffff, 1)
        box(2.801, 1.954, s * 1.16, 0.16, 0.373, 0.131, dark)
        if (near)
          for (let j = 0; j < 10; j++)
            box(-l + 0.23 + j * 0.451, 1.897, s * 1.071, 0.025, 2.15, 0.028, 0xb7bdb8)
      }
      box(-l, 1.92, 0, 0.08, 2.26, 0.029, 0x646f72)
    }
    for (const s of [-1, 1]) {
      box(-l, 0.66, s * (w - 0.2), 0.086, 0.183, 0.305, 0xef4232, 4)
      box(l, 0.781, s * (w - 0.24), 0.092, 0.195, 0.379, 0xffefa5, 3)
    }
  }
  for (const s of [-1, 1]) {
    wheel(-l * 0.613, w * s, tall ? 0.45 : 0.333)
    wheel(l * 0.603, w * s, tall ? 0.45 : 0.333)
  }
  box(-l - 0.066, 0.549, 0, 0.03, 0.144, 0.522, tall ? 0xe4ae35 : 0xe0e3e3)
  if (near) {
    for (const side of [-1, 1]) {
      const x = (l + 0.089) * side
      const dz = -side * 0.268
      b.quad([x, 0.476, dz], [x, 0.622, dz], [x, 0.622, -dz], [x, 0.476, -dz], 0xffffff)
      mark(6)
    }
  }
  const g = b.geometry()
  g.setAttribute('part', new T.Float32BufferAttribute(flags, 1))
  return g
}

export function cars(parent: T.Scene, traffic: Traffic, data: Data) {
  const group = new T.Group()
  group.name = 'moving-traffic'
  const sheet = document.createElement('canvas')
  sheet.width = 256
  sheet.height = 72
  const ctx = sheet.getContext('2d')!
  ctx.fillStyle = '#f5f4ef'
  ctx.fillRect(0, 0, 256, 72)
  ctx.fillStyle = '#2874ac'
  ctx.fillRect(0, 0, 16, 72)
  ctx.fillStyle = '#16252d'
  ctx.font = 'bold 47px sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText('양산  160', 135, 54)
  const plate = { value: canvasMap(sheet, false) }
  const board = document.createElement('canvas')
  board.width = 384
  board.height = 72
  const sign = board.getContext('2d')!
  sign.fillStyle = '#0f1615'
  sign.fillRect(0, 0, 384, 72)
  sign.fillStyle = '#ffc15a'
  sign.font = 'bold 51px sans-serif'
  sign.textAlign = 'center'
  sign.fillText('양 산   순 환', 192, 55)
  const line = { value: canvasMap(board, false) }
  const night = { value: 0 }
  const lights = headlights(parent, night)
  const paint = new T.MeshPhongMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    shininess: 46,
    specular: 0x494c4f,
  })
  const base = 'varying float feature; varying float brake; varying vec2 tagUV;\n'
  paint.onBeforeCompile = (s) => {
    s.uniforms.night = night
    s.uniforms.plate = plate
    s.uniforms.busLine = line
    s.vertexShader =
      base +
      'attribute float part; attribute float stop; attribute float spin;\n' +
      s.vertexShader
        .replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        if(part>6.5&&part<7.5){
          float c=cos(spin),t=sin(spin);
          transformed.xy=mat2(c,-t,t,c)*(position.xy-uv)+uv;
        }
      `,
        )
        .replace(
          '#include <color_vertex>',
          `
      vColor = vec4(color,1.);
      feature=part; brake=stop;tagUV=uv;
      if(abs(part-1.)<.4)vColor.rgb*=instanceColor;
    `,
        )
    s.fragmentShader =
      base +
      'uniform float night;uniform sampler2D plate;uniform sampler2D busLine;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      if(feature>7.5){
        diffuseColor.rgb=texture2D(busLine,vec2(1.-tagUV.x,tagUV.y)).rgb;
        totalEmissiveRadiance+=diffuseColor.rgb*.75;
      }
      if(abs(feature-6.)<.4)diffuseColor.rgb=texture2D(plate,vec2(1.-tagUV.x,tagUV.y)).rgb;
      if(feature>.5&&feature<2.5){
        vec3 ray=inverseTransformDirection(reflect(-normalize(vViewPosition),normalize(vNormal)),viewMatrix);
        float outline=.145+.112*sin(ray.z*13.+.7*sin(ray.z*64.))+.105*sin(ray.x*29.)+.047*sin(ray.y*115.+ray.x*71.);
        float sky=smoothstep(outline-.047,outline+.06,ray.y);
        vec3 reflection=mix(vec3(.04,.057,.047),mix(vec3(.57,.72,.78),vec3(.105,.26,.48),max(ray.y,0.)),sky);
        float fresnel=pow(1.-abs(dot(normalize(vViewPosition),normalize(vNormal))),3.);
        float coat=feature<1.5?.047+.235*fresnel:.314+.345*fresnel;
        diffuseColor.rgb=mix(diffuseColor.rgb,reflection*.53,coat);
        totalEmissiveRadiance+=reflection*coat*(1.-night*.91)*.2;
      }
      if(abs(feature-2.)<.4){
        float glint=1.-abs(dot(normalize(vViewPosition),normalize(vNormal)));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.21,.32,.45),.08+.41*glint);
        totalEmissiveRadiance+=vec3(.94,.76,.48)*night*.044;
      }
      if(brake>=0.&&feature>2.5&&feature<5.5)totalEmissiveRadiance+=diffuseColor.rgb*((feature<3.5?2.5:.9)*night+(abs(feature-4.)<.4?brake*1.6:.11));
    `,
      )
  }
  const max = 512,
    groups = Array.from({ length: 8 }, (_, i) => {
      const g = buildBody(i % 4, i >= 4)
      const stop = new T.InstancedBufferAttribute(new Float32Array(max), 1)
      const spin = new T.InstancedBufferAttribute(new Float32Array(max), 1)
      g.setAttribute('spin', spin)
      g.setAttribute('stop', stop)
      const mesh = new T.InstancedMesh(g, paint, max)
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.receiveShadow = true
      mesh.frustumCulled = false
      mesh.name = 'vehicle-' + i
      group.add(mesh)
      return { mesh, stop, spin, ids: [] as string[] }
    })
  const shadow = new T.MeshBasicMaterial({
    color: 0x141018,
    transparent: true,
    opacity: 0.59,
    depthWrite: false,
  })
  shadow.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec2 shade;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nshade=uv*2.-1.;')
    s.fragmentShader =
      'varying vec2 shade;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.a*=1.-smoothstep(.38,1.,max(abs(shade.x),abs(shade.y)));',
      )
  }
  const parked = parkingFleet(parent, data, paint, shadow, buildBody)
  const contacts = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shadow, 640)
  contacts.frustumCulled = false
  contacts.name = 'tyre-shadows'
  parent.add(group, contacts)
  const matrix = new T.Matrix4(),
    fwd = new T.Vector3(),
    right = new T.Vector3(),
    up = new T.Vector3(),
    scale = new T.Vector3()
  let selected = ''
  const update = (a: number, c: T.Camera, center: T.Vector3, span: number) => {
    for (const fleet of groups) {
      fleet.mesh.count = 0
      fleet.ids.length = 0
    }
    const field = c instanceof T.PerspectiveCamera
    const eye = field ? c.position : center
    parked(eye, field ? 0 : span)
    contacts.count = 0
    lights.start(c, span)
    for (const v of traffic.active) {
      const s = v.sample(a),
        point = v.at(s),
        t = v.direction(s)
      const dist = (eye.x - point[0]) ** 2 + (eye.z - point[2]) ** 2
      lights.add(v, point, t, dist)
      const near = selected === v.id || (field ? dist < 170 * 170 : span < 480 && dist < 310 * 310)
      const g = groups[v.kind + (near ? 4 : 0)]
      const i = g.mesh.count++
      g.ids.push(v.id)
      fwd.fromArray(t).normalize()
      right.set(-t[2], 0, t[0])
      up.crossVectors(right, fwd).normalize()
      matrix.makeBasis(fwd, up, right)
      matrix.setPosition(point[0], point[1] + 0.049, point[2])
      g.mesh.setMatrixAt(i, matrix)
      g.mesh.setColorAt(i, ink(v.kind === 3 ? (v.serial % 2 ? 0x2895bc : 0x269e7a) : paints[v.paint]))
      g.stop.setX(i, v.brake ? 1 : 0)
      if (near) g.spin.setX(i, s / (v.kind > 1 ? 0.45 : 0.333))
      if (field ? dist < 270 * 270 : span < 1700) {
        matrix.scale(scale.set(v.model.length * 1.23, 1, v.model.width * 1.37))
        matrix.elements[13] += 0.024
        contacts.setMatrixAt(contacts.count++, matrix)
      }
    }
    lights.end()
    contacts.instanceMatrix.needsUpdate = true
    for (const { mesh, stop, spin } of groups) {
      mesh.visible = mesh.count > 0
      if (mesh.visible) {
        mesh.instanceMatrix.needsUpdate = true
        mesh.instanceColor!.needsUpdate = true
        stop.needsUpdate = true
        spin.needsUpdate = true
        mesh.boundingSphere = null
      }
    }
  }
  const visitBodies = (visit: (id: string, matrix: T.Matrix4, kind: number) => void) => {
    for (const [k, g] of groups.entries()) {
      for (let i = 0; i < g.mesh.count; i++) {
        g.mesh.getMatrixAt(i, matrix)
        visit(g.ids[i], matrix, k % 4)
      }
    }
  }
  return { group, night, lights, update, visitBodies, select: (id: string) => (selected = id) }
}
