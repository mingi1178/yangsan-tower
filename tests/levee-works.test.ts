import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import * as T from 'three'
import { Batch, WATER } from '../src/world/batch'
import { isWalk } from '../src/world/transport'
import { pavements } from '../src/world/leveePaving'
import { platform } from '../src/world/leveeGates'
import { shelter, toilet } from '../src/world/leveeShelters'
import { above, dense, gap, hidden, type Site, stair, uncovered } from '../src/world/leveeStairs'
import { gridHeight, type City, type Height } from '../src/model'
import works from '../data/overrides/levee-works.json'
import levees from '../data/overrides/levees.json'

const open = (name: string) => Uint8Array.from(gunzipSync(readFileSync('public/scene/' + name)))
const height = gridHeight(new Int16Array(open('height.bin.gz').buffer))
const { roads, creek }: City = JSON.parse(new TextDecoder().decode(open('city.json.gz')))

const site = (ground: Height): Site => ({
  height: ground,
  obstacles: { add() {} } as unknown as Site['obstacles'],
  solid: new Batch(),
  detail: new Batch(),
})
/** Places on a half-metre grid within an outline. */
function* inside(ring: number[][], margin = 0) {
  const [x, z] = [0, 1].map((k) => ring.map((p) => p[k]))
  for (let u = Math.min(...x); u < Math.max(...x); u += 0.5)
    for (let v = Math.min(...z); v < Math.max(...z); v += 0.5)
      if (gap(ring, u, v) < -margin) yield [u, v]
}

test('Works that stand on the levees follow the ground and the paths beside them', () => {
  const fall = 1.37
  const build = (down: number) => {
    const k = site((x, z) => height(x, z) - down),
      group = new T.Group()
    const streets = roads.map((r) => ({
      ...r,
      points: r.points.map(([x, y, z]): [number, number, number] => [x, y - down, z]),
    }))
    works.stairs.forEach((s, i) => stair(k, s, i))
    for (const s of works.shelters) shelter(k, s)
    for (const s of works.toilets) toilet(k, s)
    for (const s of works.platforms) platform(k, s, streets)
    pavements(group, k, streets)
    const floors = group.children.map((m) => (m as T.Mesh).geometry.getAttribute('position'))
    return [k.solid.pos, k.detail.pos, ...floors.map((p) => [...p.array])]
  }
  const [now, lower] = [build(0), build(fall)]
  assert.equal(now.length, 3)
  now.forEach((pos, part) => {
    assert.ok(pos.length > 3000 && pos.length === lower[part].length)
    for (let i = 0; i < pos.length; i += 3) {
      const [x, y, z] = [0, 1, 2].map((k) => pos[i + k] - lower[part][i + k])
      assert.ok(Math.abs(x) + Math.abs(z) < 1e-3 && Math.abs(y - fall) < 1e-3, `${pos.slice(i, i + 3)}`)
    }
  })
})

test('Treads lie above the lawn from the crest to the foot of the bank', () => {
  const ray = new T.Raycaster(),
    down = new T.Vector3(0, -1, 0)
  for (const [i, s] of works.stairs.entries()) {
    const k = site(height),
      foot = stair(k, s, i)
    const mesh = new T.Mesh(k.solid.geometry(), new T.MeshBasicMaterial({ side: T.DoubleSide }))
    const [u, v] = [foot[0] - s.top[0], foot[1] - s.top[1]],
      run = Math.hypot(u, v)
    const survey = Math.hypot(s.foot[0] - s.top[0], s.foot[1] - s.top[1])
    assert.ok(run > survey - 0.1 && run < survey + 14, `${s.name} ${run.toFixed(1)} m`)
    let last = Infinity
    for (let d = 0.2; d < run - 0.1; d += 0.3)
      for (const side of [-0.42, 0, 0.42]) {
        const x = s.top[0] + (u * d - v * side * s.w) / run,
          z = s.top[1] + (v * d + u * side * s.w) / run
        ray.set(new T.Vector3(x, 40, z), down)
        const y = ray.intersectObject(mesh)[0]?.point.y ?? -Infinity,
          lift = y - height(x, z)
        assert.ok(lift > 0.02 && lift < 1.2, `${s.name} at ${d.toFixed(1)} m: ${lift.toFixed(2)}`)
        if (side) continue
        assert.ok(y < last + 0.06, `${s.name} rises at ${d.toFixed(1)} m`)
        last = y
      }
  }
})

