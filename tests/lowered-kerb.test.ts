import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { loweredKerb } from '../src/world/loweredKerb'
import { roadFrame, type SurveyedRoad } from '../src/world/surveyedRoad'
import type { Street } from '../src/model'

const city = JSON.parse(gunzipSync(readFileSync('public/scene/city.json.gz')).toString())
const roads = new Map((city.roads as Street[]).map((r) => [r.id, r as SurveyedRoad]))
const mobility = JSON.parse(readFileSync('public/scene/mobility.json').toString())
const lanes: [number, number][][] = mobility.paths
  .filter((p: { mode: string }) => p.mode === 'car' || p.mode === 'cycle')
  .map((p: { points: number[][] }) => p.points.map(([x, , z]) => [x, z] as [number, number]))

function laneDistance(x: number, z: number) {
  let best = Infinity
  for (const line of lanes)
    for (let i = 1; i < line.length; i++) {
      const [ax, az] = line[i - 1],
        [bx, bz] = line[i]
      const dx = bx - ax,
        dz = bz - az,
        l2 = dx * dx + dz * dz
      const t = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0
      best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t))
    }
  return best
}

/** Mapped footways that cross the way (a segment of the footway meets the way's axis): the mapped crossings. */
function crossingFootways(r: Street) {
  const axis = r.points
  const meets = (a: number[], b: number[]) => {
    for (let i = 1; i < axis.length; i++) {
      const c = axis[i - 1],
        d = axis[i]
      const o = (p: number[], q: number[], s: number[]) =>
        (q[0] - p[0]) * (s[2] - p[2]) - (q[2] - p[2]) * (s[0] - p[0])
      if (o(a, b, c) * o(a, b, d) < 0 && o(c, d, a) * o(c, d, b) < 0) return true
    }
    return false
  }
  return (city.roads as Street[]).filter(
    (f) =>
      (f.kind === 'footway' || f.kind === 'path') &&
      f.points.some((p, i) => i > 0 && meets(f.points[i - 1], p)),
  )
}

function footDistance(f: Street, x: number, z: number) {
  let best = Infinity
  for (let i = 1; i < f.points.length; i++) {
    const [ax, , az] = f.points[i - 1],
      [bx, , bz] = f.points[i]
    const dx = bx - ax,
      dz = bz - az,
      l2 = dx * dx + dz * dz
    const u = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0
    best = Math.min(best, Math.hypot(x - ax - dx * u, z - az - dz * u))
  }
  return best
}

test('every lowered stretch is a real restoration and lies off zebras, stop rows, platforms and sim lanes', () => {
  for (const [key, list] of Object.entries(loweredKerb)) {
    const r = roads.get(Number(key))!
    assert.ok(r, `way ${key} is not in the city`)
    const f = roadFrame(r, undefined)
    for (const x of list) {
      const name = `way ${key} side ${x.side} ${x.from}-${x.to}`
      assert.ok(x.from >= 0 && x.to <= f.end && x.to - x.from >= 0.5, `${name}: out of range`)
      assert.ok(x.why.length > 0, `${name}: no reason`)
      // A restoration: the survey has the kerb open or the closed bit clear somewhere in it.
      const mids = [x.from + 0.05, (x.from + x.to) / 2, x.to - 0.05]
      assert.ok(
        mids.some((s) => f.kind(s, x.side) === 'open' || !f.closed(s, x.side)),
        `${name}: the survey already draws a pavement here`,
      )
      for (const z of r.marks.zebra ?? []) {
        const [a, b, t0, t1] = z.map(Number)
        const out = x.side < 0 ? -t0 : t1
        if (out > f.half((a + b) / 2) + 0.3)
          assert.ok(
            x.to <= a - 0.3 + 1e-6 || x.from >= b + 0.3 - 1e-6,
            `${name}: lies on the zebra ${a}-${b}`,
          )
      }
      for (const row of r.marks.stop ?? []) {
        const [a, t0, b, t1] = row.map(Number)
        const out = x.side < 0 ? -Math.min(t0, t1, 0) : Math.max(t0, t1, 0)
        if (out > f.half(a) + 0.3)
          assert.ok(
            x.to <= a - 0.3 + 1e-6 || x.from >= b + 0.3 - 1e-6,
            `${name}: lies on the stop row ${a}`,
          )
      }
      for (const p of r.platforms ?? [])
        if (p.side === x.side)
          assert.ok(
            x.to <= p.sM - 10.77 || x.from >= p.sM + 10.77,
            `${name}: lies in the gap of the platform ${p.id}`,
          )
      // A mapped footway that crosses the road marks a mouth or a crossing: no strip lies on it (kerb to 2.6 m behind).
      for (const foot of crossingFootways(r))
        for (let s = x.from; s <= x.to + 1e-6; s += 0.25)
          for (const v of [0, 0.3, 1.5, 2.6]) {
            const [px, , pz] = f.at(s, x.side * (f.half(s) + v), 0)
            assert.ok(
              footDistance(foot, px, pz) > foot.width / 2,
              `${name}: lies on the crossing footway ${foot.id} at s ${s}`,
            )
          }
      // The pavement strip (0.3 to 2.6 m behind the kerb) keeps clear of every sim lane.
      for (let s = x.from; s <= x.to + 1e-6; s += 0.5)
        for (const v of [0.3, 1.5, 2.6]) {
          const [px, , pz] = f.at(s, x.side * (f.half(s) + v), 0)
          assert.ok(laneDistance(px, pz) > 1, `${name}: a sim lane runs over the strip at s ${s}`)
        }
    }
    // The stretches of one side do not overlap.
    for (const side of [-1, 1]) {
      const own = list.filter((x) => x.side === side).sort((a, b) => a.from - b.from)
      for (let i = 1; i < own.length; i++)
        assert.ok(own[i].from >= own[i - 1].to - 1e-6, `way ${key}: overlap`)
    }
  }
})
