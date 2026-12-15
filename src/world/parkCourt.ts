import type { Point } from '../model'
import { local, TAU } from './batch'
import type { Kit } from './buildingKit'

const white = 0xf0eee0,
  pole = 0xefeee9,
  red = 0xe65c32

export function parkFrame(k: Pick<Kit, 'height'>, x: number, z: number, deg: number) {
  const a = (deg * Math.PI) / 180
  const p = (u: number, v: number, dy = 0): Point => {
    const r = local(x, dy, z, a, u, v)
    r[1] += k.height(r[0], r[2])
    return r
  }
  const flat = (u: number, v: number, h: number) => local(x, h, z, a, u, v)
  return { a, p, flat }
}

interface Plan {
  x: number
  z: number
  w: number
  d: number
  deg: number
  kind: string
  /** Colour of the floor, if it differs from the usual one. */
  tone?: number
}
/** Keep the playing lines within the terrain's sample spacing. Vertical
 * members start on the local surface. The two ends of the tape are level. */
export function parkCourt(
  k: Pick<Kit, 'height' | 'solid' | 'detail'> & { obstacles: Pick<Kit['obstacles'], 'add'> },
  { x, z, w, d, deg, kind, tone }: Plan,
) {
  const { p, flat, a } = parkFrame(k, x, z, deg)
  const turf = kind === 'turf' || kind === 'mini',
    half = kind === 'half',
    net = kind === 'net'
  const surface = tone ?? (turf ? 0x57934d : net ? 0x429466 : 0x347e74)
  const floor = (u: number, v: number, h = 0) => p(u, v, 0.056 + h)
  k.detail.grid(Math.ceil(w / 1.56), Math.ceil(d / 1.56), surface, (u, v) => [
    floor((u - 0.5) * w, (v - 0.5) * d),
    turf && ((v * 10) | 0) % 2 ? 0.906 : 1,
  ])
  const line = (i: number, j: number, l: number, m: number, c = white, s = 0.069, h = 0.025) => {
    const n = Math.max(1, Math.ceil(Math.hypot(l - i, m - j) / 1.56))
    const at = (t: number) => floor(i + ((l - i) * t) / n, j + ((m - j) * t) / n, h)
    for (let ix = 0; ix < n; ix++) k.detail.line(at(ix), at(ix + 1), s, 0, c)
  }
  const hoop = (s: number) => {
    const end = (d / 2 - 0.54) * s,
      post = end + 0.32 * s,
      rim = end - 1.364 * s,
      board = rim + 0.378 * s
    const top = floor(0, rim, 3.05)[1]
    const at = (u: number, v: number, h: number) => flat(u, v, top + h)
    k.solid.beam(floor(0, post, -0.12), at(0, post, -0.482), 0.169, 0x34485a)
    k.solid.beam(at(0, post, -0.861), at(0, board, 0.32), 0.172, 0x34485a)
    k.solid.box(...floor(0, post, 0.852), 0.365, 1.743, 0.37, 0x28698c, a)
    k.obstacles.add('basket', p(-0.06, post), p(0.06, post), 0.458, -0.15, 2.944)
    k.solid.box(...at(0, board, 0.39), 1.812, 1.081, 0.087, 0xe9e6d9, a)
    for (const side of [-1, 1]) {
      k.detail.box(...at(side * 0.286, board - 0.052 * s, 0.266), 0.052, 0.474, 0.016, red, a)
      k.detail.box(...at(0, board - 0.052 * s, 0.262 + 0.214 * side), 0.619, 0.049, 0.017, red, a)
    }
    k.solid.box(...at(0, board - 0.129 * s, 0), 0.167, 0.054, 0.253, red, a)
    const ring = (i: number, b: number) =>
      at(
        0.231 * (1 - b * 0.336) * Math.cos((i * TAU) / 16),
        rim + 0.231 * (1 - b * 0.336) * Math.sin((i * TAU) / 16),
        -b * 0.408,
      )
    for (let i = 0; i < 16; i++) {
      k.solid.beam(ring(i, 0), ring(i + 1, 0), 0.035, red)
      for (const m of [-1, 1]) k.detail.beam(ring(i, 0), ring(i + m * 2, 1), 0.011, white)
    }
    const arc = (u: number, v: number, r: number, lo: number, hi: number) => {
      const point = (j: number) => floor(u + r * Math.cos(j), v + r * Math.sin(j), 0.027)
      const n = Math.ceil((r * (hi - lo)) / 0.61)
      for (let j = 0; j < n; j++)
        k.detail.line(
          point(lo + ((hi - lo) * j) / n),
          point(lo + ((hi - lo) * (j + 1)) / n),
          0.066,
          0,
          white,
        )
    }
    const free = end - 5.54 * s
    for (const side of [-1, 1]) {
      line(side * 2.1, end, side * 2.1, free)
      line(side * 5.983, end, side * 5.983, rim)
    }
    line(-2.1, free, 2.1, free)
    arc(0, free, 1.765, 0, TAU)
    arc(0, rim, 5.983, s < 0 ? 0 : Math.PI, s < 0 ? Math.PI : TAU)
  }
  for (const s of [-1, 1]) {
    const u = (s * w) / 2,
      v = (s * d) / 2
    line(-w / 2, v, w / 2, v, 0xaaaa9c, 0.154, 0.013)
    line(u, -d / 2, u, d / 2, 0xaaa99c, 0.154, 0.013)
    if (half || kind === 'basket') {
      line(s * (w / 2 - 0.54), -d / 2 + 0.54, s * (w / 2 - 0.54), d / 2 - 0.54)
      line(-w / 2 + 0.54, s * (d / 2 - 0.54), w / 2 - 0.54, s * (d / 2 - 0.54))
      if (s < 0 || !half) hoop(s)
    } else if (kind === 'mini') {
      const half = w * 0.5 - 0.56,
        end = d * 0.5 - 1.32
      line(s * half, -end, s * half, end)
      line(-half, s * end, half, s * end)
      line(-3.48, s * (end - 2.51), 3.48, s * (end - 2.51))
      for (const side of [-1, 1]) line(side * 3.48, s * end, side * 3.48, s * (end - 2.51))
      const y = Math.max(floor(-1.51, end * s)[1], floor(1.51, end * s)[1])
      const at = (u: number, h: number, v: number) => flat(u, s * (end + v), y + h)
      for (const side of [-1, 1]) {
        const u = side * 1.508
        k.solid.beam(at(u, -0.148, 0), at(u, 2.05, 0), 0.093, white)
        k.solid.beam(at(u, -0.08, 1.046), at(u, 2.05, 0.446), 0.063, 0x9ea8ac)
        k.solid.beam(at(u, 2, 0), at(u, 2, 0.446), 0.066, 0x9ea8ac)
        k.solid.beam(at(u, 0.032, 0), at(u, 0.032, 1.046), 0.063, 0xc2c5ba)
        k.obstacles.add('goal', at(u, 0, 0), at(u, 0, 1.047), 0.13, -0.19, 2.136)
        for (let j = 0; j < 12; j++) {
          const h = j / 6
          k.detail.beam(at(u, h, 0), at(u, h, 1.046 - 0.3 * h), 0.019, 0x81958c)
        }
      }
      k.solid.beam(at(-1.509, 2, 0), at(1.509, 2, 0), 0.093, white)
      k.obstacles.add('goal', at(-1.51, 0, 0.824), at(1.51, 0, 0.824), 0.459, -0.19, 2.111)
      for (let j = -10; j <= 10; j++) {
        const u = j * 0.15
        k.detail.beam(at(u, 0, 1.046), at(u, 2, 0.446), 0.018, 0x798f81)
        k.detail.beam(at(u, 2, 0.446), at(u, 2, 0), 0.018, 0x798f81)
      }
      for (let j = 0; j <= 13; j++) {
        const h = (j * 2) / 13,
          v = 1.046 - 0.3 * h
        k.detail.beam(at(-1.508, h, v), at(1.508, h, v), 0.019, 0x839e91)
      }
      const ring = (i: number) =>
        [2.263 * Math.cos((i * Math.PI) / 16), 2.263 * Math.sin((i * Math.PI) / 16)] as const
      for (let i = 0; i < 16; i++) line(...ring(i * s), ...ring((i + 1) * s))
    } else if (net) {
      for (const u of [2.59, 3.05]) line(s * u, -6.7, s * u, 6.7)
      for (const z of [1.98, 5.94, 6.7]) line(-3.05, z * s, 3.05, z * s)
      line(0, 1.98 * s, 0, 6.7 * s)
      const u = 3.09 * s
      k.solid.cylinder(...floor(u, 0, -0.145), 0.056, 1.744, pole, 9)
      k.solid.cylinder(...floor(u, 0), 0.175, 0.099, 0x707e74, 10)
      k.obstacles.add('net-post', p(u - 0.05, 0), p(u + 0.05, 0), 0.168, -0.154, 1.63)
    }
  }
  if (kind === 'basket' || kind === 'mini') line(0.54 - w / 2, 0, w / 2 - 0.54, 0)
  if (!net) return
  const y = floor(0, 0, 1.526)[1]
  const strand = (i: number, h: number) => flat(i, 0, y + h + 0.024 * (i / 3.09) ** 2)
  for (let i = -32; i < 32; i++) {
    const u = (i * 3.09) / 32,
      v = ((i + 1) * 3.09) / 32
    k.detail.quad(
      strand(u, -0.763),
      strand(u, 0),
      strand(u + 0.009, 0),
      strand(u + 0.009, -0.763),
      0x444444,
    )
    if (i % 4 === 0) {
      const r = u + 4 * (v - u)
      k.solid.beam(strand(u, 0), strand(r, 0), 0.026, pole, 0.056)
      for (let j = 1; j <= 8; j++) {
        const h = -0.095 * j
        k.detail.quad(strand(u, h), strand(u, h + 0.008), strand(r, h + 0.008), strand(r, h), 0x414741)
      }
    }
  }
  k.obstacles.add('net', p(-3.09, 0), p(3.09, 0), 0.116, 0.68, 1.627)
  // Three low yellow spectator steps along the far side of the green court.
  for (let j = 0; j < 3; j++) {
    const u = -w / 2 - 0.418 - j * 0.649
    for (let i = -5; i <= 5; i++) {
      const m = i * 1.86,
        dy = 0.204 + j * 0.184
      k.solid.line(
        p(u, m - 0.929, -0.21),
        p(u, m + 0.929, -0.21),
        0.656,
        dy + 0.21,
        j === 0 ? 0xb16d38 : 0xdfac47,
      )
      k.detail.line(p(u, m - 0.929, dy + 0.002), p(u, m + 0.929, dy + 0.002), 0.618, 0, 0xebbf62)
    }
  }
  k.obstacles.add('steps', p(-w / 2 - 1, -10.12), p(-w / 2 - 1, 10.12), 1.924, -0.15, 0.61)
}
