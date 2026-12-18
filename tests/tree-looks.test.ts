import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Group, Scene } from 'three'
import { map, valley, valleyLow } from './tree-data'
import { clamp, ink, random, TAU } from '../src/world/batch'
import { entryFrame } from '../src/world/towerSite'
import { forest } from '../src/world/trees'
import { palettes, seasonLook, treeLook, valleyFir } from '../src/world/treeLook'

const records = Array.from({ length: map.length / 5 }, (_, i) =>
  Array.from(map.subarray(5 * i, 5 * i + 5)),
)
const atPlaza = (r: number[]) => r[0] > 10000 && r[0] < 11010 && r[2] > -10600 && r[2] < -8180
const paletteOf = (kind: number) => (kind === 1 ? 'fir' : kind === 2 ? 'hedge' : 'broadleaf')
const pairs = (list: Int16Array) =>
  Array.from({ length: list.length / 2 }, (_, i) => [list[2 * i], list[2 * i + 1]] as [number, number])

/** What the draws were before: the port of 054a31b, one shared stream in bucket order and index seeds. */
interface Draws {
  factor: number[]
  turn: number[]
  shade: number[]
  height: number[]
  color: Record<'broadleaf' | 'fir' | 'hedge', number[]>
  season: Record<'spring' | 'autumn' | 'gold' | 'leafless', number[]>
  seasonShade: number[]
}
const empty = (): Draws => ({
  factor: [],
  turn: [],
  shade: [],
  height: [],
  color: { broadleaf: [], fir: [], hedge: [] },
  season: { spring: [], autumn: [], gold: [], leafless: [] },
  seasonShade: [],
})
function before(coords: Int16Array): Draws {
  const out = empty()
  const rand = random(152)
  const buckets = Array.from({ length: 32 }, () => [] as number[][])
  const court: number[][] = []
  for (const r of records) {
    const [u, v] = entryFrame(r[0] * 0.1, r[2] * 0.1)
    if (r[4] !== 1 && v > 6 && v < 71 && u > -29 && u < 35) court.push(r)
    else {
      const col = Math.floor((r[0] * 0.1 + 1000) / 500),
        row = Math.floor((r[2] * 0.1 + 1000) / 500)
      buckets[2 * (row * 4 + col) + Number(r[4] === 1)].push(r)
    }
  }
  const paint = (r: number[], height: boolean) => {
    if (height) {
      const u = rand()
      if (!atPlaza(r)) out.height.push(5 + u * 9.4)
    }
    out.factor.push(0.87 + rand() * 0.42)
    out.turn.push(rand() * TAU)
    const kind = paletteOf(r[4])
    out.color[kind].push(Math.floor(rand() * palettes[kind].length))
    out.shade.push(0.91 + rand() * 0.59)
  }
  for (const bin of [...buckets, court]) for (const r of bin) paint(r, false)
  const valleyRecords = pairs(coords).map(([x, z]) => [x, 0, z, 0, Number(rand() < 0.28)])
  const quadrants = Array.from({ length: 8 }, () => [] as number[][])
  for (const r of valleyRecords) quadrants[(r[0] < 0 ? 0 : 4) + (r[2] < 0 ? 0 : 2) + r[4]].push(r)
  for (const bin of quadrants) for (const r of bin) paint(r, true)
  for (const [j, r] of [...records, ...valleyRecords].entries()) {
    if (r[4] === 1) continue
    const rng = random(Math.imul(5 * j + 71, 374761393))
    const u = rng()
    out.season.spring.push(Math.floor(u * 9))
    if (r[4] === 2) out.season.gold.push(Math.floor(u * 3))
    else out.season.autumn.push(Math.floor(u * 10))
    out.season.leafless.push(Math.floor(u * 4))
    out.seasonShade.push(0.82 + rng() * 0.42)
  }
  return out
}
function after(coords: Int16Array): Draws {
  const out = empty()
  const all = [...records, ...pairs(coords).map(([x, z]) => [x, 0, z, 0, Number(valleyFir(x, z))])]
  for (const [j, r] of all.entries()) {
    const ground = j >= records.length
    const look = treeLook(r[0], r[2], r[4], r[3], ground)
    if (ground && !atPlaza(r)) out.height.push(look.h)
    out.factor.push(look.r / look.h)
    out.turn.push(look.turn)
    const kind = paletteOf(r[4])
    out.color[kind].push(palettes[kind].indexOf(look.color))
    out.shade.push(look.shade)
    if (r[4] === 1) continue
    const idx = (list: number[], s: number) => list.indexOf(seasonLook(r[0], r[2], r[4], s).color)
    out.season.spring.push(idx(palettes.spring, 0))
    if (r[4] === 2) out.season.gold.push(idx(palettes.gold, 2))
    else out.season.autumn.push(idx(palettes.autumn, 2))
    out.season.leafless.push(idx(palettes.leafless, 3))
    out.seasonShade.push(seasonLook(r[0], r[2], r[4], 2).shade)
  }
  return out
}
const was = before(valley),
  now = after(valley)

