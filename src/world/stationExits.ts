import type { Point } from '../model'
import { Batch, lerp, TAU } from './batch'
import { label } from './signs'
import { APRON } from './stationShell'
import site from '../../data/overrides/station.json'
import type { Access } from './stationAccess'

export const steel = 0xb9bfc0,
  ochre = 0xd09a3e
const jade = 0x55b296,
  white = 0xe9ebe8,
  silver = 0xc3c8cc,
  concrete = 0xb5b0a4

/** Iron curls between two rails of a balustrade. */
function scrolls(f: Batch, a: Point, q: Point, pitch: number, r: number, color: number) {
  const length = Math.hypot(q[0] - a[0], q[1] - a[1], q[2] - a[2])
  const n = Math.round(length / pitch)
  const at = (i: number, k: number): Point => {
    const t = (i + 0.5) / n + (r * Math.cos((k * TAU) / 7)) / length
    return [lerp(a[0], q[0], t), lerp(a[1], q[1], t) + r * Math.sin((k * TAU) / 7), lerp(a[2], q[2], t)]
  }
  for (let i = 0; i < n; i++) for (let k = 0; k < 7; k++) f.beam(at(i, k), at(i, k + 1), 0.035, color)
}

/** Glazed sliding doors with their frames. They face along z towards k. */
function doors({ g, f, l }: Access, x: number, z: number, w: number, h: number, y: number, k: number) {
  g.box(x, y + h / 2, z, w, h, 0.1, 0x2f5f66)
  const n = Math.round(w / 1.16)
  for (let i = 0; i <= n; i++)
    f.box(x + (i / n - 0.5) * w, y + h / 2, z + k * 0.06, 0.07, h, 0.1, steel)
  for (const dy of [0.08, 1.05, 2.25, h - 0.04]) f.box(x, y + dy, z + k * 0.06, w, 0.06, 0.08, steel)
  l.box(x, y + h - 0.12, z + k * 0.4, w - 0.3, 0.06, 0.2, 0xfff0cf)
}

/** Exit 1. An open granite stair climbs from the plaza to a glazed footbridge
 * over Megi-ro. Read from the plaza and from below the bridge. */
