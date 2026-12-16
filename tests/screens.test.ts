import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Batch } from '../src/world/batch'
import type { Obstacles } from '../src/world/collision'
import { gridHeight, type City } from '../src/model'
import { screens } from '../src/world/screens'
import { insideRoad } from '../src/world/surveyedRoad'

const grid = Uint8Array.from(gunzipSync(readFileSync('public/scene/height.bin.gz')))
const height = gridHeight(new Int16Array(grid.buffer))
const city: City = JSON.parse(gunzipSync(readFileSync('public/scene/city.json.gz')).toString())

test('The median screens, trench walls and striped kerbs are built inside their roads', () => {
  // screens() throws for a stretch off the end of a road, a trench with too few walled stations,
  // a striped kerb on a side that is not a kerb, and a median whose faces cross or lie 6 m apart
  const hulls: string[] = []
  const obs = { add: (kind: string) => hulls.push(kind) } as unknown as Obstacles
  screens(city, new Batch(), new Batch(), new Batch(), obs, height)
  assert(hulls.filter((k) => k === 'barrier').length > 10)
})

test('A stretch off the end of its road is refused with the way and the numbers', () => {
  insideRoad(275735653, 'screens: trench', 381, 530, 530.16)
  assert.throws(
    () => insideRoad(275735653, 'screens: trench', 381, 540, 530.16),
    /screens: trench on way 275735653: s 381 to 540 is not inside the road \(0 to 530\.2 m\)/,
  )
  assert.throws(() => insideRoad(7, 'x', -1, 5, 10), /way 7: s -1 to 5/)
  assert.throws(() => insideRoad(7, 'x', 5, 5, 10), /way 7: s 5 to 5/)
  assert.throws(() => insideRoad(7, 'x', 5, NaN, 10), /way 7/)
})
