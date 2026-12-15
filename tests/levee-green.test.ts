import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Path } from '../src/sim/path'
import { WATER } from '../src/world/batch'
import { gridHeight, type City } from '../src/model'
import green from '../data/overrides/levee-green.json'

const open = (name: string) => Uint8Array.from(gunzipSync(readFileSync('public/scene/' + name)))
const height = gridHeight(new Int16Array(open('height.bin.gz').buffer))
const city: City = JSON.parse(new TextDecoder().decode(open('city.json.gz')))

test('Every surveyed belt keeps the land on the right and a plausible depth', () => {
  for (const { name, rows, height: range } of green.belts) {
    assert.ok(range[0] < range[1] && range[1] < 2.5, name)
    for (let i = 1; i < rows.length; i++) {
      const [a, b, c, d] = rows[i - 1],
        [u, v, p, q] = rows[i]
      const depth = Math.hypot(a - c, b - d),
        along = [(u + p - a - c) / 2, (v + q - b - d) / 2]
      const label = `${name} ${a}, ${b}`
      assert.ok(depth > 0.5 && depth < 45, `${label} depth ${depth.toFixed(1)}`)
      assert.ok(along[0] * (d - b) - along[1] * (c - a) > 0, label)
    }
  }
})

test('The reed island is dry in the terrain and the islets stand in the river', () => {
  const rim = green.island.outline,
    middle = [0, 1].map((k) => rim.reduce((sum, p) => sum + p[k], 0) / rim.length)
  for (const p of rim) {
    const [x, z] = p.map((v, k) => 0.35 * v + 0.65 * middle[k])
    assert.ok(height(x, z) > WATER + 0.3 && height(x, z) < WATER + 1.5, `${x}, ${z}`)
  }
  for (const { name, outline } of green.islets)
    assert.ok(
      outline.some(([x, z]) => height(x, z) < WATER),
      name,
    )
})

test('Shrub rows stay within the length of their paths and do not overlap', () => {
  const rows = new Map<string, number[][]>()
  for (const { way, side, spans, step } of green.shrubs) {
    const road = city.roads.find((r) => r.id === way)
    assert.ok(road && Math.abs(side) === 1 && step > 2, String(way))
    const length = new Path(road.points).length,
      key = `${way} ${side}`
    rows.set(key, [...(rows.get(key) ?? []), ...spans])
    for (const [from, to] of spans) assert.ok(from >= 0 && from < to && to <= length, `${key} ${from}`)
  }
  for (const [key, spans] of rows) {
    spans.sort((a, b) => a[0] - b[0])
    for (let i = 1; i < spans.length; i++)
      assert.ok(spans[i - 1][1] <= spans[i][0], `${key} ${spans[i]}`)
  }
})