export function footbridge({ group, b, f, g, l, low, ground, solid }: Access) {
  const x = 4.75,
    half = 4.55,
    deck = -4.5
  const foot = -50.6,
    head = -39.1,
    hall = -10.14
  const base = ground(x, foot)
  // Thirty-three risers with a landing after the fifteenth tread.
  const rise = (deck - base) / 33,
    landing = 1.3,
    tread = (head - foot - landing) / 31
  const edge = (i: number) => foot + i * tread + (i > 15 ? landing - tread : 0)
  for (let i = 0; i < 32; i++)
    b.box(
      x,
      base + (i + 1) * rise - 0.1,
      (edge(i) + edge(i + 1)) / 2,
      2 * half,
      0.2,
      edge(i + 1) - edge(i) + 0.03,
      i % 2 ? 0xada598 : 0xb7af9f,
    )
  const turn = base + 16 * rise
  const run: [number, number][] = [
    [foot, base + rise],
    [edge(15), turn],
    [edge(16), turn],
    [head, deck],
  ]
  const flights = run.slice(1).map((q, i) => [run[i], q])
  const place = (u: number, [z, y]: number[], lift = 0): Point => [u, y + lift, z]
  const follow = (batch: Batch, u: number, lift: number, w: number, color: number, h = w) => {
    for (const [p, q] of flights) batch.beam(place(u, p, lift), place(u, q, lift), w, color, h, true)
  }
  const posts = (u: number, pitch: number, h: number, w: number) => {
    for (const [p, q] of flights) {
      const n = Math.ceil((q[0] - p[0]) / pitch)
      for (let i = 0; i <= n; i++)
        f.box(u, lerp(p[1], q[1], i / n) + h / 2, lerp(p[0], q[0], i / n), w, h, w, silver)
    }
  }
  for (const [p, q] of flights)
    b.quad(
      place(x - half, p, -0.42),
      place(x - half, q, -0.42),
      place(x + half, q, -0.42),
      place(x + half, p, -0.42),
      jade,
      0.6,
      0.6,
    )
  for (const k of [-1, 1]) {
    const side = x + k * 4.62
    follow(b, side, -0.12, 0.14, jade, 0.6)
    follow(f, side, 1.05, 0.18, silver, 0.07)
    for (const h of [0.26, 0.86]) follow(f, side, h, 0.05, silver)
    posts(side, 1.9, 1.04, 0.15)
    if (!low)
      for (const [p, q] of flights)
        scrolls(f, place(side, p, 0.56), place(side, q, 0.56), 0.5, 0.24, silver)
    // Two stringers with triple rails divide the stair.
    const mid = x + k * 1.45
    follow(b, mid, 0.03, 0.2, jade, 0.34)
    for (const [d, h] of [
      [-0.11, 0.74],
      [0.11, 0.74],
      [0, 0.92],
    ])
      follow(f, mid + d, h, 0.045, steel)
    posts(mid, 1.25, 0.74, 0.05)
    // Lamps on either side of the landing lean over the steps.
    const z = edge(15) + landing / 2
    f.cylinder(side, turn - 0.4, z, 0.06, 5.9, steel, 8)
    for (const h of [1.25, 1.42, 1.59]) f.cylinder(side, turn + h, z, 0.1, 0.09, 0x2f5145, 8)
    const bow = (j: number): Point => [
      side - k * 0.47 * (1 - Math.cos((j * Math.PI) / 6)),
      turn + 5.15 + 0.55 * Math.sin((j * Math.PI) / 6),
      z,
    ]
    for (let j = 0; j < 6; j++) f.beam(bow(j), bow(j + 1), 0.04, steel)
    const globe = side - k * 0.94
    for (const [y, h, r, r2] of [
      [4.56, 0.08, 0.1, 0.18],
      [4.64, 0.12, 0.18, 0.22],
      [4.76, 0.14, 0.22, 0.17],
    ])
      l.cylinder(globe, turn + y, z, r, h, 0xf4ead0, 12, r2)
    f.cylinder(globe, turn + 4.9, z, 0.18, 0.06, 0x39423f, 12, 0.13)
    f.cylinder(globe, turn + 4.96, z, 0.07, 0.2, 0x39423f, 8, 0.03)
  }
  for (let i = 0; i < 4; i++) {
    const a = lerp(foot, head, i / 4),
      z = lerp(foot, head, (i + 1) / 4)
    solid('station-stair', x, (a + z) / 2, 9.5, z - a, base - 0.4, lerp(base, deck, (i + 1) / 4) + 1.1)
  }

  // Two box girders carry the deck from columns at its ends.
  const mid = (head + hall) / 2,
    reach = hall - head
  b.box(x, deck - 0.1, mid, 2 * half, 0.2, reach, 0xa9a59a)
  b.box(x, deck - 0.26, mid, 2 * half, 0.12, reach, jade)
  for (const k of [-1, 1]) {
    b.box(x + k * 2.45, deck - 0.66, mid, 1.9, 0.7, reach, jade)
    b.box(x + k * 2.45, deck - 1, mid, 2.06, 0.05, reach, jade)
    b.box(x + k * 4.62, deck - 0.16, mid, 0.14, 0.46, reach, jade)
  }
  f.beam([x + 4.82, deck - 0.42, head], [x + 4.82, deck - 0.42, hall], 0.13, 0xbab7ad)
  for (const [u, z] of [
    [1.7, -39.4],
    [7.2, -39.4],
    [1.8, -9.9],
    [7.2, -9.9],
  ]) {
    const y = ground(u, z),
      top = deck - 1.02
    b.cylinder(u, y - 0.4, z, 0.68, 0.75, 0xcac7be, 14)
    b.cylinder(u, y + 0.35, z, 0.45, top - y - 0.7, jade, 14)
    b.cylinder(u, top - 0.35, z, 0.45, 0.35, jade, 14, 0.75)
    solid('station-pier', u, z, 1.4, 1.4, y - 0.4, top)
  }
  b.box(x, deck - 0.68, -39.4, 7, 0.6, 0.5, jade)

  // Half the section of the vault, from the edge of the deck to the crown.
  const skin: [number, number][] = [
    [4.55, 0],
    [4.82, 0.6],
    [4.9, 1.2],
    [4.8, 1.9],
    [4.42, 2.6],
    [3.65, 3.3],
    [2.55, 3.87],
    [1.3, 4.2],
    [0, 4.3],
  ]
  const at = (i: number, z: number, out = 0): Point => {
    const [d, h] = skin[Math.min(i, 16 - i)]
    const k = (i < 8 ? -1 : 1) * (1 + out / 4.9)
    return [x + d * k, deck + h * (1 + out / 4.3), z]
  }
  const flank = (h: number) => {
    const i = skin.findIndex(([, y]) => y >= h)
    const [a, q] = [skin[i - 1], skin[i]]
    return lerp(a[0], q[0], (h - a[1]) / (q[1] - a[1]))
  }
  const bay = 2.53,
    pane = 0x9fc8bb
  for (let j = 0; j <= 12; j++) {
    const z = j < 12 ? head + j * bay : hall
    const w = j ? 0.15 : 0.3
    for (let i = 1; i <= 16; i++) f.beam(at(i - 1, z, 0.04), at(i, z, 0.04), w, white)
    for (const k of [-1, 1])
      f.beam([x + k * 3.4, deck - 0.85, z], [x + k * 4.58, deck - 0.32, z], 0.1, jade, 0.16)
    b.box(x, deck - 0.5, z, 2 * half, 0.36, 0.14, jade)
    if (j === 12) break
    const end = j < 11 ? z + bay : hall,
      centre = (z + end) / 2
    for (let i = 5; i <= 12; i++) {
      g.quad(at(i - 1, z), at(i, z), at(i, end), at(i - 1, end), pane)
      f.beam(at(i - 1, centre, 0.03), at(i, centre, 0.03), 0.05, white)
    }
    // Below the glass each bay is open above the railing, under its own arch.
    const arch = (t: number) => 1.9 + 0.65 * Math.sqrt(1 - (2 * t - 1) ** 2)
    for (const k of [-1, 1])
      for (let i = 0; i < 6; i++) {
        const [p, q] = [i / 6, (i + 1) / 6].map((t): Point => {
          const h = arch(t)
          return [x + k * flank(h), deck + h, lerp(z, end, t)]
        })
        const over = [p, q].map((e): Point => [x + k * 4.42, deck + 2.6, e[2]])
        g.quad(p, over[0], over[1], q, pane)
        f.beam(p, q, 0.1, white)
      }
  }
  for (const i of [4, 6, 8, 10, 12]) f.beam(at(i, head, 0.05), at(i, hall, 0.05), 0.08, white)
  for (const k of [-1, 1]) {
    const rail = (h: number, z: number): Point => [x + k * flank(h), deck + h, z]
    for (const h of [0.14, 0.74, 1.12]) f.beam(rail(h, head), rail(h, hall), 0.06, white)
    for (let z = head + 0.42; z < hall; z += 0.42) f.beam(rail(0.14, z), rail(0.74, z), 0.03, white)
    if (!low) scrolls(f, rail(0.93, head), rail(0.93, hall), 0.63, 0.16, white)
    l.beam(at(k < 0 ? 5 : 11, head + 0.4, -0.12), at(k < 0 ? 5 : 11, hall, -0.12), 0.09, 0xe9f3e2)
  }
  solid('station-overpass', x, mid, 10, reach, deck - 1.05, deck + 4.4)
  // The name hangs in the western arch, the concourse opens at the other end.
  f.box(x, deck + 3.34, head - 0.06, 4.6, 1.08, 0.2, 0x2b2c30)
  label(
    group,
    [x + 0.7, deck + 3.34, head - 0.18],
    2.9,
    0.9,
    Math.PI,
    '남양산',
    'Namyangsan  南梁山',
    '',
    '#eceae4',
    0.42,
  )
  label(group, [x - 1.65, deck + 3.36, head - 0.18], 0.9, 0.9, Math.PI, '1', '', '', '#f3c12f', 0.6)
  g.quad(
    [x - 4.4, deck, hall + 0.01],
    [x - 4.4, deck + 2.7, hall + 0.01],
    [x + 4.4, deck + 2.7, hall + 0.01],
    [x + 4.4, deck, hall + 0.01],
    0x8fb3ad,
  )
  for (let i = -3; i <= 3; i++) f.box(x + i * 1.46, deck + 1.35, hall - 0.01, 0.08, 2.7, 0.06, steel)
  for (const h of [2.2, 2.7]) f.box(x, deck + h, hall - 0.01, 8.8, 0.07, 0.06, steel)

  // Lift tower beside the head of the stair.
  const tower = { x: -1.9, z: -37.05, w: 3.3, top: -0.5 },
    green = 0x2f5549
  const y = ground(tower.x, tower.z)
  g.box(tower.x, (y + tower.top) / 2, tower.z, 3.16, tower.top - y, 3.16, 0x659a94)
  for (const k of [-1, 1])
    for (const d of [-1, 1])
      f.box(tower.x + k * 1.6, (y + tower.top) / 2, tower.z + d * 1.6, 0.18, tower.top - y, 0.18, green)
  for (let h = y + 0.1; h < tower.top - 0.5; h += 1.2) f.box(tower.x, h, tower.z, 3.3, 0.09, 3.3, green)
  for (const [u, z, w, d] of [
    [tower.x, tower.z - 1.6, 0.07, 0.12],
    [tower.x - 1.6, tower.z, 0.12, 0.07],
  ])
    f.box(u, (y + tower.top) / 2, z, w, tower.top - y, d, green)
  f.box(tower.x, tower.top, tower.z, 3.7, 0.26, 3.7, green)
  for (const [z, foot] of [
    [tower.z - 1.64, y],
    [tower.z, deck],
  ])
    f.box(
      z === tower.z ? tower.x + 1.64 : tower.x,
      foot + 1.1,
      z,
      z === tower.z ? 0.08 : 1.3,
      2.2,
      z === tower.z ? 1.3 : 0.08,
      silver,
    )
  solid('station-lift', tower.x, tower.z, 3.5, 3.5, y - 0.4, tower.top + 0.2)
}

