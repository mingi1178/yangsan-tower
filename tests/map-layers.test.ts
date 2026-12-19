import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { knownKinds, roadClass } from '../src/layers/classify'
import {
  clipLine,
  clipSegment,
  densify,
  drapeAbove,
  drapeBoundary,
  drapeGround,
  strip,
} from '../src/layers/geometry'
import { busLanes, busStops, rail, stopNames } from '../src/layers/transit'
import { place } from '../src/layers/place'
import * as T from 'three'
import { Field, MARGIN, WINDOW } from '../src/layers/clearance'
import type { Band } from '../src/layers/medians'
import { vegetation } from '../src/layers/occluders'
import type { Stroke } from '../src/layers/lines'
import type { Point } from '../src/model'
import { ADMIN, ROAD, TRANSIT } from '../src/layers/style'
import type { City, Network } from '../src/model'
import { WATER } from '../src/world/batch'

const city: City = JSON.parse(gunzipSync(readFileSync('public/scene/city.json.gz')).toString())
const net: Network = JSON.parse(readFileSync('public/scene/mobility.json', 'utf8'))
const busJson = JSON.parse(readFileSync('data/snapshot/bus.json', 'utf8'))

test('Every road kind of the scene is mapped, and the classes have the planned counts', () => {
  const kinds = new Set(city.roads.map((r) => r.kind))
  for (const k of kinds) assert.ok(knownKinds().includes(k), k)
  const n: Record<string, number> = {}
  for (const r of city.roads) {
    const g = roadClass(r.kind).group
    n[g] = (n[g] ?? 0) + 1
  }
  assert.deepEqual(n, { motorway: 36, main: 88, local: 454, foot: 367 })
})

test('Clipping cuts exactly at the board edge', () => {
  const t = clipSegment([900, 0, 0], [1100, 0, 0])!
  assert.ok(Math.abs(t[1] - 0.5) < 1e-12)
  assert.equal(clipSegment([1100, 0, 0], [1200, 0, 5]), null)
  const runs = clipLine([
    [-1200, 0, 0],
    [0, 5, 0],
    [1200, 0, 0],
    [1200, 0, 500],
    [900, 0, 500],
  ])
  assert.equal(runs.length, 2)
  assert.deepEqual(runs[0][0], [-1000, runs[0][0][1], 0])
  assert.equal(runs[0].at(-1)![0], 1000)
  for (const run of runs)
    for (const p of run) assert.ok(Math.abs(p[0]) <= 1000 && Math.abs(p[2]) <= 1000)
  const roads = city.roads.flatMap((r) => clipLine(r.points))
  for (const run of roads)
    for (const p of run) assert.ok(Math.abs(p[0]) <= 1000 + 1e-9 && Math.abs(p[2]) <= 1000 + 1e-9)
})

test('Densify limits the step and draping rules hold', () => {
  const d = densify(
    [
      [0, 0, 0],
      [0, 10, 23],
    ],
    5,
  )
  for (let i = 1; i < d.length; i++)
    assert.ok(Math.hypot(d[i][0] - d[i - 1][0], d[i][2] - d[i - 1][2]) <= 5 + 1e-9)
  assert.equal(d.at(-1)![1], 10)
  const h = (x: number) => 4 + x * 0
  assert.equal(drapeAbove(h, 0.15)([[0, 2, 0]])[0][1], 4.15)
  assert.equal(drapeAbove(h, 0.15)([[0, 9, 0]])[0][1], 9.15)
  // On a deck (0.8 m or more above the ground) the deck lift applies; below that the ground lift.
  assert.equal(drapeAbove(h, 0.15, 0.45)([[0, 9, 0]])[0][1], 9.45)
  assert.ok(Math.abs(drapeAbove(h, 0.15, 0.45)([[0, 4.7, 0]])[0][1] - 4.85) < 1e-9)
  assert.ok(Math.abs(drapeAbove(h, 0.15, 0.45)([[0, 4.8, 0]])[0][1] - 5.25) < 1e-9)
  assert.equal(drapeGround(h, 0.15)([[0, 9, 0]])[0][1], 4.15)
  assert.equal(drapeBoundary(() => -20)([[0, 0, 0]])[0][1], WATER + 0.3)
  assert.equal(drapeBoundary(() => 8)([[0, 0, 0]])[0][1], 8.3)
})

