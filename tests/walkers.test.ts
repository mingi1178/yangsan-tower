import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { people } from '../src/sim/walkers'
import type { Network } from '../src/model'
const network: Network = JSON.parse(readFileSync('public/scene/mobility.json', 'utf8'))
test('walkers stay inside path, turn without jumps and repeat their gait', () => {
  const crowd = people(network)
  assert.ok(crowd.length > 100)
  const routes = new Set(crowd.map((w) => w.way))
  for (const path of routes) {
    let prev = path.sample(0)
    for (let s = 0.28; s < path.length; s += 0.28) {
      const p = path.sample(s)
      assert.ok(Math.abs(Math.hypot(p.dx, p.dz) - 1) < 1e-5)
      assert.ok(Math.hypot(p.x - prev.x, p.z - prev.z, p.y - prev.y) < 0.58, path.id + ' ' + s)
      const q = path.path.at(path.path.project(p.x, p.z))
      assert.ok(Math.hypot(p.x - q[0], p.z - q[2]) < 0.78)
      const end = path.sample(s + path.length)
      assert.ok(Math.abs(end.x - p.x) < 1e-5)
      prev = p
    }
  }
})
