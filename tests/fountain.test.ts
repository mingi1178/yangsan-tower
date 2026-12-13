import test from 'node:test'
import assert from 'node:assert/strict'
import { nozzles } from '../src/world/fountainShow'
import { back, court, level, lip, playing } from '../src/world/musicSite'

test('Fountain arcs clear the retaining walls, stage and guard rail', () => {
  const jets = nozzles()
  assert.equal(jets.length, 166)
  for (const [x, v, dx, dv, y] of jets) {
    assert.ok(y > 2 && y < 14)
    for (let j = 0; j <= 80; j++) {
      const q = j / 80
      const z = v + q * dv
      for (const u of [x + q * dx - 0.19, x + q * dx + 0.19]) {
        assert.ok(Math.abs(u) < 34.39 - 0.8)
        assert.ok(z >= back(u) + 0.8 && z <= lip(u) - 0.8, JSON.stringify({ x, v, dx, dv, u, z }))
        assert.ok(Math.hypot(u, z) > 11.15)
      }
    }
  }
  assert.equal(level(0), 0.181)
  assert.equal(level(court.walkZ), 0)
  for (let r = 0; r < 11.3; r += 0.01)
    assert.ok(level(r) - level(r + 0.01) >= 0 && level(r) - level(r + 0.01) < 0.068)
})

test('Shows follow four 20 minute slots and a seasonal walk preview', () => {
  for (const season of [0, 1, 2, 3]) {
    const warm = season === 1 || season === 2
    for (let m = 0; m < 1440; m++) {
      const slot = [780, 840, 1140, 1200].some((start) => start <= m && m < start + 20)
      assert.equal(playing(season, m, false), warm && slot)
      assert.equal(playing(season, m, true), warm)
    }
  }
})
