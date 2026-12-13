import test from 'node:test'
import assert from 'node:assert/strict'
import { clockText, Day, solar } from '../src/sim/sun'

test('local solar noon, compass convention and representative dates', () => {
  for (let s = 0; s < 4; s++) {
    const morning = solar(s, 480),
      afternoon = solar(s, 900),
      midnight = solar(s, 0)
    assert.ok(morning.x > 0 && morning.bearing < 180 && morning.y > 0)
    assert.ok(afternoon.x < 0 && afternoon.bearing > 180 && afternoon.y > 0)
    assert.ok(midnight.y < 0 && midnight.z < 0)
    let peak = -90,
      noon = 0
    for (let t = 0; t < 1440; t++) {
      const p = solar(s, t)
      assert.ok(Math.abs(Math.hypot(p.x, p.y, p.z) - 1) < 1e-10)
      if (p.altitude > peak) {
        peak = p.altitude
        noon = t
      }
    }
    assert.ok(noon > 720 && noon < 765)
    assert.ok(Math.abs(solar(s, noon).bearing - 180) < 0.9)
    assert.ok(Math.abs(peak - [54, 78.1, 46.3, 31.2][s]) < 1)
  }
})
test('time is independent of traffic, starts fixed and wraps in KST', () => {
  const d = new Day()
  d.tick(13)
  assert.equal(clockText(d.minute), '15:00')
  d.running = true
  d.tick((d.duration * 3) / 8)
  assert.equal(clockText(d.minute), '00:00')
  d.tick(d.duration / 3)
  assert.equal(clockText(d.minute), '08:00')
  assert.equal(clockText(1439.999), '23:59')
})
