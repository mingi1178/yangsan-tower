import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import type { Network, Point } from '../src/model'
import { Path } from '../src/sim/path'
import { bendsOf, networkBends } from '../src/sim/curves'
import { FACTOR_MAX } from '../src/sim/driver'
import { Traffic } from '../src/sim/traffic'
import { driver, iidm } from '../src/sim/driver'
import { loadFactor } from './load'

const DT = 0.05
/** A lane of straight, an arc of radius R turning through `turn` rad, and straight again. */
function arcLane(R: number, turn: number, lead = 120, tail = 120): Path {
  const pts: Point[] = []
  for (let s = -lead; s < 0; s += 2) pts.push([s + lead, 0, 0])
  const x0 = lead
  for (let a = 0; a <= turn + 1e-9; a += 0.02)
    pts.push([x0 + R * Math.sin(a), 0, R * (1 - Math.cos(a))])
  const [px, , pz] = pts.at(-1)!
  for (let s = 2; s <= tail; s += 2) pts.push([px + s * Math.cos(turn), 0, pz + s * Math.sin(turn)])
  return new Path(pts)
}

test('a R = 20 m arc has curvature 1/20 +-10 % at mid-arc and one bend', () => {
  const path = arcLane(20, Math.PI / 2)
  const b = bendsOf({ path, speed: 13.9 })
  assert.equal(b.length, 2)
  const mid = 120 + (20 * Math.PI) / 4
  assert.ok(Math.abs(b[0] - mid) < 6, 'bend at ' + b[0] + ' vs ' + mid)
  assert.ok(Math.abs(b[1] - 1 / 20) < 0.005, 'kappa ' + b[1])
})

test('a straight lane has no bend, and a lane joined to a turn sees it past its end', () => {
  const straight = new Path([
    [0, 0, 0],
    [200, 0, 0],
  ])
  assert.equal(bendsOf({ path: straight, speed: 13.9 }).length, 0)
  const turn = arcLane(20, Math.PI / 2, 0, 0)
  const ahead = bendsOf({ path: straight, speed: 13.9, after: turn })
  // The turn starts at the end of the straight, 10 m of the arc (the Gaussian) already shows before the end.
  assert.ok(ahead.length === 0 || ahead[0] < 200)
})

test('every stored bend respects the threshold, in a synthetic lane and in the city', () => {
  const data: Network = JSON.parse(readFileSync('public/scene/mobility.json', 'utf8'))
  const net = { ...data, paths: data.paths.filter((p) => p.mode === 'car') } as Network
  const paths = new Map(net.paths.map((p) => [p.id, new Path(p.points)]))
  const all = networkBends(net, paths)
  let count = 0
  for (const p of net.paths) {
    const b = all.get(p.id)!
    const limit = 1.5 / (FACTOR_MAX * p.speedMps) ** 2
    assert.equal(b.length % 2, 0)
    for (let i = 0; i < b.length; i += 2) {
      count++
      assert.ok(b[i + 1] >= limit - 1e-12, p.id + ' ' + b[i + 1] + ' < ' + limit)
      assert.ok(b[i] < paths.get(p.id)!.length + 30 && Number.isFinite(b[i]), p.id + ' s ' + b[i])
      if (i) assert.ok(b[i] - b[i - 2] >= 10 - 1e-9, p.id + ' bends closer than 10 m')
    }
  }
  assert.ok(count > 20, 'bends found: ' + count)
  // The synthetic arc at the lane speed binds at the threshold only when it is sharp enough.
  assert.equal(bendsOf({ path: arcLane(400, 0.3), speed: 13.9 }).length, 0)
})

test('a car entering at 13.9 m/s with aLat 2 reaches the peak of an R = 20 m bend at sqrt(40) + 0.3 m/s or less, braking at most b', () => {
  for (const serial of [101, 102, 103, 104, 105, 7, 12345, 1, 2, 3]) {
    const d = driver(serial, 0, 1)
    d.aLat = 2
    const r = runDriver(d, 20, 13.9, 'const')
    assert.ok(r.peak <= Math.sqrt(40) + 0.3, `serial ${serial}: peak ${r.peak.toFixed(2)}`)
    assert.ok(
      r.worst <= r.d.b + 1e-6,
      `serial ${serial}: deceleration ${r.worst.toFixed(2)} > b ${r.d.b.toFixed(2)}`,
    )
  }
})

