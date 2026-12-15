import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Group, Mesh, Raycaster, Vector3 } from 'three'
import { Batch, surface } from '../src/world/batch'
import { Obstacles } from '../src/world/collision'
import { furnishRoad } from '../src/world/roadDeck'
import { onDeck, strip } from '../src/world/roadSurface'
import {
  abutmentLines,
  carried,
  reach,
  depthAt,
  sapnyangBridge,
  sapnyangWay,
  skewAt,
  supports,
} from '../src/world/sapnyangBridge'
import pierFile from '../data/overrides/sapnyang-bridge.json'
import { deckPieces, railLayout } from '../src/world/sapnyangRailing'
import { halfWidth, roadFrame, surveyed, type SurveyedRoad } from '../src/world/surveyedRoad'
import { gridHeight, type City, type Data, type Point, type Street } from '../src/model'

const open = (name: string) => Uint8Array.from(gunzipSync(readFileSync('public/scene/' + name)))
const read = (name: string) => JSON.parse(new TextDecoder().decode(open(name)))
const height = gridHeight(new Int16Array(open('height.bin.gz').buffer))
const { roads }: City = read('city.json.gz')
const mobility = JSON.parse(readFileSync('public/scene/mobility.json', 'utf8'))
const found = roads.find((x) => x.id === sapnyangWay)
assert.ok(found && surveyed(found))
const r: SurveyedRoad = found
const f = roadFrame(r)
const [K, K2] = carried(r, f)
const pierData = pierFile.pier
const side = [-1, 1]
/** The offset of the edge as it is drawn: straight between the cuts of the edge, as the parapet is. */
function edgeAt(s: number, sd: number) {
  const piece = deckPieces(f, sd).find((p) => s >= p.a && s <= p.b)
  assert.ok(piece, `a piece at ${s}`)
  const [a, b] = [Math.abs(piece.rim(piece.a)), Math.abs(piece.rim(piece.b))]
  return a + ((b - a) * (s - piece.a)) / (piece.b - piece.a)
}

type Hull = { kind: string; a: Point; b: Point; width: number; bottom: number; top: number }
const recorder = () => {
  const hulls: Hull[] = []
  const obstacles = {
    add: (kind: string, a: Point, b: Point, width: number, bottom: number, top: number) =>
      hulls.push({ kind, a, b, width, bottom, top }),
  } as unknown as Obstacles
  return { hulls, obstacles }
}
/** The module alone: its hulls, triangle counts and the meshes to cast rays at. */
function build() {
  const works = new Batch(),
    rails = new Batch(),
    { hulls, obstacles } = recorder(),
    parent = new Group()
  sapnyangBridge(parent, { works, rails, obstacles }, r, height)
  const glass = parent.getObjectByName('sapnyang-screens') as Mesh | undefined
  const triangles = {
    works: works.idx.length / 3,
    rails: rails.idx.length / 3,
    glass: glass ? (glass.geometry.index?.count ?? 0) / 3 : 0,
  }
  const colours = [works.col, rails.col].map((c) => c.reduce((m, v) => Math.max(m, v), 0))
  const lows = [works.col, rails.col].map((c) => c.reduce((m, v) => Math.min(m, v), 1))
  const vertices = [...works.pos, ...rails.pos]
  const meshes = {
    works: new Mesh(works.geometry(false), surface()),
    rails: new Mesh(rails.geometry(false), surface()),
  }
  return { hulls, parent, glass, triangles, colours, lows, vertices, ...meshes }
}
const built = build()
console.log('triangles', JSON.stringify(built.triangles), 'hulls', built.hulls.length)

