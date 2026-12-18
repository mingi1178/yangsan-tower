import * as T from 'three'
import section from '../../data/overrides/geology.json'
import type { Height, Point } from '../model'
import { Batch, UNDERSIDE, clamp, lerp, pick, random, surface } from './batch'
import { HALF, sides, spot, strata, type Side } from './strata'

/** Bottom of the section, which is the underside of the base (EL -63). The
 * deepest part of the buried valley ends about 29 m above it. */
export const FLOOR = UNDERSIDE

const paint = (color: string) => parseInt(color.slice(1), 16)
const [FILL, SAND, SOFT, GRAVEL, ROCK] = section.units.keys()
const colors = section.units.map((unit) => paint(unit.color))
/** Colours of the ground units (fill, sand, soft layer, gravel, rock) as the cut faces show them. */
export const unitColors = colors

/** Signs for the kinds of ground in the manner of a drawn section. Stones,
 * shells and cracks are larger than life. Single signs stand for nothing,
 * apart from the borings, the hidden fault and the line on top of the rock. */
function signs(batch: Batch, side: Side, layers: (place: number) => number[]) {
  const rnd = random(7919 * (1 + sides.indexOf(side)))
  const at = (place: number, y: number, out: number): Point => {
    const [x, z] = spot[side](clamp(place, -HALF, HALF), out)
    return [x, y, z]
  }
  const rock = (place: number) => layers(clamp(place, -HALF, HALF))[ROCK]
  const stone = (place: number, y: number, w: number, h: number, color: number, shade: number) => {
    const lean = (rnd() - 0.5) * 0.35 * h,
      cut = w * (0.18 + rnd() * 0.14)
    const left = at(place - w / 2, y - lean, 0.05),
      right = at(place + w / 2, y + lean, 0.05)
    const edge = (d: number): [Point, Point] => [
      at(place - cut, y + d, 0.05),
      at(place + cut, y + d, 0.05),
    ]
    const [a, b] = edge(h / 2),
      [c, d] = edge(-h / 2)
    batch.quad(left, a, b, right, color, shade * 0.97, shade * 1.08)
    if (h > 0.5) batch.quad(c, left, right, d, color, shade * 0.78, shade * 0.97)
  }
  /** A thin line from one place and height to another. */
  const line = (
    [a, y]: number[],
    [b, y2]: number[],
    width: number,
    color: number,
    shade: number,
    out: number,
  ) => {
    const l = (2 * Math.hypot(b - a, y2 - y)) / width,
      u = (y - y2) / l,
      v = (b - a) / l
    // Corners are clipped at the floor so no sign hangs below the base, and at the ground so none stands above the face
    // (beside a trench the face falls away steeply under a wide mark).
    const low = (place: number, h: number) =>
      Math.min(Math.max(FLOOR, h), layers(clamp(place, -HALF, HALF))[0])
    const [p, q] = [at(a - u, low(a - u, y - v), out), at(a + u, low(a + u, y + v), out)],
      [r, s] = [at(b + u, low(b + u, y2 + v), out), at(b - u, low(b - u, y2 - v), out)]
    batch.quad(p, q, r, s, color, shade, shade)
  }
  /** One mark in each cell of `wide` by `high` metres, clear of the edges. */
  const scatter = (
    unit: number,
    wide: number,
    high: number,
    room: number,
    draw: (place: number, y: number) => void,
  ) => {
    for (let a = -HALF; a < HALF; a += wide) {
      const [top, low] = layers(a + wide / 2).slice(unit),
        n = Math.round((top - low) / high)
      for (let k = 0; k < n; k++) {
        const place = clamp(a + rnd() * wide, room - HALF, HALF - room),
          y = top - ((k + rnd()) / n) * (top - low)
        const [over, under] = layers(place).slice(unit)
        if (y > under + room && y < over - room) draw(place, y)
      }
    }
  }

  scatter(FILL, 6, 1.7, 0.4, (place, y) => {
    const brick = rnd() < 0.2
    stone(
      place,
      y,
      0.4 + rnd() * 0.6,
      0.3 + rnd() * 0.2,
      brick ? 0x9b6b54 : colors[FILL],
      pick([0.55, 0.7, 1.3], rnd()),
    )
  })
  scatter(SAND, 7, 2, 0.45, (place, y) =>
    stone(place, y, 0.5 + rnd() * 0.8, 0.35 + rnd() * 0.3, colors[SAND], pick([0.6, 0.72, 1.2], rnd())),
  )
  // Bedding of the soft layer runs parallel to its top and ends where it thins out.
  for (let depth = 0.8; depth < 14; depth += 1.6)
    for (let a = rnd() * 20 - HALF, b = 0; a < HALF; a = b + 3 + rnd() * 16) {
      b = Math.min(HALF, a + 10 + rnd() * 24)
      const shade = pick([0.6, 0.7, 1.35], rnd()),
        bed = [a, (a + b) / 2, b].map((place) => [place, layers(place)[SOFT] - depth])
      if (bed.some(([place, y]) => y < layers(place)[GRAVEL] + 0.4)) continue
      line(bed[0], bed[1], 0.2, colors[SOFT], shade, 0.05)
      line(bed[1], bed[2], 0.2, colors[SOFT], shade, 0.05)
    }
  scatter(SOFT, 13, 4, 0.4, (place, y) => stone(place, y, 0.35 + rnd() * 0.2, 0.25, 0xd9d8cb, 1))
  scatter(GRAVEL, 6, 3, 0.75, (place, y) =>
    stone(
      place,
      y,
      0.9 + rnd() * 1.1,
      0.6 + rnd() * 0.6,
      colors[GRAVEL],
      pick([0.55, 0.68, 0.8, 1.35], rnd()),
    ),
  )
  // Boulders lie on the rock.
  for (let a = 3 - HALF; a < HALF - 3; a += 4 + rnd() * 9) {
    const [top, low] = layers(a).slice(GRAVEL),
      h = 1.1 + rnd() * 0.7
    if (top - low > 3)
      stone(a, low + 0.2 + h / 2, h * (1.3 + rnd() * 0.5), h, colors[GRAVEL], pick([0.55, 1.2], rnd()))
  }

  const { strike, dip, width } = section.fault,
    fault = side === 'north' || side === 'south' ? section.fault[side] : null
  // Where it meets an east-west face, a fault that strikes off north looks
  // wider and less steep than it is.
  const turn = Math.cos((strike * Math.PI) / 180),
    half = width / turn / 2,
    drift = 1 / (Math.tan((dip * Math.PI) / 180) * turn)
  const start = fault === null ? 0 : layers(fault)[0]
  /** Place of the fault at a height, `u` from -1 to 1 across the crushed rock. */
  const trace = (u: number, y: number) => (fault ?? NaN) + u * half + (start - y) * drift
  const crushed = (place: number, y: number) => Math.abs(place - trace(0, y)) < half

  // Steep and gentle joints break the andesite into blocks.
  const wide = 12,
    high = 8,
    summit = Math.max(...Array.from({ length: 201 }, (_, i) => rock(i * 10 - HALF))),
    count = Math.ceil((summit - FLOOR) / high) + 2
  const corners = Array.from({ length: (2 * HALF) / wide + 6 }, (_, i) =>
    Array.from({ length: count }, (_, j) => {
      const place = clamp((i - 5 + j * 0.16 + (rnd() - 0.5) * 0.55) * wide - HALF, -HALF, HALF),
        y = FLOOR + (j && (j + (rnd() - 0.5) * 0.55) * high)
      return [place, Math.min(y, rock(place) - 0.4)]
    }),
  )
  for (let i = 1; i < corners.length; i++)
    for (let j = 1; j < count; j++) {
      const a = corners[i - 1][j - 1],
        b = corners[i - 1][j],
        c = corners[i][j],
        d = corners[i][j - 1]
      const [tint, steep, gentle, crack] = [rnd(), rnd(), rnd(), pick([0.42, 0.52, 1.7], rnd())]
      if (d[0] - a[0] < 2 || b[1] + c[1] - a[1] - d[1] < 3) continue
      if (crushed((a[0] + c[0]) / 2, (a[1] + c[1]) / 2)) continue
      // Straight edges would cut the corner where the rock surface is hollow.
      const over = (p: number[], q: number[]) =>
        Math.max(0, (p[1] + q[1]) / 2 + 0.3 - rock((p[0] + q[0]) / 2))
      if (tint < 0.6) {
        const sink = over(b, c),
          shade = 0.8 + 0.75 * tint
        const [p, q] = [at(a[0], a[1], 0.03), at(b[0], b[1] - sink, 0.03)],
          [r, s] = [at(c[0], c[1] - sink, 0.03), at(d[0], d[1], 0.03)]
        batch.quad(p, q, r, s, colors[ROCK], shade, shade * 1.04)
      }
      if (steep < 0.6 && b[1] - a[1] > 2) line(a, b, 0.22, colors[ROCK], crack, 0.07)
      if (gentle < 0.5 && j > 1 && !over(a, d)) line(a, d, 0.2, colors[ROCK], crack, 0.07)
    }

  // Top of the buried rock: unbroken between the borings, dashed elsewhere.
  const drilled = side === 'east' ? section.borings.rows : []
  const known = (place: number) =>
    drilled.some((hole) => hole.place <= place) && drilled.some((hole) => hole.place >= place)
  for (let a = -HALF, k = 0; a < HALF; a += 4, k++) {
    const b = a + 4
    if (![a, b].every((place) => layers(place)[0] - rock(place) > 0.5)) continue
    if (k % 3 || (known(a) && known(b))) line([a, rock(a)], [b, rock(b)], 0.4, colors[ROCK], 0.38, 0.08)
  }

  if (fault !== null) {
    const color = paint(section.fault.color)
    const top = (u: number) => {
      let y = rock(trace(u, FLOOR))
      for (let i = 0; i < 4; i++) y = rock(trace(u, y))
      return y
    }
    batch.grid(12, 1, color, (u, v) => {
      const y = v ? top(2 * u - 1) : FLOOR
      return [at(trace(2 * u - 1, y), y, 0.1), 0.92 + 0.08 * v]
    })
    const dash = (u: number, y: number, l: number, width: number, shade: number) => {
      const end = Math.max(FLOOR, y - l)
      line([trace(u, y), y], [trace(u, end), end], width, color, shade, 0.15)
    }
    for (const u of [-1, 1]) for (let y = top(u); y > FLOOR; y -= 5) dash(u, y, 3, 0.5, 2)
    for (let i = 0; i < 70; i++) {
      const u = rnd() * 1.8 - 0.9
      dash(u, lerp(FLOOR + 3, top(u) - 1, rnd()), 1 + rnd() * 2, 0.22, pick([0.5, 1.5], rnd()))
    }
  }

  // A boring is a pale rod to the end of the hole with a tick at each bottom.
  for (const { place, ground, depths, end } of drilled) {
    const top = ground - section.origin
    line([place, Math.min(top, layers(place)[0])], [place, top - end], 0.45, 0xf1e9d6, 1, 0.2)
    for (const depth of Object.values(depths))
      if (depth !== null)
        line([place - 1.4, top - depth], [place + 1.4, top - depth], 0.35, 0xf1e9d6, 1, 0.2)
  }
}

