import * as T from 'three'
import type { Building, Point } from '../model'
import { Batch, lerp, surface } from './batch'
import type { Lamp } from './night'
import type { Obstacles } from './collision'
import { label, litSurface } from './signs'
import { wheelchair } from './entryParking'
import { sportsSpots } from './sportsSpots'
import { solar } from './solarPanel'
import { curtains, frame, railing, rectangle, segment } from './architecturalKit'

const metal = 0xc6cccc,
  white = 0xe9e8e1,
  stone = 0xa6a9a6,
  base = 0.48,
  // The drawings use a court at 0.48. It was surveyed 7.05 m above sea level,
  // and the retention basin below it lies at about 2 m.
  sunk = -0.43,
  floor = -5 - sunk
type Block = ReturnType<typeof rectangle>
type Solids = Pick<Obstacles, 'add'>
/** Columns or a wall between the floor of the basin and a deck. */
const under = (top: number): [number, number] => [(top + floor - 0.3) / 2, top - floor + 0.3]

function pumpHouse(b: Batch, g: Batch, peak: number) {
  // Two different-width sections follow the offset in OSM 659651672. The yard
  // lies at street level, the side towards the basin stands on its floor.
  const angle = 0.22
  for (const [x, z, w, d, h] of [
    [-112.15, -134.11, 14.02, 43.3, peak - 1.01],
    [-117.32, -98.37, 17.2, 28.55, peak],
  ]) {
    const { at, box } = frame(b, x, z, angle)
    const [middle, tall] = under(h),
      [rib, long] = under(h - 0.79)
    box(0, middle, 0, w, tall, d, white)
    box(0, h, 0, w + 0.48, 0.32, d + 0.4, metal)
    box(0, h + 0.16, 0, w - 0.31, 0.13, d - 0.38, 0x8e9d96)
    for (const s of [-1, 1]) {
      box(0, h + 0.29, (d / 2) * s, w, 0.43, 0.221, white)
      box((w / 2) * s, h + 0.29, 0, 0.213, 0.43, d, white)
      box((w / 2) * s, 0.19, 0, 0.14, 1.2, d, 0xb4b4aa)
      for (let i = 0; i < Math.round(d / 4); i++) {
        const v = -d / 2 + 2.2 + 4 * i
        // The register describes a single tall hall. Leave a solid lower
        // wall and put the high windows under the parapet.
        const x = (w * 0.5 + 0.088) * s
        box(x, h - 3.068, v, 0.203, 2.745, 3.087, 0x8b999e)
        g.box(...at(x + 0.114 * s, h - 3.068, v), 0.065, 2.564, 2.932, 0x38555e, angle)
        for (const u of [-0.481, 0.481]) box(x + 0.16 * s, h - 3.068, v + u, 0.09, 2.631, 0.078, metal)
        box(x + 0.172 * s, h - 2.58, v, 0.061, 0.074, 2.996, metal)
        box(x, rib, v - 1.88, 0.316, long, 0.426, 0xc5c8c5)
        if (i % 3 === 0) {
          box(x, 2.977, v, 0.138, 1.123, 1.911, 0x687b81)
          for (let j = 0; j < 5; j++)
            box(x + s * 0.109, 2.592 + j * 0.191, v, 0.117, 0.079, 1.803, metal)
        }
      }
    }
    for (const s of [-1, 1]) {
      for (const y of [1.675, 5.261, h - 4.629, h - 1.399]) {
        box((w / 2 + 0.014) * s, y, 0, 0.083, 0.092, d, stone)
        box(0, y, (d / 2 + 0.018) * s, w, 0.092, 0.085, stone)
      }
      for (let j = -1; j <= 1; j++) {
        box(j * 3.537, h - 3.018, (d * 0.5 + 0.08) * s, 3.032, 2.543, 0.183, stone)
        g.box(...at(j * 3.537, h - 3.018, (d * 0.5 + 0.189) * s), 2.81, 2.31, 0.061, 0x396271, angle)
        box(j * 3.537, h - 3.018, (d * 0.5 + 0.226) * s, 0.088, 2.44, 0.093, metal)
      }
    }
    const strips = d > 30 ? 3 : 1
    for (let j = 0; j < strips; j++)
      solar(
        b,
        (u, y, v) => at(u - 0.41, y, (j - (strips - 1) / 2) * 14.36 + v),
        angle,
        w - 2.2,
        strips === 1 ? 24.76 : 11.63,
        h + 0.43,
      )
  }
  // The screens over the intake stand on a concrete block beside the basin.
  // The aerial picture shows their length, the openings are an estimate.
  const { box } = frame(b, -112.15, -134.11, angle),
    deck = -0.9,
    bay = 4.36,
    [middle, tall] = under(deck)
  box(9.62, middle, 3.4, 5.24, tall, 9 * bay + 0.7, 0xaeaea6)
  box(9.51, 3.21, 3.4, 4.98, 0.345, 9 * bay + 0.2, metal)
  for (let i = 0; i < 10; i++) {
    const v = 3.4 + (i - 4.5) * bay
    box(11.79, (deck + 3.2) / 2, v, 0.207, 3.2 - deck, 0.23, stone)
    box(9.51, 3.59, v, 5.33, 0.677, 0.26, white)
    if (i === 9) continue
    box(7.06, 1.57, v + 1.09, 0.13, 2.49, 1.46, 0x6e7b80)
    box(12.2, middle - 0.35, v + bay / 2, 0.12, tall - 1.1, 3.3, 0x2f3836)
  }
}