/** Exit 2. A flat block of buff tiles between the station and the levee. A
 * narrow bridge leads from its south end to the path on the crest. */
export function leveeExit(kit: Access) {
  const { group, b, f, g, ground, solid } = kit
  const left = -19.9,
    right = 14.8,
    back = 11.3,
    front = 16.7,
    roof = 0.3
  const x = (left + right) / 2,
    z = (back + front) / 2,
    w = right - left,
    d = front - back
  const base = ground(x, back) - 0.8
  const buff = 0xb3977a,
    seam = 0x97795b
  b.box(x, (base + roof - 0.3) / 2, z, w, roof - 0.3 - base, d, buff)
  for (let y = roof - 0.95; y > base + 1; y -= 0.62) {
    f.box(x, y, front + 0.01, w, 0.035, 0.03, seam)
    for (const u of [left, right]) f.box(u, y, z, 0.03, 0.035, d, seam)
  }
  // Raised edge round the roof, broad and warm towards the river.
  for (const [u, v, a, c, color] of [
    [x, front - 0.45, w + 0.12, 1, 0xd2a066],
    [x, back + 0.15, w + 0.12, 0.3, buff],
    [left + 0.15, z, 0.4, d, buff],
    [right - 0.15, z, 0.4, d, buff],
  ])
    b.box(u, roof - 0.17, v, a, 0.34, c, color)
  b.box(x + 1.5, roof - 0.12, 13.6, w - 9, 0.4, 0.9, 0xdadcd8)
  for (let i = 0; i < 4; i++) b.box(-9 + i * 5.5, roof + 0.1, 12.35, 1.7, 0.8, 0.8, steel)
  // Slits and windows of unequal size, as seen from Nambu-gyo.
  for (const [u, v, a, h] of [
    [-15.7, -2, 3.1, 0.85],
    [-4.6, -1.9, 5.6, 0.75],
    [2.2, -1.95, 2.65, 1.7],
    [8.2, -2.9, 1.35, 0.8],
    [11.75, -2.05, 1.5, 1.7],
  ]) {
    g.box(u, v - h / 2, front + 0.02, a, h, 0.08, 0x31444d)
    for (const y of [v, v - h]) f.box(u, y, front + 0.05, a + 0.16, 0.08, 0.14, 0xb5a284)
    for (let i = 0, n = Math.round(a / 1.3); i <= n; i++)
      f.box(u + a * (i / n - 0.5), v - h / 2, front + 0.07, 0.05, h, 0.05, 0x8d8877)
  }
  solid('station-annex', x, z, w, d, base, roof + 0.6)
  // Closed passage to the concourse.
  b.box(x + 1, (base + roof - 0.9) / 2, (10 + back) / 2, w - 4, roof - 0.9 - base, back - 10, 0xb8ae9c)

  // White radio mast on the south end of the roof, as high as the hall.
  const top = 13.4,
    legs = [-17.7, -15.9].flatMap((u) => [12, 13.6].map((v): [number, number] => [u, v]))
  const paint = 0xe7eae9
  for (const [u, v] of legs) f.box(u, (roof + top) / 2, v, 0.13, top - roof, 0.13, paint)
  const ring = [legs[0], legs[1], legs[3], legs[2]]
  for (let y = roof + 1.6, i = 0; y < top; y += 1.9, i++)
    ring.forEach(([u, v], j) => {
      const [p, q] = ring[(j + 1) % 4]
      f.beam([u, y, v], [p, y, q], 0.07, paint)
      if (y + 1.9 < top)
        f.beam(i % 2 ? [u, y, v] : [p, y, q], i % 2 ? [p, y + 1.9, q] : [u, y + 1.9, v], 0.06, paint)
    })
  for (const [u, v, y] of [
    [-18, 12.8, top - 1],
    [-15.6, 12.2, top - 1.1],
    [-15.6, 13.4, top - 3.4],
    [-18, 13.4, top - 3.2],
  ])
    f.box(u, y, v, 0.22, 1.9, 0.34, 0xf1f2f0)
  solid('station-mast', -16.8, 12.8, 2.4, 2.2, roof, top)

  const gate = -19.15,
    bank = 25
  const floor = ground(gate, bank) + 0.07
  doors(kit, gate, front + 0.05, 1.4, 2.3, floor, 1)
  label(
    group,
    [gate + 0.1, floor + 2.62, front + 0.12],
    1.5,
    0.36,
    0,
    '2  남양산역',
    '',
    '#244856',
    '#ffffff',
    0.5,
  )
  const length = bank - front,
    mid = (front + bank) / 2
  b.box(gate, floor - 0.2, mid, 1.5, 0.4, length, 0x9b9188)
  for (let v = front + 0.2; v < bank; v += 0.3) f.box(gate, floor, v, 1.36, 0.02, 0.24, 0xa99d90)
  for (const k of [-1, 1]) {
    const u = gate + k * 0.75
    for (const h of [0.4, 0.75, 1.1]) f.beam([u, floor + h, front], [u, floor + h, bank], 0.05, steel)
    for (let i = 0; i <= 6; i++)
      f.box(u, floor + 0.55, lerp(front, bank, i / 6), 0.06, 1.1, 0.06, steel)
  }
  solid('entrance', gate, mid, 1.6, length, floor - 0.4, floor)
}

