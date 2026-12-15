import type { Height, Point, Street, XZ } from '../model'
import { Path } from '../sim/path'
import { type Batch, clamp, lerp, pick, random, TAU, WATER } from './batch'
import type { Obstacles } from './collision'
import { length, mix3, move, signedYaw } from './roadSurface'

/** The river spans, the timber ramp down to the street and the link on the west crest. */
export const riverSpan = 1381404489
const ramp = 1381404488,
  link = 1381404487,
  cyclePath = 573971765,
  crestPath = 573971774
export const footbridgeWays = new Set([riverSpan, ramp, link])
/** Offset from the axis and height of the top rail. */
export const handrail = { side: 2.45, top: 1.22 }

const cream = 0xefe4c6,
  band = 0xd0ccbd,
  steel = 0xaeb09f,
  rib = 0x8f917e,
  paint = 0x93a1a7,
  bearing = 0x3a3f40,
  iron = 0x4c453e,
  tube = 0xcdbc90,
  red = 0x795a58,
  timber = 0x5f4f46,
  concrete = 0xb3b0a4
const boards = [0x9e948a, 0x998f85, 0xa2988d, 0x968c82]

// The expansion joints above both bank piers show in the aerial picture. The
// river piers are cross bearings from Nambu Bridge, good to about a metre.
const bankPiers = [-392.8, -245.4]
// Shores run clockwise: metres along the bridge, then across.
const islets: { x: number; tint: number; growth: number; shore: XZ[] }[] = [
  {
    x: -356.6,
    tint: 0x7b7b50,
    growth: 30,
    shore: [
      [-5.4, -2.2],
      [-4.9, -5.6],
      [-1, -6.1],
      [2.6, -5],
      [5, -3.2],
      [4.3, 0.5],
      [3.4, 4.8],
      [1.4, 8.2],
      [-0.8, 10.4],
      [-4.3, 10.2],
      [-4.4, 6.5],
      [-5, 2],
    ],
  },
  {
    x: -319.3,
    tint: 0x6f7c4b,
    growth: 38,
    shore: [
      [-5.6, -1.5],
      [-4.4, -4.4],
      [-1.5, -5],
      [3.5, -5.2],
      [7, -4.2],
      [6.6, -1],
      [5.4, 3.5],
      [5, 8.2],
      [2.8, 9.6],
      [-1.5, 7.6],
      [-4.8, 5.6],
      [-6, 2.8],
    ],
  },
  {
    x: -281.4,
    tint: 0x857a5c,
    growth: 14,
    shore: [
      [-4.8, -3],
      [-4.2, -4.6],
      [-1.5, -6.3],
      [2.2, -8.4],
      [3.6, -6.6],
      [5.3, -4],
      [5.4, -1.2],
      [3.4, 1.6],
      [1.9, 3.9],
      [-0.6, 4.5],
      [-2.8, 3.7],
      [-4.6, 1],
    ],
  },
]

/** A straight way: metres along it, to its right and up. Either end may be overrun. */
function frame(points: Point[]) {
  const path = new Path(points),
    yaw = signedYaw(points[0], points[points.length - 1]),
    end = path.length
  const at = (s: number, side = 0, up = 0) => move(path.at(s), yaw, s - clamp(s, 0, end), up, side)
  const along = (x: number) => (x - points[0][0]) / Math.cos(yaw)
  return { at, yaw, along, end }
}
type Frame = ReturnType<typeof frame>

/** A path running north to south under the landing at either end of the bridge. */
function crossing(road: Street, ground: Height) {
  const path = new Path(road.points),
    half = road.width / 2
  /** Edge of the path abreast of a spot, on its western (-1) or eastern side. */
  const edge = (x: number, z: number, side: number, beyond = 0): XZ => {
    const s = path.project(x, z),
      [px, , pz] = path.at(s),
      [u, , v] = path.tangent(s),
      out = side * Math.sign(v) * (half + beyond)
    return [px + v * out, pz - u * out]
  }
  /** Just clear of the path and its kerbs, sinking to the turf beside it. */
  const floor = (x: number, z: number): Point => {
    const p = path.at(path.project(x, z)),
      aside = Math.max(0, Math.hypot(x - p[0], z - p[2]) - half - 0.4)
    return [x, Math.max(p[1] + 0.05 - aside * 0.1, ground(x, z) + 0.15), z]
  }
  return { edge, floor }
}
type Crossing = ReturnType<typeof crossing>
// Where the landings meet the station path in the west and the crest path in the east.
const pad: XZ[] = [
  [-416, 174.1],
  [-416, 183.5],
]
const apron: XZ[] = [
  [-223, 194.3],
  [-224, 201.7],
]