function mainHall(parent: T.Object3D, b: Batch, g: Batch, hall: Block) {
  const { at, box, d, w, h, angle } = hall
  const end = d / 2,
    right = w / 2,
    left = -right
  box(0, (h + base) / 2, 0, w, h - base, d, white)
  box(0, base - 0.212, 0, w + 0.18, 0.53, d + 0.17, 0xa9aea9)
  for (const s of [-1, 1]) {
    const [y, tall] = under(base)
    for (let i = 0; i < 8; i++) box((i - 3.5) * 6.41, y, (end - 1.64) * s, 0.49, tall, 0.54, stone)
    box(right * s, h + 0.197, 0, 0.244, 0.414, d + 0.21, white)
    box(0, h + 0.197, end * s, w, 0.418, 0.219, white)
    box(0, h - 0.811, end * s, w, 0.033, 0.056, 0xced0cd)
  }
  box(0, h - 0.068, 0, w - 0.3, 0.253, d - 0.335, 0xbec7cd)
  for (let i = -15; i <= 15; i++) box(i * 1.571, h + 0.09, 0, 0.032, 0.08, d - 0.47, metal)
  solar(b, (x, y, z) => at(x - 7.81, y, z), angle, 31.8, 5.87, h + 0.27)
  solar(b, (x, y, z) => at(x + 16.8, y, z), angle, 10.25, 17.87, h + 0.37)
  // A diagonal cut on the south facade wraps round the corner onto the west.
  const cut = 12.35
  const corner = h - 3.14
  const diagonal = (u: number, y: number) => at(left + u, y, end + 0.059)
  g.tri(diagonal(0, base), diagonal(0, corner), diagonal(cut, base), 0x3a687c)
  for (let i = 0; i < 8; i++) {
    const u = (cut * i) / 8
    b.beam(diagonal(u, base), diagonal(u, lerp(corner, base, i / 8)), 0.118, metal)
  }
  for (let i = 1; i <= 4; i++)
    b.beam(
      diagonal(0, lerp(base, corner, i / 5)),
      diagonal(cut * (1 - i / 5), lerp(base, corner, i / 5)),
      0.103,
      metal,
    )
  b.beam(diagonal(0, corner), diagonal(cut, base), 0.136, metal)
  curtains(b, g, at(left - 0.067, base, end), at(left - 0.067, base, -4.67), corner, 1.47, 5)
  for (const u of [-17.3, 0, 17.3])
    curtains(b, g, at(u + 5, 3.57, -end - 0.014), at(u - 5, 3.57, -end - 0.014), 6.14, 1.69, 2)
  for (let j = 0; j < 5; j++) box(right + 0.01, 7.47, -3.38 + j * 2.11, 0.092, 2.78, 1.59, 0x88a1ad)
  label(
    parent,
    at(-9.41, 10.32, end + 0.154),
    12.58,
    1.775,
    angle,
    '양주문화체육센터',
    '',
    '',
    '#16304b',
    0.32,
  )
  for (let i = 0; i < 3; i++)
    b.cylinder(
      ...at(-16.9 + i * 0.39, 9.84 + i * 0.15, end + 0.19),
      0.323,
      0.912,
      [0x108f9e, 0xc4434c, 0x4aa565][i],
      9,
    )
}