/** Exit 3. The lobby lies below the northern wing, set back under its floor. A
 * bow of glass with the name of the station projects over the doors. */
export function streetExit(kit: Access) {
  const { group, b, f, g, l, solid } = kit
  const { kerb, height } = site.northCourt
  const walk = height - site.rail,
    soffit = APRON + 0.08
  const pane = 0x35656c,
    shade = 0x1f3a42
  const wall = (
    batch: Batch,
    u0: number,
    u1: number,
    v: number,
    y0: number,
    y1: number,
    color: number,
  ) => batch.quad([u0, y0, v], [u0, y1, v], [u1, y1, v], [u1, y0, v], color)
  // Body of the lobby, with a glazed stair to the concourse on the south side.
  b.box(77.8, (walk - 0.6 + soffit) / 2, 1, 27.2, soffit - walk + 0.6, 9.9, concrete)
  wall(g, 82, 89, 5.99, walk + 0.4, soffit - 0.2, pane)
  for (let u = 82; u <= 89; u += 1.4)
    f.box(u, (walk + soffit) / 2, 6.03, 0.1, soffit - walk, 0.14, white)
  for (let y = walk + 1.4; y < soffit; y += 1.15) f.box(85.5, y, 6.05, 7, 0.07, 0.16, steel)
  for (let v = -3.2; v < 5; v += 2)
    g.quad(
      [91.42, walk + 0.9, v],
      [91.42, soffit, v],
      [91.42, soffit, v + 1.9],
      [91.42, walk + 0.9, v + 1.9],
      pane,
    )
  for (let y = walk + 0.9; y < soffit; y += 1.15) f.box(91.5, y, 0.8, 0.16, 0.07, 8.2, steel)
  solid('station-north', 77.8, 0, 27.4, 12, walk - 0.6, soffit)

  const x = 84.35,
    lintel = walk + 3
  doors(kit, x, -5.5, 9.3, 3, walk, -1)
  label(group, [x + 1, walk + 2.62, -5.68], 0.52, 0.52, Math.PI, '3', '', '#ece9e2', '#26333a', 0.4)
  for (const [u, angle] of [
    [89.65, -0.82],
    [79.05, 0.82],
  ])
    b.box(u, walk + 1.5, -6.15, 1.85, 3, 0.24, ochre, angle)
  // The bow stands on two steel columns.
  const radius = 10.46,
    pivot = 1.86,
    bows = 14
  const curve = (i: number, y: number, out = 0): Point => {
    const u = lerp(77.8, 91.6, i / bows),
      v = pivot - Math.sqrt(radius ** 2 - (u - 84.7) ** 2)
    return [84.7 + (u - 84.7) * (1 + out / radius), y, pivot + (v - pivot) * (1 + out / radius)]
  }
  const sill = lintel + 0.57,
    fins = [1.07, 2.14, 3.21].map((h) => sill + h)
  for (let i = 0; i < bows; i++) {
    const strip = (batch: Batch, y0: number, y1: number, color: number, out = 0) =>
      batch.quad(
        curve(i, y0, out),
        curve(i, y1, out),
        curve(i + 1, y1, out),
        curve(i + 1, y0, out),
        color,
      )
    strip(b, lintel, sill, 0xd9dad6, 0.05)
    // The lowest band mirrors the sky and carries the name.
    strip(g, sill, fins[0], 0x7fb0b3)
    strip(g, fins[0], soffit - 0.12, pane)
    strip(b, soffit - 0.3, soffit, shade, 0.03)
    for (const y of [sill, ...fins]) f.beam(curve(i, y, 0.16), curve(i + 1, y, 0.16), 0.34, white, 0.09)
    f.beam(curve(i, sill, 0.02), curve(i, soffit, 0.02), 0.05, 0x8fa5a6)
    const a = curve(i, lintel),
      q = curve(i + 1, lintel)
    b.quad(a, [a[0], lintel, -5.4], [q[0], lintel, -5.4], q, 0xd3d2cb, 0.8, 0.8)
  }
  for (const u of [82.1, 86.5]) {
    f.cylinder(u, walk, -8, 0.23, 3, 0x9da3a4, 14)
    solid('station-pier', u, -8, 0.5, 0.5, walk, lintel)
  }
  solid('station-north', 84.7, -7.1, 13.8, 3, lintel, soffit)
  label(group, [85.05, sill + 0.54, -8.72], 2.3, 0.62, Math.PI, '남양산역', '', '', '#174a9c', 0.3)
  label(
    group,
    [82.95, sill + 0.52, -8.6],
    1.7,
    0.34,
    Math.PI,
    'Namyangsan Stn.',
    '',
    '',
    '#174a9c',
    0.3,
  )
  f.box(86.5, sill + 0.54, -8.52, 0.46, 0.6, 0.1, 0xe9c032)

  // South of the doors: the stair behind glass, then cladding with a round window.
  wall(g, 71.7, 77.9, -4.5, walk, soffit, shade)
  for (let u = 71.7; u < 78; u += 1.22)
    f.box(u, (walk + soffit) / 2, -4.54, 0.06, soffit - walk, 0.1, steel)
  for (const y of [lintel, sill, ...fins]) f.box(74.8, y, -4.6, 6.2, 0.07, 0.2, white)
  for (const h of [0.1, 1]) f.beam([77.4, walk + h, -4.53], [72, walk + 3.4 + h, -4.53], 0.09, 0x9fb2b2)
  b.box(70.85, (walk + soffit) / 2, -4.7, 1.7, soffit - walk, 1.1, ochre)
  const beam = walk + 4.9
  b.box(67.95, (walk + beam) / 2, -4.3, 4.1, beam - walk, 0.3, ochre)
  wall(g, 65.9, 70, -4.42, beam, soffit, shade)
  f.box(67.95, beam + 1.2, -4.48, 4.1, 0.07, 0.1, steel)
  for (let y = walk + 1.2; y < soffit; y += 1.22) {
    f.box(70.85, y, -5.26, 1.7, 0.03, 0.02, 0x9c7028)
    if (y < beam) f.box(67.95, y, -4.46, 4.1, 0.03, 0.02, 0x9c7028)
  }
  const eye = (i: number, r: number, v: number): Point => [
    68.5 + r * Math.cos((i * TAU) / 20),
    walk + 2.35 + r * Math.sin((i * TAU) / 20),
    v,
  ]
  for (let i = 0; i < 20; i++) {
    g.tri(eye(0, 0, -4.48), eye(i, 0.74, -4.48), eye(i + 1, 0.74, -4.48), 0x22313a)
    f.beam(eye(i, 0.76, -4.5), eye(i + 1, 0.76, -4.5), 0.08, 0x8a8d88, 0.1)
  }
  for (let i = -3; i <= 3; i++) f.box(68.5 + i * 0.22, walk + 2.35, -4.56, 0.03, 1.6, 0.03, 0xb9bbb5)
  // A glass box closes the front towards the car park.
  const box = { x: 64.8, z: -5.7, w: 2.8, d: 4.1 }
  g.box(box.x, (walk + soffit) / 2, box.z, box.w, soffit - walk, box.d, 0x2a4a50)
  for (let i = 0; i <= 2; i++) {
    const u = box.x + (i / 2 - 0.5) * box.w
    f.box(u, (walk + soffit) / 2, box.z - box.d / 2, 0.08, soffit - walk, 0.1, 0x93a3a3)
  }
  for (let i = 0; i <= 3; i++)
    for (const k of [-1, 1])
      f.box(
        box.x + (k * box.w) / 2,
        (walk + soffit) / 2,
        box.z + (i / 3 - 0.5) * box.d,
        0.1,
        soffit - walk,
        0.08,
        0x93a3a3,
      )
  for (let y = walk + 0.05; y < soffit; y += 1.3)
    f.box(box.x, y, box.z, box.w + 0.08, 0.06, box.d + 0.08, 0x93a3a3)
  solid('station-north', box.x, box.z, box.w, box.d, walk - 0.4, soffit)
  // Pipes under the floor of the wing.
  for (const [v, r] of [
    [-9, 0.17],
    [-8.5, 0.1],
  ])
    f.beam([63, soffit - 0.2, v], [99, soffit - 0.2, v], r, 0xd8d3c7)
  for (const u of [66.5, 74.5, 94.5]) l.box(u, soffit - 0.05, -7, 1.4, 0.07, 0.3, 0xf2ecd6)

  paving(kit, walk, kerb, x)
}

