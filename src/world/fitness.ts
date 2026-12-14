import { local, TAU } from './batch'
import type { Kit } from './buildingKit'
import type { Point } from '../model'
import { court } from './musicSite'

const steel = 0x97a9ad,
  grip = 0x304047,
  mat = 0x8c4442
const park = { blue: 0x327588, yellow: 0xe99d2b },
  // The machines beside the fountain are lilac in the earlier photo study.
  fountain = { blue: 0x6e6994, yellow: 0xa49fc4 }
type Tone = typeof park
export type FitnessKit = Pick<Kit, 'solid' | 'detail' | 'height'> & {
  obstacles: Pick<Kit['obstacles'], 'add'>
}
export type ExerciseRow = {
  x: number
  z: number
  deg: number
  items: string[]
  pitch?: number
  deck?: boolean
}

/** Distance from the common column to the local origin of each function. */
const reach: Record<string, number> = {
  roller: 0.47,
  stretch: 0.47,
  pulley: 0.436,
  press: 0.506,
  pull: 0.506,
  wheel: 0.358,
  disc: 0,
  legs: 0,
  glide: 0.62,
  step: 0.62,
  wave: 0.62,
  situp: 0.83,
}

/** The register identifies a machine or a pair of functions on a common
 * frame. Pitch and order along the path are estimates, not survey points. */
export function exerciseRow(kit: FitnessKit, { x, z, deg, items, pitch = 2.85, deck }: ExerciseRow) {
  const a = (deg * Math.PI) / 180
  // Rubber pads lie on the fountain terrace, above the natural ground.
  const k = deck ? { ...kit, height: () => court.ground + 0.047 } : kit
  const tone = deck ? fountain : park
  items.forEach((kind, j) => {
    const [u, , v] = local(x, 0, z, a, pitch * (j - (items.length - 1) / 2), 0)
    if (deck) k.solid.box(u, court.ground - 0.026, v, 2.682, 0.146, 2.87, 0x859080, a)
    const parts = kind.split('+')
    if (parts.length === 1) return machine(k, u, v, a, kind, tone)
    if (parts.length > 2) throw new Error('A shared frame has two sides: ' + kind)
    column(k, u, v, a, parts.includes('pulley') ? 2.45 : 2.03, tone)
    parts.forEach((part, i) => {
      if (!(part in reach)) throw new Error('No shared frame for ' + part)
      const angle = a + i * Math.PI
      const [m, , n] = local(u, 0, v, angle, 0, reach[part])
      machine(k, m, n, angle, part, tone, true)
    })
  })
}

/** Twin posts with the instruction board between them. A function hangs
 * on each face, as on the common park machines, and counts as one unit. */
function column(k: FitnessKit, x: number, z: number, a: number, h: number, { blue, yellow }: Tone) {
  const y = k.height(x, z)
  const at = (i: number, t: number, j: number) => local(x, y + t, z, a, i, j)
  k.solid.box(...at(0, 0.01, 0), 0.67, 0.19, 0.31, grip, a)
  for (const s of [-1, 1]) k.solid.cylinder(...at(s * 0.209, -0.12, 0), 0.066, h + 0.05, blue, 9)
  k.solid.box(...at(0, h - 0.085, 0), 0.584, 0.17, 0.217, yellow, a)
  k.solid.box(...at(0, h + 0.023, 0), 0.43, 0.052, 0.163, yellow, a)
  k.solid.box(...at(0, 1.155, 0), 0.322, 1.07, 0.052, 0x3d5560, a)
  for (const s of [-1, 1]) {
    // A pale title and two small figures on the dark instruction sheet.
    k.detail.box(...at(0, 1.603, s * 0.029), 0.274, 0.085, 0.007, 0xe9ebe1, a)
    for (const t of [1.357, 1.117])
      k.detail.box(...at(0, t, s * 0.029), 0.112, 0.151, 0.007, 0x9db6b9, a)
    k.detail.box(...at(0, 0.853, s * 0.029), 0.223, 0.039, 0.007, 0xb9c4bd, a)
  }
  k.obstacles.add('fitness', at(-0.19, 0, 0), at(0.19, 0, 0), 0.31, -0.21, h)
}