/** Station, offset and the deck height at a place of the map, by the nearest piece of the axis. */
function locate(x: number, z: number) {
  let best = { d: Infinity, s: 0, t: 0 }
  for (let i = 0; i + 1 < r.points.length; i++) {
    const [a, b] = [r.points[i], r.points[i + 1]]
    const dx = b[0] - a[0],
      dz = b[2] - a[2],
      len = Math.hypot(dx, dz)
    const u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[2]) * dz) / (len * len)))
    const px = a[0] + dx * u,
      pz = a[2] + dz * u,
      d = Math.hypot(x - px, z - pz)
    if (d < best.d) best = { d, s: f.stations[i] + u * len, t: ((x - px) * -dz + (z - pz) * dx) / len }
  }
  return best
}
const ray = new Raycaster()
const cast = (mesh: Mesh[], from: Point, to: Point) => {
  const d = new Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2])
  const length = d.length()
  ray.set(new Vector3(...from), d.normalize())
  ray.far = Math.max(length, 0)
  return ray.intersectObjects(mesh, false)
}
const way = (id: number) => {
  const w = roads.find((x) => x.id === id)
  assert.ok(w, `way ${id}`)
  return w
}
/** Every 0.5 m along a way: the point on its line, the unit normal to its right and the half width.
 * Pieces of the way that start where `skip` holds give none. */
function* samples(w: Street, skip: (a: Point) => boolean = () => false) {
  let along = 0
  for (let i = 1; i < w.points.length; i++) {
    const [a, b] = [w.points[i - 1], w.points[i]]
    const len = Math.hypot(b[0] - a[0], b[2] - a[2])
    if (!skip(a))
      for (let d = 0; d < len; d += 0.5) {
        const u = d / len
        yield {
          x: a[0] + (b[0] - a[0]) * u,
          z: a[2] + (b[2] - a[2]) * u,
          nx: -(b[2] - a[2]) / len,
          nz: (b[0] - a[0]) / len,
          half: halfWidth(w, along + d),
        }
      }
    along += len
  }
}

test('The supports stand on the surveyed lines and the girders keep their depth', () => {
  const list = supports(f)
  assert.deepEqual(
    list.map((p) => p.name),
    ['A1', 'P6', 'P5', 'P4', 'P3', 'P2', 'P1', 'A2'],
  )
  const axis = [164.97, 214.5, 263.4, 313.1, 364.06, 413.7, 464.0, 514.84]
  list.forEach((p, i) => assert.ok(Math.abs(p.s0 - axis[i]) < 0.3, `${p.name} at ${p.s0}`))
  const spans = [49.5, 48.9, 49.7, 51.0, 49.6, 50.3, 50.8]
  spans.forEach((span, i) => assert.ok(Math.abs(list[i + 1].s0 - list[i].s0 - span) < 1.5, `span ${i}`))
  const p3 = list[4]
  assert.ok(Math.abs(p3.s0 + p3.m * -15.51 - 372.19) < 0.01)
  assert.ok(Math.abs(p3.s0 + p3.m * 14.67 - 356.37) < 0.01)
  for (const p of list) assert.ok(p.m < -0.52 && p.m > -0.6, `${p.name} skew ${p.m}`)
  assert.ok(Math.abs(skewAt(f, 214.5) + 0.532) < 0.002 && Math.abs(skewAt(f, 464) + 0.572) < 0.002)
  assert.equal(depthAt(186), 2.8)
  assert.equal(depthAt(364.06), 3.3)
  assert.equal(depthAt(483), 3.3)
  assert.ok(Math.abs(K - 165.106) < 0.01 && Math.abs(K2 - 515.416) < 0.01)
})

