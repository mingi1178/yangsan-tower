import { volumes } from '../src/world/frontage'
import test from 'node:test'
import assert from 'node:assert/strict'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { Batch } from '../src/world/batch'
import { memorialSpots } from '../src/world/memorial'
import { parkingFleet } from '../src/world/parked'
import { planFor, roofProfile, sheetRoof } from '../src/world/roofProfile'
import type { Building, City, Data, XZ } from '../src/model'

const city: City = JSON.parse(gunzipSync(readFileSync('public/scene/city.json.gz')).toString())
const area = (p: XZ[]) =>
  Math.abs(
    p.reduce((sum, [x, z], i) => {
      const [a, b] = p[(i + 1) % p.length]
      return sum + x * b - z * a
    }, 0),
  ) * 0.5

test('a rack cannot project across a courtyard, a notch or a sloping edge', () => {
  const plan = planFor(
    {
      rings: [
        [
          [0, 0],
          [40, 0],
          [34, 20],
          [0, 20],
          [0, 10],
          [8, 10],
          [8, 9],
          [0, 9],
        ],
        [
          [18, 13],
          [23, 13],
          [23, 14],
          [18, 14],
        ],
      ],
    } as Building,
    0,
  )
  assert.deepEqual(plan.inside(3, 20), [
    [8, 18],
    [23, 34],
  ])
  assert.deepEqual(plan.inside(0, 5), [[0, 38.5]])
  assert.deepEqual(plan.inside(0, 21), [])
})

test('folds preserve surveyed plan areas at every vertex, seam and courtyard', () => {
  const blocks = city.buildings.filter((b) => b.finish)
  assert.ok(blocks.length >= 39)
  for (const b of blocks) {
    const plan = planFor(b)
    const { levels } = roofProfile(b, plan)
    let measured = 0
    plan.rows(levels, (a, q, l0, l1, r0, r1) => {
      assert.ok(r0 >= l0 - 1e-5 && r1 >= l1 - 1e-5, b.id)
      measured += (q - a) * 0.5 * (r0 + r1 - l0 - l1)
    })
    const actual = area(b.rings[0]) - b.rings.slice(1).reduce((s, r) => s + area(r), 0)
    assert.ok(Math.abs(measured - actual) < 0.001, b.id)
    const sheets = new Batch()
    sheetRoof(b, plan, sheets, sheets, 0xffffff)
    assert.ok(sheets.pos.length > 0 && sheets.pos.every(Number.isFinite), b.id)
  }
})

test('parked cars and trucks keep complete vertex and instance buffers when LOD changes', () => {
  const s = new T.Scene()
  const mat = new T.MeshBasicMaterial()
  const update = parkingFleet(s, { city, height: () => 0 } as Data, mat, mat, () => new T.BoxGeometry())
  let total = 0
  for (const span of [2000, 0, 240, 800]) {
    update(new T.Vector3(602, 6, -144), span)
    let ct = 0
    s.traverse((o) => {
      if (!(o instanceof T.InstancedMesh) || !o.visible || o.name === 'parked-contact') return
      const g = o.geometry
      if (!o.name.endsWith('close'))
        assert.equal(g.attributes.part.count, g.attributes.position.count, o.name)
      for (const a of [g.attributes.spin, g.attributes.stop, o.instanceColor!, o.instanceMatrix])
        assert.ok(a.count >= o.count, o.name)
      ct += o.count
    })
    if (total === 0) total = ct
    assert.ok(ct === total && ct > 100)
  }
})

test('rooftop parking stays inside the memorial deck and clear of the two pedestrian crossings', () => {
  const hall = city.buildings.find((b) => b.finish?.style === 'memorial')!
  const plan = planFor(hall)
  const cells = memorialSpots(hall)
  assert.equal(cells.length, 36)
  assert.equal(cells.filter((s) => s.colour).length, 3)
  const [x, , z] = plan.at(0, 0, 0)
  const c = Math.cos(plan.angle),
    s = Math.sin(plan.angle)
  for (const p of cells) {
    const u = (p.x - x) * c + (p.z - z) * s,
      v = (p.z - z) * c - (p.x - x) * s
    assert.ok(plan.inside(v - 2.59, v + 2.59).some(([l, r]) => l < u - 1.28 && r > u + 1.28))
    assert.ok(Math.abs(u - 30.1) > 1.28 + 1.13)
    assert.ok(p.y > hall.base + 4 && p.y < hall.h - 4)
  }
})

test('terminal retail setbacks and fuel canopy retain their real open space', () => {
  const retail = city.buildings.find((b) => b.id === '493371085')!
  const [base, clinic, cap] = volumes(retail)
  const footprint = area(base.rings[0]),
    upstairs = area(clinic.rings[0])
  assert.ok(Math.abs(footprint * base.levels + upstairs * clinic.levels - 2661.67) < 12)
  assert.ok(upstairs < footprint * 0.51 && area(cap.rings[0]) < upstairs)
  assert.ok(cap.h === retail.h && base.h > clinic.base && clinic.h > cap.base)
  const pump = city.buildings.find((b) => b.id === '664588914')!
  const roof = volumes(pump)
  assert.equal(roof.length, 1)
  assert.ok(roof[0].base > pump.base + 6 && Math.abs(pump.h - roof[0].base - 0.88) < 0.001)
})
