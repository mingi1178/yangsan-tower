// Run separately from the short geometric SAT test. This follows
// successive rushes through every merge, without the short test's drain.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { Traffic } from '../src/sim/traffic.ts'
import { STEP } from '../src/sim/path.ts'

const net = JSON.parse(readFileSync('public/scene/mobility.json', 'utf8'))
const raw = process.env.SEED
const seed = raw === undefined ? 42 : /^\d+$/.test(raw) ? Number(raw) : NaN
if (!Number.isInteger(seed) || seed >= 2 ** 32)
  throw new Error('SEED must be an integer in 0..2^32-1, got ' + process.env.SEED)
const t = new Traffic(net, 160, seed)
const snapshot = []
let peak = 0
for (let i = 1; i <= (8 * 3600) / STEP; i++) {
  t.tick(STEP)
  peak = Math.max(peak, t.active.length)
  if (i % (1800 / STEP) === 0) snapshot.push(t.active.length)
}
const audit = structuredClone(t.audit)
const report = {
  seed,
  step: STEP,
  hours: 8,
  peak,
  carsEvery30Min: snapshot,
  ...audit,
  maxWait: +audit.maxWait.toFixed(2),
  maxDec: +audit.maxDec.toFixed(3),
  holdMax: +audit.holdMax.toFixed(1),
}
console.log(report)
console.log('boxCommits counts turns (once per car per junction), not ticks; report only')
if (process.env.REPORT) writeFileSync(process.env.REPORT, JSON.stringify(report, null, 2) + '\n')
assert.ok(peak < 512)
assert.ok(snapshot.at(-1) < snapshot[0] * 1.19)
assert.equal(audit.hardBrakes, 0)
assert.ok(audit.maxDec <= 4.6 + 1e-6, 'maxDec ' + audit.maxDec)
for (const key of [
  'clamps',
  'busClamps',
  'amberStrand',
  'lateBar',
  'boxBreaks',
  'latePinch',
  'pinchForced',
  'mergeViolations',
  'mergeInversions',
])
  assert.equal(audit[key], 0, key)
// The bend term never reached the 4.6 floor (D3: it asks for b at most): floor[5] counts the ticks it set at the floor.
assert.equal(audit.floor[5], 0, 'floorBend')
// The longest wait of a car for a claim of a pinch (the kit's warning band).
assert.ok(audit.pinchWaitMax <= 15, 'pinchWaitMax ' + audit.pinchWaitMax)
// holdMax (the longest wait at a line for room beyond the junction) is reported here, not asserted: a stage reads it from the kit.
assert.equal(audit.dropped, 0)
for (const key of ['red', 'conflicts', 'lost', 'longWait', 'stalled']) assert.deepEqual(audit[key], [])