test('Every way under the girders keeps its clearance', () => {
  const limits: [number, number][] = [
    [468964982, 4.2],
    [170472136, 4.2],
    [573971765, 2.5],
    [659818712, 2.5],
    [673133772, 2.5],
    [892182614, 2.5],
    [2, 2.5],
  ]
  const least: Record<number, number> = {}
  for (const [id, limit] of limits) {
    const w = way(id)
    const batch = new Batch()
    strip(batch, w.points, w.widths ?? w.width, 0, 0, 0, w.drive || w.raised ? undefined : height)
    const surfaceMesh = new Mesh(batch.geometry(false), surface())
    let low = Infinity
    for (const p of samples(w))
      for (const across of [-1, -0.5, 0, 0.5, 1]) {
        const x = p.x + p.nx * across * p.half * 0.9,
          z = p.z + p.nz * across * p.half * 0.9
        const at = locate(x, z)
        if (at.s < K || at.s > K2 || Math.abs(at.t) >= 16) continue
        const down = cast([surfaceMesh], [x, 200, z], [x, -100, z])
        if (!down.length) continue
        const y = down[0].point.y
        const up = cast([built.works], [x, y + 0.01, z], [x, y + 60, z])
        if (up.length) low = Math.min(low, up[0].distance)
      }
    least[id] = low
    assert.ok(low >= limit, `way ${id}: ${low.toFixed(2)} m under the girders, at least ${limit}`)
  }
  // 468964982 is Megi-ro (the model puts it high under the bridge), 170472136 Gangbyeon-ro.
  assert.ok(least[468964982] < 4.6 && least[170472136] < 5.1, JSON.stringify(least))
  console.log('clearance', JSON.stringify(least))
})

test('The columns stand in the ground, away from every way', () => {
  const columns = built.hulls.filter((h) => h.kind === 'pier' && h.width === pierData.column[1])
  const caps = built.hulls.filter((h) => h.kind === 'pier' && h.bottom === -pierData.deep)
  assert.equal(columns.length, 10, 'two columns under five of the piers')
  const flats = roads.filter((w) => !w.raised && w.id !== sapnyangWay)
  // The edges of the ways near the bridge.
  const far = (a: Point) => Math.abs(a[0] + 190) > 160 || Math.abs(a[2] + 954) > 90
  const near: Point[] = []
  for (const w of flats)
    for (const p of samples(w, far))
      for (const e of [-1, 1]) near.push([p.x + e * p.nx * p.half, 0, p.z + e * p.nz * p.half])
  const away = (x: number, z: number) => Math.min(...near.map((p) => Math.hypot(p[0] - x, p[2] - z)))
  let closest = Infinity
  for (const h of columns) {
    const [dx, dz] = [h.b[0] - h.a[0], h.b[2] - h.a[2]]
    const len = Math.hypot(dx, dz)
    const [ux, uz] = [dx / len, dz / len]
    const mid = [(h.a[0] + h.b[0]) / 2, (h.a[2] + h.b[2]) / 2]
    const spots = [[0, 0]].concat([-1, 1].flatMap((a) => [-1, 1].map((b) => [a * 1.5, b * 1])))
    const lows = spots.map(([u, v]) => height(mid[0] + ux * u - uz * v, mid[1] + uz * u + ux * v))
    const foot = h.a[1] + h.bottom
    assert.ok(
      foot <= Math.min(...lows) - 0.5 + 1e-6 && foot >= Math.min(...lows) - 0.7,
      `column foot ${foot}`,
    )
    // The top of the column meets the cap, 3.8 m under its top.
    const cap = caps.find((c) => {
      const u = (mid[0] - c.a[0]) * (c.b[0] - c.a[0]) + (mid[1] - c.a[2]) * (c.b[2] - c.a[2])
      const L = Math.hypot(c.b[0] - c.a[0], c.b[2] - c.a[2])
      const v =
        Math.abs((mid[0] - c.a[0]) * (c.b[2] - c.a[2]) - (mid[1] - c.a[2]) * (c.b[0] - c.a[0])) / L
      return u > 0 && u < L * L && v < c.width / 2
    })
    assert.ok(cap, 'a cap above the column')
    const c = cap
    const L = Math.hypot(c.b[0] - c.a[0], c.b[2] - c.a[2])
    const top =
      c.a[1] +
      ((c.b[1] - c.a[1]) *
        ((mid[0] - c.a[0]) * (c.b[0] - c.a[0]) + (mid[1] - c.a[2]) * (c.b[2] - c.a[2]))) /
        (L * L) +
      c.bottom
    assert.ok(Math.abs(h.a[1] - top) < 0.15, `column top ${h.a[1]} against the cap ${top}`)
    closest = Math.min(closest, away(mid[0], mid[1]) - 1.8)
  }
  assert.ok(closest >= 3, `a way is ${closest.toFixed(2)} m from a column`)
  console.log('column clearance to ways', closest.toFixed(2))
  // P4 stands in the river, P1 has no column.
  const list = supports(f)
  const p1 = list[6],
    p4 = list[3]
  const owner = (h: Hull) => {
    const at = locate((h.a[0] + h.b[0]) / 2, (h.a[2] + h.b[2]) / 2)
    return list
      .slice(1, 7)
      .reduce((best, p) =>
        Math.abs(at.s - (p.s0 + p.m * at.t)) < Math.abs(at.s - (best.s0 + best.m * at.t)) ? p : best,
      )
  }
  assert.ok(!columns.some((h) => owner(h) === p1), 'P1 has no column')
  const feet = columns.filter((h) => owner(h) === p4).map((h) => h.a[1] + h.bottom)
  assert.equal(feet.length, 2)
  assert.ok(
    feet.every((y) => y < -7.65),
    `P4 feet ${feet}`,
  )
  // Caps, catwalks and platforms are over no way: no edge of a way enters their footprint.
  for (const h of built.hulls.filter((h) => h.kind === 'pier' && h.width !== 2)) {
    const len = Math.hypot(h.b[0] - h.a[0], h.b[2] - h.a[2])
    const [ux, uz] = [(h.b[0] - h.a[0]) / len, (h.b[2] - h.a[2]) / len]
    for (const p of near) {
      const [dx, dz] = [p[0] - h.a[0], p[2] - h.a[2]]
      const [u, v] = [dx * ux + dz * uz, -dx * uz + dz * ux]
      assert.ok(
        u < 0 || u > len || Math.abs(v) > h.width / 2,
        `a way under a pier part at ${p[0]}, ${p[2]}`,
      )
    }
  }
})