function machine(
  k: FitnessKit,
  x: number,
  z: number,
  a: number,
  kind: string,
  { blue, yellow }: Tone,
  shared = false,
) {
  const y = k.height(x, z)
  const at = (i: number, h: number, j: number) => local(x, y + h, z, a, i, j)
  const box = (i: number, h: number, j: number, w: number, b: number, d: number, color: number) =>
    k.solid.box(...at(i, h, j), w, b, d, color, a)
  const bar = (l: Point, r: Point, w = 0.065, c = steel) => k.solid.beam(l, r, w, c, w, true)
  const pole = (i: number, j: number, h: number, radius = 0.082) => {
    if (shared && i === 0) return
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
  if (kind === 'tiered') {
    // Parallel rails in two heights, stepping down at the middle post.
    for (const s of sides) {
      for (const [v, h] of [
        [-0.91, 1.34],
        [0, 1.34],
        [0.91, 0.93],
      ])
        pole(0.313 * s, v, h, 0.067)
      bar(at(s * 0.313, 1.41, -1.06), at(s * 0.313, 1.41, 0.07), 0.069)
      bar(at(s * 0.313, 1, 0), at(s * 0.313, 1, 1.06), 0.069)
      stop(s * 0.313, 0, 0.179, 2.18, 1.45)
    }
    return
  }
  if (kind === 'pushup') {
    // Three low rails rise along the row for different grips.
    const rails = [0.34, 0.57, 0.81],
      edge = (i: number) => (i - 1.5) * 0.71
    for (let i = 0; i < 4; i++)
      pole(edge(i), 0, Math.max(rails[i - 1] || 0, rails[i] || 0) + 0.03, 0.061)
    rails.forEach((h, i) => bar(at(edge(i), h, 0), at(edge(i + 1), h, 0), 0.057))
    stop(0, 0, 2.34, 0.23, 0.91)
    return
  }
  if (kind === 'raise') {
    for (const s of sides) {
      const u = 0.357 * s
      pole(u, -0.21, 1.533)
      bar(at(u, 1.047, -0.21), at(u, 1.047, 0.43), 0.074)
      k.solid.beam(at(u, 1.105, -0.09), at(u, 1.105, 0.36), 0.137, mat, 0.057, true)
      handle(at(u, 1.05, 0.42), at(u, 1.291, 0.448))
      bar(at(u, 0.302, -0.21), at(u, 0.302, 0.19), 0.066)
      box(s * 0.306, 0.349, 0.13, 0.22, 0.047, 0.212, grip)
    }
    for (const h of [0.588, 1.473]) bar(at(-0.357, h, -0.21), at(0.357, h, -0.21), 0.071)
    box(0, 1.224, -0.127, 0.367, 0.642, 0.104, mat)
    for (const h of [1.06, 1.39]) bar(at(-0.357, h, -0.21), at(0.357, h, -0.21), 0.053)
    stop(0, 0.1, 0.97, 0.94, 1.63)
    return
  }
  if (kind === 'legs') {
    // Seats swing on the arms, pushed away from fixed plates on the post.
    pole(0, 0, 1.712, 0.117)
    const arm = (p: (r: number, h: number, w?: number) => Point) => {
      bar(p(0, 1.518, -0.16), p(0, 1.518, 0.16), 0.158, yellow)
      const bend: [number, number][] = [
        [0.06, 1.518],
        [0.39, 1.43],
        [0.526, 1.126],
        [0.538, 0.714],
        [0.67, 0.491],
        [1.06, 0.491],
      ]
      for (let i = 1; i < bend.length; i++) bar(p(...bend[i - 1]), p(...bend[i]), 0.079, blue)
      k.solid.beam(p(0.688, 0.565), p(1.067, 0.565), 0.403, mat, 0.089, true)
      bar(p(1.04, 0.5), p(1.133, 0.74), 0.067, blue)
      k.solid.beam(p(1.087, 0.66), p(1.207, 1.083), 0.387, mat, 0.077, true)
      handle(p(0.53, 0.987, -0.247), p(0.53, 0.987, 0.247))
      bar(p(0.05, 0.292), p(0.214, 0.349), 0.087)
      for (const w of [-0.117, 0.117])
        k.solid.beam(p(0.181, 0.253, w), p(0.268, 0.519, w), 0.187, grip, 0.047, true)
    }
    if (shared) {
      arm((r, h, w = 0) => at(w, h, r))
      stop(0, 0.67, 0.51, 1.13, 1.71)
    } else {
      for (const s of sides) arm((r, h, w = 0) => at(s * r, h, w))
      stop(0, 0, 2.46, 0.51, 1.79)
    }
    return
  }
  if (kind === 'row') {
    // A floor frame: sliding seat, foot pegs and a pair of linked levers.
    for (const v of [-0.76, 0.76]) {
      const l = at(-0.351, 0.057, v),
        r = at(0.351, 0.057, v)
      k.solid.beam(l, r, 0.113, blue, 0.142, true)
    }
    bar(at(0, 0.112, -0.76), at(0, 0.112, 0.76), 0.118, blue)
    bar(at(0, 0.117, 0.67), at(0, 0.487, 0.297), 0.083, blue)
    bar(at(0, 0.117, -0.08), at(0, 0.487, 0.297), 0.083, blue)
    bar(at(0, 0.504, -0.308), at(0, 0.504, 0.69), 0.081)
    k.solid.beam(at(0, 0.589, 0.254), at(0, 0.589, 0.66), 0.367, mat, 0.093, true)
    for (const s of sides) {
      bar(at(s * 0.157, 0.133, -0.487), at(s * 0.236, 0.976, -0.271), 0.069, yellow)
      handle(at(s * 0.211, 0.981, -0.271), at(s * 0.456, 1.009, -0.23))
      handle(at(s * 0.061, 0.309, -0.69), at(s * 0.332, 0.309, -0.69))
    }
    bar(at(0, 0.112, -0.69), at(0, 0.325, -0.69), 0.067)
    bar(at(-0.194, 0.539, -0.383), at(0.194, 0.539, -0.383), 0.059, yellow)
    bar(at(0, 0.539, -0.383), at(0, 0.504, -0.27), 0.059)
    stop(0, 0, 0.92, 1.64, 1.06)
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
    if (shared)
      for (const s of sides)
        bar(at(s * 0.209, 1.162, -reach[kind]), at(s * 0.627, 1.162, -0.429), 0.061)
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
    if (shared) bar(at(0, 0.587, -reach[kind]), back(0.04), 0.087, blue)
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
    for (const s of shared ? [1] : sides) {
      bar(at(0, 0.89, 0), at(0, 1.02, s * 0.41))
      handle(at(-0.437, 1.02, s * 0.41), at(0.437, 1.02, s * 0.41))
      k.solid.cylinder(...at(0, -0.136, s * 0.686), 0.194, 0.317, grip, 8)
      k.solid.cylinder(...at(0, 0.174, s * 0.686), 0.396, 0.071, yellow, 14)
      k.detail.cylinder(...at(0, 0.244, s * 0.686), 0.343, 0.015, blue, 14)
    }
    if (shared) stop(0, 0.59, 0.854, 1, 1.18)
    else stop(0, 0, 0.854, 2.182, 1.18)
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
  if (kind === 'press' || kind === 'pull') {
    const pull = kind === 'pull'
    pole(0, -0.416, pull ? 2.213 : 2.038, 0.117)
    box(0, 0.55, 0.012, 0.432, 0.102, 0.458, mat)
    box(0, 0.945, -0.229, 0.384, 0.653, 0.112, mat)
    bar(at(0, 0.357, -0.411), at(0, 0.49, 0.146), 0.124)
    for (const s of sides) {
      if (pull) {
        // Overhead levers are drawn down to the shoulders.
        const top = shared ? 1.947 : 2.111
        bar(at(0, top, -0.392), at(s * 0.387, top + 0.151, -0.04), 0.082, yellow)
        bar(at(s * 0.387, top + 0.151, -0.04), at(s * 0.507, top - 0.067, 0.283), 0.077, yellow)
        handle(at(s * 0.366, top - 0.071, 0.286), at(s * 0.643, top - 0.119, 0.286))
      } else {
        bar(at(0, 1.883, -0.392), at(s * 0.489, 1.799, 0.138), 0.082, yellow)
        bar(at(s * 0.489, 1.799, 0.138), at(s * 0.489, 1.406, 0.389), 0.077, yellow)
        handle(at(s * 0.559, 1.406, 0.389), at(s * 0.24, 1.406, 0.389))
      }
      bar(at(0, 0.243, -0.437), at(s * 0.219, 0.144, 0.789), 0.074)
      box(s * 0.212, 0.191, 0.762, 0.234, 0.069, 0.219, grip)
    }
    stop(0, 0.107, 0.878, 1.474, pull ? 2.31 : 2.09)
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
