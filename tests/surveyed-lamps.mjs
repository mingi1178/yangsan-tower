import { launch, open } from './browser.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
// A surveyed lamp that cannot be placed (its pole or arm would hit something) is dropped by
// streetKit. Every drop is recorded, and this test fails on any drop not listed below.
// Each entry was looked at: "way side s" is the way id, the side of the road and the station.
const allowed = new Set([])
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