// Posts swell outwards at half height and return at the top.
const bow = [
  [0.08, 0],
  [0.6, 0.13],
  [1, 0.1],
  [1.3, -0.03],
]
const lean = (h: number) => {
  const i = bow.findIndex((p) => p[0] >= h)
  const [a, u] = bow[i - 1],
    [b, v] = bow[i]
  return lerp(u, v, (h - a) / (b - a))
}
function railing(b: Batch, p: Point, q: Point, out: number, last = true, post = iron, rail = tube) {
  const yaw = signedYaw(p, q),
    n = Math.max(1, Math.round(length(p, q) / 2))
  const at = (t: number, h: number, u: number) => move(mix3(p, q, t), yaw, 0, h, out * u)
  for (let i = 0; i < n + (last ? 1 : 0); i++)
    for (let k = 1; k < bow.length; k++) {
      const p = at(i / n, bow[k - 1][0], bow[k - 1][1]),
        q = at(i / n, bow[k][0], bow[k][1])
      b.beam(mix3(p, q, -0.04), mix3(p, q, 1.04), 0.06, post, 0.12)
    }
  for (let h = 0.27; h < 1.3; h += 0.19) b.beam(at(0, h, lean(h)), at(1, h, lean(h)), 0.052, rail)
}
function fence(b: Batch, p: Point, q: Point, last = true) {
  const yaw = signedYaw(p, q),
    n = Math.max(1, Math.round(length(p, q) / 2))
  for (let i = 0; i < n + (last ? 1 : 0); i++)
    b.box(...move(mix3(p, q, i / n), yaw, 0, 0.5, 0), 0.13, 1.3, 0.13, timber, yaw)
  for (const h of [0.26, 0.52, 0.78, 1.04])
    b.beam(move(p, yaw, 0, h, 0), move(q, yaw, 0, h, 0), 0.05, 0x6d5c51, 0.115)
}

/** Cross boards, each a little darker towards its joint. */
function planks(b: Batch, { at }: Frame, start: number, stop: number, lanes: XZ[]) {
  const wood = random(489)
  for (let s = start; s < stop - 0.02; s += 0.2) {
    const e = Math.min(stop, s + 0.2),
      color = pick(boards, wood())
    for (const [l, r] of lanes)
      b.quad(at(s, l, 0.055), at(e, l, 0.055), at(e, r, 0.055), at(s, r, 0.055), color, 0.86, 1)
  }
}

export function footbridge(
  top: Batch,
  works: Batch,
  rails: Batch,
  road: Street,
  ground: Height,
  obs: Obstacles,
  roads: Street[],
) {
  const way = (id: number) => roads.find((r) => r.id === id)!
  const deck = frame(way(riverSpan).points),
    west = crossing(way(cyclePath), ground),
    east = crossing(way(crestPath), ground)
  if (road.id === riverSpan) spans(top, works, rails, road, ground, obs, west, east)
  else if (road.id === ramp) descent(top, works, rails, road, ground, obs, deck, east)
  else landing(top, works, rails, deck, ground, obs, west)
}

