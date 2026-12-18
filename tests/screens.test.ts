import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Batch } from '../src/world/batch'
import type { Obstacles } from '../src/world/collision'
import { gridHeight, type City, type Point } from '../src/model'
import { Path } from '../src/sim/path'
import { furnishRoad } from '../src/world/roadDeck'
import { screens } from '../src/world/screens'
import { insideRoad, surveyed } from '../src/world/surveyedRoad'
import { walledBanks } from '../src/world/trenches'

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

test('no at-grade retaining wall stands in front of the cream wall of a trench', () => {
  // furnishRoad draws a coping face, a block band and pale panels for a 'rail' side; the trenches beside c055 and c063
  // have their own tiled wall there, a few centimetres from it, so the rail wall must stop where that wall stands
  class Spy extends Batch {
    quads: { points: Point[]; bottom: number }[] = []
    override quad(
      a: Point,
      b: Point,
      c: Point,
      d: Point,
      color: number,
      bottom = 1,
      top = 1,
      ...rest: number[]
    ) {
      this.quads.push({ points: [a, b, c, d], bottom })
      super.quad(a, b, c, d, color, bottom, top, ...rest)
    }
  }
  const obs = { add: () => {} } as unknown as Obstacles
  const banks = walledBanks(city, height)
  assert.equal(banks.length, 2)
  for (const bank of banks) {
    assert.ok(
      bank.to - bank.from > 20,
      `way ${bank.way}: the wall of the cut is ${bank.to - bank.from} m long`,
    )
    const r = city.roads.find((q) => q.id === bank.way)!
    assert.ok(surveyed(r))
    const path = new Path(r.points)
    const both = [new Spy(), new Spy()]
    furnishRoad(both[0], both[1], r, height, obs, false, banks)
    // wall faces are the quads that shade towards their foot: coping 0.82, block band 0.8, panels 0.78
    const faces = both[0].quads.filter((q) => [0.82, 0.8, 0.78].includes(q.bottom))
    assert.ok(faces.length > 0, `way ${bank.way}: no retaining wall left at all`)
    for (const { points } of faces)
      for (const [x, , z] of points) {
        const s = path.project(x, z)
        assert.ok(
          s <= bank.from + 0.1 || s >= bank.to - 0.1,
          `way ${bank.way}: a wall face at s ${s.toFixed(1)} stands inside the trench wall (s ${bank.from.toFixed(1)} to ${bank.to.toFixed(1)})`,
        )
      }
    // and without the banks the same road does draw faces there
    const bare = [new Spy(), new Spy()]
    furnishRoad(bare[0], bare[1], r, height, obs, false)
    const inside = bare[0].quads.filter(
      (q) =>
        [0.82, 0.8, 0.78].includes(q.bottom) &&
        q.points.some(([x, , z]) => {
          const s = path.project(x, z)
          return s > bank.from + 1 && s < bank.to - 1
        }),
    )
    assert.ok(inside.length > 0, `way ${bank.way}: the test would pass without the fix`)
  }
})