test('A strip has one record per segment and a rising distance', () => {
  const s = strip([
    [
      [0, 0, 0],
      [3, 0, 4],
      [3, 0, 14],
    ],
    [
      [10, 0, 10],
      [10, 0, 12],
    ],
  ])
  assert.equal(s.count, 3)
  assert.deepEqual(s.dist, [0, 5, 5, 15, 0, 2])
  assert.equal(s.a.length, 9)
})

test('Bus lanes: 13 lines, every used path once', () => {
  const lanes = busLanes(net)
  const lines = new Set(net.buses!.map((b) => b.line))
  assert.equal(lines.size, 13)
  const used = new Set(net.buses!.flatMap((b) => b.path))
  assert.equal(lanes.length, used.size)
  for (const l of lanes) assert.ok(l.lines.length >= 1 && l.lines.length <= 13)
})

test('51 stop dots lie within 18 m of the public coordinates; 26 names after grouping', () => {
  const stops = busStops(city.roads)
  assert.equal(stops.length, 51)
  for (const s of stops) {
    const [x, z] = busJson.stops[String(s.id)].xz
    assert.ok(Math.hypot(s.x - x, s.z - z) < 18, `${s.id} ${s.name}`)
  }
  assert.equal(stopNames(stops).length, 26)
})

test('Exactly one station inside the board: 남양산역 at the preset pivot', () => {
  const r = rail(net, city)
  assert.equal(r.stations.length, 1)
  const s = r.stations[0]
  assert.equal(s.name, '남양산역')
  assert.ok(Math.hypot(s.x + 434.1, s.z - 120.2) < 5, `${s.x} ${s.z}`)
  assert.ok(r.line2.length >= 1 && r.yangsan.length >= 1)
  for (const run of [...r.line2, ...r.yangsan])
    for (const p of run) assert.ok(Math.abs(p[0]) <= 1000 + 1e-9 && Math.abs(p[2]) <= 1000 + 1e-9)
})

test('Label placement keeps a margin and honours priority', () => {
  const kept = place(
    [
      { id: 'low', x: 50, y: 10, w: 40, h: 14, priority: 3 },
      { id: 'high', x: 10, y: 10, w: 40, h: 14, priority: 1 },
      { id: 'far', x: 200, y: 10, w: 40, h: 14, priority: 4 },
      { id: 'near-margin', x: 10, y: 40, w: 40, h: 14, priority: 2 },
    ],
    4,
  )
  assert.deepEqual([...kept].sort(), ['far', 'high', 'near-margin'])
  const kept2 = place(
    [
      { id: 'a', x: 0, y: 0, w: 40, h: 14, priority: 1 },
      { id: 'b', x: 0, y: 17, w: 40, h: 14, priority: 2 },
    ],
    4,
  )
  assert.ok(kept2.has('a') && !kept2.has('b'))
})

test('The style table matches the visual spec', () => {
  assert.equal(ROAD.motorway.w, 5)
  assert.equal(ROAD.alley.w, 2.2)
  assert.equal(ROAD.service.w, 1.5)
  assert.deepEqual(ROAD.foot.dash, [1.8, 2.6])
  assert.equal(ADMIN.thick.w, 3.4)
  assert.equal(ADMIN.thin.w, 1.2)
  assert.deepEqual(ADMIN.thin.dash, [6, 4])
  assert.equal(TRANSIT.line2.w, 4.2)
})

test('Vegetation names match whole names or words, not pieces of other words', () => {
  for (const n of [
    'streets',
    'trunk-streets',
    'street-x',
    'streetlight-glow',
    'canopy-soffit',
    'stream-x',
    'rushmore',
  ])
    assert.equal(vegetation(n), false, n)
  for (const n of [
    'canopy-0',
    'canopy-mid-1',
    'canopy-near-1',
    'canopy-40',
    'shrub-490344074-0',
    'cushion-490344074-1',
    'cone-573971765-3',
    'crest-shrubs',
    'evergreen-border',
    'planting',
    'resident-hedges',
    'waterside-green',
    'reed-silt',
    '양산천 갈대섬',
    '다방천 하구 모래톱',
    '금오대교 남쪽 모래섬',
    '양주교 남쪽 갈대밭',
  ])
    assert.equal(vegetation(n), true, n)
})

