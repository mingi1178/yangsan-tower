// T2c-2 test-analysis probe for the kit's latLanes line (tests/realism.ts): the 1 % share is pinned, not just "some".
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { STEP } from '../src/sim/path'
import { Traffic, Vehicle } from '../src/sim/traffic'
import { draw, network, route } from './curves-draw'
import { Realism } from './realism'

test('K3 latLanes: a lane with about 2 % of its ticks over 3 m/s² is listed (the line is 1 %, not 5 %)', () => {
  const pts = draw({ x: 0, z: 0, phi: 0.4 }, [
    { line: 300 },
    { arc: Math.PI / 2, R: 20 },
    { line: 1200 },
  ])
  const t = new Traffic(network([route('a', pts, 13.9)]), 0)
  const kit = new Realism(t)
  const v = new Vehicle(1, t.lanes.get('a')!, 0, 0, 1, () => 0.5)
  v.drv.aLat = 100
  t.active.push(v)
  for (let k = 0; k < 20 * 200 && t.active.includes(v); k++) kit.step(STEP)
  const lanes = kit.report(200 / 3600).detail.latLanes as [string, number][]
  assert.equal(lanes.length, 1, JSON.stringify(lanes))
  assert.ok(lanes[0][1] > 0.01 && lanes[0][1] < 0.05, 'share ' + lanes[0][1])
})
