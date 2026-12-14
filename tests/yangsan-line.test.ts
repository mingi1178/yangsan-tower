import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { TrialRun } from '../src/sim/yangsanLine'
const site = JSON.parse(gunzipSync(readFileSync('public/scene/city.json.gz')).toString()).yangsanLine
test('single AGT reverses only when stopped under cover and leaves every tracked run', () => {
  const t = new TrialRun(site)
  let stops = 0,
    passes = 0,
    inside = false
  const ids = new Set<string>()
  for (let i = 0; i < 12000; i++) {
    const id = t.id,
      v = t.speed,
      old = t.current
    t.tick(0.05)
    assert.ok(Math.abs(t.current - old) < 0.374)
    assert.ok(t.speed - v < 0.046)
    if (id !== t.id) {
      stops++
      assert.equal(t.speed, 0)
      assert.equal(t.canFollow(0.5), false)
      assert.ok(t.current < t.first - 60 || t.current > t.last + 72)
    }
    if (t.canFollow(0.5)) {
      const f = t.follow(0.5)
      if (!inside) passes++
      ids.add(f.runId)
      const delta = f.ahead(1)[2] - f.position[2]
      assert.ok(delta * t.direction > 0.55)
      assert.ok(f.position[0] < 1000)
      assert.equal(t.speed, 7.45)
      inside = true
    } else inside = false
  }
  assert.ok(stops >= 6 && passes >= 6)
  assert.equal(ids.size, passes)
})
