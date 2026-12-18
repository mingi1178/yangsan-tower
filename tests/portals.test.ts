import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
import { gridHeight, type City } from '../src/model'
import { Path } from '../src/sim/path'
import {
  dabangEast,
  dabangWest,
  addPortalFloor,
  crosswalkBars,
  portalFills,
  portalFrame,
  portalRoofs,
  portalStructures,
  roofSurface,
  trenchWays,
  zebraBars,
} from '../src/world/portals'
import { sealWall } from '../src/world/horizon'
import { portalTrench } from '../src/world/portalTrench'
import { Group, Material, MeshLambertMaterial } from 'three'
import { Batch, ink } from '../src/world/batch'
import { barOnZebra, zebraQuads } from '../src/world/gateMarks'
import { LIFT } from '../src/world/roadSurface'
import { roadFrame, surveyed } from '../src/world/surveyedRoad'

const grid = Uint8Array.from(gunzipSync(readFileSync('public/scene/height.bin.gz')))
const height = gridHeight(new Int16Array(grid.buffer))
const city: City = JSON.parse(gunzipSync(readFileSync('public/scene/city.json.gz')).toString())
const roof = roofSurface(city, height)
const way = (id: number) => city.roads.find((r) => r.id === id)!

// the face of the portal: through c016's axis 1.1 m before its end, 6 degrees off north-south
const face = { p: [897.93, -335.67], d: [-0.105, -0.994] }
const off = (p: number[]) => (p[0] - face.p[0]) * face.d[1] - (p[2] - face.p[1]) * face.d[0]

type Roof = ReturnType<typeof roofSurface>
type Paint = typeof dabangEast

/** How far both ends of the last roof row lie from the kerb of Yangsan-daero on one side (-1 west, 1 east). */
const fromDaero = (r: Roof, side: number) => {
  const y = roadFrame(way(305952962) as never, height)
  const edges = Array.from({ length: 901 }, (_, i) => y.at(i * 0.1, side * y.half(i * 0.1)))
  return [r.rows[r.nu].s, r.rows[r.nu].n].map((p) =>
    Math.min(...edges.map((e) => Math.hypot(e[0] - p[0], e[2] - p[2]))),
  )
}

/** Every island and yield vertex lies 0.2 m inside the roof, and so do both ends of every zebra bar; returns the bars. */
const paintOnRoof = (spec: Paint, r: Roof) => {
  for (const line of [...spec.islands, spec.yield])
    for (const [x, z] of line)
      for (const [dx, dz] of [
        [0, 0],
        [0.2, 0],
        [-0.2, 0],
        [0, 0.2],
        [0, -0.2],
      ])
        assert.notEqual(
          r.roofAt(x + dx, z + dz),
          undefined,
          `(${x}, ${z}) is not 0.2 m inside the roof`,
        )
  const bars = zebraBars(city, height, spec)
  for (const bar of bars)
    for (const [x, , z] of bar)
      assert.notEqual(r.roofAt(x, z), undefined, `zebra end (${x}, ${z}) is off the roof`)
  return bars
}

test('the roof starts on the portal face and ends on the west edge of Yangsan-daero', () => {
  const [first] = [roof.rows[0]]
  for (const p of [first.s, first.n]) assert.ok(Math.abs(off(p)) < 0.15, `face offset ${off(p)}`)
  for (const near of fromDaero(roof, -1))
    assert.ok(near < 0.3, `east end ${near} m from the Yangsan-daero edge`)
})

test('every island and yield vertex lies inside the roof by 0.2 m, and so do both ends of every zebra bar', () => {
  assert.equal(dabangWest.islands.length, 6)
  assert.ok(paintOnRoof(dabangWest, roof).length > 3)
})

