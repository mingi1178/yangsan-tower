import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { riverbeds } from '../src/world/riverbeds'
import { riverShowTime } from '../src/world/riverside'

const bytes = Uint8Array.from(gunzipSync(readFileSync('public/scene/riverbeds.json.gz')))
const survey: number[][][] = JSON.parse(new TextDecoder().decode(bytes))

test('The two riverside evening runs are seasonal and end independently', () => {
  for (const [season, starts] of [
    [0, [1170, 1260]],
    [1, [1230, 1320]],
    [2, [1170, 1260]],
  ] as const) {
    for (const t of starts) {
      assert(!riverShowTime(season, t - 0.1))
      assert(riverShowTime(season, t))
      assert(riverShowTime(season, t + 25.99))
      assert(!riverShowTime(season, t + 26))
      assert(!riverShowTime(3, t))
    }
  }
})

for (const low of [false, true]) {
  test(`All bank triangles have positive area and agree with the height solver (low=${low})`, () => {
    const dem = (x: number, z: number) => 1 + 2.381 * Math.cos(0.02156 * x) + Math.sin(0.02321 * z)
    const { land, ground } = riverbeds(bytes.buffer, dem, low)
    assert(land.idx.length > 56000)
    const { pos, idx } = land
    let worst = 0
    for (let i = 0; i < idx.length; i += 3) {
      const a = idx[i] * 3,
        b = idx[i + 1] * 3,
        c = idx[i + 2] * 3
      const area =
        (pos[b + 2] - pos[a + 2]) * (pos[c] - pos[a]) - (pos[c + 2] - pos[a + 2]) * (pos[b] - pos[a])
      assert(area > 1e-7, `area=${area} at ${pos[a]},${pos[a + 2]}`)
      const p = (k: number) => 0.25 * pos[a + k] + 0.46 * pos[b + k] + 0.29 * pos[c + k]
      const h = ground(p(0), p(2))
      worst = Math.max(worst, Math.abs(h - p(1)))
    }
    assert(worst < 1e-7, `max height difference ${worst}`)
    // Each bed lies below the water beside it. The creek in the east runs
    // higher than the river.
    for (const [side, x, z] of [
      [0, -181, -1030],
      [0, 434, -1960],
      [0, 590, -2190],
      [2, -411, 1132],
      [1, 1110, -387],
    ]) {
      const r = Math.max(Math.abs(x), Math.abs(z))
      const water = survey[side][Math.round((r - 1000) / 5)][2] / 10
      assert(ground(x, z) < water, `uncovered channel at ${x},${z}`)
    }
  })
}
