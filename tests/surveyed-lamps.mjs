import { launch, open } from './browser.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
// A surveyed lamp that cannot be placed (its pole or arm would hit something) is dropped by
// streetKit. Every drop is recorded, and this test fails on any drop not listed below.
// Each entry was looked at: "way side s" is the way id, the side of the road and the station.
const allowed = new Set([
  // Both are blocked by a motorway deck. 275739727 right 172.2 (777.1, -350.8) stands beside the EAST viaduct
  // 275739734 (8.2 m from its axis, half width 7.79, deck y 7.47 over road y -1.12). 279969682 (강변로) right 245
  // (-191.5, 402.1) stands under the EAST deck 305952988 (deck y 5.28 over road y -1.04). A 9 m pole cannot rise
  // there, and the lamp that the reader saw is hidden by the deck above. Looked at in top views.
  '275739727 right 172.2',
  '279969682 right 245',
])
// Every surveyed lamp must be asked for, whichever road the scene skips.
const lanes = JSON.parse(
  readFileSync(new URL('../data/overrides/road-lanes.json', import.meta.url), 'utf8'),
)
const total = Object.values(lanes.ways).reduce(
  (sum, way) => sum + Object.values(way.lamps ?? {}).reduce((n, row) => n + row.length, 0),
  0,
)
const b = await launch()
try {
  const { page: p, errors } = await open(b, 1440, 900)
  const { count, dropped } = await p.evaluate(() => ({
    count: ys.world.furniture.surveyedLamps.count,
    dropped: ys.world.furniture.dropped,
  }))
  console.log('surveyed lamps', count, 'dropped', dropped.length)
  for (const d of dropped) console.log('dropped', d.way, d.side, d.s, d.reason)
  assert.equal(count, total, `${count} surveyed lamps were asked for, road-lanes.json has ${total}`)
  const stray = dropped.filter((d) => !allowed.has(`${d.way} ${d.side} ${d.s}`))
  assert.equal(
    stray.length,
    0,
    'surveyed lamps dropped: ' + stray.map((d) => `${d.way} ${d.side} ${d.s} (${d.reason})`).join(', '),
  )
  const stale = [...allowed].filter((k) => !dropped.some((d) => `${d.way} ${d.side} ${d.s}` === k))
  assert.deepEqual(stale, [], 'allowlist entries that are no longer dropped, remove them')
  assert.deepEqual(errors, [])
  console.log('surveyed lamps ok')
} finally {
  await b.close()
}