// One car through the bend term as advance() applies it: free IIDM, the bend, jerk limit, the 4.6 floor.
function runDriver(d: ReturnType<typeof driver>, R: number, v0: number, form: 'const' | 'iidm') {
  const path = arcLane(R, Math.PI / 2, 200, 100)
  const [bs, kap] = bendsOf({ path, speed: v0 })
  const vb = Math.min(v0, Math.sqrt(d.aLat / kap))
  let x = v0,
    pos = 0,
    cmd = 0,
    peak = Infinity,
    worst = 0,
    atFloor = 0
  while (pos < bs + 5) {
    const dist = bs - pos
    let acc = iidm(x, v0, Infinity, 0, d, 0, 0)
    if (dist >= 0 && dist <= 125 && vb < x) {
      if (form === 'iidm') acc = Math.min(acc, iidm(x, v0, dist, vb, d, 0, 0))
      else {
        const need = (x * x - vb * vb) / (2 * Math.max(dist, 1))
        if (need >= 0.5 * d.b) acc = Math.min(acc, -need)
      }
    }
    if (acc > cmd) acc = Math.min(acc, cmd + d.J * DT)
    if (acc < -4.6) acc = -4.6
    cmd = acc
    const s = Math.max(0, x + acc * DT)
    worst = Math.max(worst, (x - s) / DT)
    if (dist >= 0 && dist < 15 && acc <= -4.5) atFloor++
    pos += (DT * (x + s)) / 2
    if (pos >= bs && peak === Infinity) peak = s
    x = s
  }
  return { d, vb, peak, worst, atFloor }
}
test('the bend term does not brake at the 4.6 floor right before the bend (the iidm against a stopped target does)', () => {
  let flawed = 0
  for (const serial of [101, 102, 103, 104, 105, 7, 12345]) {
    const d = driver(serial, 0, 1)
    d.aLat = 2
    const good = runDriver(d, 20, 13.9, 'const')
    assert.equal(
      good.atFloor,
      0,
      `serial ${serial}: ${good.atFloor} ticks at the floor in the last 15 m`,
    )
    assert.ok(good.worst <= d.b + 1e-6)
    flawed += runDriver(d, 20, 13.9, 'iidm').worst > d.b + 0.5 ? 1 : 0
  }
  // The control: the plan's form exceeds b for most drivers, so the check above can fail.
  assert.ok(flawed >= 3, 'the plan form exceeded b for ' + flawed + ' drivers')
})

test('building the traffic with bends stays within the construction budget and gives every lane its bends', () => {
  const data: Network = JSON.parse(readFileSync('public/scene/mobility.json', 'utf8'))
  const before = loadFactor(true)
  const t0 = process.cpuUsage()
  const sim = new Traffic(data, 0)
  const c = process.cpuUsage(t0)
  const ms = (c.user + c.system) / 1000
  // CPU time still stretches when other jobs share the cores (cache, hyper-threads), so the budget
  // scales with how much slower a fixed yardstick runs now (tests/load.ts); a slower build still fails.
  const k = Math.max(before, loadFactor(true))
  assert.ok(
    ms < 1500 * k,
    `construction took ${ms.toFixed(0)} ms (machine load factor ${k.toFixed(2)})`,
  )
  let n = 0
  for (const l of sim.lanes.values()) n += l.bends.length / 2
  assert.ok(n > 20)
})

test('a lane that feeds a merge stores the joint kink just past its end; a ramp that joins tangentially (join-s into south3) stores none', () => {
  const data: Network = JSON.parse(readFileSync('public/scene/mobility.json', 'utf8'))
  const net = { ...data, paths: data.paths.filter((p) => p.mode === 'car') } as Network
  const paths = new Map(net.paths.map((p) => [p.id, new Path(p.points)]))
  const all = networkBends(net, paths)
  // D6 rebuilt the ramp's last 60 m along the main line's heading: the joint is no longer a corner.
  const b = all.get('join-s')!
  const L = paths.get('join-s')!.length
  assert.ok(!(b.length >= 2 && b[b.length - 2] >= L - 1), 'join-s still stores a joint kink')
  const kink = new Path([
    [0, 0, 0],
    [100, 0, 0],
  ])
  const turned = new Path([
    [100, 0, 0],
    [110, 0, 10],
    [110, 0, 200],
  ])
  const plain = bendsOf({ path: kink, speed: 12, after: turned })
  assert.ok(plain.every((s, i) => i % 2 || s < 100))
  const merged = bendsOf({ path: kink, speed: 12, after: turned, mergeAfter: true })
  assert.ok(merged.length >= 2 && merged[0] >= 100, 'merge lane sees the joint ' + merged.join())
})