function auditorium(b: Batch, g: Batch, hall: Block, obs: Solids) {
  const { at, box, w, d, h } = hall
  const l = -w / 2,
    end = d / 2
  box(0, (base + h) / 2, 0, w, h - base, d, white)
  box(0, base - 0.28, 0, w + 0.111, 0.56, d, 0xadaeab)
  box(0, h + 0.103, 0, w - 0.39, 0.24, d - 0.27, 0x998b82)
  for (const f of [-1, 1]) {
    box(0, h + 0.37, f * end, w, 0.68, 0.291, white)
    box((f * w) / 2, h + 0.37, 0, 0.285, 0.68, d, white)
    railing(b, at(l, h + 0.66, f * end), at(-l, h + 0.66, f * end))
    railing(b, at(f * l, h + 0.66, -end), at(f * l, h + 0.66, end))
    const [y, tall] = under(base)
    for (let i = 0; i < 8; i++) box(-19.34 + 5.55 * i, y, f * 10.62, 0.44, tall, 0.5, white)
  }
  for (let j = 0; j < 2; j++) {
    box(-8.7 + j * 19.04, h + 0.328, 0, 16.87, 0.196, 19.88, 0x887d7c)
    for (let i = 0; i < 10; i++)
      box(-16.28 + j * 19.04 + i * 1.69, h + 0.46, 0, 0.035, 0.043, 19.54, 0xa99d92)
  }
  box(2.36, h + 0.55, 0, 2.3, 0.52, d - 1.022, 0xc6c5c0)
  curtains(b, g, at(l - 0.091, base, end - 0.61), at(l - 0.091, base, -4.38), 3.725, 1.3, 2)
  curtains(b, g, at(l + 0.28, base, end + 0.064), at(-l - 0.28, base, end + 0.064), 4.723, 1.34, 3)
  box(0, base - 0.191, end + 1.17, w, 0.377, 2.34, white)
  railing(b, at(l, base, end + 2.32), at(-l, base, end + 2.32))
  const [foot, tall] = under(base)
  for (let i = 0; i < 8; i++) box(-19.25 + 5.5 * i, foot, end + 1.93, 0.306, tall, 0.413, white)
  // Three exterior flights, two landings, and the lift above the north wall.
  const z = -end - 2.29
  let cur = l
  const rise = (h + 0.21 - base) / 42
  for (let k = 0; k < 3; k++) {
    const y = base + 14 * k * rise
    for (let i = 0; i < 14; i++) {
      const u = cur + 0.326 * (i + 0.5),
        top = y + (i + 1) * rise
      box(u, (base + top) / 2, z, 0.328, top - base, 4.44, 0xbabbb9)
      box(u - 0.143, top + 0.006, z, 0.05, 0.015, 4.41, 0x888b8b)
    }
    const m = cur + 14 * 0.326
    for (const e of [z - 2.18, z + 2.18]) {
      b.beam(at(cur, y + 0.324, e), at(m, y + 14 * rise + 0.324, e), 0.217, white, 0.814)
      railing(b, at(cur, y + 0.28, e), at(m, y + 14 * rise + 0.28, e), 0.789, 1.122)
      railing(b, at(m, y + 14 * rise, e), at(m + 1.712, y + 14 * rise, e))
    }
    box(m + 0.856, (base + y + 14 * rise) / 2, z, 1.712, y + 14 * rise - base, 4.44, 0xbabcb8)
    cur = m + 1.712
  }
  box(9.41, h - 0.005, z, 23.27, 0.43, 4.647, metal)
  box(16.13, 5.226, z + 0.894, 5.458, 11.557, 6.458, white)
  box(16.13, 11.084, z + 0.894, 5.73, 0.36, 6.72, metal)
  curtains(b, g, at(13.37, h + 0.24, z + 2.41), at(13.37, h + 0.24, z - 0.63), 10.631, 1.09, 2)
  obs.add('steps', at(l, base, z), at(cur, h + 0.21, z), 4.55, -8, 0.46)
  obs.add('lift', at(13.35, 0, z + 0.89), at(18.86, 0, z + 0.89), 6.51, -2, 11.26)
}

