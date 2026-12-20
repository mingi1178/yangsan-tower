import * as T from 'three'
import { Traffic, vehicles, paints } from '../sim/traffic'
import { Batch, ink, TAU } from './batch'
import { headlights } from './headlights'
import { canvasMap } from './architecture'
import { busBody, busBoards, busInterior } from './busBody'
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
  // Optional per-quad paint: row is the band between two rings; zone is 0 front
  // face, 1 front corner, 2 side, 3 back corner, 4 back face; a counts the
  // corner segments from the face (0) to the side (3). It returns [colour, part]
  // for the quad, or undefined to keep the loft's own colour and part.
  type Tint = (row: number, zone: number, a: number) => [number, number] | undefined
  const farZone = [
    [2, 0],
    [1, 1],
    [0, 0],
    [1, 1],
    [2, 0],
    [3, 1],
    [4, 0],
    [3, 1],
  ]
  const zoneOf = (j: number) => {
    if (!near) return farZone[j]
    if (j === 19) return [0, 0]
    if (j < 4) return [1, j]
    if (j === 4 || j === 14) return [2, 0]
    if (j < 9) return [3, 8 - j]
    if (j === 9) return [4, 0]
    return j < 14 ? [3, j - 10] : [1, 18 - j]
  }
  function loft(
    levels: number[][],
    col: number,
    id: number,
    closed = true,
    omitRight = false,
    tint?: Tint,
  ) {
    let prev: Point[] = []
    let row = -1
    for (const [height, back, front, width, trim] of levels) {
      row++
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
          if (!omitRight || j !== 4) {
            const [zone, a] = zoneOf(j)
            const [c, f] = tint?.(row - 1, zone, a) ?? [col, id]
            b.quad(prev[j], poly[j], poly[(j + 1) % count], prev[(j + 1) % count], c, 0.92, 1)
            mark(f)
          }
      prev = poly
    }
    if (closed) for (let j = 2; j < prev.length; j++) b.tri(prev[0], prev[j], prev[j - 1], col)
    mark(id)
  }
  const wheel = (x: number, z: number, rad: number) => {
    const side = Math.sign(z)
    const start = b.pos.length / 3
    if (!near) {
      if (tall) {
        box(x, rad, z * 0.902, rad * 1.8, rad * 1.84, 0.21, dark)
        return
      }
      // Octagonal tyre with a lighter face, so the far wheel is not a black slab.
      const edge = (i: number, j: number): Point => [
        x + rad * 0.96 * Math.cos((TAU * (i + 0.5)) / 8),
        rad + rad * 0.96 * Math.sin((TAU * (i + 0.5)) / 8),
        z * 0.902 + side * j,
      ]
      for (let i = 0; i < 8; i++) {
        b.quad(edge(i, -0.105), edge(i, 0.105), edge(i + 1, 0.105), edge(i + 1, -0.105), dark)
        b.tri(edge(i, 0.107), edge(i + 1, 0.107), [x, rad, z * 0.902 + side * 0.107], 0x2c3236)
      }
      mark(0)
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
    if (bus) {
      for (let i = 0; i < 14; i++) {
        b.quad(
          rim(i, 0.696, 0.048),
          rim(i, 0.575, 0.061),
          rim(i + 1, 0.575, 0.061),
          rim(i + 1, 0.696, 0.048),
          0xd6d9d6,
        )
        b.quad(
          rim(i, 0.575, 0.061),
          rim(i, 0.267, 0.058),
          rim(i + 1, 0.267, 0.058),
          rim(i + 1, 0.575, 0.061),
          i % 2 ? 0x899397 : 0xa6adaf,
        )
        b.tri(rim(i, 0.262, 0.063), rim(i + 1, 0.262, 0.063), rim(i, 0, 0.071), 0x354352)
        const ring = (i * Math.PI) / 7
        const at = (a: number): Point => [
          x + rad * 0.449 * Math.cos(ring) + 0.032 * Math.cos(a),
          rad + 0.008 + rad * 0.449 * Math.sin(ring) + 0.032 * Math.sin(a),
          z + side * 0.063,
        ]
        for (let j = 0; j < 5; j++)
          b.tri(
            at((j * TAU) / 5),
            at(((j + 1) * TAU) / 5),
            [
              x + rad * 0.449 * Math.cos(ring),
              rad + 0.008 + rad * 0.449 * Math.sin(ring),
              z + side * 0.063,
            ],
            0x172631,
          )
      }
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
      sill = suv ? 1.094 : 0.947
    // Lower body rings, as before: [height, back, front, half width, corner trim].
    const shape = [
      [0.195, -l + 0.166, l - 0.18, w - 0.095, 0.162],
      [0.322, -l + 0.052, l - 0.074, w - 0.036, 0.149],
      [0.458, -l - 0.017, l, w, 0.188],
      [0.624, -l + 0.012, l - 0.023, w, 0.207],
      [sill - 0.085, -l + 0.069, l - (suv ? 0.14 : 0.17), w - 0.034, 0.215],
      [sill - 0.027, -l + 0.139, l - 0.39, w - 0.076, 0.22],
      [sill, -l + 0.169, l - 0.81, w - 0.094, 0.225],
    ]
    const section = (levels: number[][], y: number) => {
      let i = 0
      while (i < levels.length - 2 && levels[i + 1][0] < y) i++
      const p = levels[i],
        q = levels[i + 1],
        t = Math.min(1, Math.max(0, (y - p[0]) / (q[0] - p[0])))
      return [1, 2, 3, 4].map((k) => p[k] + (q[k] - p[k]) * t)
    }
    // Two extra rings frame the lamp row, so lamps are paint on the skin.
    const lamp = suv ? [0.87, 0.97] : [0.745, 0.835]
    const rows = [
      ...shape.slice(0, 4),
      [lamp[0], ...section(shape, lamp[0])],
      [lamp[1], ...section(shape, lamp[1])],
      ...shape.slice(4),
    ]
    const sedanBody: Tint = (row, zone, a) => {
      if (row === 0 && zone === 2) return [0x353c41, 0]
      if (row === 0 && zone === 4) return [0x292c2e, 0]
      if (row >= 1 && row <= 3 && zone === 0) return [0x171b1d, 0]
      if (row === 4 && zone === 1 && a <= 2) return [0xe5f5fc, 3]
      if (row === 4 && zone === 3) return [0xd12b28, 4]
      if (row === 4 && zone === 4) return [0x8c1c22, 4]
      return undefined
    }
    const suvBody: Tint = (row, zone, a) => {
      if (row === 0) return zone === 0 || zone === 4 ? [0xa9b3b7, 0] : [0x1d2226, 0]
      if (zone === 0 && (row === 1 || row === 3 || row === 4)) return [0x171b1d, 0]
      if (row === 4 && zone === 1 && a <= 2) return [0xe5f5fc, 3]
      if (row >= 4 && row <= 6 && zone === 3) return [0xd12b28, 4]
      return undefined
    }
    loft(rows, 0xffffff, 1, true, false, suv ? suvBody : sedanBody)
    const glasshouse = suv
      ? [
          [sill - 0.04, -2.1, 1.255, w - 0.09, 0.16],
          [top - 0.12, -1.8, 0.66, w - 0.153, 0.15],
          [top, -1.7, 0.48, w - 0.195, 0.1],
        ]
      : [
          [sill - 0.04, -1.576, 1.202, w - 0.09, 0.15],
          [top - 0.12, -1.088, 0.66, w - 0.153, 0.14],
          [top, -0.88, 0.45, w - 0.195, 0.1],
        ]
    const roof = suv
      ? [
          [h - 0.03, -1.76, 0.36, w - 0.222, 0.11],
          [h, -1.65, 0.18, w - 0.287, 0.1],
        ]
      : [
          [h - 0.03, -0.78, 0.33, w - 0.222, 0.11],
          [h, -0.58, 0.11, w - 0.287, 0.1],
        ]
    // Pillars are body-coloured strips of the glass shell, not separate bars.
    const pillars: Tint = (_row, zone, a) =>
      (zone === 1 && (a === 1 || a === 2)) || zone === 3 ? [0xfdfcfa, 1] : undefined
    loft(glasshouse, glass, 2, false, false, pillars)
    loft([glasshouse[2], ...roof], 0xfdfcfa, 1)
    // Flush decals sit 9 mm off the skin and get a depth bias in the shader
    // (part + 0.25). u is z on the front/back and x on the sides: u0 is its
    // range at y0 and u1 at y1, the same unless the decal is a trapezoid.
    // s picks the side of a side decal; front and back decals take signed z.
    const GAP = 0.009
    function decal(
      levels: number[][],
      face: 'front' | 'back' | 'side',
      s: number,
      y0: number,
      y1: number,
      u0: [number, number],
      color: number,
      part = 0,
      u1 = u0,
    ) {
      const cuts = [y0, ...levels.map((v) => v[0]).filter((y) => y > y0 + 1e-4 && y < y1 - 1e-4), y1]
      const u = (y: number, i: 0 | 1) => u0[i] + ((u1[i] - u0[i]) * (y - y0)) / (y1 - y0)
      const at = (y: number, i: 0 | 1): Point => {
        const [bk, fr, wd] = section(levels, y)
        if (face === 'front') return [fr + GAP, y, u(y, i)]
        if (face === 'back') return [bk - GAP, y, u(y, i)]
        return [u(y, i), y, s * (wd + GAP)]
      }
      for (let k = 0; k + 1 < cuts.length; k++)
        b.quad(at(cuts[k], 0), at(cuts[k + 1], 0), at(cuts[k + 1], 1), at(cuts[k], 1), color)
      mark(part + 0.25)
    }
    function flat(x0: number, x1: number, z0: number, z1: number, color: number) {
      b.quad(
        [x0, sill + GAP, z0],
        [x1, sill + GAP, z0],
        [x1, sill + GAP, z1],
        [x0, sill + GAP, z1],
        color,
      )
      mark(0.25)
    }
    function arch(xa: number, s: number, r0: number, r1: number, color: number, part = 0) {
      const p = (r: number, k: number): Point => {
        const t = (k * Math.PI) / 9,
          y = 0.341 + r * Math.sin(t)
        return [xa + r * Math.cos(t), y, s * (section(shape, y)[2] + GAP)]
      }
      for (let k = 0; k < 9; k++) b.quad(p(r0, k), p(r1, k), p(r1, k + 1), p(r0, k + 1), color)
      mark(part + 0.25)
    }
    // Number plates, front and rear, on both models.
    decal(shape, 'front', 1, 0.468, 0.614, [-0.26, 0.26], 0xffffff, 6)
    decal(shape, 'back', 1, 0.468, 0.614, [0.26, -0.26], 0xffffff, 6)
    // The far model keeps what shows at a distance: rear indicators, high stop
    // lamp, door mirrors and the SUV roof rails.
    // Rear indicator: [y0, y1, inner z, outer z].
    const [indY0, indY1, indZ0, indZ1] = suv ? [0.975, 1.0, 0.58, 0.7] : [0.775, 0.805, 0.44, 0.6]
    const indicator = (s: number) =>
      decal(shape, 'back', s, indY0, indY1, [s * indZ0, s * indZ1], 0xffc080, 5)
    const stopLamp = () =>
      decal(glasshouse, 'back', 1, top - 0.04, top - 0.015, [-0.2, 0.2], 0xdb141b, 4)
    // Door mirror position: [x, inner z, outer z].
    const mx = suv ? [0.99, 0.915, 1.045] : [0.91, 0.875, 0.995]
    const rail = (s: number) => box(-0.725, h + 0.019, s * 0.605, 1.65, 0.046, 0.04, dark)
    // Door mirror: a short dark stalk on the door skin and a wedge-shaped housing
    // whose glass face looks back and in. The far model keeps a plain block.
    const mirror = (s: number) => {
      const [x, u0, u1] = mx
      if (!near) {
        box(
          x - 0.005,
          sill + 0.085,
          (s * (u0 - 0.075 + u1)) / 2,
          0.12,
          0.09,
          u1 - u0 + 0.075,
          0xffffff,
          1,
        )
        return
      }
      const plan = [
        [-0.045, u0],
        [0.065, u0],
        [0.04, u1 - 0.025],
        [0.005, u1],
        [-0.075, u1],
      ]
      const uc = (u0 + u1) / 2
      const ring = (k: number, y: number): Point[] =>
        plan.map(([a, u]) => [x + a * k, sill + y, s * (uc + (u - uc) * k)])
      const [r0, r1, r2] = [ring(0.78, 0.035), ring(1, 0.07), ring(0.86, 0.135)]
      box(x - 0.01, sill + 0.05, (s * (u0 - 0.1 + u0 + 0.01)) / 2, 0.05, 0.035, 0.11, 0x22282c)
      for (let j = 0; j < 5; j++) b.quad(r0[j], r1[j], r1[(j + 1) % 5], r0[(j + 1) % 5], 0x22282c)
      for (let j = 2; j < 5; j++) b.tri(r0[0], r0[j], r0[j - 1], 0x22282c)
      mark(0)
      for (let j = 0; j < 5; j++) b.quad(r1[j], r2[j], r2[(j + 1) % 5], r1[(j + 1) % 5], 0xffffff)
      for (let j = 2; j < 5; j++) b.tri(r2[0], r2[j], r2[j - 1], 0xffffff)
      mark(1)
      // Glass inset in the rear face (edge 4 to 0), pushed 2 mm back.
      const at = (p: number, q: number): Point => {
        const lo = r1[4].map((v, i) => v + (r1[0][i] - v) * p),
          hi = r2[4].map((v, i) => v + (r2[0][i] - v) * p)
        return [
          lo[0] + (hi[0] - lo[0]) * q - 0.002,
          lo[1] + (hi[1] - lo[1]) * q,
          lo[2] + (hi[2] - lo[2]) * q,
        ]
      }
      b.quad(at(0.1, 0.12), at(0.1, 0.88), at(0.9, 0.88), at(0.9, 0.12), glass)
      mark(2.25)
    }
    if (!near) {
      for (const s of [-1, 1]) {
        indicator(s)
        if (suv) rail(s)
        mirror(s)
      }
      stopLamp()
    } else {
      const handleY = sill - 0.124,
        handleZ = section(shape, handleY)[2] + 0.006
      const handle = (x: number, s: number) =>
        box(x, handleY, s * handleZ, 0.16, 0.03, 0.022, chrome, 0.25)
      // Shark-fin antenna at the rear edge of the flat roof.
      const fin = (x0: number, x1: number) => {
        const A: Point = [x1, h, 0],
          B: Point = [x0 + 0.03, h + 0.065, 0],
          C: Point = [x0, h, 0],
          L: Point = [(x0 + x1) / 2, h, -0.022],
          R: Point = [(x0 + x1) / 2, h, 0.022]
        b.tri(A, L, B, 0xfdfcfa)
        b.tri(L, C, B, 0xfdfcfa)
        b.tri(A, B, R, 0xfdfcfa)
        b.tri(R, B, C, 0xfdfcfa)
        mark(1)
      }
      const lip = () => {
        const y1 = sill + 0.022
        b.quad(
          [-1.98, sill, -0.59],
          [-2.105, y1, -0.59],
          [-2.105, y1, 0.59],
          [-1.98, sill, 0.59],
          0xffffff,
        )
        b.quad(
          [-2.105, y1, -0.59],
          [-2.105, sill, -0.59],
          [-2.105, sill, 0.59],
          [-2.105, y1, 0.59],
          0xffffff,
        )
        b.tri([-1.98, sill, -0.59], [-2.105, sill, -0.59], [-2.105, y1, -0.59], 0xffffff)
        b.tri([-1.98, sill, 0.59], [-2.105, y1, 0.59], [-2.105, sill, 0.59], 0xffffff)
        mark(1.25)
      }
      const tail = 0xb4c1c4,
        slat = 0x586063,
        line = 0x2a3034
      const doorTop = sill - 0.03
      // Inner headlamp part: z range at the bottom and at the top of the lamp row.
      const [lampLow, lampHigh]: [number, number][] = suv
        ? [
            [0.52, 0.7262],
            [0.52, 0.7153],
          ]
        : [
            [0.42, 0.6866],
            [0.42, 0.6708],
          ]
      for (const s of [-1, 1]) {
        mirror(s)
        handle(suv ? 0.03 : -0.02, s)
        handle(suv ? -1.1 : -0.98, s)
        if (suv) rail(s)
        // Wheel arches: dark well and, on the sedan, a painted lip.
        for (const axle of [-l * 0.613, l * 0.603]) {
          arch(axle, s, 0.338, suv ? 0.44 : 0.395, 0x1d2226)
          if (!suv) arch(axle, s, 0.395, 0.41, 0xdddddf, 1)
        }
        // Door and belt lines.
        if (suv) {
          decal(shape, 'side', s, 0.322, doorTop, [0.966, 0.974], line)
          decal(shape, 'side', s, 0.322, doorTop, [-0.164, -0.156], line)
          decal(shape, 'side', s, 0.664, doorTop, [-1.144, -1.136], line, 0, [-1.404, -1.396])
          decal(shape, 'side', s, sill - 0.015, sill - 0.001, [-1.85, 1.0], chrome)
          decal(glasshouse, 'side', s, sill, top, [-0.2025, -0.1175], 0x14191d)
          decal(glasshouse, 'side', s, sill, top, [-1.48, -1.4], 0x14191d, 0, [-1.177, -1.097])
        } else {
          decal(shape, 'side', s, 0.322, doorTop, [0.946, 0.954], line)
          decal(shape, 'side', s, 0.322, doorTop, [-0.204, -0.196], line)
          decal(shape, 'side', s, 0.6, doorTop, [-1.074, -1.066], line, 0, [-1.204, -1.196])
          decal(shape, 'side', s, sill - 0.015, sill - 0.001, [-1.3, 0.95], chrome)
          decal(glasshouse, 'side', s, sill, top, [-0.24, -0.16], 0x14191d)
        }
        // Front: lamp inner part, fog lens, grille slats.
        const sg = (r: [number, number]): [number, number] => [s * r[0], s * r[1]]
        decal(shape, 'front', s, lamp[0], lamp[1], sg(lampLow), 0xe5f5fc, 3, sg(lampHigh))
        decal(shape, 'front', s, 0.37, 0.41, sg([0.6, 0.71]), 0xd3dad7)
        if (suv) {
          for (const y of [0.66, 0.7, 0.74, 0.78, 0.82])
            decal(shape, 'front', s, y, y + 0.012, [0, s * 0.7], slat)
        } else {
          for (const y of [0.5, 0.54, 0.58])
            decal(shape, 'front', s, y, y + 0.012, sg([0.29, 0.7]), slat)
          for (const y of [0.655, 0.7]) decal(shape, 'front', s, y, y + 0.012, sg([0.08, 0.66]), slat)
        }
        // Rear: indicator, plate frame, reflector, exhaust tip.
        indicator(s)
        decal(shape, 'back', s, 0.4, 0.43, sg([0.56, 0.7]), 0xc42a28)
        decal(shape, 'back', s, 0.24, 0.29, sg([0.44, 0.62]), suv ? 0x22272a : 0x68737a)
        decal(shape, 'back', s, 0.468, 0.614, [s * 0.26, s * 0.272], 0x262c32)
      }
      // Front centre: badge, the chrome strip linking the headlamps and, on the
      // sedan, the lower grille.
      const link = suv ? 0.52 : 0.42
      decal(shape, 'front', 1, suv ? 0.895 : 0.645, suv ? 0.945 : 0.69, [-0.06, 0.06], chrome)
      decal(shape, 'front', 1, suv ? 0.972 : 0.785, suv ? 0.982 : 0.797, [-link, link], chrome)
      if (!suv) {
        for (const y of [0.352, 0.392, 0.432])
          decal(shape, 'front', 1, y, y + 0.012, [-0.55, 0.55], slat)
        decal(shape, 'front', 1, 0.262, 0.276, [-0.55, 0.55], chrome)
      }
      // Rear centre.
      decal(shape, 'back', 1, 0.459, 0.468, [-0.272, 0.272], 0x262c32)
      decal(shape, 'back', 1, 0.614, 0.623, [-0.272, 0.272], 0x262c32)
      decal(shape, 'back', 1, suv ? 0.905 : 0.84, suv ? 0.921 : 0.856, [-0.55, 0.55], tail)
      decal(shape, 'back', 1, suv ? 0.935 : 0.69, suv ? 0.975 : 0.73, [-0.06, 0.06], chrome)
      decal(shape, 'back', 1, 0.672, 0.68, [-0.62, 0.62], 0x1e2227)
      decal(shape, 'back', 1, 0.355, 0.367, [-0.52, 0.52], chrome)
      // Backlight: high stop lamp, defroster lines.
      stopLamp()
      for (let j = 0; j < 9; j++) {
        const y = sill + (suv ? 0.06 + 0.045 * j : 0.035 + 0.033 * j),
          z = (suv ? 0.62 : 0.6) - (0.05 * j) / 8
        decal(glasshouse, 'back', 1, y, y + 0.005, [-z, z], 0x65757d)
      }
      if (suv) decal(glasshouse, 'back', 1, sill + 0.03, sill + 0.045, [-0.3, 0.13], dark)
      else {
        lip()
        flat(-1.568, -1.56, -0.62, 0.62, line)
        for (const s of [-1, 1]) flat(-2.1, -1.568, s * 0.616, s * 0.624, line)
      }
      fin(suv ? -1.55 : -0.55, suv ? -1.37 : -0.37)
    }
  } else {
    if (bus) {
      busBody(b, box, loft, mark, near, l, w)
    } else {
      box(0, 0.538, 0, l * 1.98, 0.364, w * 1.77, 0x363f46)
      box(-0.96, 1.92, 0, 4.57, 2.248, 2.135, 0xdfdfd9)
      box(2.29, 0.9525, 0, 1.93, 1.091, 2.06, 0xffffff, 1)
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
    if (!bus || !near)
      for (const s of [-1, 1]) {
        box(-l, 0.66, s * (w - 0.2), 0.086, 0.183, 0.305, 0xef4232, 4)
        box(l, 0.781, s * (w - 0.24), 0.092, 0.195, 0.379, 0xffefa5, 3)
      }
  }
  for (const s of [-1, 1]) {
    wheel(-l * 0.613, w * s, tall ? 0.45 : 0.333)
    wheel(l * 0.603, w * s, tall ? 0.45 : 0.333)
  }
  // Trucks and buses: rear bar and, close up, number plates (car plates are decals).
  if (tall) {
    box(-l - 0.066, 0.549, 0, 0.03, 0.144, 0.522, 0xe4ae35)
    if (near)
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
  const cabin = { value: busInterior() }
  const line = busBoards(traffic.net.buses ?? [])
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
    s.uniforms.lineHeight = { value: 1 / Math.max(1, line.rows.size) }
    s.uniforms.cabin = cabin
    s.vertexShader =
      base +
      'attribute float part; attribute vec3 stop; attribute float spin; uniform float lineHeight;\n' +
      s.vertexShader
        .replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        if(part>8.5&&part<9.5){
          float angle=stop.y*1.456*uv.y;
          float c=cos(angle),t=sin(angle);
          vec2 hinge=vec2(uv.x,1.235);
          transformed.xz=mat2(c,t,-t,c)*(position.xz-hinge)+hinge;
        }
        if(part==10.) transformed.z+=stop.y*.15;
        if(part>6.5&&part<7.5){
          float c=cos(spin),t=sin(spin);
          transformed.xy=mat2(c,-t,t,c)*(position.xy-uv)+uv;
        }
      `,
        )
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
        if(part<6.5&&fract(part)>.1) gl_Position.z-=4.8e-7*gl_Position.w;`,
        )
        .replace(
          '#include <color_vertex>',
          `
      vColor = vec4(color,1.);
      feature=(part>9.1&&part<9.5)?2.:part; brake=stop.x;tagUV=uv;
      if(part==10.||part==13.) brake=stop.y;
      if(part==8.) tagUV.y=stop.z+(uv.y-.5)*lineHeight;
      if(abs(part-1.)<.4)vColor.rgb*=instanceColor;
    `,
        )
    s.fragmentShader =
      base +
      'uniform float night;uniform sampler2D cabin;uniform sampler2D plate;uniform sampler2D busLine;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      if(abs(feature-8.)<.4){
        diffuseColor.rgb=texture2D(busLine,vec2(1.-tagUV.x,tagUV.y)).rgb;
        totalEmissiveRadiance+=diffuseColor.rgb*.75;
      }
      if(feature==10.||feature==13.)
        totalEmissiveRadiance+=diffuseColor.rgb*vec3(1.,.86,.63)*(.21+.77*brake)*night;
      if(feature>10.5&&feature<12.5){
        vec2 p=clamp(tagUV,.008,.992);
        p.x=feature>11.5?.5*p.x:(feature>11.1?.75:.5)+p.x*.25;
        vec3 inside=texture2D(cabin,p).rgb;
        diffuseColor.rgb=inside*.63;
        totalEmissiveRadiance+=inside*vec3(1.,.88,.71)*(.1+.78*night);
      }
      if(abs(feature-6.)<.4)diffuseColor.rgb=texture2D(plate,vec2(1.-tagUV.x,tagUV.y)).rgb;
      if((feature>.5&&feature<2.5)||(feature>10.5&&feature<12.5)){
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
      const stop = new T.InstancedBufferAttribute(new Float32Array(max * 3), 3)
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
  const frustum = new T.Frustum(),
    vp = new T.Matrix4(),
    body = new T.Sphere()
  const update = (a: number, c: T.Camera, center: T.Vector3, span: number, view?: T.Camera) => {
    if (view)
      frustum.setFromProjectionMatrix(
        vp.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse),
      )
    for (const fleet of groups) {
      fleet.mesh.count = 0
      fleet.ids.length = 0
    }
    const field = c instanceof T.PerspectiveCamera
    const eye = field ? c.position : center
    parked(eye, field ? 0 : span, !!view)
    contacts.count = 0
    lights.start(c, span)
    for (const v of traffic.active) {
      const s = v.sample(a),
        point = v.at(s),
        t = v.direction(s)
      if (!field && Math.max(Math.abs(point[0]), Math.abs(point[2])) > 1000) continue
      if (view && selected !== v.id) {
        body.center.fromArray(point)
        body.radius = v.model.length + 3
        if (!frustum.intersectsSphere(body)) continue
      }
      const dist = (eye.x - point[0]) ** 2 + (eye.z - point[2]) ** 2
      lights.add(v, point, t, dist)
      const near =
        selected === v.id ||
        (view
          ? (field || span < 160) && dist < 85 * 85
          : field
            ? dist < 170 * 170
            : span < 480 && dist < 310 * 310)
      const g = groups[v.kind + (near ? 4 : 0)]
      const i = g.mesh.count++
      g.ids.push(v.id)
      fwd.fromArray(t).normalize()
      right.set(-t[2], 0, t[0])
      up.crossVectors(right, fwd).normalize()
      matrix.makeBasis(fwd, up, right)
      matrix.setPosition(point[0], point[1] + 0.049, point[2])
      g.mesh.setMatrixAt(i, matrix)
      g.mesh.setColorAt(i, ink(v.kind === 3 ? 0x00978d : paints[v.paint]))
      const trip = v.bus
      g.stop.setXYZ(
        i,
        v.brake ? 1 : 0,
        trip ? trip.previous + (trip.door - trip.previous) * a : 0,
        trip ? (line.rows.get(trip.service) ?? 0.5) : 0.5,
      )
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
