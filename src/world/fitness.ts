import { TAU } from './batch'
import type { Kit } from './buildingKit'
import { parkFrame } from './parkCourt'

const black = 0x24272b,
  chrome = 0xc9cfd0,
  white = 0xe9ebe5
export type FitnessKit = Pick<Kit, 'solid' | 'detail' | 'height'> & {
  obstacles: Pick<Kit['obstacles'], 'add'>
}
/** One surveyed machine. `deg` turns the local U axis from east towards +Z.
 * On a twin column the first function hangs on the +V side and the second on
 * the other. An inversion board has its head towards +V. */
export type Exercise = {
  kind: string
  x: number
  z: number
  deg: number
  /** Colour family, otherwise that of the site. */
  look?: string
  board?: string
  trim?: string
  /** Length along U (for a pull-up bar the spacing of its posts, for a twister
   * that of its turntables), then the widths and heights that a frame needs. */
  size?: number[]
  /** The machine was seen here, but its type is not legible in a photograph. */
  guess?: boolean
}

type Look = {
  post: number
  hood: number
  tube: number
  board: number
  base: number
  trim: number
  /** The ivory columns in the south park have wider boards. */
  broad?: number
  /** Square aluminium posts with a low cap. */
  thick?: number
  pad?: number
}
const family = (post: number, hood: number, tube: number, board: number, base = black): Look => ({
  post,
  hood,
  tube,
  board,
  base,
  trim: white,
})
const looks: Record<string, Look> = {
  lilac: family(0xa9b5c8, 0x97a2b6, 0x9eb0da, 0x2f5fa8),
  violet: family(0xaaa698, 0x9d9888, 0x9aaade, 0x5a3a8f),
  silver: family(0xb4bac4, 0x2f3136, 0xa7aebb, 0x2b2c31),
  navy: family(0xa9b3c3, 0x8590a3, 0x4f77d0, 0x252f63),
  teal: family(0x9fb1b0, 0x2a5f5c, 0x357f7b, 0x1f5f5c),
  green: family(0xa9b9b4, 0x5f7d70, 0xa9bfc9, 0x2e7d4f, 0x2e5b4a),
  ivory: { ...family(0xdfe1d5, 0xd3d6c9, 0xe2e4dc, 0x1f7a4a, 0x2f8f8a), broad: 1.4 },
  pale: { ...family(0xb9beba, 0xa9aeaa, white, 0x24594a), thick: 0.15, pad: 0xd3d7d2 },
  white: family(0xe4e6e1, 0xe4e6e1, 0xe4e6e1, 0x24594a),
  dark: family(0x1f4a38, 0x1f4a38, 0x23272b, 0x1f4a38),
}

/** A position on the machine: along U, above the ground and along V. */
type Spot = [number, number, number]

function pen(k: FitnessKit, x: number, z: number, deg: number, c: Look) {
  const { a, p, flat } = parkFrame(k, x, z, deg)
  const y = k.height(x, z)
  const at = (u: number, h: number, v: number) => flat(u, v, y + h)
  const bar = (color: number, w: number, ...path: Spot[]) => {
    for (let i = 1; i < path.length; i++)
      k.solid.beam(at(...path[i - 1]), at(...path[i]), w, color, w, true)
  }
  const thin = (color: number, w: number, p: Spot, q: Spot) =>
    k.detail.beam(at(...p), at(...q), w, color)
  const box = (u: number, h: number, v: number, w: number, t: number, d: number, color: number) =>
    k.solid.box(...at(u, h, v), w, t, d, color, a)
  /** A post reaches the sampled ground below its own foot. */
  const post = (u: number, v: number, h: number, w: number, color: number) =>
    k.solid.beam(p(u, v, -0.12), at(u, h, v), w, color, w, true)
  const pillar = (u: number, v: number, h: number) => {
    const w = c.thick ?? 0.1
    post(u, v, h, w, c.post)
    if (c.thick) k.solid.cylinder(...at(u, h, v), w * 0.52, 0.045, c.post, 8, w * 0.28)
  }
  const disc = (u: number, h: number, v: number, r: number, t: number, color: number, n = 12) =>
    k.solid.cylinder(...at(u, h, v), r, t, color, n)
  /** A wheel, or a plate with `fill`, normal to V. With `side` its plane
   * contains V instead. */
  const hoop = (
    u: number,
    h: number,
    v: number,
    r: number,
    w: number,
    color: number,
    { side = false, fill = false, tall = r, spokes = 0, hub = color, n = 12 } = {},
  ) => {
    const rim = (i: number) => {
      const d = r * Math.cos((i * TAU) / n),
        e = tall * Math.sin((i * TAU) / n)
      return side ? at(u, h + e, v + d) : at(u + d, h + e, v)
    }
    for (let i = 0; i < n; i++) {
      k.solid.beam(rim(i), rim(i + 1), w, color)
      if (fill) k.solid.tri(at(u, h, v), rim(i), rim(i + 1), color)
    }
    for (let i = 0; i < spokes; i++) {
      const j = (i * n) / spokes / 2
      k.solid.beam(rim(j), rim(j + n / 2), w * 0.72, hub)
    }
  }
  /** Six strips between the curved edges at s = -1 and 1. */
  const sheet = (color: number, edge: (s: number, t: number) => Spot) => {
    for (let i = 0; i < 6; i++)
      k.solid.quad(
        at(...edge(-1, i / 6)),
        at(...edge(-1, (i + 1) / 6)),
        at(...edge(1, (i + 1) / 6)),
        at(...edge(1, i / 6)),
        color,
      )
  }
  /** A blocked rectangle, `w` along U and `d` along V. */
  const stop = (u: number, v: number, w: number, d: number, h: number) =>
    k.obstacles.add('fitness', at(u - w / 2, 0, v), at(u + w / 2, 0, v), d, -0.21, h)
  return { k, c, a, at, bar, thin, box, post, pillar, disc, hoop, sheet, stop }
}
type Pen = ReturnType<typeof pen>
const sides = [-1, 1]

