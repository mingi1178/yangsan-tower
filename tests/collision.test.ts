import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { Obstacles } from '../src/world/collision'
import type { City, Data } from '../src/model'

const empty = () =>
  new Obstacles({ height: () => -10, city: { buildings: [] as unknown } as City } as Data)
const hits = (obstacles: Obstacles, x: number, y: number, z: number, r = 0.01) => {
  const at = new Vector3(x, y, z)
  return obstacles.sweep(at, at, r) === 0 && obstacles.last === 'item'
}

test('A blocked area ends at the two points of its line', () => {
  const obstacles = empty()
  obstacles.add('item', [500, 1, 500], [504, 1, 500], 2, -0.5, 1)
  assert.ok(hits(obstacles, 502, 1, 500.98) && hits(obstacles, 500.02, 1, 500.98))
  // The width counts across the line only, it does not round off the ends.
  assert.ok(!hits(obstacles, 499.9, 1, 500) && !hits(obstacles, 504.1, 1, 500))
  assert.ok(!hits(obstacles, 502, 1, 501.1) && !hits(obstacles, 502, 2.1, 500))
})

test('A round solid is blocked on every side', () => {
  const obstacles = empty()
  obstacles.disc('item', [500, 0, 500], 2, 0, 1)
  for (let deg = 0; deg < 360; deg += 5) {
    const u = Math.cos((deg * Math.PI) / 180),
      v = Math.sin((deg * Math.PI) / 180)
    assert.ok(hits(obstacles, 500 + 1.9 * u, 0.5, 500 + 1.9 * v), `inside at ${deg}°`)
    assert.ok(!hits(obstacles, 500 + 2.14 * u, 0.5, 500 + 2.14 * v), `outside at ${deg}°`)
  }
})