function heartOfHalls(b: Batch, g: Batch, gym: Block, stage: Block, obs: Solids) {
  const h = 5.51
  const a = gym.at(-10.35, base, 15.67),
    d = gym.at(12.52, base, 15.67)
  const e = stage.at(0.22, base, -19.64),
    f = stage.at(-15.84, base, -19.64)
  const start = gym.at(-10.35, base, 11.84),
    end = stage.at(-15.84, base, -16.63)
  const walk = (p: Point, y: number): Point => [p[0], y, p[2]]
  const gallery = [start, a, d, e, f, end]
  for (let i = 1; i < gallery.length; i++) {
    const prev = gallery[i - 1],
      next = gallery[i]
    const { w, box } = segment(b, prev, next)
    curtains(b, g, prev, next, h - 1.06, 1.34, 3)
    box(0, h - 0.46, 0, w + 0.096, 1.22, 0.301, white)
    box(0, base + 0.13, 0, w, 0.248, 0.226, metal)
    railing(b, walk(prev, h + 0.173), walk(next, h + 0.173))
    obs.add('lobby', prev, next, 0.412, -0.32, h + 0.774)
  }
  const deck = [
    ...gallery,
    stage.at(-1.54, base, -16.63),
    stage.at(-1.54, base, -11.69),
    stage.at(14, base, -11.69),
    gym.at(21.2, base, 11.87),
  ]
  const panels = T.ShapeUtils.triangulateShape(
    deck.map((p) => new T.Vector2(p[0], p[2])),
    [],
  )
  for (const [i, j, k] of panels) {
    b.tri(walk(deck[i], h), walk(deck[k], h), walk(deck[j], h), 0xb2b1aa)
    b.tri(walk(deck[i], h - 0.34), walk(deck[j], h - 0.34), walk(deck[k], h - 0.34), 0x747771)
  }
  for (let i = gallery.length; i <= deck.length; i++) {
    const p = deck[i - 1],
      q = deck[i % deck.length]
    b.quad(walk(p, h - 0.34), walk(p, h), walk(q, h), walk(q, h - 0.34), white)
  }
  // A tensile shade spans the crook of the two wings.
  const l = gym.at(-3.5, base, 16.54),
    r = stage.at(-10.48, base, -20.34)
  const shade = [l, d, e, r]
  const tip: Point = [-57.32, h + 1.683, -190.52]
  for (let i = 0; i < 4; i++) {
    const p = shade[i],
      q = shade[(i + 1) % 4]
    const u = walk(p, h - 0.25),
      v = walk(q, h - 0.25)
    b.cylinder(...p, 0.178, h - base - 0.2, white, 9)
    b.beam(u, v, 0.192, white, 0.131)
    b.tri(u, tip, v, i % 2 ? 0xebeff0 : 0xfbf9f4)
    b.beam(u, tip, 0.077, white)
  }
  for (const [i, q] of [
    [0, r],
    [1, l],
  ] as const) {
    const p = i ? a : f
    b.beam(walk(p, h - 0.25), walk(q, h - 0.25), 0.235, white)
    b.beam(walk(p, h - 0.25), walk(q, h - 1.757), 0.123, metal)
  }
  const doors = (u: Point, v: Point) => {
    const { box, w, at } = segment(b, u, v)
    box(0, base + 2.88, 1.19, w + 0.39, 0.141, 2.48, 0x87959d)
    for (const j of [-1, 1]) {
      box(j * (w / 2 - 0.068), base + 1.43, 2.261, 0.153, 2.86, 0.16, 0x838e8e)
      box(j * 0.023, base + 1.36, 0.146, 0.062, 2.65, 0.127, metal)
      box(j * 1.038, base + 1.36, 0.146, 0.085, 2.65, 0.127, metal)
      g.box(
        ...at(j * 0.531, base + 1.36, 0.117),
        0.926,
        2.65,
        0.079,
        0x1c3944,
        Math.atan2(v[2] - u[2], v[0] - u[0]),
      )
    }
    box(0, base + 1.35, 0.201, w, 0.078, 0.042, 0x91afaf)
    box(0, base + 2.674, 0.201, w, 0.185, 0.042, metal)
  }
  doors(start, a)
  doors(f, end)
  gym.box(6.99, 7.228, 12, 0.43, 4.114, 0.53, 0xc4c6c3)
  gym.box(15.55, 6.441, 11.917, 1.91, 1.99, 0.336, 0xa5b3b4)
  gym.box(15.55, 7.576, 12.442, 2.38, 0.155, 1.376, metal)
  const lip = stage.at(-20.55, base, -16.73)
  obs.add('lobby', lip, f, 0.331, 0, 1.17)
}