test('Nothing lies in the deck, the pavement or the fascia', () => {
  const both = [built.works, built.rails]
  const deck = (s: number, t: number, h: number) => f.at(s, t, h)
  for (let s = K + 1; s < K2 - 1; s += 2) {
    for (const sd of side) {
      const rim = edgeAt(s, sd)
      const reach = rim - 0.5
      // (a) and (b): looking down onto the carriageway and the pavement.
      const half = f.half(s)
      for (const t of [0.5, half * 0.5, half - 0.1, half + 0.45, (half + reach) / 2, reach]) {
        for (const [h, floor] of [
          [0.1, -0.3],
          [0.25, -0.3],
        ]) {
          if (t > half && h < 0.2) continue
          const p = deck(s, sd * t, h)
          const hit = cast(both, p, [p[0], p[1] - 40, p[2]])
          const y = hit.length ? hit[0].point.y - deck(s, sd * t, 0)[1] : -Infinity
          assert.ok(y <= floor, `s ${s} t ${sd * t}: module hit at h ${y.toFixed(2)}`)
        }
      }
      // (c): the fascia stands at the rim, and nothing else lies near it.
      for (const h of [0.1, -0.1]) {
        const from = deck(s, sd * (rim - 1), h),
          to = deck(s, sd * (rim + 1), h)
        const hit = cast([built.works], from, to)
        assert.ok(hit.length, `s ${s} no fascia at ${h}`)
        assert.ok(Math.abs(hit[0].distance - 1) < 0.01, `s ${s} fascia at ${hit[0].distance}`)
      }
    }
  }
  const { obstacles } = recorder()
  const works = new Batch(),
    rails = new Batch()
  furnishRoad(works, rails, r, height, obstacles, true)
  const own = [new Mesh(works.geometry(false), surface()), new Mesh(rails.geometry(false), surface())]
  for (let s = K + 1; s < K2 - 1; s += 2)
    for (const sd of side)
      for (const h of [0.1, -0.1]) {
        const rim = edgeAt(s, sd)
        const [from, to] = [f.at(s, sd * (rim - 1), h), f.at(s, sd * (rim + 1), h)]
        const hit = cast(own, from, to)
        assert.ok(
          !hit.length || Math.abs(hit[0].distance - 1) > 0.05,
          `s ${s}: a twin of the fascia at ${hit[0]?.distance}`,
        )
      }
  // (d): above the slab, only the railing, the upstand, the fascia and the stone posts (0.64 m wide, flush with the edge).
  const v = built.vertices
  for (let i = 0; i < v.length; i += 3) {
    const at = locate(v[i], v[i + 2])
    if (at.s < K || at.s > K2) continue
    const h = v[i + 1] - f.at(at.s, at.t, 0)[1]
    if (h <= -0.29) continue
    const sd = at.t < 0 ? -1 : 1
    assert.ok(
      Math.abs(at.t) >= Math.abs(f.rim(at.s, sd)) - 0.8,
      `s ${at.s.toFixed(1)} t ${at.t.toFixed(2)} h ${h.toFixed(2)}`,
    )
  }
})