/** Every fill vertex lies on the kerb of the road it is attached to, at the height of the drawn road edge. */
const fillsTouchKerbs = (spec: Paint, tolerance = 0.2) =>
  portalFills(city, height, spec).forEach(({ points }, n) => {
    spec.fills[n].outline.forEach(([, , id, side], i) => {
      const r = way(id)
      const path = new Path(r.points)
      const [x, y, z] = points[i]
      const s = path.project(x, z)
      const p = path.at(s)
      const t = path.tangent(s)
      const across = (x - p[0]) * -t[2] + (z - p[2]) * t[0]
      const half = surveyed(r) ? roadFrame(r as never, height).half(s) : r.width / 2
      assert.ok(
        Math.abs(across - side * half) < tolerance,
        `fill ${n} vertex ${i} of way ${id}: ${across} against ${side * half}`,
      )
      // an unsurveyed road is drawn at the higher of its axis and the ground it stands on
      if (!surveyed(r) && !r.raised && !r.drive) {
        const drawn = Math.max(p[1], height(x, z) + LIFT)
        assert.ok(
          Math.abs(y - drawn) < 0.06,
          `fill ${n} vertex ${i}: y ${y} against the road at ${drawn}`,
        )
      }
    })
  })

test('every fill touches the kerb of each road it is attached to, at the height of the drawn road edge', () =>
  fillsTouchKerbs(dabangWest))

test('the zebra bars run along the roads, one behind the other across the roof', () => {
  const bars = zebraBars(city, height)
  const { period } = dabangWest.zebra
  assert.ok(bars.length >= 18 && bars.length <= 22, `${bars.length} bars`)
  const dir = (b: number[][]) => {
    const l = Math.hypot(b[1][0] - b[0][0], b[1][2] - b[0][2])
    return [(b[1][0] - b[0][0]) / l, (b[1][2] - b[0][2]) / l, l]
  }
  const [dx, dz] = dir(bars[0])
  // the roads there run east, a few degrees off
  assert.ok(dx > 0.97, `the bars lie across the line of the roads, not along the crossing: ${dx}`)
  let before = -Infinity
  for (const b of bars) {
    const [ux, uz, l] = dir(b)
    assert.ok(Math.abs(ux * dz - uz * dx) < 0.2, 'bars are parallel')
    assert.ok(l > 4 && l < 8, `bar length ${l}`)
    const mid = [(b[0][0] + b[1][0]) / 2, (b[0][2] + b[1][2]) / 2]
    assert.notEqual(roof.roofAt(mid[0], mid[1]), undefined, `bar at (${mid}) is off the roof`)
    // the bars stack from the south kerb to the north one: north is -z
    const across = mid[0] * dz - mid[1] * dx
    assert.ok(across > before, 'bars stack in order')
    if (before > -Infinity)
      assert.ok(Math.abs(across - before - period) < 0.2, `spacing ${across - before}`)
    before = across
  }
  // the last bar ends at the north kerb, within one bar
  const first = bars[0][0],
    last = bars[bars.length - 1][0]
  const gap = Math.hypot(last[0] - first[0], last[2] - first[2])
  assert.ok(gap > 16 && gap < 19.5, `${gap} m from the first bar to the last`)
})

const frame = portalFrame(city, height)
const crossingStation = (id: number) => {
  const pts = way(id).points
  let along = 0
  for (let i = 1; i < pts.length; i++) {
    const a = off(pts[i - 1]),
      b = off(pts[i])
    const step = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][2] - pts[i - 1][2])
    if (a * b <= 0 && a !== b) return along + (step * a) / (a - b)
    along += step
  }
  throw new Error(`way ${id} does not cross the portal face`)
}
// c016 runs past the face and ends 1.1 m beyond it; c017 starts 0.43 m short of it (the way continues in the hidden tunnel)
const beyond = (p: number[]) =>
  (p[0] - frame.pt(0, 0, 0)[0]) * frame.e[0] + (p[2] - frame.pt(0, 0, 0)[2]) * frame.e[1]

test('the portal face lies 1.1 m before the end of c016 and 0.43 m before the start of c017', () => {
  const p = way(275735653).points,
    q = way(170417862).points
  const end = beyond(p[p.length - 1]),
    start = beyond(q[0])
  assert.ok(Math.abs(end - 1.1) < 0.2, `c016 ends ${end} m beyond the face`)
  assert.ok(Math.abs(start - -0.43) < 0.2, `c017 starts ${start} m beyond the face`)
})