test('Pavings cover the lawn and every path that is cut away below them', () => {
  const floor = pavements(new T.Group(), site(height), roads)
  for (const { name, ring } of works.pads)
    for (const [x, z] of inside(ring, 0.1)) {
      const lift = floor(x, z) - height(x, z)
      assert.ok(lift > 0.1 && lift < 0.9, `${name} ${x}, ${z}: ${lift.toFixed(2)}`)
    }
  let cut = 0
  for (const r of roads.filter((r) => isWalk(r) && !r.raised)) {
    for (const part of uncovered(r.points).filter((part) => part !== r.points))
      for (const [x, , z] of part) assert.ok(!hidden(x, z), `${r.id} ${x}, ${z}`)
    r.points.forEach((b, i) => {
      const a = r.points[Math.max(0, i - 1)]
      for (const [x, z] of dense(
        [a, b].map((p) => [p[0], p[2]]),
        0.5,
      )) {
        if (!works.pads.some(({ ring }) => gap(ring, x, z) < -0.7) || !hidden(x, z)) continue
        const t = i ? Math.hypot(x - a[0], z - a[2]) / Math.hypot(b[0] - a[0], b[2] - a[2]) : 0
        assert.ok(floor(x, z) > a[1] + t * (b[1] - a[1]), `${r.id} ${x}, ${z}`)
        cut++
      }
    })
  }
  assert.ok(cut > 50)
})

test('The pools are deeper than the water, and the paved terraces are level', () => {
  for (const s of works.pools) {
    assert.ok(above(roads, s) > WATER + 1, s.name)
    for (const [x, z] of inside(s.ring, 0.6))
      assert.ok(height(x, z) < WATER - 0.3, `${s.name} ${x}, ${z}: ${height(x, z)}`)
  }
  // The landings at the stepping stones run out into the water.
  for (const { name, ring } of works.terraces.filter((t) => !('wet' in t))) {
    const levels = [...inside(ring, 0.6)].map(([x, z]) => height(x, z))
    assert.ok(levels.length && Math.max(...levels) - Math.min(...levels) < 0.3, name)
  }
})

test('The stepping stones cross the creek from one landing to the other', () => {
  const surface = (x: number, z: number) => {
    const away = creek.map((r) => Math.hypot((r[0] + r[2]) / 2 - x, (r[1] + r[3]) / 2 - z))
    return creek[away.indexOf(Math.min(...away))][4]
  }
  for (const { name, rows } of works.stones) {
    const depth = rows.map(([x, z]) => surface(x, z) - height(x, z))
    assert.ok(
      depth.slice(2, -2).every((d) => d > 0),
      `${name} ${depth.map((d) => d.toFixed(2))}`,
    )
    assert.ok(Math.min(...depth) > -0.3, name)
    for (let i = 1; i < rows.length; i++) {
      const step = Math.hypot(rows[i][0] - rows[i - 1][0], rows[i][1] - rows[i - 1][1])
      assert.ok(step > 0.7 && step < 1.6, `${name} ${step.toFixed(2)}`)
    }
  }
})

test('the water plane lies at the surveyed river level, as in the pipeline', () => {
  // pipeline/levees.py: WATER_Y = round(SURVEY["river"] - ORIGIN_Y, 2), with ORIGIN_Y 7.
  assert.equal(WATER, Math.round((levees.river - 7) * 100) / 100)
})