function spans(
  top: Batch,
  works: Batch,
  rails: Batch,
  road: Street,
  ground: Height,
  obs: Obstacles,
  west: Crossing,
  east: Crossing,
) {
  const f = frame(road.points),
    { at, yaw, along } = f
  const start = 0,
    stop = along(-226.2)
  const river = islets.map((p) => along(p.x))
  // The girder is haunched over the river piers only.
  const soffit = (s: number) =>
    -Math.max(...river.map((c) => 1.42 - 0.36 * clamp((Math.abs(s - c) - 1) / 5, 0, 1)))
  planks(top, f, start, stop, [[-0.28, 2.26]])
  for (let s = start; s < stop - 0.05; s += 2) {
    const e = Math.min(stop, s + 2)
    const sheet = (b: Batch, l: number, h: number, r: number, k: number, color: number, shade = 1) =>
      b.quad(at(s, l, h), at(s, r, k), at(e, r, k), at(e, l, h), color, shade, shade)
    sheet(top, -2.26, 0.055, -0.42, 0.055, red)
    sheet(top, -0.42, 0.06, -0.28, 0.06, 0xeceae2)
    const u = soffit(s),
      v = soffit(e)
    for (const side of [-1, 1]) {
      sheet(works, side * 2.26, 0.04, side * 2.26, 0.13, cream, 0.85)
      sheet(works, side * 2.26, 0.13, side * 2.65, 0.13, cream)
      sheet(works, side * 2.65, 0.13, side * 2.65, -0.33, band, 0.94)
      sheet(works, side * 2.65, -0.33, side * 1.75, -0.33, band, 0.55)
      const w = side * 1.75
      works.quad(at(s, w, u), at(s, w, -0.33), at(e, w, -0.33), at(e, w, v), steel, 0.86, 0.72)
      works.beam(at(s, w * 1.02, -0.33), at(s, w * 1.02, u), 0.12, rib, 0.07)
    }
    works.quad(at(s, -1.87, u), at(s, 1.87, u), at(e, 1.87, v), at(e, -1.87, v), steel, 0.52, 0.52)
  }
  for (const s of [start, stop]) {
    const cap = (l: number, r: number, h: number) =>
      works.quad(at(s, l, -0.33), at(s, l, h), at(s, r, h), at(s, r, -0.33), band, 0.8)
    cap(-2.26, 2.26, 0.04)
    for (const side of [-1, 1]) cap(side * 2.26, side * 2.65, 0.13)
  }
  const w = handrail.side,
    bay = (stop - start) / 23
  for (let i = 0; i < 23; i++)
    for (const side of [-1, 1]) {
      const a = at(start + i * bay, w * side),
        b = at(start + (i + 1) * bay, w * side)
      railing(rails, a, b, side, i === 22)
      obs.add('barrier', a, b, 0.22, 0, 1.3)
      works.beam(move(a, yaw, 0, -0.68, -side * 0.66), move(b, yaw, 0, -0.68, -side * 0.66), 0.07, rib, 0.06) // prettier-ignore
    }
  for (let i = 1; i < road.points.length; i++)
    obs.add('deck', road.points[i - 1], road.points[i], 5.3, -1.1, 0)
  // Distance bars on the cycle half and walkers stencilled beside the line.
  for (let s = along(-405.8); s < stop - 5; s += 20)
    top.line(at(s, -2.2, 0.07), at(s, -0.5, 0.07), 0.32, 0, 0x9c8c8c)
  for (let s = 4.6; s < stop; s += 10) {
    const mark = (a: number, b: number, l: number, r: number) =>
      top.quad(at(s + a, l, 0.07), at(s + a, r, 0.07), at(s + b, r, 0.07), at(s + b, l, 0.07), 0xe4e2da) // prettier-ignore
    mark(0.68, 0.86, 0.17, 0.35)
    mark(0.2, 0.62, 0.08, 0.44)
    mark(-0.2, 0.2, 0.12, 0.23)
    mark(-0.2, 0.2, 0.29, 0.4)
  }
  for (const x of bankPiers) {
    const s = along(x),
      c = at(s)
    top.line(at(s, -2.26, 0.075), at(s, 2.26, 0.075), 0.36, 0, 0xc3c0b8)
    pier(works, c, yaw, soffit(s), ground(c[0], c[2]), true, obs)
  }
  for (const { x, shore, tint, growth } of islets) {
    const s = along(x),
      c = at(s)
    pier(works, c, yaw, soffit(s), WATER + 1.1, false, obs)
    islet(works, c, yaw, shore, tint, growth)
  }
  for (const s of [1.3, along(-230.2)]) {
    const [x, y, z] = at(s, 0, soffit(s))
    const foot = Math.min(ground(x, z), ...[-2, 2].map((v) => ground(at(s, v)[0], at(s, v)[2]))) - 0.9
    works.box(x, (y + foot) / 2, z, 1.1, y - foot, 4.4, concrete, yaw, 0.62)
    obs.add('abutment', at(s, -2.2), at(s, 2.2), 1.1, foot - at(s)[1], 0)
  }
  // Both ends open like a funnel, in the same cream as the kerbs.
  const splay = (a: Point, b: Point, out: number) => {
    railing(rails, a, b, out, true, cream, cream)
    obs.add('barrier', a, b, 0.22, 0, 1.3)
  }
  for (const i of [0, 1]) {
    const side = 2 * i - 1
    splay(at(start, side * w), west.floor(...west.edge(...pad[i], 1)), -side)
    splay(at(stop, side * w), east.floor(...east.edge(...apron[i], -1)), side)
  }
}