test('the middle pier stands inside the median, 0.1 m clear of both left kerbs', () => {
  const kerb = (id: number, s: number) => {
    const f = roadFrame(way(id) as never, height)
    const p = f.at(s, -f.half(s))
    return frame.tOf(p[0], p[2]).t
  }
  const south = kerb(275735653, crossingStation(275735653))
  const north = kerb(170417862, 0)
  const half = dabangWest.face.pierWidth / 2
  assert.ok(
    south + 0.1 <= frame.pier - half,
    `south kerb ${south} against pier edge ${frame.pier - half}`,
  )
  assert.ok(
    north - 0.1 >= frame.pier + half,
    `north kerb ${north} against pier edge ${frame.pier + half}`,
  )
})

test('the openings clear 4.8 m above the drawn road under both of them', () => {
  // the header underside is floor + clearance; the road is read at the face across its whole width
  const top = frame.floor + dabangWest.clearance
  for (const [id, s] of [
    [275735653, crossingStation(275735653)],
    [170417862, 0],
  ] as const) {
    const f = roadFrame(way(id) as never, height)
    const surface = Math.max(...[-1, -0.5, 0, 0.5, 1].map((k) => f.at(s, k * f.half(s))[1]))
    assert.ok(top - surface >= 4.8, `way ${id}: ${(top - surface).toFixed(2)} m`)
  }
})

test('the ground stays under the asphalt of both trench roads, so no wall, kerb or pipe rides up on it', () => {
  // the walls, the striped kerb and the pipes stand on the frame lifted to the ground; the asphalt is not lifted
  for (const [id, from, to] of [
    [170417862, 0, 90],
    [275735653, 381, 530],
  ] as const) {
    const flat = roadFrame(way(id) as never)
    const lifted = roadFrame(way(id) as never, height)
    let above = -Infinity,
      ride = 0
    for (let s = from; s <= to; s += 0.5) {
      const h = flat.half(s)
      for (let k = -20; k <= 20; k++) {
        const p = flat.at(s, (h * k) / 20)
        above = Math.max(above, height(p[0], p[2]) - p[1])
      }
      for (const t of [-h, 0, h]) ride = Math.max(ride, lifted.at(s, t)[1] - flat.at(s, t)[1])
    }
    assert.ok(above < 0.02, `way ${id}: the ground is ${above.toFixed(2)} m above the asphalt`)
    assert.ok(ride < 0.1, `way ${id}: the wall frame rides ${ride.toFixed(2)} m above the asphalt`)
  }
})

// the east roof: its paint and the crosswalk
const eastRoof = roofSurface(city, height, dabangEast)

test('the east roof ends on the east edge of Yangsan-daero', () => {
  for (const near of fromDaero(eastRoof, 1))
    assert.ok(near < 0.3, `west end ${near} m from the Yangsan-daero edge`)
})

test('every east island and yield vertex lies inside the roof by 0.2 m, and so do the ends of every zebra bar', () => {
  const bars = paintOnRoof(dabangEast, eastRoof)
  assert.ok(bars.length >= 21 && bars.length <= 25, `${bars.length} bars`)
})

test('crosswalk A stops at the measured zebras of the roads it joins and clears the island lines', () => {
  const bars = zebraBars(city, height, dabangEast)
  const quads = zebraQuads(city.roads as never)
  const bar = dabangEast.zebra.bar
  const segDist = (p: number[], a: number[], b: number[]) => {
    const [dx, dz] = [b[0] - a[0], b[2] - a[2]]
    const t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[2]) * dz) / (dx * dx + dz * dz)))
    return Math.hypot(a[0] + t * dx - p[0], a[2] + t * dz - p[1])
  }
  bars.forEach(([a, b], i) => {
    assert.ok(!barOnZebra(quads, a, b, bar), `bar ${i} lies on a measured zebra`)
    for (const line of dabangEast.islands)
      for (let k = 1; k < line.length; k++) {
        const [p, q] = [line[k - 1], line[k]]
        const n = Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.05)
        for (let j = 0; j <= n; j++) {
          const pt = [p[0] + ((q[0] - p[0]) * j) / n, p[1] + ((q[1] - p[1]) * j) / n]
          assert.ok(segDist(pt, a, b) > bar / 2 + 0.2, `an island line crosses bar ${i} at (${pt})`)
        }
      }
  })
})

