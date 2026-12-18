// T2c-2 test-analysis probes, part 2 (rev-ta): a car that is still speeding up when the bend term takes over.
//   node --import tsx --test tests/t2c2-probe2.test.ts
// trace() in t2c2-probe starts every car at its free speed (cmd 0), so the ramp-time allowance of the look-ahead
// (c = cmd > 0, tr = c / BEND_JERK) and the hysteresis of the onset (0.5 b to start, 0.25 b to keep) are never used
// there. Here a car leaves a stop line (or a slow spot) not far before a sharp arc, the common city case.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import type { Point } from '../src/model'
import { Path, STEP } from '../src/sim/path'
import { Traffic, Vehicle } from '../src/sim/traffic'
import { draw, network, route } from './curves-draw'

const BEND = 5
const DRIVERS: [number, number][] = [
  [0, 0.9],
  [0, 1.0],
  [0, 1.07],
  [1, 0.95],
  [2, 0.865],
]
const SERIALS = [1, 2, 3, 4, 5, 6, 7, 8, 101, 102, 103, 12345]

/** The plan's smoothed curvature of one polyline (1 m samples, Gaussian sigma = max(3, v/2), cut at the ends). */
function smoothedKappa(points: Point[], speed: number) {
  const path = new Path(points),
    sigma = Math.max(3, 0.5 * speed),
    n = Math.floor(path.length) + 1
  const th = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const [x, , z] = path.tangent(Math.min(path.length, i), 0.5)
    th[i] = Math.atan2(x, z)
    if (i)
      th[i] =
        th[i - 1] + (th[i] - th[i - 1] - 2 * Math.PI * Math.round((th[i] - th[i - 1]) / (2 * Math.PI)))
  }
  const r = Math.ceil(3 * sigma),
    g = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    let s = 0,
      w = 0
    for (let k = Math.max(-r, -i); k <= Math.min(r, n - 1 - i); k++) {
      const e = Math.exp(-(k * k) / (2 * sigma * sigma))
      s += e * th[i + k]
      w += e
    }
    g[i] = s / w
  }
  const kap = new Float64Array(n)
  for (let i = 1; i < n - 1; i++) kap[i] = Math.abs(g[i + 1] - g[i - 1]) / 2
  return (s: number) => kap[Math.min(n - 1, Math.max(0, Math.round(s)))]
}

interface Case {
  name: string
  lead: number
  R: number
  speed: number
  start: number
}
const CASES: Case[] = []
for (const lead of [60, 90, 130])
  for (const start of [0, 4, 8])
    CASES.push({ name: `R20 ${lead} m after a car at ${start} m/s`, lead, R: 20, speed: 13.9, start })
for (const start of [0, 6])
  CASES.push({
    name: `R40 120 m after a car at ${start} m/s on a 16.7 lane`,
    lead: 120,
    R: 40,
    speed: 16.7,
    start,
  })

function run(c: Case, serial: number, kind: number, factor: number) {
  const pts = draw({ x: 0, z: 0, phi: 0.3 }, [
    { line: c.lead },
    { arc: Math.PI / 2, R: c.R },
    { line: 150 },
  ])
  const net = network([route('a', pts, c.speed)])
  const t = new Traffic(net, 0)
  const car = new Vehicle(serial, t.lanes.get('a')!, kind, 0, factor, () => 0.01)
  car.speed = c.start
  car.cmd = 0
  t.active.push(car)
  const end = c.lead + (c.R * Math.PI) / 2
  const d: number[] = [],
    v: number[] = [],
    why: number[] = []
  for (let k = 0; k < 20 * 120 && car.d < end && t.active.includes(car); k++) {
    t.tick(STEP, false)
    d.push(car.d)
    v.push(car.speed)
    why.push(car.prevWhy)
  }
  return { t, car, d, v, why, pts }
}

test('D3 accelerating approach: a car still speeding up brakes for the arc no harder than b, never at the floor, and is not over sqrt(aLat/kappa) + 0.3 inside it', () => {
  const bad: string[] = []
  let worstDec = 0,
    worstOver = -Infinity
  for (const c of CASES)
    for (const serial of SERIALS)
      for (const [kind, factor] of DRIVERS) {
        const { t, car, d, v, why, pts } = run(c, serial, kind, factor)
        const kap = smoothedKappa(pts, c.speed)
        let dec = 0,
          over = -Infinity
        for (let i = 1; i < v.length; i++) {
          if (why[i] === BEND) dec = Math.max(dec, (v[i - 1] - v[i]) / STEP / car.drv.b)
          const vlim = Math.sqrt(car.drv.aLat / kap(d[i]))
          if (vlim < c.speed * factor) over = Math.max(over, v[i] - vlim)
        }
        worstDec = Math.max(worstDec, dec)
        worstOver = Math.max(worstOver, over)
        if (dec > 1 + 1e-6 || over > 0.3 || t.audit.floor[BEND])
          bad.push(
            `${c.name}, serial ${serial} kind ${kind} f ${factor}: ${dec.toFixed(2)} x b, ${over.toFixed(2)} m/s over, floor ${t.audit.floor[BEND]}`,
          )
      }
  assert.deepEqual(
    bad.slice(0, 12),
    [],
    `${bad.length} bad; worst ${worstDec.toFixed(2)} x b, ${worstOver.toFixed(2)} m/s over`,
  )
})

test('D3 onset hysteresis: in an accelerating approach the bend term takes over once, it does not let go and take over again before the first binding run', () => {
  const bad: string[] = []
  for (const c of CASES)
    for (const serial of SERIALS)
      for (const [kind, factor] of DRIVERS) {
        const { why, d, t, car } = run(c, serial, kind, factor)
        // Up to 1 m before the first run that binds this driver (at the run start the approach term hands over to the
        // inside pull, and may skip one tick there).
        const lane = t.lanes.get('a')!,
          free = car.freeSpeed(lane)
        let first = Infinity
        for (let j = 0; j < lane.runs.length; j += 3)
          if (car.drv.aLat / lane.runs[j + 2] < free * free) {
            first = lane.runs[j]
            break
          }
        let entries = 0
        for (let i = 1; i < why.length; i++)
          if (d[i] < first - 1 && why[i] === BEND && why[i - 1] !== BEND) entries++
        if (entries > 1)
          bad.push(`${c.name}, serial ${serial} kind ${kind} f ${factor}: ${entries} take-overs`)
      }
  assert.deepEqual(bad.slice(0, 12), [], `${bad.length} bad`)
})