test('The railing keeps its rhythm of posts and arches', () => {
  const left = railLayout(f, -1),
    right = railLayout(f, 1)
  assert.equal(left.arches.length, 28)
  assert.equal(right.arches.length, 24)
  for (const [layout, first, pace] of [
    [left, 190.0, 11.7],
    [right, 188.2, 12.3],
  ] as const) {
    layout.arches.forEach((u, i, all) => {
      if (i) {
        const step = u - all[i - 1]
        assert.ok(Math.abs(step - 12) < 0.02 || Math.abs(step - 24) < 0.02, `arch step ${step}`)
      }
      const s = layout.s(u)
      const k = Math.round((s - first) / pace)
      assert.ok(Math.abs(s - (first + pace * k)) < 1.5, `arch at ${s.toFixed(1)}`)
      assert.ok(
        layout.spans.some(([a, b]) => u - 2 >= a - 1e-6 && u + 2 <= b + 1e-6),
        'panel crosses a gap',
      )
    })
    for (const [a, b] of layout.spans) {
      const here = layout.posts.filter((u) => u >= a - 1e-6 && u <= b + 1e-6)
      for (let i = 1; i < here.length; i++) {
        const step = here[i] - here[i - 1]
        const end = i === 1 || i === here.length - 1
        assert.ok(
          Math.abs(step - 2) < 0.01 || (end && step >= 0.3 && step <= 2.31),
          `post step ${step}`,
        )
      }
    }
  }
  const want = [
    [148.7, 177.0],
    [179.8, 518.8],
    [521.6, 548.0],
    [126.8, 158.9],
    [161.7, 459.6],
    [462.4, 532.0],
  ]
  const got = [...left.stretches, ...right.stretches]
  assert.equal(got.length, want.length)
  got.forEach(([a, b], i) =>
    assert.ok(Math.abs(a - want[i][0]) < 0.01 && Math.abs(b - want[i][1]) < 0.01, `stretch ${i}`),
  )
  for (const [layout, targets] of [
    [left, [523.9, 173.4]],
    [right, [509.4]],
  ] as const) {
    assert.equal(layout.stones.length, targets.length)
    for (const u of layout.stones) {
      assert.ok(
        targets.some((s) => Math.abs(layout.s(u) - s) < 1.1),
        `stone at ${layout.s(u)}`,
      )
    }
  }
})