/** Twin steel legs across the bridge in the river, a tower of four on either bank. */
function pier(
  works: Batch,
  c: Point,
  yaw: number,
  low: number,
  foot: number,
  bank: boolean,
  obs: Obstacles,
) {
  const top = c[1] + low - (bank ? 0.46 : 0.38),
    deep = bank ? 0.8 : 0.9,
    under = top - deep,
    half = bank ? 1.23 : 1.3
  const at = (u: number, v: number, y: number): Point => {
    const p = move(c, yaw, u, 0, v)
    p[1] = y
    return p
  }
  const rows = bank ? [-1.02, 1.02] : [0]
  works.box(...at(0, 0, top - deep / 2), bank ? 3.1 : 1.22, deep, 3.95, paint, yaw, 0.82)
  obs.add('pier', at(0, -1.98, top), at(0, 1.98, top), bank ? 3.1 : 1.22, -deep, 0)
  for (const u of rows)
    for (const v of [-half, half]) {
      works.box(...at(u, v, (top + c[1] + low) / 2), 0.6, c[1] + low - top, 0.72, bearing, yaw)
      works.box(
        ...at(u, v, (foot - 0.5 + under) / 2),
        0.37,
        under - foot + 0.5,
        0.37,
        paint,
        yaw,
        0.82,
        false,
      )
      // Gusset between the leg and the cap.
      const ring = (r: number, y: number) => [
        at(u - r, v - r, y),
        at(u + r, v - r, y),
        at(u + r, v + r, y),
        at(u - r, v + r, y),
      ]
      const a = ring(0.185, under - 0.26),
        b = ring(bank ? 0.48 : 0.52, under)
      for (let k = 0; k < 4; k++)
        works.quad(a[k], b[k], b[(k + 1) % 4], a[(k + 1) % 4], paint, 0.7, 0.62)
      obs.add('pier', at(u - 0.19, v, foot), at(u + 0.19, v, foot), 0.38, -0.5, under - foot)
    }
  const high = under - 1.8,
    base = foot + (bank ? 0.25 : 1.3)
  const brace = (u: number, v: number, s: number, t: number) => {
    works.beam(at(u, v, high), at(s, t, high), 0.22, paint, 0.3)
    if (!bank) works.beam(at(u, v, base), at(s, t, base), 0.22, paint, 0.3)
    works.beam(at(u, v, high - 0.2), at(s, t, base + 0.1), 0.09, 0x7a878c, 0.1)
    works.beam(at(s, t, high - 0.2), at(u, v, base + 0.1), 0.09, 0x7a878c, 0.1)
  }
  for (const u of rows) brace(u, -half, u, half)
  if (bank) for (const v of [-half, half]) brace(rows[0], v, rows[1], v)
}

