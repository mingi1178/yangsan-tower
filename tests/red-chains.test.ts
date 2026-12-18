import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { redBand, redChains, type Red } from '../src/world/roadPaint'
import { surveyed } from '../src/world/surveyedRoad'
import type { City } from '../src/model'

const { roads }: City = JSON.parse(gunzipSync(readFileSync('public/scene/city.json.gz')).toString())
const lengths = (way: number) =>
  redChains(roads.find((r) => r.id === way)!.marks!.red as Red[])
    .filter((c) => c.length > 1)
    .map((c) => c.length)

test('the slanted pink lines of the c043 merge and its neighbours chain into whole lines', () => {
  assert.deepEqual(lengths(1177509853), [19, 19])
  assert.deepEqual(lengths(1177509839), [15, 14])
  assert.deepEqual(lengths(892218809), [30, 30])
})

test('19 chains of 556 pieces on the surveyed roads; 112 rows stay boxes', () => {
  let chains = 0,
    pieces = 0,
    single = 0
  for (const r of roads.filter(surveyed)) {
    for (const c of redChains((r.marks.red ?? []) as Red[])) {
      if (c.length > 1) {
        chains++
        pieces += c.length
      } else single++
    }
  }
  assert.deepEqual([chains, pieces, single], [19, 556, 112])
})

test('a wide box, a long piece, a gap and another tint do not chain', () => {
  const one = (...rows: Red[]) => redChains(rows).map((c) => c.length)
  assert.deepEqual(one([0, 3.8, 2, 4], [3.5, 7.3, 2, 4]), [1, 1])
  assert.deepEqual(one([0, 7, 2, 2.4], [6.7, 10.5, 2, 2.4]), [1, 1])
  assert.deepEqual(one([0, 3.8, 2, 2.4], [4.8, 8.6, 2, 2.4]), [1, 1])
  assert.deepEqual(one([0, 3.8, 2, 2.4], [3.5, 7.3, 2, 2.4, 'green']), [1, 1])
  assert.deepEqual(one([0, 3.8, 2, 2.4], [3.5, 7.3, 2.6, 3.0]), [2])
})

test('the band runs through the middle of every piece and ends within half a step', () => {
  const chain: Red[] = [
    [0, 3.8, 2, 2.4],
    [3.5, 7.3, 3, 3.4],
    [7.0, 10.8, 4, 4.4],
  ]
  const band = redBand(chain)
  for (const [a, b, t, u] of chain) {
    const s = (a + b) / 2
    assert.ok(Math.abs(band.lo(s) - t) < 1e-9 && Math.abs(band.hi(s) - u) < 1e-9)
  }
  assert.equal(band.from, 0)
  assert.equal(band.to, 10.8)
  assert.ok(Math.abs((band.lo(0) + band.hi(0)) / 2 - 2.2) <= 0.5 + 1e-9)
  assert.ok(Math.abs((band.lo(10.8) + band.hi(10.8)) / 2 - 4.2) <= 0.5 + 1e-9)
})

test('two slanted lines side by side chain along themselves, not across', () => {
  // gap 2.6 m, both lines move 1.5 m sideways in every 3.8 m piece, joins overlap by 0.3 m
  const line = (t0: number): Red[] =>
    [0, 1, 2, 3, 4].map((i) => [i * 3.5, i * 3.5 + 3.8, t0 - 1.5 * i, t0 - 1.5 * i + 0.4])
  for (const flip of [1, -1]) {
    const a = line(10),
      b = line(10 + 2.6 * flip)
    const found = redChains([...a, ...b]).map((c) => c.map((r) => (a.includes(r) ? 'a' : 'b')).join(''))
    assert.deepEqual(found.sort(), ['aaaaa', 'bbbbb'])
  }
})