/** Two posts joined by a rounded hood, with the same board on both faces. */
function column({ k, c, a, at, bar, box, post, stop }: Pen) {
  const s = c.broad ?? 1,
    u = 0.17 * s,
    h = 2.02
  const plate = (t: number, v: number, w: number, b: number, color: number, i = 0) =>
    k.detail.box(...at(i * s, t, v), w * s, b, 0.008, color, a)
  box(0, 0.035, 0, 0.56 * s, 0.15, 0.31, c.base)
  box(0, 0.145, 0, 0.49 * s, 0.09, 0.21, c.base)
  for (const i of sides) post(i * u, 0, h - 0.13, 0.088, c.post)
  bar(
    c.hood,
    0.086,
    [-u, h - 0.15, 0],
    [0.06 - u, h - 0.03, 0],
    [u - 0.06, h - 0.03, 0],
    [u, h - 0.15, 0],
  )
  box(0, 1.82, 0, 0.43 * s, 0.12, 0.125, c.hood)
  box(0, 1.665, 0, 0.255 * s, 0.17, 0.046, black)
  box(0, 1.005, 0, 0.255 * s, 1.15, 0.04, c.board)
  box(0, 0.365, 0, 0.255 * s, 0.13, 0.034, c.post)
  for (const i of sides) {
    plate(1.82, i * 0.066, 0.2, 0.066, white)
    for (const j of sides) plate(1.67, i * 0.026, 0.05, 0.09, white, j * 0.055)
    plate(1.5, i * 0.024, 0.19, 0.05, 0xd7dbea)
    for (const t of [1.37, 1.31, 1.04, 0.98, 0.66]) plate(t, i * 0.024, 0.16, 0.018, 0xb9c3d6)
  }
  stop(0, 0, 0.5 * s, 0.31, h)
}

/** Seat and back on a low beam. The back may stand on either side. */
function chair({ c, bar, box, post }: Pen, v: number, back = v - 0.25) {
  const end = Math.max(v + 0.18, back)
  bar(c.tube, 0.07, [0, 0.16, 0.05], [0, 0.16, end])
  post(0, end, 0.18, 0.07, c.tube)
  bar(c.tube, 0.06, [0, 0.16, v], [0, 0.45, v])
  box(0, 0.475, v, 0.37, 0.07, 0.34, black)
  bar(c.tube, 0.05, [0, 0.16, back], [0, 1.06, back - Math.sign(v - back) * 0.06])
  box(0, 0.86, back, 0.35, 0.46, 0.065, black)
}