/** A low mound that has settled round the foot of a pier, with tufts of reed. */
function islet(works: Batch, c: Point, yaw: number, shore: XZ[], tint: number, growth: number) {
  const rnd = random(Math.round(-c[0]))
  // Round the traced corners off once.
  const line = shore.flatMap(([a, b], i) => {
    const [u, v] = shore[(i + 1) % shore.length]
    return [
      [a * 0.75 + u * 0.25, b * 0.75 + v * 0.25],
      [a * 0.25 + u * 0.75, b * 0.25 + v * 0.75],
    ]
  })
  const n = line.length,
    bump = line.map(() => rnd())
  const profile = [
    [0, 1.15, 1],
    [0.4, 1.12, 1],
    [0.66, 0.86, 0.96],
    [0.84, 0.5, 0.86],
    [0.97, 0.12, 0.62],
    [1.06, -0.12, 0.42],
    [1.5, -1.6, 0.3],
  ]
  const at = (i: number, r: number): [Point, number] => {
    const [k, h, shade] = profile[r],
      [u, v] = line[i % n],
      b = bump[i % n] - 0.5,
      reach = r === 3 ? k + b * 0.2 : k
    const p = move(c, yaw, u * reach, 0, v * reach)
    p[1] = WATER + h + (r && r < 4 ? b * 0.2 : 0)
    return [p, shade * (1 + b * 0.12)]
  }
  works.grid(n, 3, tint, (i, r) => at(Math.round(i * n), Math.round(r * 3)))
  works.grid(n, 3, 0x766a55, (i, r) => at(Math.round(i * n), 3 + Math.round(r * 3)))
  for (let j = 0; j < growth; j++) {
    const [u, v] = line[Math.floor(rnd() * n)],
      k = 0.34 + 0.5 * rnd()
    const [x, , z] = move(c, yaw, u * k, 0, v * k)
    const y = WATER + lerp(1.15, 0.5, clamp((k - 0.4) / 0.44, 0, 1)) - 0.08
    const h = (0.4 + 0.8 * rnd()) * (0.7 + growth / 60),
      colors = pick(
        [
          [0x8c9a55, 0x77894a],
          [0x9aa05a, 0x858a4e],
          [0x9c8f5e, 0x857850],
        ],
        rnd(),
      )
    for (let i = 0; i < 9; i++) {
      const a = (i / 9 + rnd() * 0.1) * TAU,
        r = h * (0.25 + 0.4 * rnd()),
        w = 0.1 + 0.06 * rnd()
      const dx = Math.cos(a),
        dz = Math.sin(a)
      works.tri(
        [x - dz * w, y, z + dx * w],
        [x + dz * w, y, z - dx * w],
        [x + dx * r, y + h * (0.7 + 0.3 * rnd()), z + dz * r],
        colors[i % 2],
      )
    }
  }
}

function descent(
  top: Batch,
  works: Batch,
  rails: Batch,
  road: Street,
  ground: Height,
  obs: Obstacles,
  deck: Frame,
  east: Crossing,
) {
  // The first metres cross the crest path. The ramp proper is straight.
  const f = frame(road.points.filter((p) => p[0] > -224)),
    { at, yaw, along } = f
  const start = along(-219.2),
    stop = along(-192)
  const half = 1.95,
    neck = along(-194.4)
  const floor = (s: number, e: number, l: number, r: number, color: number) =>
    top.quad(at(s, l, 0.055), at(s, r, 0.055), at(e, r, 0.055), at(e, l, 0.055), color)
  planks(top, f, start, stop, [
    [-0.25, half],
    [-half, -1.65],
  ])
  // The crest path runs level through the platform, so only the ramp is a deck.
  for (let s = start; s < stop - 0.05; s += 4) {
    const e = Math.min(stop, s + 4)
    obs.add('deck', at(s), at(e), 2 * half, -0.35, 0)
    floor(s, e, -1.65, -0.32, red)
    floor(s, e, -0.32, -0.25, 0xcfc7b6)
    works.quad(
      at(s, -half, -0.2),
      at(s, half, -0.2),
      at(e, half, -0.2),
      at(e, -half, -0.2),
      timber,
      0.6,
      0.6,
    )
  }
  const bay = (neck - start) / 6
  for (let i = 0; i < 6; i++)
    for (const side of [-1, 1]) {
      const a = at(start + i * bay, side * half),
        b = at(start + (i + 1) * bay, side * half)
      works.beam(
        move(a, yaw, 0, -0.12, side * 0.06),
        move(b, yaw, 0, -0.12, side * 0.06),
        0.12,
        timber,
        0.36,
      )
      fence(rails, a, b, false)
      obs.add('barrier', a, b, 0.2, 0, 1.2)
    }
  // Slender posts in pairs, each on a small concrete footing.
  for (let s = start + 3.6; s < stop - 1; s += 3) {
    const pair = [-1.55, 1.55].map((v) => at(s, v))
    if (pair.some(([x, y, z]) => y - ground(x, z) < 0.9)) continue
    works.beam(at(s, -1.8, -0.36), at(s, 1.8, -0.36), 0.14, 0x8b8f8f, 0.2)
    for (const [x, y, z] of pair) {
      const g = ground(x, z)
      works.box(x, (g + y - 0.4) / 2, z, 0.15, y - 0.4 - g, 0.15, 0x9da2a2, yaw, 0.76, false)
      works.box(x, g, z, 0.5, 0.3, 0.5, concrete, yaw)
      obs.add('post', [x - 0.08, g, z], [x + 0.08, g, z], 0.16, 0, y - g)
    }
  }
  // Seat on the town side of the crest, with its bearing blocks.
  const seat = along(-217.6),
    y = at(seat)[1] - 0.62,
    low = ground(...plan(at(seat + 0.8))) - 0.8
  works.box(...at(seat, 0, (low - y) / 2 - 0.62), 1, y - low, 5.4, 0x8e8c84, yaw, 0.62)
  for (const v of [-1.5, 0, 1.5]) works.box(...at(seat, v, -0.48), 0.5, 0.28, 0.6, 0xc9c6bb, yaw)
  obs.add('abutment', at(seat, -2.7), at(seat, 2.7), 1, low - y - 0.62, -0.35)
  platform(top, works, rails, f, obs, deck, east)
  threshold(top, works, rails, f, ground, obs)
}
const plan = (p: Point): XZ => [p[0], p[2]]