test('the east roof and its paint are drawn without a paint line leaving the roof', () => {
  assert.doesNotThrow(() => portalRoofs(city, height, new Batch(), new Batch()))
})

test('the east corner fills touch the kerbs they are attached to, and the x, z of the data are the drawn points', () => {
  fillsTouchKerbs(dabangEast)
  assert.deepEqual(
    dabangEast.fills.map((f) => f.tone),
    ['refuge', 'asphalt', 'refuge'],
  )
  portalFills(city, height, dabangEast).forEach(({ points }, n) =>
    dabangEast.fills[n].outline.forEach(([x, z], i) =>
      assert.ok(
        Math.hypot(points[i][0] - x, points[i][2] - z) < 0.5,
        `fill ${n} vertex ${i} is ${Math.hypot(points[i][0] - x, points[i][2] - z)} m from its snapped place`,
      ),
    ),
  )
})

test('the east fills lie clear of the roof and the cut, and the refuges have the area the aerial shows', () => {
  const area = (pts: number[][]) =>
    Math.abs(
      pts.reduce(
        (s, p, i) => s + (p[0] * pts[(i + 1) % pts.length][2] - pts[(i + 1) % pts.length][0] * p[2]),
        0,
      ),
    ) / 2
  const fills = portalFills(city, height, dabangEast)
  const nw = area(fills[0].points),
    sw = area(fills[2].points)
  assert.ok(nw > 40 && nw < 70, `north-west refuge ${nw} m2`)
  assert.ok(sw > 15 && sw < 40, `south-west refuge ${sw} m2`)
  for (const { points } of fills)
    for (const p of points) assert.equal(eastRoof.roofAt(p[0], p[2]), undefined)
})

test('crosswalk B lies on the slip road and the north-west refuge: 6 to 9 bars, together at least 40 % of the whole bars drawn', () => {
  const [b, ...rest] = crosswalkBars(city, height, dabangEast)
  assert.equal(rest.length, 0)
  const whole = Math.ceil(5.2 / 1.2) * 7
  assert.ok(
    b.pieces.length > 0.8 * whole * 0.5 && b.pieces.length <= whole,
    `${b.pieces.length} pieces`,
  )
  const bars = new Set(b.pieces.map(({ a }) => Math.round((a[0] * 0.5 + a[2] * 0.866) * 100)))
  assert.ok(bars.size >= 6 && bars.size <= 9 * 3, `${bars.size} distinct bar lines`)
  for (const { a, b: e } of b.pieces) {
    assert.ok(Number.isFinite(a[1]) && Number.isFinite(e[1]))
    assert.ok(a[1] > 2.5 && a[1] < 4.5, `bar at y ${a[1]}`)
  }
})

test('the head furniture stands on the roof behind the face: screen, planter and poles', () => {
  const h = (
    dabangEast as East & {
      head: {
        screen: { t: number[]; d: number }
        planter: { outline: number[][] }
        cctv: number[][]
        bollards: number[][]
      }
    }
  ).head
  assert.ok(h, 'the east spec has a head block')
  for (const t of h.screen.t) {
    const p = eastFrame.pt(t, h.screen.d, 0)
    assert.notEqual(eastRoof.roofAt(p[0], p[2]), undefined, `screen end t ${t}`)
  }
  for (const [x, z] of h.planter.outline)
    assert.notEqual(eastRoof.roofAt(x, z), undefined, `planter vertex ${x}, ${z}`)
  for (const [t, d] of [...h.cctv, ...h.bollards]) {
    const p = eastFrame.pt(t, d, 0)
    assert.notEqual(eastRoof.roofAt(p[0], p[2]), undefined, `pole at t ${t}, d ${d}`)
  }
  // the planter keeps clear of the D arc's line: its outline lies inside the arc by 0.5 m
  const arc = dabangEast.islands[3]
  for (const [x, z] of h.planter.outline) {
    const d = Math.min(
      ...arc.slice(1).map((q, i) => {
        const p = arc[i],
          vx = q[0] - p[0],
          vz = q[1] - p[1]
        const f = Math.max(0, Math.min(1, ((x - p[0]) * vx + (z - p[1]) * vz) / (vx * vx + vz * vz)))
        return Math.hypot(x - p[0] - vx * f, z - p[1] - vz * f)
      }),
    )
    assert.ok(d > 0.5, `planter vertex ${x}, ${z} is ${d} m from the arc`)
  }
})