/** Paving between the doors and the kerb, level with the walk above the
 * carriageway of Megi-ro. Tactile strips lead from the walk to the doors. */
function paving({ b, f, ground }: Access, walk: number, kerb: number, door: number) {
  const pitch = 0.824,
    rows = Math.round((-10.9 - kerb) / pitch),
    front = kerb + rows * pitch
  const south = 63.6,
    columns = 29,
    north = south + columns,
    back = -4.6
  const at = (x: number, z: number, h = 0): Point => [x, walk + h, z]
  b.box((south + north) / 2, walk - 0.3, (kerb + back) / 2, columns, 0.58, back - kerb, 0x8d897d)
  f.quad(at(south, front), at(south, back), at(north, back), at(north, front), 0x77767a)
  for (let i = 0; i < columns; i++)
    for (let j = 0; j < rows; j++) {
      const x = south + i,
        z = kerb + j * pitch
      f.quad(
        at(x, z),
        at(x, z + pitch),
        at(x + 1, z + pitch),
        at(x + 1, z),
        [0x8f9d8c, 0x93a18e, 0x8c9b8d, 0x979f8d][(i + j * 3) % 4],
      )
    }
  for (let j = 1; j <= rows; j++)
    f.beam(at(south, kerb + j * pitch, -0.003), at(north, kerb + j * pitch, -0.003), 0.021, 0x7b877a)
  for (let i = 1; i < columns; i++)
    f.beam(at(south + i, kerb, -0.004), at(south + i, front, -0.004), 0.021, 0x7b877a)
  f.beam(at(south, kerb + 0.084, -0.084), at(north, kerb + 0.084, -0.084), 0.188, 0x928f87, 0.183)
  // Short ramps meet the ground at both ends.
  for (const [x, k] of [
    [south, -1],
    [north, 1],
  ]) {
    const foot = x + k * 0.7
    const y = ground(foot, front) + 0.03
    f.quad(at(x, kerb), at(x, back), [foot, y, back], [foot, y, kerb], 0x8f8e89)
  }
  const line = front - 0.75
  for (let j = 0; j < 3; j++)
    f.beam(
      at(south, line + j * 0.115, 0.019),
      at(north, line + j * 0.115, 0.019),
      0.103,
      0xe3b359,
      0.032,
      true,
    )
  for (let i = -1; i <= 1; i++)
    f.beam(
      at(door + i * 0.115, line + 0.4, 0.017),
      at(door + i * 0.115, -6.3, 0.017),
      0.098,
      0xe3b359,
      0.029,
    )
  for (const z of [line + 0.12, -6.05]) {
    b.box(door, walk + 0.032, z, 0.62, 0.026, 0.58, 0xf4bd45)
    for (let i = -2; i <= 2; i++)
      for (let j = -2; j <= 2; j++)
        f.cylinder(door + i * 0.107, walk + 0.043, z + j * 0.106, 0.031, 0.016, 0xffcf57, 6)
  }
}