/** Each bin's share must agree within 2 %, or within 4.5 sigma of two samples where a palette is small. */
function agree(name: string, a: number[], b: number[], bins: number, lo: number, hi: number) {
  const share = (v: number[]) => {
    const n = new Array(bins).fill(0)
    for (const x of v) n[clamp(Math.floor(((x - lo) / (hi - lo)) * bins), 0, bins - 1)]++
    return n.map((c) => c / v.length)
  }
  const p = share(a),
    q = share(b),
    n = Math.min(a.length, b.length)
  for (let k = 0; k < bins; k++) {
    const f = (p[k] + q[k]) / 2
    const room = Math.max(0.02, 4.5 * Math.sqrt((2 * f * (1 - f)) / n))
    assert.ok(
      Math.abs(p[k] - q[k]) < room,
      `${name} bin ${k}: before ${p[k].toFixed(4)}, now ${q[k].toFixed(4)}, room ${room.toFixed(4)}`,
    )
  }
}

test('Every draw keeps its range and its shares', () => {
  assert.equal(was.factor.length, now.factor.length)
  assert.equal(now.factor.length, map.length / 5 + valley.length / 2)
  agree('crown factor', was.factor, now.factor, 10, 0.87, 1.29)
  agree('turn', was.turn, now.turn, 12, 0, TAU)
  agree('shade', was.shade, now.shade, 10, 0.91, 1.5)
  agree('valley height', was.height, now.height, 10, 5, 14.4)
  for (const k of ['broadleaf', 'fir', 'hedge'] as const)
    agree('colour ' + k, was.color[k], now.color[k], palettes[k].length, 0, palettes[k].length)
  for (const k of ['spring', 'autumn', 'gold', 'leafless'] as const)
    agree('season ' + k, was.season[k], now.season[k], palettes[k].length, 0, palettes[k].length)
  agree('season shade', was.seasonShade, now.seasonShade, 10, 0.82, 1.24)
})

test('Valley firs stay 28 % and are not all short', () => {
  for (const [name, coords] of [
    ['valley', valley],
    ['valley-low', valleyLow],
  ] as const) {
    const firs = pairs(coords).filter(([x, z]) => valleyFir(x, z))
    const share = firs.length / (coords.length / 2)
    assert.ok(Math.abs(share - 0.28) < 0.02, `${name}: ${share.toFixed(4)} of the trees are firs`)
    // One stream deciding both the fir pick (u < 0.28) and the height would make every fir shorter than this.
    const tall =
      firs.filter(([x, z]) => treeLook(x, z, 1, 0, true).h > 5 + 0.28 * 9.4).length / firs.length
    assert.ok(tall > 0.6, `${name}: only ${tall.toFixed(3)} of the firs are taller than 7.6 m`)
  }
})