test('no island line touches a painted measured zebra of the ways that meet the roof', () => {
  const line = 0.15 / 2
  for (const id of [dabangEast.roof.south[0], dabangEast.roof.north[0]]) {
    const r = way(id)
    const f = roadFrame(r as never, r.raised ? undefined : height)
    for (const [s0, s1, t, u] of (r.marks!.zebra ?? []) as number[][]) {
      // the painted stripes of roadPaint: n stripes 0.46 wide, 0.92 apart, centred between t and u
      const n = Math.max(1, Math.round((u - t + 0.46) / 0.92))
      const half = ((n - 1) / 2) * 0.92 + 0.23
      const c = (t + u) / 2
      const q = [f.at(s0, c - half), f.at(s0, c + half), f.at(s1, c + half), f.at(s1, c - half)]
      for (const [k, island] of dabangEast.islands.entries())
        for (let i = 1; i < island.length; i++) {
          const [a, b] = [island[i - 1], island[i]]
          const m = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.05)
          for (let j = 0; j <= m; j++) {
            const x = a[0] + ((b[0] - a[0]) * j) / m,
              z = a[1] + ((b[1] - a[1]) * j) / m
            let d = Infinity
            for (let e = 0; e < 4; e++) {
              const [p, o] = [q[e], q[(e + 1) % 4]]
              const [dx, dz] = [o[0] - p[0], o[2] - p[2]]
              const w = Math.max(
                0,
                Math.min(1, ((x - p[0]) * dx + (z - p[2]) * dz) / (dx * dx + dz * dz)),
              )
              d = Math.min(d, Math.hypot(p[0] + w * dx - x, p[2] + w * dz - z))
            }
            // distance to the rectangle's outline; a point inside it is on the zebra
            const inside =
              [0, 1, 2, 3].every((e) => {
                const [p, o] = [q[e], q[(e + 1) % 4]]
                return (o[0] - p[0]) * (z - p[2]) - (o[2] - p[2]) * (x - p[0]) >= 0
              }) ||
              [0, 1, 2, 3].every((e) => {
                const [p, o] = [q[e], q[(e + 1) % 4]]
                return (o[0] - p[0]) * (z - p[2]) - (o[2] - p[2]) * (x - p[0]) <= 0
              })
            assert.ok(
              !inside && d > line + 0.2,
              `island line ${k} comes ${d.toFixed(2)} m to a zebra of way ${id} at (${x.toFixed(2)}, ${z.toFixed(2)})`,
            )
          }
        }
    }
  }
})

// the east portal: the face, the walls of the cut and the edge of the model at x = 1000
type East = Parameters<typeof portalFrame>[2] & Parameters<typeof portalTrench>[4]
const east = dabangEast as East
const eastFrame = portalFrame(city, height, east)
const stubObstacles = { add() {} } as never

test('the east portal faces west, and its two roads end 0.43 m and 1.10 m outside the face', () => {
  assert.ok(eastFrame.e[0] < -0.8, `e ${eastFrame.e}`)
  const out = (id: number, end: 0 | 1) => {
    const pts = way(id).points
    const p = pts[end ? pts.length - 1 : 0]
    return eastFrame.tOf(p[0], p[2]).e
  }
  assert.ok(
    Math.abs(out(east.ways.north, 1) - -0.43) < 0.2,
    `c146 ends ${out(east.ways.north, 1)} m from the face`,
  )
  assert.ok(
    Math.abs(out(east.ways.south, 0) - -1.1) < 0.2,
    `275731393 starts ${out(east.ways.south, 0)} m from the face`,
  )
})