/** Boards between the steel deck and the ramp, where the crest path crosses. */
function platform(
  top: Batch,
  works: Batch,
  rails: Batch,
  f: Frame,
  obs: Obstacles,
  deck: Frame,
  { edge, floor }: Crossing,
) {
  const joint = deck.along(-226.2),
    start = f.along(-219.2)
  // Laps a little over the end of the steel deck.
  const nw = deck.at(joint - 0.1, -2.26, 0.06),
    sw = deck.at(joint - 0.1, 2.26, 0.06),
    ne = f.at(start, -1.95, 0.055),
    se = f.at(start, 1.95, 0.055)
  // Level with both decks at its ends, as low as the crest path allows between them.
  const at = (t: number, v: number, up = 0): Point => {
    const [x, y, z] = mix3(mix3(nw, ne, t), mix3(sw, se, t), v)
    return [x, Math.max(y - 0.055 * (1 - Math.abs(2 * t - 1)), floor(x, z)[1]) + up, z]
  }
  const steps = (t: number, e: number, add: (i: number, j: number) => void) => {
    for (let i = t; i < e - 0.001; i += 0.1) add(i, Math.min(e, i + 0.1))
  }
  const patch = (t: number, e: number, v: number, w: number, color: number, up = 0) =>
    steps(t, e, (i, j) => top.quad(at(i, v, up), at(i, w, up), at(j, w, up), at(j, v, up), color))
  // The cycle strip moves away from the kerb towards the ramp.
  steps(0, 1, (i, j) => {
    top.quad(at(i, 0), at(i, i * 0.077), at(j, j * 0.077), at(j, 0), boards[1])
    top.quad(at(i, i * 0.077), at(i, 0.41), at(j, 0.41), at(j, j * 0.077), red)
  })
  patch(0, 1, 0.41, 1, boards[1])
  patch(0.03, 0.08, 0.01, 0.41, 0xc3c0b8, 0.012)
  // Pedestrian stencil on a red field.
  patch(0.26, 0.6, 0.48, 0.97, red, 0.012)
  patch(0.31, 0.34, 0.58, 0.64, 0xe4e2da, 0.024)
  patch(0.36, 0.45, 0.55, 0.67, 0xe4e2da, 0.024)
  patch(0.45, 0.54, 0.57, 0.6, 0xe4e2da, 0.024)
  patch(0.45, 0.54, 0.63, 0.66, 0xe4e2da, 0.024)
  const skirt = (p: Point, q: Point) =>
    works.quad(move(p, 0, 0, -0.5, 0), p, q, move(q, 0, 0, -0.5, 0), concrete, 0.7, 0.85)
  for (const v of [0, 1]) {
    const a = floor(...edge(...apron[v], -1)),
      b = floor(...edge(...apron[v], 1))
    const out = (t: number, u: number): Point => {
      const [x, y, z] = mix3(at(t, v), mix3(a, b, t), u)
      return [x, u < 1 ? Math.max(y, floor(x, z)[1]) : floor(x, z)[1], z]
    }
    steps(0, 1, (i, j) => {
      for (let u = 0; u < 1; u += 0.25)
        top.quad(out(i, u), out(i, u + 0.25), out(j, u + 0.25), out(j, u), boards[1])
      skirt(out(i, 1), out(j, 1))
    })
    skirt(at(0, v), a)
    skirt(b, at(1, v))
    fence(rails, b, at(1, v), false)
    obs.add('barrier', b, at(1, v), 0.2, 0, 1.2)
  }
}

