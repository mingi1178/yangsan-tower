import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { Batch } from '../src/world/batch'
import { Obstacles } from '../src/world/collision'
import { gridHeight, type Data, type Point } from '../src/model'
import { exercise, type Exercise } from '../src/world/fitness'
import parks from '../data/overrides/public-parks.json'

const grid = Uint8Array.from(gunzipSync(readFileSync('public/scene/height.bin.gz')))
const height = gridHeight(new Int16Array(grid.buffer))

/** Builds one machine with the blocked areas of the running app. */
function build(unit: Exercise, look?: string) {
  const solid = new Batch(),
    detail = new Batch(),
    obstacles = new Obstacles({ height, city: { buildings: [] as unknown } } as Data)
  const rims: Point[] = []
  const add = (kind: string, p: Point, q: Point, w: number, lo: number, hi: number) => {
    obstacles.add(kind, p, q, w, lo, hi)
    // Points round the outline at shin height.
    const [dx, dz] = [q[0] - p[0], q[2] - p[2]],
      l = Math.hypot(dx, dz)
    for (let i = 0; i <= 12; i++)
      for (const s of [-1, 1]) {
        const t = i / 12,
          v = (s * w) / 2 / l
        rims.push([p[0] + dx * t - dz * v, p[1] + 0.1, p[2] + dz * t + dx * v])
        const u = (s + 1) / 2,
          n = ((t - 0.5) * w) / l
        rims.push([p[0] + dx * u - dz * n, p[1] + 0.1, p[2] + dz * u + dx * n])
      }
  }
  exercise({ solid, detail, height, obstacles: { add } }, unit, look)
  const blocks = ([x, y, z]: Point, r: number) => {
    const at = new Vector3(x, y, z)
    return obstacles.sweep(at, at, r) === 0 && obstacles.last === 'fitness'
  }
  return { pos: [...solid.pos, ...detail.pos], rims, blocks }
}

test('Every surveyed machine stands on local ground and is enclosed for walkers', () => {
  let units = 0
  for (const park of parks)
    for (const unit of park.equipment as Exercise[]) {
      const { pos, rims, blocks } = build(unit, park.look)
      const label = `${park.name} ${unit.kind} ${unit.x}, ${unit.z}`
      assert.ok(rims.length, label)
      for (let i = 0; i < pos.length; i += 3) {
        const [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]]
        const h = y - height(x, z)
        assert.ok(h > -0.5 && h < 2.85, `${label} height ${h.toFixed(2)}`)
        // A walker meets a blocked area before anything at body height.
        if (h < 0.1 || h > 1.6) continue
        const at = [x, height(x, z) + 0.1, z] as Point
        assert.ok(blocks(at, 0.3), `${label} uncovered at ${[x, h, z].map((v) => v.toFixed(2))}`)
      }
      units++
    }
  assert.equal(units, 98)
})

test('Neighbouring machines do not run into each other', () => {
  for (const park of parks) {
    const units = (park.equipment as Exercise[]).map((unit) => ({ unit, ...build(unit, park.look) }))
    for (const a of units)
      for (const b of units)
        if (a !== b)
          assert.ok(
            !a.rims.some((p) => b.blocks(p, 0.02)),
            `${park.name}: ${a.unit.kind} ${a.unit.x}, ${a.unit.z} meets ${b.unit.kind}`,
          )
  }
})

test('An unknown machine or colour family is an error', () => {
  const spot = { x: 0, z: 0, deg: 0 }
  assert.throws(() => build({ kind: 'treadmill', ...spot }), /treadmill/)
  assert.throws(() => build({ kind: 'walk+step+pull', ...spot }), /two sides/)
  assert.throws(() => build({ kind: 'walk', ...spot }, 'plaid'), /plaid/)
})