const stroke = (run: Point[]): Stroke => ({ runs: [run], w: 1, core: [0, 0, 0], coreNight: [0, 0, 0] })
/** Height of a lifted run at x (the run lies along x). */
const heightAt = (run: Point[], x: number) => {
  for (let i = 1; i < run.length; i++) {
    const a = run[i - 1],
      b = run[i]
    if (x >= a[0] - 1e-9 && x <= b[0] + 1e-9)
      return a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0] || 1)
  }
  throw new Error('x outside the run')
}
/** A flat slab on [x0, x1] x [-1, 1] at height h, as two triangles. */
const slab = (f: Field, x0: number, x1: number, h: number) => {
  f.triangle(x0, h, -1, x1, h, -1, x1, h, 1)
  f.triangle(x0, h, -1, x1, h, 1, x0, h, 1)
}

test('Clearance lifts a line over the furniture of its own way and ramps it without cutting through', () => {
  const run: Point[] = [
    [0, 1, 0],
    [20, 1, 0],
  ]
  const f = new Field([stroke(run)])
  slab(f, 8.3, 12.2, 1.3)
  assert.ok(f.dirty)
  const [out] = f.lifted([stroke(run)])
  const r = out.runs[0]
  // On the slab and one step beyond each end the line is above the slab.
  for (let x = 7.3; x <= 13.2; x += 0.05) assert.ok(heightAt(r, x) >= 1.3 + MARGIN - 1e-4, 'x ' + x)
  // Far from it the line is where it was; the input is not changed.
  assert.ok(Math.abs(heightAt(r, 3) - 1) < 1e-6 && Math.abs(heightAt(r, 17) - 1) < 1e-6)
  assert.equal(run[0][1], 1)
  // Nothing more is added for the same surface.
  const n = r.length
  slab(f, 8.3, 12.2, 1.3)
  assert.equal(f.lifted([stroke(run)])[0].runs[0].length, n)
})

test('Clearance finds a post narrower than the step, ignores walls and what stands well above the line', () => {
  const run: Point[] = [
    [0, 1, 0],
    [20, 1, 0],
  ]
  const f = new Field([stroke(run)])
  // A post 0.14 m wide, 0.5 m above the line.
  f.triangle(9.9, 1.5, -0.1, 10.05, 1.5, -0.1, 10, 1.5, 0.1)
  // A wall (vertical) across the line, a roof 2.5 m above it, a slab just over the window.
  f.triangle(14, 1, -1, 14, 3, -1, 14, 3, 1)
  f.triangle(15, 3.5, -1, 18, 3.5, -1, 18, 3.5, 1)
  slab(f, 5, 6, 1 + WINDOW + 0.05)
  const r = f.lifted([stroke(run)])[0].runs[0]
  assert.ok(heightAt(r, 10) >= 1.5 + MARGIN - 1e-4)
  for (const x of [14, 16.5, 5.5]) assert.ok(Math.abs(heightAt(r, x) - 1) < 1e-6, 'x ' + x)
})

test('A lift is dropped where the solid goes on upward from the lifted level', () => {
  const run: Point[] = [
    [0, 1, 0],
    [20, 1, 0],
  ]
  const f = new Field([stroke(run)])
  // A step 0.5 m over the line with a second step 0.3 m higher over it: a lift would end inside the solid.
  slab(f, 8, 10, 1.5)
  slab(f, 8, 10, 1.8)
  // A single step with nothing over it, and one with a roof 1.5 m higher.
  slab(f, 14, 16, 1.5)
  slab(f, 14, 16, 3)
  const r = f.lifted([stroke(run)])[0].runs[0]
  assert.ok(Math.abs(heightAt(r, 9) - 1) < 1e-6, 'stepped solid: the line stays')
  assert.ok(heightAt(r, 15) >= 1.5 + MARGIN - 1e-4, 'a single step is lifted over')
})