/** The ramp opens between two granite name stones and meets the pavement. */
function threshold(top: Batch, works: Batch, rails: Batch, f: Frame, ground: Height, obs: Obstacles) {
  const { at, yaw, along } = f
  const neck = along(-194.4),
    end = along(-192),
    kerb = along(-190.8)
  const pale = 0xe4e2db
  for (const [side, wide] of [
    [-1, 2.5],
    [1, 3.2],
  ]) {
    const a = at(neck, side * 1.95),
      b = at(end - 0.7, side * wide)
    fence(rails, a, b)
    obs.add('barrier', a, b, 0.2, 0, 1.2)
    top.quad(
      at(neck, side * 1.95, 0.055),
      at(end - 0.7, side * wide, 0.055),
      at(end, side * wide, 0.055),
      at(end, side * 1.95, 0.055),
      boards[0],
    )
    // Stone with a raked face towards the street, a plaque and a rounded head.
    const v = side * (wide + 0.36),
      s = end - 0.6,
      foot = -0.06
    const face = [
      [-0.52, foot],
      [-0.52, 1.02],
      [-0.38, 1.22],
      [0.06, 1.27],
      [0.24, 1.16],
      [0.5, 0.34],
      [0.62, 0.3],
      [0.62, foot],
    ]
    const edge = (k: number, w: number) => at(s + face[k][0], v + w * 0.33, face[k][1])
    for (let k = 1; k < face.length; k++) {
      works.quad(edge(k - 1, -1), edge(k - 1, 1), edge(k, 1), edge(k, -1), pale)
      if (k > 1) for (const w of [-1, 1]) works.tri(edge(0, w), edge(k - 1, w), edge(k, w), pale)
    }
    const plaque = (t: number, w: number) =>
      at(s + lerp(0.5, 0.24, t) + 0.012, v + w * 0.21, lerp(0.34, 1.16, t))
    rails.quad(plaque(0.3, -1), plaque(0.86, -1), plaque(0.86, 1), plaque(0.3, 1), 0x2f5148)
    obs.add('stone', at(s - 0.52, v), at(s + 0.62, v), 0.66, -0.06, 1.27)
  }
  // The stones share a plinth with the retained end of the ramp. From there
  // it is a short fall to the pavement.
  const y = at(end)[1] - 0.03,
    foot = Math.min(...[-3.2, 3.9].map((v) => ground(...plan(at(end - 1.4, v))))) - 0.5
  works.box(
    ...at((neck + end) / 2, 0.35, (foot - y) / 2 - 0.03),
    end - neck,
    y - foot,
    7.4,
    concrete,
    yaw,
    0.66,
  )
  works.quad(
    at(end, -3.35, -0.03),
    at(end, 4.05, -0.03),
    at(kerb, 4.05, -0.27),
    at(kerb, -3.35, -0.27),
    0xb7b1a4,
  )
  for (const v of [-3.35, 4.05]) {
    const low = (s: number) => {
      const [x, , z] = at(s, v)
      return [x, ground(x, z) - 0.3, z] as Point
    }
    works.quad(low(end), at(end, v, -0.03), at(kerb, v, -0.27), low(kerb), concrete, 0.66, 0.8)
  }
  const pole = at(end - 0.4, -4.1),
    g = ground(pole[0], pole[2])
  works.cylinder(pole[0], g - 0.3, pole[2], 0.035, 3, 0x9da2a2, 6)
  pole[1] = g + 2.4
  plate(rails, pole, yaw, 0x1f4f9c, 0x2a5db0)
  pole[1] -= 0.64
  plate(rails, pole, yaw, 0xc2352f, 0xf1efe8)
}