const pearson = (a: number[], b: number[]) => {
  const n = a.length
  const ma = a.reduce((s, v) => s + v, 0) / n,
    mb = b.reduce((s, v) => s + v, 0) / n
  let ab = 0,
    aa = 0,
    bb = 0
  for (let i = 0; i < n; i++) {
    ab += (a[i] - ma) * (b[i] - mb)
    aa += (a[i] - ma) ** 2
    bb += (b[i] - mb) ** 2
  }
  return ab / Math.sqrt(aa * bb)
}
/** What one tree's streams give, scaled to [0, 1): crown width, turn, brightness, valley height, season colour and brightness. */
function streams(x: number, z: number, kind: number, ground: boolean) {
  // Valley trees store no kind: a fir is picked by valleyFir, and its look and season streams use that kind.
  const real = ground ? Number(valleyFir(x, z)) : kind
  const look = treeLook(x, z, real, 1000, ground)
  const season = seasonLook(x, z, real, 0)
  return {
    width: (look.r / look.h - 0.87) / 0.42,
    turn: look.turn / TAU,
    shade: (look.shade - 0.91) / 0.59,
    height: (look.h - 5) / 9.4,
    springColor: palettes.spring.indexOf(season.color) / palettes.spring.length,
    seasonShade: (season.shade - 0.82) / 0.42,
  }
}
test('Trees 0.1 m apart, and the streams of one tree, are not alike', () => {
  const keys = [
    ...records.filter((r) => r[4] < 3).map((r) => [r[0], r[2], r[4], false] as const),
    ...pairs(valley).map(([x, z]) => [x, z, 0, true] as const),
  ]
  const own = keys.map(([x, z, k, g]) => streams(x, z, k, g))
  for (const [dx, dz] of [
    [1, 0],
    [0, 1],
  ]) {
    const near = keys.map(([x, z, k, g]) => streams(x + dx, z + dz, k, g))
    for (const name of ['width', 'turn', 'shade', 'seasonColor', 'seasonShade'] as const) {
      const key = name === 'seasonColor' ? 'springColor' : name
      const r = pearson(
        own.map((o) => o[key]),
        near.map((o) => o[key]),
      )
      assert.ok(Math.abs(r) < 0.05, `${name}, neighbour (${dx},${dz}): r = ${r.toFixed(4)}`)
    }
    const hs = (list: typeof own, g: boolean[]) => list.filter((_, i) => g[i]).map((o) => o.height)
    const ground = keys.map((k) => k[3])
    const r = pearson(hs(own, ground), hs(near, ground))
    assert.ok(Math.abs(r) < 0.05, `valley height, neighbour (${dx},${dz}): r = ${r.toFixed(4)}`)
    const f = (list: typeof keys, dx2: number, dz2: number) =>
      list.filter((k) => k[3]).map(([x, z]) => Number(valleyFir(x + dx2, z + dz2)))
    const rf = pearson(f(keys, 0, 0), f(keys, dx, dz))
    assert.ok(Math.abs(rf) < 0.05, `valley fir, neighbour (${dx},${dz}): r = ${rf.toFixed(4)}`)
  }
  const col = (key: keyof (typeof own)[0]) => own.map((o) => o[key])
  const ground = keys.map((k) => k[3])
  const fir = keys.filter((k) => k[3]).map(([x, z]) => Number(valleyFir(x, z)))
  for (const [name, a, b] of [
    ['width and season brightness', col('width'), col('seasonShade')],
    ['turn and season brightness', col('turn'), col('seasonShade')],
    ['brightness and season colour', col('shade'), col('springColor')],
    ['width and brightness', col('width'), col('shade')],
    [
      'valley height and season brightness',
      col('height').filter((_, i) => ground[i]),
      col('seasonShade').filter((_, i) => ground[i]),
    ],
    ['valley height and fir', col('height').filter((_, i) => ground[i]), fir],
  ] as const) {
    const r = pearson(a as number[], b as number[])
    assert.ok(Math.abs(r) < 0.05, `${name} on the same tree: r = ${r.toFixed(4)}`)
  }
})

test('A look depends on its record only', () => {
  const r = records.find((r) => r[4] >= 3)!
  const one = () => [
    treeLook(r[0], r[2], r[4], r[3], false),
    seasonLook(r[0], r[2], r[4], 2),
    valleyFir(r[0], r[2]),
  ]
  const first = one()
  for (const o of records) treeLook(o[0], o[2], o[4], o[3], false)
  assert.deepEqual(one(), first)
})