const band = (x0: number, x1: number, top: number, share = 1): Band => ({
  c: [x0, -1, x0, 1, x1, 1, x1, -1],
  y: [1, 1, 1, 1],
  top,
  share,
  way: 1,
  s: 0,
})

test('A guard-rail median is lifted over as one object, with no lift for each post', () => {
  const run: Point[] = [
    [0, 1.15, 0],
    [40, 1.15, 0],
  ]
  // The strip from 10 to 30 with a ramp of two pieces at each end (shares 0.5 and 0.25), top 0.88 above
  // the surface at y = 1.
  const bands = [
    band(8, 9, 0.88, 0.25),
    band(9, 10, 0.88, 0.5),
    band(10, 30, 0.88),
    band(30, 31, 0.88, 0.5),
    band(31, 32, 0.88, 0.25),
  ]
  const f = new Field([stroke(run)], bands)
  // A post every 4 m, 0.74 m over the surface, and a box at the end.
  for (let x = 12; x < 30; x += 4)
    f.triangle(x - 0.05, 1.74, -0.05, x + 0.05, 1.74, -0.05, x, 1.74, 0.05)
  const r = f.lifted([stroke(run)])[0].runs[0]
  for (let x = 10; x <= 30; x += 0.25) assert.ok(heightAt(r, x) >= 1 + 0.88 + MARGIN - 1e-4, 'x ' + x)
  // One level over the whole strip: no jump at a post.
  for (let x = 10; x <= 30; x += 0.25)
    assert.ok(Math.abs(heightAt(r, x) - heightAt(r, 20)) < 1e-6, 'x ' + x)
  // A ramp outside, never above the lifted level; back on the way's own level well beyond it.
  for (let x = 0; x < 40; x += 0.25) assert.ok(heightAt(r, x) <= 1 + 0.88 + MARGIN + 1e-4)
  assert.ok(Math.abs(heightAt(r, 3) - 1.15) < 1e-6 && Math.abs(heightAt(r, 37) - 1.15) < 1e-6)
  // A line far above the strip (a deck over it) and one far below stay where they are.
  const high: Point[] = [
    [0, 4, 0],
    [40, 4, 0],
  ]
  const g = new Field([stroke(high)], bands)
  assert.equal(g.lifted([stroke(high)])[0].runs[0], high)
})

test('A mesh that cannot be scanned is reported once and the next one is still scanned', () => {
  const run: Point[] = [
    [0, 1, 0],
    [20, 1, 0],
  ]
  const f = new Field([stroke(run)])
  const mat = new T.MeshBasicMaterial()
  const empty = new T.Mesh(new T.BufferGeometry(), mat)
  empty.name = 'no-positions'
  const none = new T.InstancedMesh(new T.BoxGeometry(2, 0.3, 2), mat, 2)
  none.name = 'count-zero'
  none.setMatrixAt(0, new T.Matrix4().makeTranslation(3, 1.15, 0))
  none.count = 0
  const g = new T.BoxGeometry(2, 0.3, 2)
  g.translate(10, 1.15, 0)
  const slabMesh = new T.Mesh(g, mat)
  const bad = new T.Mesh(new T.BufferGeometry(), mat)
  bad.geometry.setIndex([0, 1, 2])
  bad.name = 'index-without-positions'
  const list = [empty, bad, none, slabMesh]
  for (const m of list) m.updateMatrixWorld(true)
  const errors: unknown[][] = []
  const log = console.error
  console.error = (...a: unknown[]) => void errors.push(a)
  try {
    for (let k = 0; k < 5 && !f.step(list, 1000); k++);
    assert.ok(f.complete(list))
    assert.ok(f.step(list, 1000))
  } finally {
    console.error = log
  }
  // The valid slab after them lifts; the instanced mesh of count 0 does not put its slot 0 on the line.
  const r = f.lifted([stroke(run)])[0].runs[0]
  assert.ok(heightAt(r, 10) >= 1.3 + MARGIN - 1e-4)
  assert.ok(Math.abs(heightAt(r, 3) - 1) < 1e-6)
  assert.ok(errors.length <= 1 && errors.every((e) => /index-without-positions/.test(String(e[0]))))
})