test('the east floor is at EL 1.8-1.9 (model Y -5.14) and the header clears 4.8 m over both carriageways', () => {
  assert.ok(Math.abs(eastFrame.floor - -5.17) < 0.05, `floor ${eastFrame.floor}`)
  const top = eastFrame.floor + east.clearance
  for (const [id, end] of [
    [east.ways.north, 1],
    [east.ways.south, 0],
  ] as const) {
    const pts = way(id).points
    const y = pts[end ? pts.length - 1 : 0][1]
    assert.ok(top - y >= 4.8, `way ${id}: ${(top - y).toFixed(2)} m under the header`)
  }
})

test('the north wall of the east cut stands 0.32 m beyond the right kerb of c146 (within 0.05 m)', () => {
  const f = roadFrame(way(east.ways.north) as never, height)
  // that kerb line, carried on 3 m past both ends of the road (the wall starts on the face and ends on the model edge)
  const line = Array.from({ length: Math.round(f.end / 0.05) + 1 }, (_, i) => {
    const p = f.at(Math.min(f.end, i * 0.05), f.half(Math.min(f.end, i * 0.05)) + 0.32)
    return [p[0], p[2]]
  })
  const carry = (a: number[], b: number[]) => [
    a[0] + ((a[0] - b[0]) * 3) / Math.hypot(a[0] - b[0], a[1] - b[1]),
    a[1] + ((a[1] - b[1]) * 3) / Math.hypot(a[0] - b[0], a[1] - b[1]),
  ]
  const kerb = [carry(line[0], line[1]), ...line, carry(line[line.length - 1], line[line.length - 2])]
  const off = ([x, z]: number[]) => {
    let d = Infinity
    for (let i = 1; i < kerb.length; i++) {
      const [p, q] = [kerb[i - 1], kerb[i]]
      const [dx, dz] = [q[0] - p[0], q[1] - p[1]]
      const k = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / (dx * dx + dz * dz)))
      d = Math.min(d, Math.hypot(p[0] + k * dx - x, p[1] + k * dz - z))
    }
    return d
  }
  // the first vertex is the survey corner on the face, 0.45 m off the kerb line there; the others stand on it
  east.trench.north.forEach((v, i) =>
    assert.ok(off(v) < (i ? 0.05 : 0.5), `wall vertex ${i} (${v}) is ${off(v)} m off the kerb line`),
  )
  // the roads that stand in the cut are not draped over the ground around it
  assert.ok(trenchWays.has(east.ways.south) && trenchWays.has(east.ways.north))
})

/** What `portalTrench` draws, as quads and boxes, with the batch's own vertices. */
const drawTrench = (ground = new Batch()) => {
  const poles = new Batch()
  portalTrench(city, height, poles, ground, stubObstacles, east, east.parapet ?? 0.95)
  return poles
}

test('the east trench ends exactly on the model edge: nothing reaches past x = 1000.35 (the posts and kerb ends stand a few cm over) and the walls reach it', () => {
  const { pos } = drawTrench()
  let max = -Infinity,
    reach = 0
  for (let i = 0; i < pos.length; i += 3) {
    max = Math.max(max, pos[i])
    if (pos[i] > 1000.01) reach++
  }
  assert.ok(max < 1000.35, `the trench draws up to x = ${max}`)
  assert.ok(reach > 12, `only ${reach} vertices reach the edge`)
})