test('furnishRoad with an own edge keeps every hull and drops only the visuals', () => {
  const draw = (own: boolean) => {
    const works = new Batch(),
      rails = new Batch(),
      { hulls, obstacles } = recorder()
    furnishRoad(works, rails, r, height, obstacles, own)
    const tri = (b: Batch) => {
      const set = new Set<string>()
      for (let i = 0; i < b.idx.length; i += 3) {
        const c = [0, 1, 2].map((k) => {
          const j = b.idx[i + k] * 3
          return [b.pos[j], b.pos[j + 1], b.pos[j + 2]].map((x) => Math.round(x * 1000)).join(',')
        })
        set.add(c.sort().join('|'))
      }
      return set
    }
    return { hulls, works: works.idx.length / 3, rails: rails.idx.length / 3, set: tri(rails) }
  }
  const [plain, own] = [draw(false), draw(true)]
  assert.deepEqual(own.hulls, plain.hulls)
  let coping = 0
  for (const sd of side) {
    const cuts = deckPieces(f, sd)
    for (const { a, b } of cuts) if (onDeck(r, f.segment((a + b) / 2))) coping++
  }
  assert.equal(own.works, plain.works - 2 * coping)
  assert.ok(own.rails < plain.rails)
  for (const key of own.set) assert.ok(plain.set.has(key), 'a triangle only in the new rails')
})

function real() {
  const obs = new Obstacles({ height, city: { buildings: [] } } as unknown as Data)
  furnishRoad(new Batch(), new Batch(), r, height, obs, true)
  sapnyangBridge(new Group(), { works: new Batch(), rails: new Batch(), obstacles: obs }, r, height)
  return obs
}

test('The lamps on the bridge still stand', () => {
  const obs = real()
  let n = 0
  for (const sd of side) {
    for (const s of r.marks.lamps?.[f.name(sd)] ?? []) {
      const kind = f.kind(s, sd)
      const [off, foot] = kind === 'rail' ? [0.22, 0.3] : kind === 'deck' ? [0.3, 0.2] : [0.75, 0.1]
      const [x, y, z] = f.at(s, sd * (f.half(s) + off), foot)
      const top = new Vector3(x, y + 9.21, z)
      assert.equal(obs.sweep(new Vector3(x, y + 1.22, z), top, 0.13), 1, `lamp ${sd} ${s}: pole`)
      const yaw = f.yaw(s)
      const arm = new Vector3(x - Math.sin(yaw) * 2.1 * -sd, y + 9, z + Math.cos(yaw) * 2.1 * -sd)
      assert.equal(obs.sweep(top, arm, 0.28), 1, `lamp ${sd} ${s}: arm`)
      n++
    }
  }
  assert.ok(n > 40)
})

test('Buses and cyclists pass under the girders', () => {
  const { hulls } = built
  const obs = new Obstacles({ height, city: { buildings: [] } } as unknown as Data)
  for (const h of hulls) obs.add(h.kind, h.a, h.b, h.width, h.bottom, h.top)
  const eyes: Record<string, number> = { 'cycle-west': 3.19 }
  // The other paths of mobility.json keep hundreds of metres from the bridge.
  for (const id of ['bank-n', 'rivera', 'cycle-west']) {
    let samples = 0
    const path = mobility.paths.find((p: { id: string }) => p.id === id)
    assert.ok(path, id)
    const eye = eyes[id] ?? 4.44
    const pts: Point[] = path.points
    for (let i = 1; i < pts.length; i++) {
      const [a, b] = [pts[i - 1], pts[i]]
      const len = Math.hypot(b[0] - a[0], b[2] - a[2])
      for (let d = 0; d < len; d += 1) {
        const u = d / len
        const p = [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]
        const at = locate(p[0], p[2])
        if (at.s < K || at.s > K2 || Math.abs(at.t) >= 16) continue
        samples++
        assert.equal(
          obs.sweep(new Vector3(p[0], p[1] + 1, p[2]), new Vector3(p[0], p[1] + eye, p[2]), 0.25),
          1,
          `${id} at ${at.s.toFixed(1)}`,
        )
      }
    }
    assert.ok(samples > 0, `${id} runs under the bridge`)
  }
})