/** Geological section on the four sides of the diorama. */
export function geologyFaces(parent: T.Group, height: Height) {
  const faces = new Batch(),
    marks = new Batch()
  for (const side of sides) {
    const layers = strata(side, height)
    const all = Array.from({ length: 801 }, (_, i) => layers(i * 2.5 - HALF))
    // Leave out columns that lie on a straight line between the ones next to them.
    const kept = [0]
    for (let i = 2; i < all.length; i++) {
      const a = kept[kept.length - 1]
      const straight = all
        .slice(a + 1, i)
        .every((column, k) =>
          column.every((y, n) => Math.abs(lerp(all[a][n], all[i][n], (k + 1) / (i - a)) - y) < 0.02),
        )
      if (!straight) kept.push(i - 1)
    }
    kept.push(all.length - 1)
    colors.forEach((color, unit) =>
      faces.grid(kept.length - 1, 1, color, (u, v) => {
        const i = kept[Math.round(u * (kept.length - 1))],
          [x, z] = spot[side](i * 2.5 - HALF)
        const low = unit === ROCK ? FLOOR : all[i][unit + 1]
        return [[x, v ? all[i][unit] : low, z], 0.92 + 0.08 * v]
      }),
    )
    signs(marks, side, layers)
  }
  faces.add(parent, surface(), 'cutaway', false, false)
  const ink = surface({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })
  marks.add(parent, ink, 'cutaway-signs', false, false)
}