/** Functions that hang on one face of a column, towards +V. */
const functions: Record<string, (p: Pen) => void> = {
  walk({ c, bar, box, stop }) {
    const w = 1.5
    bar(
      c.tube,
      0.06,
      [0, 1.24, 0.28],
      [0, 0.22, 0.28],
      [0, 0.09, 0.37],
      [0, 0.05, 0.56],
      [0, 0.05, 0.94],
      [0, 0.09, 1.13],
      [0, 0.22, 1.22],
      [0, 1.24, 1.22],
    )
    for (const h of [0.3, 1.0]) bar(c.tube, 0.05, [0, h, 0.04], [0, h, 0.28])
    for (const s of sides) {
      const v = (d: number) => (s < 0 ? d : w - d)
      box(0, 1.06, v(0.35), 0.15, 0.07, 0.17, c.tube)
      bar(c.tube, 0.048, [0, 1.04, v(0.4)], [0, 0.36, v(0.42)], [0, 0.22, v(0.49)], [0, 0.18, v(0.6)])
      box(0, 0.16, v(0.62), 0.34, 0.05, 0.14, black)
      bar(c.tube, 0.045, [0, 1.22, v(0.28)], [0.07, 1.36, v(0.31)], [0.2, 1.38, v(0.42)])
      bar(black, 0.05, [0.2, 1.38, v(0.42)], [0.23, 1.37, v(0.6)])
    }
    stop(0, 0.75, 0.52, 1.06, 1.4)
  },
  step({ c, bar, box, stop }) {
    bar(c.tube, 0.08, [0, 0.11, 0.05], [0, 0.11, 1.04])
    bar(c.tube, 0.06, [-0.24, 0.06, 1.02], [0.24, 0.06, 1.02])
    bar(c.tube, 0.14, [0, 0.1, 0.5], [0, 0.88, 0.43])
    bar(c.tube, 0.05, [-0.27, 0.8, 0.45], [0.27, 0.8, 0.45])
    for (const s of sides) {
      bar(c.tube, 0.036, [s * 0.25, 0.8, 0.45], [s * 0.28, 1.05, 0.42], [s * 0.26, 1.28, 0.51])
      bar(black, 0.044, [s * 0.26, 1.28, 0.51], [s * 0.26, 1.53, 0.46])
      bar(
        c.tube,
        0.044,
        [s * 0.25, 0.8, 0.45],
        [s * 0.21, 0.27, 0.47 + s * 0.06],
        [s * 0.2, 0.22 + s * 0.05, 1.0],
      )
      box(s * 0.2, 0.3 + s * 0.02, 0.7 + s * 0.08, 0.15, 0.05, 0.36, black)
    }
    stop(0, 0.58, 0.64, 1.02, 1.53)
  },
  cycle({ c, bar, box, post, hoop, stop }) {
    bar(c.tube, 0.085, [0, 0.23, 0.05], [0, 0.23, 1.0])
    for (const v of [0.33, 0.97]) post(0, v, 0.24, 0.07, c.tube)
    bar(c.tube, 0.07, [0, 0.23, 0.5], [0, 1.1, 0.4])
    bar(black, 0.046, [-0.26, 1.12, 0.38], [0.26, 1.12, 0.38])
    bar(c.tube, 0.06, [0, 0.23, 0.86], [0, 0.57, 0.86])
    box(0, 0.6, 0.86, 0.25, 0.07, 0.29, black)
    hoop(0, 0.34, 0.6, 0.12, 0.04, c.tube, { side: true, n: 8 })
    for (const s of sides) box(s * 0.15, 0.34 + s * 0.09, 0.6, 0.12, 0.035, 0.2, black)
    stop(0, 0.56, 0.52, 1.02, 1.14)
  },
  wave({ c, bar, box, post, stop }) {
    post(0, 0.33, 1.07, 0.078, c.tube)
    for (const h of [0.32, 1.02]) bar(c.tube, 0.055, [0, h, 0.04], [0, h, 0.33])
    bar(c.tube, 0.05, [-0.31, 1.14, 0.31], [-0.17, 1.04, 0.36], [0.17, 1.04, 0.36], [0.31, 1.14, 0.31])
    for (const s of sides) bar(black, 0.046, [s * 0.31, 1.14, 0.31], [s * 0.42, 1.15, 0.31])
    bar(c.tube, 0.06, [0, 1.02, 0.4], [0, 0.2, 0.6], [0, 0.14, 0.7])
    box(0, 0.11, 0.76, 0.42, 0.05, 0.36, black)
    stop(0, 0.52, 0.66, 0.88, 1.16)
  },
  disc({ c, bar, disc, stop }) {
    bar(c.tube, 0.06, [0, 0.34, 0.04], [0, 0.27, 0.3], [0, 0.1, 0.5], [0, 0.07, 0.72])
    disc(0, -0.05, 0.75, 0.11, 0.13, c.tube, 8)
    disc(0, 0.08, 0.75, 0.21, 0.06, black)
    bar(c.tube, 0.05, [0, 1.0, 0.04], [0, 1.03, 0.28])
    bar(black, 0.046, [-0.27, 1.03, 0.28], [0.27, 1.03, 0.28])
    stop(0, 0.5, 0.52, 0.94, 1.06)
  },
  pulley({ c, bar, thin, hoop, stop }) {
    bar(
      c.tube,
      0.072,
      [0, 1.62, 0.04],
      [0, 1.64, 0.2],
      [0, 1.78, 0.36],
      [0, 2.11, 0.51],
      [0, 2.32, 0.64],
      [0, 2.38, 0.81],
    )
    hoop(0, 2.38, 0.83, 0.3, 0.05, c.tube, { tall: 0.17 })
    for (const s of sides) {
      const h = 1.36 + s * 0.09
      hoop(s * 0.145, 2.38, 0.83, 0.1, 0.035, c.trim, { fill: true, n: 8 })
      thin(white, 0.014, [s * 0.28, 2.36, 0.86], [s * 0.28, h, 0.86])
      bar(black, 0.04, [s * 0.28 - 0.075, h, 0.86], [s * 0.28 + 0.075, h, 0.86])
    }
    stop(0, 0.84, 0.74, 0.16, 2.55)
  },
  press(p) {
    const { c, bar, box, stop } = p
    chair(p, 0.64)
    bar(c.tube, 0.076, [0, 1.7, 0.04], [0, 1.87, 0.19], [0, 1.93, 0.4], [0, 1.85, 0.58])
    box(0, 1.84, 0.61, 0.2, 0.13, 0.13, black)
    for (const s of sides) {
      bar(c.tube, 0.046, [s * 0.08, 1.83, 0.62], [s * 0.35, 1.62, 0.73], [s * 0.38, 1.14, 0.97])
      bar(black, 0.052, [s * 0.38, 1.14, 0.97], [s * 0.18, 1.1, 0.99])
    }
    bar(c.tube, 0.05, [-0.2, 0.14, 0.84], [0.2, 0.14, 0.84])
    stop(0, 0.56, 0.84, 1.04, 1.96)
  },
  pull(p) {
    const { c, bar, box, stop } = p
    chair(p, 0.66)
    bar(c.tube, 0.072, [0, 1.68, 0.04], [0, 1.82, 0.28], [0, 2.14, 0.46], [0, 2.36, 0.7])
    box(0, 2.37, 0.73, 0.13, 0.27, 0.09, c.trim)
    for (const s of sides) {
      bar(c.tube, 0.046, [0, 2.3, 0.7], [s * 0.36, 2.14, 0.76], [s * 0.43, 1.74, 0.86])
      bar(black, 0.052, [s * 0.43, 1.74, 0.86], [s * 0.43, 1.52, 0.88])
    }
    stop(0, 0.5, 0.92, 0.92, 2.5)
  },
  legs(p) {
    const { c, bar, hoop, stop } = p
    chair(p, 0.9, 1.13)
    for (const s of sides) {
      bar(c.tube, 0.05, [s * 0.14, 0.3, 0.04], [s * 0.19, 0.42, 0.2])
      hoop(s * 0.19, 0.42, 0.22, 0.14, 0.05, c.trim === white ? black : c.trim, { fill: true, n: 10 })
      bar(c.tube, 0.042, [s * 0.2, 0.46, 0.94], [s * 0.26, 0.66, 0.9], [s * 0.26, 0.68, 0.74])
    }
    stop(0, 0.66, 0.6, 1.16, 1.12)
  },
  wheel({ c, bar, hoop, stop }) {
    bar(c.tube, 0.07, [0, 1.3, 0.04], [0, 1.3, 0.28])
    bar(c.tube, 0.06, [-0.4, 1.3, 0.28], [0.4, 1.3, 0.28])
    for (const s of sides) {
      // The pink pair beside the canopy plaza are closed plates.
      if (c.trim === white) hoop(s * 0.4, 1.3, 0.34, 0.33, 0.04, c.tube, { spokes: 3 })
      else hoop(s * 0.4, 1.26, 0.34, 0.25, 0.04, c.trim, { fill: true, n: 14 })
      bar(black, 0.044, [s * 0.4, 1.08, 0.34], [s * 0.4, 1.08, 0.47])
    }
    stop(0, 0.28, 1.5, 0.4, 1.66)
  },
  situp({ k, c, at, bar, box, stop }) {
    bar(c.tube, 0.07, [0, 0.2, 0.05], [0, 0.2, 1.5])
    for (const v of [0.46, 1.46]) {
      bar(c.tube, 0.055, [-0.2, 0.05, v], [0.2, 0.05, v])
      bar(c.tube, 0.055, [0, 0.05, v], [0, 0.4, v])
    }
    k.solid.beam(at(0, 0.45, 0.6), at(0, 0.41, 1.58), 0.37, chrome, 0.055, true)
    bar(c.tube, 0.05, [0, 0.2, 0.34], [0, 0.66, 0.32])
    for (const [h, v] of [
      [0.66, 0.32],
      [0.47, 0.46],
    ])
      bar(black, 0.1, [-0.25, h, v], [0.25, h, v])
    box(0, 0.31, 0.2, 0.3, 0.04, 0.16, black)
    stop(0, 0.84, 0.54, 1.5, 0.72)
  },
  oar({ c, bar, box, stop }) {
    bar(
      c.tube,
      0.07,
      [0, 0.2, 0.2],
      [0, 0.88, 0.22],
      [0, 1.16, 0.36],
      [0, 1.22, 0.55],
      [0, 1.1, 0.74],
      [0, 0.8, 0.86],
      [0, 0.46, 0.88],
    )
    bar(c.tube, 0.06, [0, 0.24, 0.04], [0, 0.24, 0.9])
    for (const s of sides) {
      bar(c.tube, 0.05, [s * 0.1, 0.5, 0.3], [s * 0.28, 0.66, 0.84], [s * 0.34, 1.0, 1.3])
      bar(black, 0.056, [s * 0.34, 1.0, 1.3], [s * 0.35, 1.12, 1.46])
      bar(c.tube, 0.05, [s * 0.08, 0.28, 0.36], [s * 0.3, 0.22, 1.22])
      box(s * 0.3, 0.2, 1.18, 0.15, 0.05, 0.28, black)
    }
    stop(0, 0.78, 0.76, 1.42, 1.24)
  },
  raise({ c, bar, box, stop }) {
    bar(
      c.tube,
      0.04,
      [-0.2, 0.9, 0.13],
      [-0.2, 1.38, 0.13],
      [0.2, 1.38, 0.13],
      [0.2, 0.9, 0.13],
      [-0.2, 0.9, 0.13],
    )
    box(0, 1.14, 0.14, 0.3, 0.36, 0.07, black)
    for (const s of sides) {
      bar(c.tube, 0.05, [s * 0.2, 1.0, 0.04], [s * 0.27, 1.0, 0.16], [s * 0.27, 1.0, 0.6])
      box(s * 0.27, 1.045, 0.38, 0.09, 0.05, 0.3, black)
      bar(black, 0.046, [s * 0.27, 1.0, 0.58], [s * 0.27, 1.19, 0.6])
      bar(c.tube, 0.045, [s * 0.15, 0.27, 0.04], [s * 0.15, 0.27, 0.3])
      box(s * 0.15, 0.3, 0.28, 0.14, 0.04, 0.2, black)
    }
    stop(0, 0.32, 0.64, 0.6, 1.4)
  },
  row({ c, bar, box, post, stop }) {
    bar(c.tube, 0.07, [0, 0.24, 0.05], [0, 0.24, 1.22])
    post(0, 1.18, 0.25, 0.07, c.tube)
    bar(c.tube, 0.06, [0, 0.24, 1.0], [0, 0.44, 1.0])
    box(0, 0.475, 1.0, 0.35, 0.07, 0.33, black)
    bar(black, 0.07, [-0.26, 0.3, 0.42], [0.26, 0.3, 0.42])
    for (const s of sides) {
      bar(c.tube, 0.046, [s * 0.12, 0.28, 0.24], [s * 0.2, 0.94, 0.3])
      bar(white, 0.05, [s * 0.2, 0.94, 0.12], [s * 0.2, 0.96, 0.6])
      bar(black, 0.052, [s * 0.2, 0.96, 0.6], [s * 0.2, 0.96, 0.74])
    }
    stop(0, 0.66, 0.58, 1.14, 1)
  },
  roller({ c, bar, stop }) {
    for (const s of sides)
      bar(
        c.tube,
        0.05,
        [s * 0.1, 1.5, 0.04],
        [s * 0.4, 1.5, 0.2],
        [s * 0.4, 0.7, 0.2],
        [s * 0.1, 0.7, 0.04],
      )
    for (let i = 0; i < 5; i++)
      bar(black, 0.09, [-0.37, 0.78 + i * 0.16, 0.2], [0.37, 0.78 + i * 0.16, 0.2])
    stop(0, 0.16, 0.96, 0.36, 1.55)
  },
  crunch({ c, bar, thin, sheet, stop }) {
    bar(c.tube, 0.07, [0, 0.12, 0.05], [0, 0.12, 1.26])
    for (const s of sides)
      bar(c.tube, 0.06, [s * 0.1, 0.5, 0.1], [s * 0.42, 0.42, 0.26], [s * 0.66, 0.3, 0.3])
    for (const [h, v] of [
      [0.66, 0.3],
      [0.4, 0.42],
    ])
      bar(black, 0.09, [-0.28, h, v], [0.28, h, v])
    bar(c.tube, 0.05, [0, 0.12, 0.3], [0, 0.66, 0.3])
    sheet(white, (s, t) => [s * 0.22, 0.4 + 0.17 * Math.sin(Math.PI * t), 0.46 + 0.88 * t])
    for (const v of [0.48, 1.3])
      for (const s of sides) thin(c.tube, 0.05, [s * 0.18, -0.04, v], [s * 0.2, 0.42, v])
    stop(0, 0.8, 0.8, 1.14, 0.72)
  },
  rim({ c, bar, hoop, stop }) {
    bar(c.tube, 0.07, [0, 1.16, 0.04], [0, 1.16, 0.46], [0.1, 1.16, 0.5])
    hoop(0.12, 1.16, 0.5, 0.37, 0.045, white, { side: true, spokes: 3 })
    bar(black, 0.044, [0.12, 0.86, 0.5], [0.28, 0.86, 0.5])
    stop(0.1, 0.48, 0.36, 0.84, 1.56)
  },
  rings({ k, c, at, bar, stop }) {
    for (const s of sides) {
      bar(
        c.tube,
        0.06,
        [0, 0.98, 0.04],
        [s * 0.1, 0.9, 0.24],
        [s * 0.26, 0.96, 0.42],
        [s * 0.26, 1.14, 0.5],
      )
      const rim = (i: number) => {
        const t = (i * TAU) / 10,
          e = 0.18 * Math.sin(t)
        return at(s * 0.26 + 0.18 * Math.cos(t), 1.18 - e * 0.64, 0.52 + e * 0.77)
      }
      for (let i = 0; i < 10; i++) k.solid.beam(rim(i), rim(i + 1), 0.04, white)
      k.solid.beam(rim(0), rim(5), 0.032, white)
    }
    stop(0, 0.4, 0.88, 0.56, 1.34)
  },
  wheels(p) {
    const { c, bar, box, hoop, stop } = p
    chair(p, 0.6)
    box(0, 1.2, 0.33, 0.3, 0.3, 0.05, white)
    for (const s of sides) {
      bar(c.tube, 0.05, [0, 0.94, 0.04], [s * 0.36, 0.94, 0.2], [s * 0.42, 0.94, 0.5])
      hoop(s * 0.44, 0.94, 0.54, 0.33, 0.045, black, { side: true, spokes: 3, hub: white })
    }
    stop(0, 0.5, 1.0, 0.8, 1.34)
  },
}