export function yangju(scene: T.Scene, buildings: Building[], solids: Obstacles) {
  const parent = new T.Group()
  parent.position.y = sunk
  scene.add(parent)
  const b = new Batch()
  const lift = ([x, y, z]: Point): Point => [x, y + sunk, z]
  const obs: Solids = {
    add: (kind, p, q, ...size) => solids.add(kind, lift(p), lift(q), ...size),
  }
  const hall = (id: string) => {
    const plan = rectangle(
      b,
      buildings.find((h) => h.id === id)!,
    )
    return { ...plan, h: plan.h - sunk }
  }
  const gym = hall('yangju-gym'),
    stage = hall('yangju-stage')
  const g = new Batch()
  pumpHouse(b, g, buildings.find((h) => h.id === '659651672')!.h - sunk)
  mainHall(parent, b, g, gym)
  auditorium(b, g, stage, obs)
  heartOfHalls(b, g, gym, stage, obs)
  const lamps: Lamp[] = []
  sportsCourt(parent, b, stage, obs, lamps)
  for (const p of [
    gym.at(-10.85, 3.289, 15.6),
    stage.at(-16.89, 3.287, -18.2),
    [-61, 5.04, -190] as Point,
  ]) {
    lamps.push({ bulb: p, height: p[1] - base })
    g.box(...p, 0.672, 0.1, 0.237, 0xffebd7)
  }
  const glass = litSurface(0.132)
  g.add(parent, glass, 'yangju-glass', false)
  b.add(parent, surface(), 'sports-centre')
  return { glass, lamps: lamps.map((l) => ({ ...l, bulb: lift(l.bulb) })) }
}

