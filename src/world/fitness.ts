import { local, TAU } from './batch'
import type { Kit } from './buildingKit'
import type { Point } from '../model'

const steel = 0x97a9ad,
  blue = 0x327588,
  yellow = 0xe99d2b,
  grip = 0x304047,
  mat = 0x8c4442

/** The register identifies a machine or a pair of functions on a common
 * frame. Pitch and order along the path are estimates, not survey points. */
export function exerciseRow(
  k: Kit,
  {
    x,
    z,
    deg,
    items,
    pitch = 2.85,
  }: { x: number; z: number; deg: number; items: string[]; pitch?: number },
) {
  const a = (deg * Math.PI) / 180
  items.forEach((kind, j) => {
    const [u, , v] = local(x, 0, z, a, pitch * (j - (items.length - 1) / 2), 0)
    machine(k, u, v, a, kind)
  })
}

function machine(k: Kit, x: number, z: number, a: number, kind: string) {
  const y = k.height(x, z)
  const at = (i: number, h: number, j: number) => local(x, y + h, z, a, i, j)
  const box = (i: number, h: number, j: number, w: number, b: number, d: number, color: number) =>
    k.solid.box(...at(i, h, j), w, b, d, color, a)
  const bar = (l: Point, r: Point, w = 0.065, c = steel) => k.solid.beam(l, r, w, c, w, true)
  const pole = (i: number, j: number, h: number, radius = 0.082) => {
    const [px, , pz] = at(i, 0, j)
    const base = k.height(px, pz)
    k.solid.cylinder(px, base - 0.12, pz, radius, y + h - base + 0.12, blue, 7, radius, false)
    k.solid.cylinder(px, base - 0.04, pz, radius * 1.85, 0.218, grip, 8, radius * 1.41)
    k.detail.cylinder(px, base + 0.126, pz, radius * 1.61, 0.028, steel, 8)
    k.solid.cylinder(...at(i, h - 0.012, j), radius * 1.09, 0.075, yellow, 8, radius * 0.5)
  }
  const handle = (l: Point, r: Point) => bar(l, r, 0.054, grip)
  const sides = [-1, 1]
  const stop = (u: number, v: number, w: number, d: number, h: number) => {
    const span = Math.max(0.012, (w - d) / 2),
      length = Math.max(0, (d - w) / 2)
    k.obstacles.add(
      'fitness',
      at(u - span, 0, v - length),
      at(u + span, 0, v + length),
      Math.min(w, d),
      -0.21,
      h,
    )
  }
  if (kind === 'roller' || kind === 'stretch') {
    const back = kind === 'stretch'
    pole(0, -0.38, 1.79, 0.107)
    for (const s of sides) {
      const u = 0.482 * s
      bar(at(0, 1.63, -0.38), at(u, 1.63, -0.17), 0.089, yellow)
      bar(at(u, 1.63, -0.17), at(u, 0.677, -0.17), 0.075)
      bar(at(u, 0.677, -0.17), at(0, 0.447, -0.38), 0.079)
      bar(at(u, 1.22, -0.17), at(u, 1.11, 0.636), 0.061, blue)
      handle(at(u, 1.14, 0.45), at(u, 1.304, 0.644))
    }
    for (let i = 0; i < 8; i++) {
      const y = 0.735 + i * 0.118,
        v = -0.163 + (back ? 0.32 : 0.068) * Math.sin((i * Math.PI) / 7)
      bar(at(-0.482, y, -0.17), at(-0.321, y, v), 0.037)
      bar(at(0.482, y, -0.17), at(0.321, y, v), 0.037)
      bar(at(-0.351, y, v), at(0.351, y, v), 0.097, back ? mat : yellow)
      for (const s of sides)
        for (const t of [0.102, 0.176, 0.25])
          bar(at(t * s - 0.022, y, v), at(t * s + 0.022, y, v), 0.111, back ? grip : blue)
    }
    stop(0, 0.087, 1.03, 1.1, 1.79)
    return
  }
  if (kind === 'ride') {
    pole(0, 0.4, 1.12, 0.104)
    bar(at(0, 0.63, 0.33), at(0, 0.69, -0.378), 0.153, yellow)
    bar(at(0, 0.69, -0.378), at(0, 0.837, -0.483), 0.093)
    box(0, 0.847, -0.43, 0.374, 0.12, 0.431, mat)
    bar(at(0, 1.12, 0.403), at(0, 1.17, 0.18), 0.063)
    handle(at(-0.36, 1.17, 0.18), at(0.36, 1.17, 0.18))
    for (const s of sides) {
      bar(at(0, 0.46, 0.4), at(s * 0.246, 0.235, 0.56), 0.053)
      box(s * 0.207, 0.238, 0.573, 0.184, 0.052, 0.329, grip)
    }
    stop(0, 0.013, 0.752, 1.394, 1.23)
    return
  }
  if (kind === 'bar' || kind === 'ladder') {
    const steps = kind === 'ladder'
    const span = steps ? 0.849 : 0
    for (const s of sides)
      for (const v of steps ? [-span, span] : [0]) {
        pole(s * 0.886, v, 2.236)
        stop(s * 0.886, v, 0.273, 0.29, 2.24)
      }
    for (const v of steps ? [-span, span] : [0]) bar(at(-0.88, 2.176, v), at(0.88, 2.176, v), 0.054)
    if (steps) {
      for (let i = -3; i <= 3; i++)
        bar(at(0.268 * i, 2.16, -span), at(0.268 * i, 2.16, span), 0.05, i % 2 ? yellow : steel)
      for (const s of sides)
        for (const h of [0.481, 0.897]) bar(at(s * 0.89, h, -span), at(s * 0.89, h, span), 0.063, steel)
    } else {
      bar(at(-0.884, 0.437, 0), at(-0.556, 0.437, 0), 0.102, yellow)
      box(-0.617, 0.5, 0, 0.241, 0.071, 0.26, grip)
    }
    return
  }
  if (kind === 'parallel') {
    for (const s of sides) {
      for (const t of sides) pole(0.313 * s, 0.762 * t, 1.297, 0.067)
      bar(at(s * 0.313, 1.37, -1.052), at(s * 0.313, 1.37, 1.052), 0.069)
      stop(s * 0.313, 0, 0.179, 2.17, 1.4)
    }
    return
  }
  if (kind === 'glide' || kind === 'wave' || kind === 'step') {
    const wave = kind === 'wave',
      crank = kind === 'step'
    for (const s of sides) {
      const u = 0.627 * s,
        v = wave ? 0 : 0.257 * s,
        h = crank ? 0.281 + 0.088 * s : 0.169
      pole(u, 0, 1.389)
      bar(at(u, 1.023, 0), at(s * 0.468, h, v), 0.088, yellow)
      bar(at(s * 0.468, h, v), at(s * 0.162, h, v), 0.087, blue)
      bar(at(u, 1.26, 0), at(u, 1.162, -0.429))
      bar(at(u, 1.021, 0), at(s * 0.453, 1.021, 0), 0.142, steel)
      if (crank) {
        bar(at(s * 0.39, h, v), at(s * 0.326, 1.307, v - 0.388), 0.064)
        handle(at(s * 0.326, 1.29, v - 0.383), at(s * 0.317, 1.531, v - 0.428))
      }
      box(s * 0.175, h + 0.06, v, 0.283, 0.073, 0.518, grip)
      for (const d of [-0.155, 0, 0.155]) box(s * 0.175, h + 0.101, v + d, 0.223, 0.012, 0.026, steel)
    }
    handle(at(-0.658, 1.162, -0.429), at(0.658, 1.162, -0.429))
    stop(0, 0, 1.498, 0.932, 1.49)
    return
  }
  if (kind === 'situp' || kind === 'invert') {
    const tip = kind === 'invert'
    const back = (t: number, u = 0) =>
      at(u, tip ? 0.47 + 1.24 * t : 0.621 - 0.34 * t, -0.687 + (tip ? 0.98 : 1.58) * t)
    for (const s of sides) {
      for (const v of [-0.658, 0.453])
        bar(at(s * 0.461, -0.119, v), at(s * 0.461, tip ? 1.217 : 0.481, -0.05), 0.102, blue)
      bar(at(s * 0.461, tip ? 1.21 : 0.466, -0.05), back(0.523, s * 0.201), 0.075)
      if (tip) handle(at(s * 0.463, 0.943, -0.187), at(s * 0.463, 1.374, -0.548))
    }
    k.solid.beam(back(0), back(1), 0.465, mat, 0.107, true)
    for (const t of tip ? [0.094, 0.167] : [0.048]) {
      const [px, h, pz] = back(t)
      bar(local(px, h + 0.165, pz, a, -0.332, 0), local(px, h + 0.165, pz, a, 0.332, 0), 0.109, grip)
      bar([px, h, pz], [px, h + 0.178, pz], 0.063, yellow)
    }
    if (tip) k.solid.beam(back(0.86), back(0.989), 0.331, grip, 0.176, true)
    stop(0, 0, 1.02, 1.685, tip ? 1.766 : 0.778)
    return
  }
  if (kind === 'disc') {
    pole(0, 0, 1.115, 0.113)
    for (const s of sides) {
      bar(at(0, 0.89, 0), at(0, 1.02, s * 0.41))
      handle(at(-0.437, 1.02, s * 0.41), at(0.437, 1.02, s * 0.41))
      k.solid.cylinder(...at(0, -0.136, s * 0.686), 0.194, 0.317, grip, 8)
      k.solid.cylinder(...at(0, 0.174, s * 0.686), 0.396, 0.071, yellow, 14)
      k.detail.cylinder(...at(0, 0.244, s * 0.686), 0.343, 0.015, blue, 14)
    }
    stop(0, 0, 0.854, 2.182, 1.18)
    return
  }
  if (kind === 'pulley') {
    pole(0, -0.346, 2.518, 0.11)
    bar(at(0, 2.279, -0.346), at(0, 2.468, 0.364), 0.104)
    bar(at(-0.55, 2.444, 0.339), at(0.55, 2.444, 0.339), 0.094, yellow)
    for (const s of sides) {
      const u = 0.462 * s,
        h = 1.59 + 0.261 * s
      bar(at(u, 2.558, 0.33), at(u, 2.35, 0.33), 0.134, blue)
      bar(at(u, 2.446, 0.324), at(u, h, 0.324), 0.023, grip)
      for (const t of sides) bar(at(u, h, 0.324), at(u + 0.116 * t, h - 0.136, 0.324), 0.028, yellow)
      handle(at(u - 0.126, h - 0.136, 0.324), at(u + 0.126, h - 0.136, 0.324))
    }
    stop(0, -0.346, 0.262, 0.268, 2.62)
    return
  }
  if (kind === 'press') {
    pole(0, -0.416, 2.038, 0.117)
    box(0, 0.55, 0.012, 0.432, 0.102, 0.458, mat)
    box(0, 0.945, -0.229, 0.384, 0.653, 0.112, mat)
    bar(at(0, 0.357, -0.411), at(0, 0.49, 0.146), 0.124)
    for (const s of sides) {
      bar(at(0, 1.883, -0.392), at(s * 0.489, 1.799, 0.138), 0.082, yellow)
      bar(at(s * 0.489, 1.799, 0.138), at(s * 0.489, 1.406, 0.389), 0.077, yellow)
      handle(at(s * 0.559, 1.406, 0.389), at(s * 0.24, 1.406, 0.389))
      bar(at(0, 0.243, -0.437), at(s * 0.219, 0.144, 0.789), 0.074)
      box(s * 0.212, 0.191, 0.762, 0.234, 0.069, 0.219, grip)
    }
    stop(0, 0.107, 0.878, 1.474, 2.09)
    return
  }
  if (kind !== 'wheel') throw new Error('Unknown outdoor fitness frame ' + kind)
  pole(0, -0.268, 1.673, 0.107)
  for (const s of sides) {
    const u = 0.481 * s
    const ring = (i: number) =>
      at(u + 0.393 * Math.cos((i * TAU) / 14), 1.261 + 0.393 * Math.sin((i * TAU) / 14), 0.179)
    bar(at(0, 1.293, -0.271), at(u, 1.261, 0.178), 0.103)
    for (let i = 0; i < 14; i++) bar(ring(i), ring(i + 1), 0.047, yellow)
    for (const i of [1, 6, 11]) bar(at(u, 1.261, 0.178), ring(i), 0.051, blue)
    handle(ring(11), at(u + 0.093, 0.871, 0.338))
  }
  stop(0, 0, 1.638, 0.538, 1.764)
}
