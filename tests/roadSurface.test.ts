import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Vector3, Ray } from 'three'
import { Batch } from '../src/world/batch'
import { gridHeight, type City } from '../src/model'
import { paintParkCrossing, parkCrossings } from '../src/world/roadMarkings'
import { strip } from '../src/world/roadSurface'

const grid = Uint8Array.from(gunzipSync(readFileSync('public/scene/height.bin.gz')))
const height = gridHeight(new Int16Array(grid.buffer))
const city: City = JSON.parse(gunzipSync(readFileSync('public/scene/city.json.gz')).toString())
const vertex = (batch: Batch, i: number) => new Vector3().fromArray(batch.pos, 3 * batch.idx[i])

test('All four Beomgu approaches meet the local road surface and keep a break in the median', () => {
  assert.equal(parkCrossings.size, 4)
  for (const [id, station] of parkCrossings) {
    const r = city.roads.find((r) => r.id === id)!
    assert.equal(r.width, 6.2)
    const road = new Batch(),
      paths = new Batch(),
      paint = new Batch()
    strip(road, r.points, r.width, 0, 0, 0, height)
    paintParkCrossing(r, height, paths, paint)
    assert.ok(paths.idx.length >= 60)
    let s = 0
    const origin = new Vector3()
    for (let i = 1; i < r.points.length; i++) {
      const a = new Vector3(...r.points[i - 1]),
        b = new Vector3(...r.points[i])
      const span = Math.hypot(b.x - a.x, b.z - a.z)
      if (s + span >= station) {
        origin.lerpVectors(a, b, (station - s) / span)
        break
      }
      s += span
    }
    let whiteArea = 0,
      stops = 0
    for (let i = 0; i < paint.idx.length; i += 3) {
      const a = vertex(paint, i),
        b = vertex(paint, i + 1),
        c = vertex(paint, i + 2)
      const mid = a.clone().add(b).add(c).divideScalar(3)
      const down = new Ray(mid.clone().add(new Vector3(0, 1, 0)), new Vector3(0, -1, 0))
      const target = new Vector3()
      let onSurface = false
      for (let j = 0; j < road.idx.length; j += 3) {
        if (
          !down.intersectTriangle(
            vertex(road, j),
            vertex(road, j + 1),
            vertex(road, j + 2),
            false,
            target,
          )
        )
          continue
        if (Math.abs(mid.y - target.y - 0.024) < 1e-6) onSurface = true
      }
      assert.ok(onSurface, `${r.name} ${i}`)
      if (paint.col[paint.idx[i] * 3 + 2] > 0.5) {
        const area = Math.abs(b.sub(a).cross(c.sub(a)).y) / 2
        if (mid.distanceTo(origin) < 3.4) whiteArea += area
        else {
          assert.ok(mid.distanceTo(origin) > 3.55 && mid.distanceTo(origin) < 5, r.name)
          stops += area
        }
      } else for (const p of [a, b, c]) assert.ok(p.distanceTo(origin) > 2.35, r.name)
    }
    assert.ok(Math.abs(stops - 2 * 0.29 * 2.52) < 0.035, r.name)
    assert.ok(Math.abs(whiteArea - 8 * 0.414 * 3.7) < 0.15, `${r.name} ${whiteArea}`)
  }
})