/** Round sign of 60 cm: shared path in blue, no motorcycles in red. */
function plate(b: Batch, c: Point, yaw: number, rim: number, face: number) {
  const at = (u: number, v: number, out: number) => move(c, yaw, 0.04 + out, v, u)
  for (let i = 0; i < 16; i++) {
    const [p, q] = [i, i + 1].map((k) => [Math.cos((k / 16) * TAU), Math.sin((k / 16) * TAU)])
    b.tri(at(0, 0, 0), at(p[0] * 0.3, p[1] * 0.3, 0), at(q[0] * 0.3, q[1] * 0.3, 0), rim)
    b.tri(
      at(0, 0, 0.015),
      at(p[0] * 0.23, p[1] * 0.23, 0.015),
      at(q[0] * 0.23, q[1] * 0.23, 0.015),
      face,
    )
  }
  const bar = (u: number, v: number, s: number, t: number, w: number, color: number, out: number) =>
    b.beam(at(u, v, out), at(s, t, out), 0.01, color, w)
  if (face === 0x2a5db0) {
    bar(0, -0.17, 0, 0.17, 0.02, 0xffffff, 0.03)
    for (const u of [-0.15, -0.05]) bar(u - 0.035, -0.07, u + 0.035, -0.07, 0.07, 0xffffff, 0.03)
    bar(-0.15, -0.05, -0.07, 0.06, 0.03, 0xffffff, 0.03)
    bar(0.1, -0.12, 0.1, 0.07, 0.06, 0xffffff, 0.03)
    bar(0.075, 0.12, 0.125, 0.12, 0.05, 0xffffff, 0.03)
  } else {
    for (const u of [-0.11, 0.11]) bar(u - 0.04, -0.06, u + 0.04, -0.06, 0.08, 0x2c2f31, 0.03)
    bar(-0.11, 0, 0.1, 0.03, 0.06, 0x2c2f31, 0.03)
    bar(-0.16, 0.16, 0.16, -0.16, 0.04, rim, 0.045)
  }
}

/** Landing laid over the blue cycle path, with a bay towards the station. */
function landing(
  top: Batch,
  works: Batch,
  rails: Batch,
  deck: Frame,
  ground: Height,
  obs: Obstacles,
  { edge, floor }: Crossing,
) {
  const [end, high] = deck.at(0)
  const level = ([x, z]: XZ): Point => {
    const p = floor(x, z)
    return [x, lerp(p[1], Math.max(p[1], high + 0.055), clamp((x - end) / 2.6 + 1, 0, 1)), z]
  }
  const corner = (side: number) => plan(deck.at(0, side * handrail.side))
  const between = (a: XZ, b: XZ, t: number): XZ => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]
  const north = edge(...pad[0], 1),
    south = edge(...pad[1], 1)
  // The eastern side runs along one splay, the end of the deck and the other splay.
  const shore = [
    north,
    between(north, corner(-1), 0.5),
    corner(-1),
    between(corner(-1), corner(1), 0.4),
    between(corner(-1), corner(1), 0.7),
    corner(1),
    between(corner(1), south, 0.5),
    south,
  ]
  const n = shore.length - 1,
    rows = shore.map((b) => [edge(pad[0][0], b[1], -1, 0.04), b])
  top.grid(n, 8, 0x6f5a54, (t, u) => {
    const [a, b] = rows[Math.round(t * n)]
    return [level(between(a, b, u)), 1]
  })
  const skirt = (p: Point, q: Point) => {
    const drop = ([x, y, z]: Point): Point => [x, Math.min(y, ground(x, z)) - 0.3, z]
    works.quad(drop(p), p, q, drop(q), concrete, 0.7, 0.85)
  }
  for (let i = 1; i <= n; i++) for (const k of [0, 1]) skirt(level(rows[i - 1][k]), level(rows[i][k]))
  for (const [a, b] of [rows[0], rows[n]]) skirt(level(a), level(b))
  const bay = [
    [175.9, 0],
    [175.9, 2.4],
    [180.7, 2.4],
    [180.7, 0],
  ].map(([z, deep]): Point => {
    const [, y] = level(edge(pad[0][0], z, -1)),
      [u, v] = edge(pad[0][0], z, -1, deep)
    return [u, y + 0.005, v]
  })
  top.quad(bay[0], bay[1], bay[2], bay[3], 0x75625a)
  for (let i = 1; i < 4; i++) {
    skirt(bay[i - 1], bay[i])
    railing(rails, bay[i - 1], bay[i], 1, i === 3, cream, cream)
    obs.add('barrier', bay[i - 1], bay[i], 0.22, 0, 1.3)
  }
}
