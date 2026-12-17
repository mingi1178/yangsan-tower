import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Traffic } from '../src/sim/traffic'
import { Path } from '../src/sim/path'
import type { Network, Street } from '../src/model'
import { move, signedYaw } from '../src/world/roadSurface'
import { barOnZebra, gatePlan, zebraQuads } from '../src/world/gateMarks'
import { halfWidth, surveyed } from '../src/world/surveyedRoad'

const EXPECTED_BARS: string[] = []
const EXPECTED_STRIPES = ['into-bank-rivera', 'into-bank-bank-approach', 'geumo-south-geumo15-e']
// gok-daero-n (양산대로, a group, unchanged by the fourlane group) stands 3.3 m inside the road by this half-width measure:
// the gate is at the gok circle, where the carriageway is not a plain strip. Listed as open in docs/street-review.md.
const KNOWN_INSIDE = ['gok-daero-n on 170417855 by 3.31']
const net: Network = JSON.parse(readFileSync('public/scene/mobility.json', 'utf8'))
const city = JSON.parse(gunzipSync(readFileSync('public/scene/city.json.gz')).toString())
const roads = city.roads as Street[]
const traffic = new Traffic(net, 0)
const quads = zebraQuads(roads)
const surveyedPaths = roads.filter(surveyed).map((r) => ({ r, path: new Path(r.points) }))
const plans = [...traffic.gates.values()]
  .filter((g) => g.signal)
  .map((gate) => ({
    gate,
    plan: gatePlan(
      quads,
      surveyedPaths,
      traffic,
      gate,
      traffic.crossings.find((w) => w.gate === gate),
    ),
  }))

test('no hand stop bar crosses a measured zebra', () => {
  assert.ok(plans.length > 40)
  for (const { gate, plan } of plans) {
    if (!plan.bar) continue
    const lane = traffic.lanes.get(gate.enter)!
    const p = lane.at(gate.sM),
      ang = signedYaw(lane.at(gate.sM - 1), p)
    const a = (k: number) => move(p, ang, 0, 0.073, k)
    assert.ok(
      !barOnZebra(quads, a(plan.centre - plan.span / 2), a(plan.centre + plan.span / 2), 0.54),
      gate.id,
    )
  }
})

test('the gates that lose their hand stop bar or hand stripes to a measured zebra are the listed ones', () => {
  // A gate on a measured zebra keeps its queue there; a zebra at or before the stop turns the hand stripes off.
  const bars = plans.filter((x) => x.plan.barOnZebra).map((x) => x.gate.id)
  const stripes = plans.filter((x) => x.plan.stripesDropped).map((x) => x.gate.id)
  console.log({ bars, stripes })
  assert.deepEqual(bars, EXPECTED_BARS)
  assert.deepEqual(stripes, EXPECTED_STRIPES)
})

test('every signal mast of a gate on a surveyed road stands outside every carriageway', () => {
  const carriageways = roads.filter(
    (r) => !r.tunnel && !['footway', 'path', 'cycleway', 'steps', 'pedestrian'].includes(r.kind ?? ''),
  )
  let checked = 0
  const inside: string[] = []
  for (const { gate, plan } of plans) {
    const lane = traffic.lanes.get(gate.enter)!
    const p = lane.at(gate.sM),
      ang = signedYaw(lane.at(gate.sM - 1), p)
    const base = move(p, ang, plan.mastStand, 0, plan.mastU)
    const onSurveyed = surveyedPaths.some(({ path }) => {
      const q = path.at(path.project(base[0], base[2]))
      return Math.hypot(q[0] - base[0], q[2] - base[2]) < 12
    })
    if (!onSurveyed) continue
    checked++
    for (const r of carriageways) {
      if (!surveyed(r)) continue
      const path = new Path(r.points)
      const s = path.project(base[0], base[2]),
        q = path.at(s)
      if (Math.abs(q[1] - base[1]) > 3) continue
      const half = halfWidth(r, s)
      const d = Math.hypot(q[0] - base[0], q[2] - base[2])
      if (d <= half - 0.01) inside.push(`${gate.id} on ${r.id} by ${(half - d).toFixed(2)}`)
    }
  }
  assert.ok(checked >= 7, 'checked ' + checked)
  console.log({ inside })
  assert.deepEqual(inside, KNOWN_INSIDE)
})