/** Frames that stand on their own posts. The long axis follows U, except on
 * `invert` and `seat`. */
const frames: Record<string, (p: Pen, size: number[]) => void> = {
  invert({ k, c, at, bar, box, hoop, stop }) {
    box(0, 0.02, -0.05, 0.46, 0.12, 0.66, c.base)
    bar(c.tube, 0.11, [0, 0, 0], [0, 0.66, 0.02], [0, 1.16, 0.1])
    const board = (t: number, u = 0): Spot => {
      const lift = 0.05 * Math.sin(Math.PI * t) + 0.03
      return [u, 0.74 + 1.18 * t + lift * 0.44, -0.2 + 0.62 * t - lift * 0.9]
    }
    for (let i = 0; i < 4; i++) {
      k.solid.beam(at(...board(i / 4)), at(...board((i + 1) / 4)), 0.36, c.pad ?? black, 0.07, true)
      for (const s of sides) bar(c.tube, 0.044, board(i / 4, s * 0.2), board((i + 1) / 4, s * 0.2))
    }
    for (const s of sides) {
      bar(c.tube, 0.044, [0, 1.12, 0.08], [s * 0.31, 1.18, 0.06])
      hoop(s * 0.32, 1.18, 0.06, 0.33, 0.03, c.tube, { side: true, spokes: 2 })
    }
    bar(c.tube, 0.07, [0, 0.66, 0.02], [0, 0.62, -0.36], [0, 0.46, -0.62])
    bar(black, 0.11, [-0.21, 0.71, -0.42], [0.21, 0.71, -0.42])
    bar(black, 0.11, [-0.21, 0.52, -0.6], [0.21, 0.52, -0.6])
    box(0, 0.42, -0.7, 0.34, 0.04, 0.2, black)
    stop(0, -0.1, 0.72, 1.24, 1.95)
  },
  /** A bar between each pair of posts, stepping along +U. */
  pullup({ c, bar, pillar, stop }, [pitch, ...heights]) {
    const edge = (i: number) => pitch * (i - heights.length / 2)
    for (let i = 0; i <= heights.length; i++) {
      const h = Math.max(heights[i - 1] ?? 0, heights[i] ?? 0) + 0.12
      pillar(edge(i), 0, h)
      stop(edge(i), 0, 0.2, 0.2, h)
    }
    heights.forEach((h, i) => bar(c.tube, 0.045, [edge(i), h, 0], [edge(i + 1), h, 0]))
  },
  /** Rungs above and below a curved steel sheet that stretches the back. */
  stall({ c, bar, pillar, sheet, stop }, [w, h]) {
    const u = w / 2
    for (const s of sides) pillar(s * u, 0, h)
    for (const t of [h - 0.1, h - 0.34, h - 0.58, 0.56, 0.3]) bar(c.tube, 0.045, [-u, t, 0], [u, t, 0])
    sheet(0xaeb7ba, (s, t) => [s * (u - 0.06), 0.88 + 0.9 * t, 0.04 - 0.26 * Math.sin(Math.PI * t)])
    stop(0, -0.08, w + 0.1, 0.3, h)
  },
  ladder({ c, bar, pillar, thin, stop }, [l, w, h]) {
    for (const s of sides) {
      for (const t of sides) {
        pillar((s * l) / 2, (t * w) / 2, h + 0.06)
        stop((s * l) / 2, (t * w) / 2, 0.2, 0.2, h)
      }
      bar(c.tube, 0.07, [-l / 2, h, (s * w) / 2], [l / 2, h, (s * w) / 2])
      for (const t of [0.4, 0.85]) bar(c.tube, 0.05, [(s * l) / 2, t, -w / 2], [(s * l) / 2, t, w / 2])
    }
    const n = Math.round(l / 0.34)
    for (let i = 0; i <= n; i++) {
      const u = l * (i / n - 0.5) * 0.94
      thin(c.tube, 0.045, [u, h, -w / 2], [u, h, w / 2])
    }
  },
  parallel({ c, bar, pillar, stop }, [l, w, h, rail = h, low]) {
    for (const s of sides) {
      const v = (s * w) / 2
      for (const t of sides) pillar(t * (l / 2 - 0.3), v, h)
      bar(c.tube, 0.052, [-l / 2, rail, v], [l / 2, rail, v])
      if (low)
        for (const t of sides)
          bar(c.tube, 0.05, [t * (l / 2 - 0.3), low, v], [t * (l / 2 + 0.14), low, v])
      stop(0, v, l, 0.17, h)
    }
  },
  /** Bent bars on thick posts, used to stretch the back. */
  arch({ c, bar, box, pillar, thin, stop }, [w, d]) {
    const curve = [
      [0.5, -0.8],
      [0.72, -0.62],
      [0.94, -0.44],
      [1.04, -0.22],
      [1.14, 0],
      [1.08, 0.22],
      [1.02, 0.44],
      [0.86, 0.62],
      [0.7, 0.8],
    ]
    for (const s of sides) {
      const u = s * w * 0.42
      pillar(u, 0, 1.28)
      bar(c.tube, 0.05, ...curve.map(([h, v]): Spot => [u, h, v * d]))
      bar(c.tube, 0.05, [u, 0.5, -d * 0.8], [u, 0.5, 0])
    }
    for (const [h, v] of curve) thin(c.tube, 0.034, [-w * 0.42, h, v * d], [w * 0.42, h, v * d])
    box(0, 0.36, 0, w * 0.62, 0.4, 0.04, c.board)
    stop(0, 0, w, d * 1.66, 1.3)
  },
  /** Two steel turntables share the hoop between them. */
  twist({ c, bar, disc, stop }, [gap]) {
    for (const s of sides) {
      disc((s * gap) / 2, -0.08, 0, 0.26, 0.17, 0x8f9796)
      disc((s * gap) / 2, 0.09, 0, 0.375, 0.05, chrome, 18)
      stop((s * gap) / 2, 0, 0.75, 0.75, 0.2)
    }
    bar(
      c.tube,
      0.055,
      [0, -0.1, -0.29],
      [0, 1.32, -0.29],
      [0, 1.52, -0.18],
      [0, 1.58, 0],
      [0, 1.52, 0.18],
      [0, 1.32, 0.29],
      [0, -0.1, 0.29],
    )
    bar(c.tube, 0.046, [0, 1.02, -0.29], [0, 1.02, 0.29])
    stop(0, 0, 0.1, 0.68, 1.6)
  },
  /** White plates on a low rail are tapped with the back. */
  tap({ c, bar, box, pillar, hoop, stop }, [w]) {
    for (const s of sides) {
      pillar((s * w) / 2, 0, 1.3)
      box(s * w * 0.22, 0.82, 0.07, 0.24, 0.3, 0.06, white)
    }
    for (const h of [0.82, 1.22]) bar(c.tube, 0.05, [-w / 2, h, 0], [w / 2, h, 0])
    hoop(0, 1.02, 0, 0.17, 0.035, c.tube, { n: 10 })
    stop(0, 0, w + 0.1, 0.24, 1.34)
  },
  /** Two places for leg raises, with blue pads on white posts. */
  lift({ c, bar, box, post, stop }, [w]) {
    const blue = 0x2c57a6
    for (const s of sides) {
      post((s * w) / 2, 0, 1.56, 0.1, white)
      const u = s * w * 0.26
      box(u, 1.2, -0.03, 0.3, 0.5, 0.07, blue)
      for (const t of sides) {
        bar(c.tube, 0.046, [u + t * 0.21, 1.0, 0], [u + t * 0.21, 1.0, 0.5])
        box(u + t * 0.21, 1.045, 0.28, 0.08, 0.05, 0.3, blue)
      }
    }
    for (const h of [0.5, 1.0, 1.46]) bar(c.tube, 0.05, [-w / 2, h, 0], [w / 2, h, 0])
    stop(0, 0.22, w + 0.1, 0.62, 1.56)
  },
  pushup({ c, bar, post, stop }, [l]) {
    const rails = [0.34, 0.57, 0.8],
      edge = (i: number) => (i / 3 - 0.5) * l
    for (let i = 0; i < 4; i++)
      post(edge(i), 0, Math.max(rails[i - 1] ?? 0, rails[i] ?? 0) + 0.06, 0.09, c.post)
    rails.forEach((h, i) => bar(c.tube, 0.045, [edge(i), h, 0], [edge(i + 1), h, 0]))
    stop(0, 0, l + 0.1, 0.2, 0.88)
  },
  /** Two inclined boards meet at a shared foot bar. */
  boards({ k, c, at, bar, box, post, stop }, [l]) {
    for (const s of sides) {
      const u = (t: number) => s * t * (l / 2)
      k.solid.beam(at(u(0.14), 0.36, 0), at(u(1), 0.52, 0), 0.5, 0xb48a5c, 0.07, true)
      k.detail.beam(at(u(0.2), 0.41, 0), at(u(0.94), 0.55, 0), 0.24, white, 0.03, true)
      for (const t of [0.24, 0.86])
        for (const v of [-0.2, 0.2]) post(u(t), v, 0.36 + t * 0.14, 0.07, c.post)
      bar(black, 0.09, [u(0.13), 0.6, -0.3], [u(0.13), 0.6, 0.3])
    }
    box(0, 0.32, 0, 0.09, 0.64, 0.5, c.post)
    stop(0, 0, l, 0.6, 0.68)
  },
  /** A seated press below an arched white frame with a green board. */
  seat(p) {
    const { c, bar, box, post, stop } = p
    for (const s of sides) {
      post(s * 0.16, 0, 1.98, 0.075, white)
      bar(white, 0.075, [s * 0.16, 1.98, 0], [s * 0.1, 2.1, 0], [0, 2.14, 0])
      bar(black, 0.05, [s * 0.13, 1.95, 0.03], [s * 0.07, 2.03, 0.03], [0, 2.05, 0.03])
      bar(
        white,
        0.045,
        [s * 0.16, 1.76, 0],
        [s * 0.3, 1.76, 0.08],
        [s * 0.36, 1.36, 0.5],
        [s * 0.36, 1.06, 0.8],
      )
      bar(black, 0.052, [s * 0.36, 1.06, 0.8], [s * 0.18, 1.04, 0.84])
    }
    box(0, 1.15, 0, 0.25, 1.62, 0.035, 0xd5d9d3)
    box(0, 1.68, 0, 0.24, 0.39, 0.06, c.board)
    box(0, 1.53, 0, 0.1, 0.05, 0.068, white)
    chair(p, 0.6)
    stop(0, 0.42, 0.84, 1.02, 2.1)
  },
  /** Two seats back to back below one post with a ring. */
  duo({ k, c, at, bar, box, post, hoop, stop }) {
    box(0, 0.04, 0, 0.5, 0.16, 0.5, black)
    post(0, 0, 1.6, 0.13, c.post)
    box(0.09, 1.0, 0, 0.05, 1.14, 0.3, white)
    hoop(0.09, 1.78, 0, 0.2, 0.06, white, { side: true })
    bar(c.tube, 0.08, [-1.2, 0.1, 0], [1.2, 0.1, 0])
    for (const s of sides) {
      bar(c.tube, 0.07, [0, 0.12, 0], [0, 0.12, s * 1.16])
      bar(c.tube, 0.06, [0, 0.12, s * 0.98], [0, 0.44, s * 0.98])
      box(0, 0.47, s * 0.98, 0.37, 0.07, 0.34, black)
      k.solid.beam(at(0, 0.5, s * 0.76), at(0, 1.02, s * 0.7), 0.32, black, 0.06, true)
      bar(c.tube, 0.05, [s * 1.2, 0.1, -0.3], [s * 1.2, 0.1, 0.3])
      for (const t of sides) {
        const u = t * 0.34
        bar(
          c.tube,
          0.05,
          [0, 1.56, 0],
          [u, 1.62, s * 0.3],
          [u, 1.6, s * 0.86],
          [u, 1.44, s * 1.06],
          [u, 1.16, s * 1.12],
        )
        bar(black, 0.056, [u, 1.16, s * 1.12], [u, 0.96, s * 1.14])
      }
    }
    stop(0, 0, 0.8, 2.34, 1.98)
    stop(0, 0, 2.46, 0.6, 0.16)
  },
  /** Black rails on a row of dark green posts. Each leaves a loop on the
   * -V side and comes down to the paving on the other. */
  levels({ c, bar, post, stop }) {
    for (const u of [-2.1, 0.06, 0.6, 1.7]) {
      post(u, 0, 1.72, 0.12, c.post)
      stop(u, 0, 0.18, 0.18, 1.72)
    }
    for (const u of [0.6, 1.7]) {
      const rail = (...path: [number, number][]) =>
        bar(c.tube, 0.05, ...path.map(([v, h]): Spot => [u, h, v]))
      rail([0, 1.33], [-0.26, 1.33], [-0.37, 1.25], [-0.37, 1.12], [-0.25, 1.03])
      rail([-0.25, 1.03], [0.17, 0.74], [0.4, 0.42], [0.92, 0.17], [0.97, -0.08])
      rail([0, 0.83], [-0.27, 0.83], [-0.36, 0.74], [-0.36, 0.43], [-0.27, 0.35], [0, 0.35])
      stop(u, 0.3, 0.2, 1.42, 1.36)
    }
    post(-2.1, 1.5, 1.86, 0.1, c.post)
    bar(c.tube, 0.045, [-2.1, 1.64, 0], [-2.1, 1.79, 1.5])
    stop(-2.1, 1.5, 0.18, 0.18, 1.86)
  },
  dip({ c, bar, stop }, [l, h]) {
    for (const s of sides) {
      bar(chrome, 0.052, [-l / 2, h, s * 0.27], [l / 2, h, s * 0.27])
      for (const t of sides)
        bar(0xa79c86, 0.055, [t * l * 0.3, h, s * 0.27], [t * l * 0.4, -0.1, s * 0.42])
      bar(c.tube, 0.04, [s * l * 0.33, h * 0.62, -0.32], [s * l * 0.33, h * 0.62, 0.32])
    }
    stop(0, 0, l, 0.94, h)
  },
  /** One turntable below a pair of tall steel loops. */
  spin({ c, bar, disc, hoop, stop }) {
    disc(0, -0.06, 0.06, 0.2, 0.16, black)
    disc(0, 0.1, 0.06, 0.31, 0.05, 0x4d5357, 14)
    for (const v of [-0.3, 0.38]) bar(c.tube, 0.05, [-0.34, 0.04, v], [0.34, 0.04, v])
    bar(
      c.tube,
      0.05,
      [-0.32, 0, -0.3],
      [-0.32, 1.36, -0.3],
      [-0.22, 1.52, -0.3],
      [0.22, 1.52, -0.3],
      [0.32, 1.36, -0.3],
      [0.32, 0, -0.3],
    )
    hoop(0, 1.08, -0.18, 0.27, 0.042, c.tube, { tall: 0.13 })
    stop(0, 0, 0.72, 0.76, 1.55)
  },
  bench({ c, box, post, stop }) {
    box(0, 0.44, 0, 1.5, 0.08, 0.38, black)
    for (const u of [-0.6, 0.6]) for (const v of [-0.13, 0.13]) post(u, v, 0.42, 0.06, c.tube)
    stop(0, 0, 1.52, 0.42, 0.5)
  },
  /** A free-standing cage of upright rollers. */
  roller({ k, c, at, bar, box, disc, hoop, stop }) {
    disc(0, -0.1, 0, 0.12, 0.5, c.post, 8)
    const rib = (i: number, r: number, h: number): Spot => {
      const t = ((i + 0.5) * TAU) / 6
      return [r * Math.cos(t), h, r * Math.sin(t)]
    }
    for (let i = 0; i < 6; i++) {
      bar(
        chrome,
        0.05,
        rib(i, 0.1, 0.34),
        rib(i, 0.36, 0.5),
        rib(i, 0.47, 0.9),
        rib(i, 0.46, 1.44),
        rib(i, 0.36, 1.7),
      )
      k.solid.cylinder(...at(...rib(i, 0.36, 1.68)), 0.055, 0.06, 0x3f8f5f, 6)
      const [u, , v] = rib(i, 0.37, 0)
      box(u, 1.2, v, 0.08, 0.42, 0.08, black)
      for (const h of [0.9, 1.44]) bar(chrome, 0.036, rib(i, 0.46, h), rib(i + 1, 0.46, h))
    }
    hoop(0, 0.42, 0, 0.16, 0.03, c.tube, { n: 8 })
    stop(0, 0, 0.98, 0.98, 1.76)
  },
}

export function exercise(k: FitnessKit, unit: Exercise, site = 'silver') {
  const { kind, x, z, deg, size = [] } = unit
  const base = looks[unit.look ?? site]
  if (!base) throw Error('Unknown colours for outdoor fitness ' + (unit.look ?? site))
  const tint = (hex: string | undefined, other: number) => (hex ? parseInt(hex.slice(1), 16) : other)
  const look = { ...base, board: tint(unit.board, base.board), trim: tint(unit.trim, base.trim) }
  if (kind in frames) return frames[kind](pen(k, x, z, deg, look), size)
  const parts = kind.split('+')
  if (parts.length > 2) throw Error('A shared column has two sides: ' + kind)
  column(pen(k, x, z, deg, look))
  parts.forEach((part, i) => {
    if (!(part in functions)) throw Error('Unknown outdoor fitness function ' + part)
    functions[part](pen(k, x, z, deg + i * 180, look))
  })
}
