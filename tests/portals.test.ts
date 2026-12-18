import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import assert from 'node:assert/strict'
import { gridHeight, type City } from '../src/model'
import { Path } from '../src/sim/path'
import { dabangWest, portalFills, portalFrame, roofSurface, zebraBars } from '../src/world/portals'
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

test('the roof starts on the portal face and ends on the west edge of Yangsan-daero', () => {
  const [first, last] = [roof.rows[0], roof.rows[roof.nu]]
  for (const p of [first.s, first.n]) assert.ok(Math.abs(off(p)) < 0.15, `face offset ${off(p)}`)
  const y = roadFrame(way(305952962) as never, height)
  const edges = Array.from({ length: 901 }, (_, i) => y.at(i * 0.1, -y.half(i * 0.1)))
  for (const p of [last.s, last.n]) {
    const near = Math.min(...edges.map((e) => Math.hypot(e[0] - p[0], e[2] - p[2])))
    assert.ok(near < 0.3, `east end ${near} m from the Yangsan-daero edge`)
  }
})

test('every island and yield vertex lies inside the roof by 0.2 m, and so do both ends of every zebra bar', () => {
  const lines = [...dabangWest.islands, dabangWest.yield]
  assert.equal(dabangWest.islands.length, 6)
  for (const line of lines)
    for (const [x, z] of line) {
      assert.notEqual(roof.roofAt(x, z), undefined, `(${x}, ${z}) is off the roof`)
      for (const [dx, dz] of [
        [0.2, 0],
        [-0.2, 0],
        [0, 0.2],
        [0, -0.2],
      ])
        assert.notEqual(
          roof.roofAt(x + dx, z + dz),
          undefined,
          `(${x}, ${z}) is less than 0.2 m inside the roof`,
        )
    }
  const bars = zebraBars(city, height)
  assert.ok(bars.length > 3)
  for (const bar of bars)
    for (const [x, , z] of bar)
      assert.notEqual(roof.roofAt(x, z), undefined, `zebra end (${x}, ${z}) is off the roof`)
})

test('every fill touches the kerb of each road it is attached to, at the height of the drawn road edge', () => {
  portalFills(city, height).forEach(({ points }, n) => {
    dabangWest.fills[n].outline.forEach(([, , id, side], i) => {
      const r = way(id)
      const path = new Path(r.points)
      const [x, y, z] = points[i]
      const s = path.project(x, z)
      const p = path.at(s)
      const t = path.tangent(s)
      const across = (x - p[0]) * -t[2] + (z - p[2]) * t[0]
      const half = surveyed(r) ? roadFrame(r as never, height).half(s) : r.width / 2
      assert.ok(
        Math.abs(across - side * half) < 0.2,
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
})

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
