// T2c round 3 test-analysis probes on the committed scene (public/scene/mobility.json): D4 (the motorway seam allows the
// lane's top speed) and D6 (no ramp joint holds a bend limit under 0.8 x the lower top speed within 30 m), read as the sim
// reads them (the runs of src/sim/curves.ts, nominal driver aLat 2.5). They fail when the pipeline loses the seam fix or
// the joint blends and the scene is rebuilt.
//   node --import tsx --test tests/t2c3-scene.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import type { Network } from '../src/model'
import { Traffic, type Lane } from '../src/sim/traffic'

const A_NOM = 2.5
const city: Network = JSON.parse(
  readFileSync(process.env.SCENE ?? 'public/scene/mobility.json', 'utf8'),
)
const sim = new Traffic(city, 0)
const lane = (id: string) => {
  const l = sim.lanes.get(id)
  assert.ok(l, 'no lane ' + id)
  return l
}
/** Lowest nominal limit sqrt(2.5 / kappa) of the runs of `l` that overlap [s0, s1] (Infinity: none). */
function lowest(l: Lane, s0: number, s1: number) {
  let v = Infinity
  for (let j = 0; j < l.runs.length; j += 3)
    if (l.runs[j + 1] > s0 && l.runs[j] < s1) v = Math.min(v, Math.sqrt(A_NOM / l.runs[j + 2]))
  return v
}

test('D4: sw1 and sw-fast allow their top speed for a nominal driver over the off-map extension and the seam (s 0..400)', () => {
  for (const id of ['sw1', 'sw-fast']) {
    const l = lane(id)
    const v = lowest(l, 0, 400)
    assert.ok(
      v >= l.source.speedMps,
      `${id}: limit ${v.toFixed(1)} m/s under the lane speed ${l.source.speedMps}`,
    )
  }
})

// The ramp joints of D6 (12, as tests/test_mobility.py lists them) and the joints that were 13-26 degree kinks.
const RAMP_JOINTS: [string, string][] = [
  ['north1', 'exit-n'],
  ['south1', 'exit-s'],
  ['join-n', 'north3'],
  ['join-s', 'south3'],
  ['join-w', 'sw3'],
  ['exit-s', 'toll-in'],
  ['exit-e', 'toll-out'],
  ['toll-out', 'join-s'],
  ['toll-in', 'join-e'],
  ['sw1', 'exit-w'],
  ['ne1', 'exit-e'],
  ['join-e', 'ne3'],
]
test('D6: within 30 m of every ramp joint the stored bend limit (nominal driver) is at least 0.8 x the lower top speed of the two lanes', () => {
  const bad: string[] = []
  for (const [a, b] of RAMP_JOINTS) {
    const A = lane(a),
      B = lane(b)
    assert.ok(A.next.includes(B), `${a} -> ${b} is not a joint`)
    const top = Math.min(A.source.speedMps, B.source.speedMps)
    // a's runs within 30 m of its end (they may be stored past it), b's within 30 m of its start (they may start before it).
    const v = Math.min(lowest(A, A.length - 30, A.length + 30), lowest(B, -30, 30))
    if (v < 0.8 * top) bad.push(`${a} -> ${b}: ${v.toFixed(1)} m/s, ${(v / top).toFixed(2)} x ${top}`)
  }
  assert.deepEqual(bad, [])
})
