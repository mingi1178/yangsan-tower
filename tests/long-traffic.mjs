// Run separately from the short geometric SAT test. This follows
// successive rushes through every merge, without the short test's drain.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { Traffic } from '../src/sim/traffic.ts'
import { STEP } from '../src/sim/path.ts'

const net = JSON.parse(readFileSync('public/scene/mobility.json', 'utf8'))
const t = new Traffic(net)
const snapshot = []
let peak = 0
for (let i = 1; i <= (8 * 3600) / STEP; i++) {
  t.tick(STEP)
  peak = Math.max(peak, t.active.length)
  if (i % (1800 / STEP) === 0) snapshot.push(t.active.length)
}
const audit = structuredClone(t.audit)
const report = {
  seed: 42,
  step: STEP,
  hours: 8,
  peak,
  carsEvery30Min: snapshot,
  ...audit,
  maxWait: +audit.maxWait.toFixed(2),
}
console.log(report)
if (process.env.REPORT) writeFileSync(process.env.REPORT, JSON.stringify(report, null, 2) + '\n')
assert.ok(peak < 512)
assert.ok(snapshot.at(-1) < snapshot[0] * 1.19)
assert.equal(audit.hardBrakes, 0)
for (const key of ['red', 'conflicts', 'lost', 'longWait']) assert.deepEqual(audit[key], [])