test('The noise wall stands on the ground along the north side of the west approach', () => {
  const wall = built.hulls.filter((h) => h.kind === 'noise-wall')
  assert.equal(wall.length, 28)
  wall.forEach((h, i) => {
    if (i)
      assert.ok(
        Math.hypot(h.a[0] - wall[i - 1].b[0], h.a[2] - wall[i - 1].b[2]) < 0.05,
        'gap in the wall',
      )
    assert.ok(Math.abs(locate(h.a[0], h.a[2]).t + 19.5) < 0.01)
    assert.ok(h.a[1] + h.bottom <= height(h.a[0], h.a[2]) - 0.25 + 1e-6, 'post foot')
    assert.ok(Math.abs(h.top - 5.4) < 0.01)
  })
  assert.ok(built.glass instanceof Mesh)
  const material = (built.glass as Mesh).material as { transparent: boolean; depthWrite: boolean }
  assert.ok(material.transparent && !material.depthWrite && !(built.glass as Mesh).castShadow)
  // No way stands within a metre of the wall line.
  let closest = Infinity
  for (const w of roads.filter((w) => w.id !== sapnyangWay)) {
    for (let i = 1; i < w.points.length; i++) {
      const [a, b] = [w.points[i - 1], w.points[i]]
      const len = Math.hypot(b[0] - a[0], b[2] - a[2])
      for (let d = 0; d < len; d += 0.5) {
        const u = d / len
        const nx = -(b[2] - a[2]) / len,
          nz = (b[0] - a[0]) / len
        for (const e of [-1, 0, 1]) {
          const x = a[0] + (b[0] - a[0]) * u + (e * nx * w.width) / 2,
            z = a[2] + (b[2] - a[2]) * u + (e * nz * w.width) / 2
          const at = locate(x, z)
          if (at.s > 100 && at.s < 165) closest = Math.min(closest, Math.abs(at.t + 19.5))
        }
      }
    }
  }
  assert.ok(closest >= 1, `a way is ${closest.toFixed(2)} m from the wall`)
})

test('The triangle budget holds and every colour stays within 0 to 1', () => {
  const { triangles, colours, lows } = built
  console.log('colours', colours, lows)
  // Lower bounds near today's counts (works 19000, rails 71700) catch a part that stops drawing.
  assert.ok(
    triangles.works >= 18000 && triangles.rails >= 68000,
    `${triangles.works} ${triangles.rails}`,
  )
  assert.ok(triangles.works <= 45000, `works ${triangles.works}`)
  assert.ok(triangles.rails <= 82500, `rails ${triangles.rails}`)
  assert.ok(triangles.glass <= 100, `glass ${triangles.glass}`)
  assert.ok(colours.every((c) => c <= 1) && lows.every((c) => c >= 0))
})

test('The abutments follow the joints', () => {
  const [a1, a2] = abutmentLines(f)
  const j = r.marks.joints ?? []
  const line = (row: number[], t: number) => {
    const m = (row[2] - row[0]) / (row[3] - row[1])
    return row[0] - m * row[1] + m * t
  }
  assert.ok(Math.abs(a1.F(-15) - (line(j[0], -15) + 0.95)) < 0.02)
  assert.ok(Math.abs(a1.F(10) - (K + 0.95)) < 0.02)
  assert.ok(Math.abs(a2.F(14) - (line(j[2], 14) - 0.95)) < 0.02)
  assert.ok(Math.abs(a2.F(-10) - (K2 - 0.95)) < 0.02)
  // Both halves of a girder end 0.05 m from the wall.
  const units = reach(f)
  for (const t of [-14, 10]) assert.ok(Math.abs(units.west(t)[0] - a1.B(t) - 0.05) < 1e-6, `west ${t}`)
  for (const t of [14, -10]) assert.ok(Math.abs(a2.B(t) - units.east(t)[1] - 0.05) < 1e-6, `east ${t}`)
  const fronts = built.hulls.filter((h) => h.kind === 'abutment')
  assert.ok(fronts.length > 20)
  for (const h of fronts) {
    const mid = [(h.a[0] + h.b[0]) / 2, (h.a[2] + h.b[2]) / 2]
    assert.ok(h.a[1] + h.bottom < height(mid[0], mid[1]), 'hull ends above the ground')
  }
})