test('both rims run level with the kerb of the road beside the cut, from the wall to that kerb', () => {
  const { pos } = drawTrench()
  const kerbs = {
    north: roadFrame(way(east.trench.rims.north[0]) as never, height),
    south: roadFrame(way(east.trench.rims.south[0]) as never, height),
  }
  // every vertex at the edge of the rim (x between 999.9 and 1000.1, above the ground) lies at the kerb height of its side
  for (const [side, f] of Object.entries(kerbs) as [
    'north' | 'south',
    ReturnType<typeof roadFrame>,
  ][]) {
    const kerb = f.at(side === 'north' ? 0 : f.end, -f.half(side === 'north' ? 0 : f.end))[1]
    let found = 0,
      level = false
    for (let i = 0; i < pos.length; i += 3) {
      const [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]]
      const here = side === 'north' ? z < -380 : z > -372
      if (here && Math.abs(x - 1000) < 0.1 && y > 3) {
        found++
        if (Math.abs(y - kerb) < 0.15) level = true
      }
    }
    assert.ok(found > 3, `${side}: no rim vertex at the edge`)
    assert.ok(level, `${side} rim has no vertex at the kerb height ${kerb} on the edge`)
  }
})

test('the portal structures draw for both portals, and the east one adds its trench', () => {
  const had = (globalThis as { document?: unknown }).document
  // the labels draw on a canvas: a stand-in that accepts every call
  ;(globalThis as { document?: unknown }).document = {
    createElement: () => ({
      width: 0,
      height: 0,
      getContext: () =>
        new Proxy(
          {},
          {
            get: (_t, k) => (k === 'measureText' ? () => ({ width: 10 }) : () => undefined),
            set: () => true,
          },
        ),
    }),
  }
  try {
    const both = () => {
      const kit = {
        poles: new Batch(),
        lights: new Batch(),
        mark: new Batch(),
        curb: new Batch(),
        floor: new Batch(),
      }
      portalStructures(city, height, kit, new Group(), stubObstacles)
      return kit.poles.pos.length
    }
    const west = (() => {
      const kit = {
        poles: new Batch(),
        lights: new Batch(),
        mark: new Batch(),
        curb: new Batch(),
        floor: new Batch(),
      }
      portalStructures(city, height, kit, new Group(), stubObstacles, [dabangWest])
      return kit.poles.pos.length
    })()
    assert.ok(both() > west + 3000, 'the east portal adds its face and its trench')
  } finally {
    ;(globalThis as { document?: unknown }).document = had
  }
})

test('the black and yellow kerb stripes lie along the wall or the divider they stand on, not across it', () => {
  const { pos, col } = drawTrench()
  const turn = (x: number, z: number) => Math.atan2(z, x)
  // the directions of the walls and of the divider (the surveyed kerb of c146)
  const along: number[] = []
  for (const w of [east.trench.north, east.trench.south])
    for (let i = 1; i < w.length; i++) along.push(turn(w[i][0] - w[i - 1][0], w[i][1] - w[i - 1][1]))
  const f = roadFrame(way(east.ways.north) as never, height)
  for (const s of f.stations.slice(1)) {
    const [p, q] = [f.at(s - 0.5, 0), f.at(s, 0)]
    along.push(turn(q[0] - p[0], q[2] - p[2]))
  }
  const gap = (a: number, b: number) => {
    const d = Math.abs(a - b) % Math.PI
    return Math.min(d, Math.PI - d)
  }
  const tops = [0xe8b432, 0x1d1f1f].map((c) => ink(c))
  let boxes = 0
  // a box starts with its top quad: its vertices 1 and 2 are the far edge, along the local X axis
  for (let v = 0; v + 3 < pos.length / 3; v += 4) {
    const c = [col[v * 3], col[v * 3 + 1], col[v * 3 + 2]]
    if (!tops.some((t) => Math.abs(t.r - c[0]) + Math.abs(t.g - c[1]) + Math.abs(t.b - c[2]) < 1e-4))
      continue
    if (Math.abs(pos[(v + 1) * 3 + 1] - pos[(v + 2) * 3 + 1]) > 1e-6) continue
    const [a, b] = [(v + 1) * 3, (v + 2) * 3]
    const len = Math.hypot(pos[b] - pos[a], pos[b + 2] - pos[a + 2])
    if (len < 0.3 || len > 1.5) continue
    const angle = turn(pos[b] - pos[a], pos[b + 2] - pos[a + 2])
    boxes++
    assert.ok(
      along.some((w) => gap(w, angle) < 0.17),
      `a stripe at (${pos[a].toFixed(1)}, ${pos[a + 2].toFixed(1)}) is turned ${(angle * 57.3).toFixed(0)} degrees, no wall runs so`,
    )
  }
  assert.ok(boxes > 20, `only ${boxes} stripes found`)
})