function sportsCourt(parent: T.Object3D, b: Batch, stage: Block, obs: Solids, lamps: Lamp[]) {
  // The public plaza sits above the floodable playing surface. Its garage
  // apron follows the pump building on the west and the path on the east.
  const polygon = (batch: Batch, ring: number[][], y: number, color: number, deck = false) => {
    const p = (i: number, h: number): Point => [ring[i][0], h, ring[i][1]]
    const triangles = T.ShapeUtils.triangulateShape(
      ring.map(([x, z]) => new T.Vector2(x, z)),
      [],
    )
    // Earcut winds counter-clockwise in XY. In XZ the reverse order
    // keeps the normal and directional shadow bias upward.
    for (const [a, c, d] of triangles) batch.tri(p(a, y), p(d, y), p(c, y), color)
    if (!deck) return
    for (let i = 0; i < ring.length; i++) {
      const next = (i + 1) % ring.length
      b.quad(p(i, floor - 0.3), p(i, y), p(next, y), p(next, floor - 0.3), 0x989a92)
      obs.add('apron', p(i, y), p(next, y), 0.41, floor - y, 0.012)
    }
  }
  const points = [
    [-114, -174],
    [-109, -178],
    [-101, -183.5],
    [-90.5, -186],
    [-88.6, -203.6],
    [-74, -213],
    [-40, -203],
    [-34, -191],
    [-24, -173],
    [-60, -148],
    [-79, -144],
    [-97, -148],
    [-101, -154],
    [-113, -157],
  ]
  polygon(b, points, base - 0.012, 0xb1afa8, true)
  const tiles = new Batch()
  const plaza = [
    [-89.2, -201],
    [-72, -207],
    [-43, -200],
    [-46, -193],
    [-74, -174],
    [-80, -173],
    [-90, -179.98],
    [-98.4, -182.6],
    [-90.8, -185.6],
  ]
  polygon(tiles, plaza, base, 0xb5b5b2)
  const paving = litSurface(0.028)
  const standard = paving.onBeforeCompile
  paving.onBeforeCompile = (s, r) => {
    standard.call(paving, s, r)
    s.vertexShader =
      'varying vec2 pavement;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n pavement=position.xz;',
      )
    s.fragmentShader =
      'varying vec2 pavement;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 t = mat2(.995,-.101,.101,.995)*pavement/.667;
      vec2 cell=floor(t),d=abs(fract(t)-.5);
      vec2 a=fwidth(t);
      float joint=smoothstep(.479-min(.13,a.x),.508,max(d.x,d.y));
      float grit=fract(sin(dot(mod(cell,11.),vec2(2.137,18.904)))*4789.334);
      float dotTile=1.-step(.5,length(mod(cell,4.)));
      diffuseColor.rgb*=1.+(.217*(grit-.51)+.57*dotTile-.22*joint)*(1.-smoothstep(.14,.57,max(a.x,a.y)));
    `,
      )
  }
  tiles.add(parent, paving, 'yangju-court', false)
  const access: Point[] = [
    [-132.9, -0.57, -174.53],
    [-122.59, -0.13, -172.32],
    [-113.42, base, -170.464],
  ]
  for (let i = 1; i < access.length; i++) {
    const prev = access[i - 1],
      next = access[i]
    const pt = (p: Point, y: number): Point => [p[0], p[1] + y, p[2]]
    b.line(pt(prev, -0.226), pt(next, -0.226), 9.37, 0.226, 0xb7b3ab)
    for (const k of [-1, 1]) b.line(pt(prev, -0.227), pt(next, -0.227), 0.288, 0.374, 0xe1dfd7, k * 4.6)
  }
  for (let i = 0; i < 9; i++) {
    const p = (t: number): Point => [-122.59 + 9.17 * t, -0.122 + 0.61 * t, -172.32 + 1.856 * t]
    b.line(p(0.31), p(0.751), 0.437, 0.015, white, (i - 4) * 0.916)
  }
  // Guides and blue parking squares beside the auditorium.
  const { at } = stage
  const l = -stage.w / 2
  for (const { x, z, angle, blue, colour } of sportsSpots) {
    const stall = frame(b, x, z, angle)
    const width = blue ? 3.6 : 2.68
    if (blue) {
      stall.box(0, base + 0.004, 0, 5.189, 0.017, 3.59, 0x4186a8)
      wheelchair(b, (u, v) => stall.at(v, base + 0.027, -u))
    }
    for (const k of [-1, 1]) {
      stall.box(0, base + 0.016, (k * width) / 2, 5.28, 0.011, 0.101, white)
      stall.box(k * 2.605, base + 0.016, 0, 0.097, 0.011, width, white)
    }
    if (colour) obs.add('parked', stall.at(-1.54, base, 0), stall.at(1.54, base, 0), 1.851, 0, 1.518)
  }
  const yellow = [
    [-101, -183.25],
    [-90, -179.2],
    [-80, -172.3],
    [-77.9, -173.1],
    [-74.86, -175.3],
  ]
  for (let i = 1; i < yellow.length; i++) {
    const p = (j: number): Point => [yellow[j][0], base + 0.013, yellow[j][1]]
    b.line(p(i - 1), p(i), 0.298, 0.012, 0xe5ba62)
  }
  // Guardrail returns towards the pump house.
  const wall = at(l, base, stage.d / 2 + 2.32)
  const rails: Point[] = [wall, [-79, base, -144], [-97, base, -148], [-100.77, base, -153.99]]
  for (let i = 1; i < rails.length; i++) {
    railing(b, rails[i - 1], rails[i])
    b.beam(rails[i - 1], rails[i], 0.34, white, 0.31)
    obs.add('fence', rails[i - 1], rails[i], 0.28, -2.133, 1.14)
  }
  railing(b, [-90.4, base, -186.6], [-88.6, base, -203.3])
  // The drive beside the hall descends to the pitches in the basin.
  const drive: Point[] = [
    [-95.7, base, -183.6],
    [-94.9, -1.2, -200],
    [-92.6, floor + 0.05, -229.5],
  ]
  for (let i = 1; i < drive.length; i++) {
    const [p, q] = [drive[i - 1], drive[i]]
    const side = (c: Point, k: number, y = c[1]): Point => [c[0] + k * 3.4, y, c[2] + k * 0.2]
    b.quad(side(p, -1), side(p, 1), side(q, 1), side(q, -1), 0xb1afa8)
    for (const k of [-1, 1]) {
      const face = [side(p, k, floor - 0.3), side(p, k), side(q, k), side(q, k, floor - 0.3)] as const
      if (k < 0) b.quad(face[3], face[2], face[1], face[0], 0x989a92)
      else b.quad(...face, 0x989a92)
      railing(b, side(p, k), side(q, k))
    }
    obs.add('ramp', p, q, 6.8, -1.2, 0.02)
  }
  for (const [x, z] of [
    [-83, -147.8],
    [-97.1, -152],
    [-89.9, -195],
    [-103.53, -181.3],
    [-77.62, -175.19],
  ]) {
    b.cylinder(x, base, z, 0.092, 6.43, metal)
    b.beam([x, 6.78, z], [x + 1.27, 7.16, z], 0.093, metal)
    b.box(x + 1.287, 7.16, z, 0.772, 0.147, 0.36, stone)
    lamps.push({ bulb: [x + 1.287, 7.073, z], height: 6.59 })
    obs.add('lamp', [x, base, z], [x + 0.05, base, z], 0.189, 0, 6.66)
  }
}