test('forest() draws what treeLook says', () => {
  const chosen = records.filter((r, i) => i % 37 === 0 || r[4] >= 3)
  const t = forest(new Scene(), Int16Array.from(chosen.flat()), false)
  const byPlace = new Map(chosen.map((r) => [r[0] + ',' + r[2], r]))
  let n = 0
  for (const season of [1, 0, 2, 3]) {
    t.setSeason(season)
    for (const mesh of t.instances) {
      const m = mesh.instanceMatrix.array,
        c = mesh.instanceColor!.array
      for (let k = 0; k < mesh.count; k++, n++) {
        const r = byPlace.get(Math.round(m[16 * k + 12] * 10) + ',' + Math.round(m[16 * k + 14] * 10))!
        const look = treeLook(r[0], r[2], r[4], r[3], false)
        const pruned = r[4] >= 3
        const near = (a: number, b: number, what: string, room = 1e-4) =>
          assert.ok(Math.abs(a - b) < room, `${r[0]},${r[2]} season ${season} ${what}: ${a} and ${b}`)
        near(Math.hypot(m[16 * k], m[16 * k + 2]), (pruned ? 0.63 : 1) * look.r, 'width')
        near(m[16 * k + 5], look.h - (pruned ? 1.965 : 0), 'height')
        near(Math.sin((Math.atan2(-m[16 * k + 2], m[16 * k]) - look.turn) / 2), 0, 'turn', 1e-5)
        let want = ink(look.color).clone().multiplyScalar(look.shade)
        if (season !== 1 && r[4] === 1)
          want.multiplyScalar(season === 3 ? 0.74 : season === 0 ? 1.18 : 0.96)
        else if (season !== 1) {
          const { color, shade } = seasonLook(r[0], r[2], r[4], season)
          want = ink(color).clone().multiplyScalar(shade)
        }
        near(c[3 * k], want.r, 'red', 1e-6)
        near(c[3 * k + 1], want.g, 'green', 1e-6)
        near(c[3 * k + 2], want.b, 'blue', 1e-6)
      }
    }
  }
  assert.ok(n >= 4 * chosen.length)
})

test('forest().extend() draws the valley as valleyFir and treeLook say', () => {
  const t = forest(new Scene(), Int16Array.from(records.filter((_, i) => i % 37 === 0).flat()), false)
  t.extend(new Group(), valley, (x, z) => 0.01 * x - 0.02 * z)
  let n = 0,
    firs = 0,
    tall = 0
  for (const season of [1, 0, 2, 3]) {
    t.setSeason(season)
    for (const [i, mesh] of t.instances.entries()) {
      if (mesh.castShadow) continue
      const m = mesh.instanceMatrix.array,
        c = mesh.instanceColor!.array
      for (let k = 0; k < mesh.count; k++, n++) {
        const x = Math.round(m[16 * k + 12] * 10),
          z = Math.round(m[16 * k + 14] * 10)
        const fir = Number(valleyFir(x, z))
        const at = `${x},${z} season ${season}`
        assert.equal(t.types[i], fir, `${at}: fir pick`)
        const look = treeLook(x, z, fir, 0, true)
        assert.ok(Math.abs(m[16 * k + 5] - look.h) < 1e-4, `${at}: height`)
        let want = ink(look.color).clone().multiplyScalar(look.shade)
        if (season !== 1 && fir) want.multiplyScalar(season === 3 ? 0.74 : season === 0 ? 1.18 : 0.96)
        else if (season !== 1) {
          const s = seasonLook(x, z, fir, season)
          want = ink(s.color).clone().multiplyScalar(s.shade)
        }
        for (const [j, v] of [want.r, want.g, want.b].entries())
          assert.ok(Math.abs(c[3 * k + j] - v) < 1e-6, `${at}: colour ${j}`)
        if (season === 1 && fir) {
          firs++
          if (m[16 * k + 5] > 5 + 0.28 * 9.4) tall++
        }
      }
    }
  }
  assert.ok(n >= 4 * (valley.length / 2))
  assert.ok(
    Math.abs(firs / (valley.length / 2) - 0.28) < 0.02,
    `fir share ${firs / (valley.length / 2)}`,
  )
  assert.ok(tall / firs > 0.6, `only ${tall / firs} of the drawn firs are taller than 7.6 m`)
})

test('The station forecourt keeps its smaller crowns (valley trees, coordinates in dm)', () => {
  const hs = pairs(valley)
    .filter(([x, z]) => atPlaza([x, 0, z]))
    .map(([x, z]) => treeLook(x, z, Number(valleyFir(x, z)), 0, true).h)
  assert.equal(hs.length, 81, 'forecourt trees')
  const lo = Math.min(...hs),
    hi = Math.max(...hs)
  assert.ok(lo >= 4.47 && lo < 4.6, `lowest forecourt tree ${lo.toFixed(2)} m`)
  assert.ok(hi <= 6.79 && hi > 6.7, `tallest forecourt tree ${hi.toFixed(2)} m`)
})