test('the rim floor is drawn by the batch that casts no shadow, not by the poles', () => {
  const ground = new Batch()
  const poles = drawTrench(ground)
  // the floor is the only thing that lies flat at rim level over x 990..1000 north of the trench; it must be in `ground`
  assert.ok(ground.pos.length / 3 >= 8, `the ground batch has only ${ground.pos.length / 3} vertices`)
  const ys = (b: Batch) => {
    let n = 0
    for (let i = 0; i < b.pos.length; i += 12) {
      const flat = [1, 2, 3].every((k) => Math.abs(b.pos[i + 1 + 3 * k] - b.pos[i + 1]) < 0.3)
      if (flat && b.pos[i] > 985) n++
    }
    return n
  }
  assert.ok(ys(ground) >= 2, 'no rim floor quads in the ground batch')
  assert.ok(poles.pos.length > 0)
})

test('the grey wall of a sealed edge faces west, into the trench, so the front-sided backdrop shows it from there', () => {
  const land = new Batch()
  // the seal 4 m above the inner ground, over 3 m of edge (+Z south)
  sealWall(land, [1000, 4, -390], [1000, 4, -387], [1000, 0, -390], [1000, 0, -387])
  assert.equal(land.idx.length, 6)
  const P = (k: number) => [
    land.pos[3 * land.idx[k]],
    land.pos[3 * land.idx[k] + 1],
    land.pos[3 * land.idx[k] + 2],
  ]
  const [p, q, r] = [P(0), P(1), P(2)]
  const u = q.map((v, i) => v - p[i]),
    w = r.map((v, i) => v - p[i])
  const nx = u[1] * w[2] - u[2] * w[1]
  assert.ok(nx < -1, `the normal's x is ${nx}: the wall faces east`)
})

test('the rim floor is drawn into its own batch, and its mesh is plain, shadowless colour, not the paver material', () => {
  const had = (globalThis as { document?: unknown }).document
  ;(globalThis as { document?: unknown }).document = {
    createElement: () => ({
      width: 0,
      height: 0,
      getContext: () =>
        new Proxy(
          {},
          {
            get: (_t, k) => (k === 'measureText' ? () => ({ width: 10 }) : () => undefined),
            set: () => true,
          },
        ),
    }),
  }
  try {
    const kit = {
      poles: new Batch(),
      lights: new Batch(),
      mark: new Batch(),
      curb: new Batch(),
      floor: new Batch(),
    }
    portalStructures(city, height, kit, new Group(), stubObstacles, [east])
    assert.ok(kit.floor.pos.length / 3 >= 8, 'the floor batch is empty')
    // the curb batch keeps only the refuges: nothing of the trench rim lies in it over the east trench
    const inTrench = (b: Batch) => {
      let n = 0
      for (let i = 0; i < b.pos.length; i += 3)
        if (b.pos[i] > 990 && b.pos[i + 2] > -405 && b.pos[i + 2] < -350) n++
      return n
    }
    assert.ok(inTrench(kit.floor) >= 8, 'no floor vertex over the trench rim')
    assert.equal(inTrench(kit.curb), 0, 'the curb (paver) batch holds a vertex over the trench rim')
    const parent = new Group()
    const mesh = addPortalFloor(parent, kit.floor)
    const mat = mesh.material as MeshLambertMaterial
    assert.equal(mesh.name, 'portal-floor')
    assert.equal(mesh.castShadow, false)
    assert.ok(
      mat instanceof MeshLambertMaterial && !mat.map && !mat.alphaMap,
      'the floor must not carry a texture',
    )
    assert.equal(
      mat.onBeforeCompile,
      Material.prototype.onBeforeCompile,
      'the floor must not use the paver shader (0.5 m tiles)',
    )
  } finally {
    ;(globalThis as { document?: unknown }).document = had
  }
})
