import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { people } from '../src/sim/walkers'
import type { Network } from '../src/model'
const network: Network = JSON.parse(readFileSync('public/scene/mobility.json', 'utf8'))
test('walkers stay inside path, turn without jumps and repeat their gait', () => {
  const crowd = people(network).filter((w) => !w.way.cycling)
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

test('bike paths have independent two-way traffic, pedal travel and low-speed turnarounds', () => {
  const rides = people(network).filter((w) => w.way.cycling)
  const ways = new Set(rides.map((w) => w.way))
  assert.ok(rides.length > 35)
  assert.equal(ways.size, 4)
  for (const way of ways) {
    let previous = way.sample(0)
    let min = Infinity,
      max = 0
    for (let s = 0.12; s < way.length; s += 0.12) {
      const p = way.sample(s)
      const u = way.path.project(p.x, p.z)
      const q = way.path.at(u)
      const radius = Math.hypot(q[0] - p.x, q[2] - p.z)
      const step = Math.hypot(p.x - previous.x, p.z - previous.z, p.y - previous.y)
      assert.ok(radius < 1.08, way.id + ' width ' + radius)
      assert.ok(step < 0.206 && step > 0.014, way.id + ' travel ' + step + ' at ' + s)
      assert.ok(p.travel > previous.travel && p.travel - previous.travel < 0.156)
      const next = way.sample(s + way.length)
      assert.ok(
        Math.abs(next.travel - p.travel - way.length) < 0.00001 && Math.abs(next.x - p.x) < 0.00001,
      )
      if (u > 6 && u < way.path.length - 6) assert.ok((p.z - q[2]) * p.dx - (p.x - q[0]) * p.dz > 0.75)
      min = Math.min(min, p.pace)
      max = Math.max(max, p.pace)
      previous = p
    }
    assert.ok(min < 1.08 && max > 3.9 && max < 4.61)
  }
})
