import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Path } from '../src/sim/path'
import { Batch } from '../src/world/batch'
import type { Obstacles } from '../src/world/collision'
import { isWalk } from '../src/world/transport'
import { Axis, masts, messenger, piers, underside, viaduct } from '../src/world/viaduct'
import { gridHeight, type City, type Point, type Route } from '../src/model'
import data from '../data/overrides/viaduct.json'

const open = (name: string) => Uint8Array.from(gunzipSync(readFileSync('public/scene/' + name)))
const read = (name: string) => JSON.parse(new TextDecoder().decode(open(name)))
const height = gridHeight(new Int16Array(open('height.bin.gz').buffer))
const { roads }: City = read('city.json.gz')
const routes: Route[] = read('alignment.json.gz')
const [one, two] = routes.filter((r) => r.mode === 'rail').map((r) => new Path(r.points.slice(1, -1)))
const axis = new Axis(one, two),
  station = [22, 204],
  [bank] = data.bank
const inside = (z: number, margin = 0) => z > station[0] - margin && z < station[1] + margin

/** Distance along the line, metres east of its middle and height above the rail. */
function section([x, y, z]: Point): Point {
  const s = axis.path.project(x, z),
    [u, rail, w] = axis.at(s),
    [east, , south] = axis.at(s, 1)
  return [s, (x - u) * (east - u) + (z - w) * (south - w), y - rail]
}
const between = (a: Point, b: Point, t = 0.5) => a.map((c, k) => c + t * (b[k] - c)) as Point

type Hull = { kind: string; a: Point; b: Point; low: number }
function build(plain: boolean) {
  const hulls: Hull[] = []
  const works = { solid: new Batch(), panels: new Batch(), fine: new Batch() }
  const obstacles = {
    add: (kind: string, a: Point, b: Point, _: number, low: number) => hulls.push({ kind, a, b, low }),
  } as unknown as Obstacles
  viaduct({ ...works, height, obstacles, plain }, axis, [station])
  return { ...works, hulls }
}
const built = build(false),
  row = piers(axis, [station])

test('The piers stand at the surveyed places, in the ground and under the girders', () => {
  // As measured between the piers. The long one is the station, and the last ends at the abutment.
  const spans = [
    56.1, 44.9, 47.5, 47.8, 67.4, 81.8, 82.3, 82.4, 68.8, 47.3, 47.7, 45.5, 55.3, 54.6, 45.8, 39.9,
    40.3, 39.9, 40.4, 40.6, 40.1, 186.7, 48.8, 50.2, 49.5, 49.6, 50.4, 49.7,
  ]
  assert.equal(row.length, spans.length)
  // The striped feet belong to the panels.
  const pos = [...built.solid.pos, ...built.panels.pos]
  row.forEach(({ s, z }, i) => {
    const [x, rail] = axis.at(s),
      next = i + 1 < row.length ? row[i + 1].s : axis.place(bank),
      span = Math.abs(next - s)
    assert.ok(Math.abs(x - Number(data.piers[i][1])) < 1, `z ${z}: x ${x.toFixed(1)}`)
    assert.ok(Math.abs(span - spans[i]) < 1.2, `z ${z}: ${span.toFixed(1)} m to the next`)
    const girder = rail + underside(z)
    const levels = (reach: number) =>
      pos.filter(
        (y, k) =>
          k % 3 === 1 && y < girder - 0.01 && Math.hypot(pos[k - 1] - x, pos[k + 1] - z) < reach,
      )
    const foot = Math.min(...levels(2.9)),
      top = Math.max(...levels(4.7))
    assert.ok(foot < height(x, z) - 0.3, `z ${z}: the pier ends ${(foot - height(x, z)).toFixed(2)}`)
    assert.ok(top > girder - 0.6, `z ${z}: ${(girder - top).toFixed(2)} m below the girder`)
  })
})

test('Nothing stands in the way of the cars, their pantographs and the wires', () => {
  // Half the width and the levels of a car with its roof, and of the bow of a pantograph.
  const room = [
    { half: 1.56, low: 0.1, high: 4.25 },
    { half: 1.05, low: 4.25, high: 5.2 },
  ]
  type Spot = [v: number, h: number]
  /** The part of a face beyond a limit. */
  const beyond = (face: Spot[], k: number, limit: number, sign: number) =>
    face.flatMap((p, i) => {
      const q = face[(i + 1) % face.length],
        [a, b] = [p, q].map((c) => sign * (c[k] - limit)),
        t = a / (a - b)
      const crossing: Spot[] =
        a > 0 === b > 0 ? [] : [[p[0] + t * (q[0] - p[0]), p[1] + t * (q[1] - p[1])]]
      return a > 0 ? [p, ...crossing] : crossing
    })
  for (const { solid, panels, fine } of [built, build(true)])
    for (const { pos, idx } of [solid, panels, fine]) {
      const spots: Point[] = []
      for (let i = 0; i < pos.length; i += 3) spots.push(section([pos[i], pos[i + 1], pos[i + 2]]))
      for (let i = 0; i < idx.length; i += 3) {
        const corners = [0, 1, 2].map((k) => spots[idx[i + k]])
        for (const side of [-1, 1])
          for (const { half, low, high } of room) {
            let face = corners.map(([s, v, h]): Spot => [v - side * axis.track(s), h])
            for (const [k, limit, sign] of [
              [0, -half, 1],
              [0, half, -1],
              [1, low, 1],
              [1, high, -1],
            ])
              face = beyond(face, k, limit, sign)
            const [s, v, h] = corners[0]
            assert.ok(!face.length, `z ${axis.z(s).toFixed(1)}: ${v.toFixed(2)}, ${h.toFixed(2)}`)
          }
      }
    }
})

test('Opposite masts carry the wires at regular distances', () => {
  const pairs = masts(axis),
    carrier = messenger(axis)
  assert.equal(pairs.length, data.masts.length)
  pairs.forEach(({ s }, i) => {
    const z = axis.z(s).toFixed(1)
    if (i && !(inside(axis.z(s), 60) && inside(axis.z(pairs[i - 1].s), 60))) {
      const gap = s - pairs[i - 1].s
      assert.ok(gap > 24 && gap < 52, `z ${z}: ${gap.toFixed(1)} m to the last`)
    }
    const [near, far] = [0, 11].map((d) => carrier(axis.at(s + d)))
    assert.ok(near > 5.9 && near < 6 && far < near, `z ${z}: ${near.toFixed(2)}`)
  })
  for (let s = 0; s < axis.path.length; s += 5) assert.ok(carrier(axis.at(s)) > 5.5)
})

test('Streets and paths keep their headroom below the line', () => {
  let count = 0
  for (const r of roads)
    for (let i = 1; i < r.points.length; i++) {
      const [a, b] = [r.points[i - 1], r.points[i]],
        [p, q] = [section(a)[1], section(b)[1]]
      if (p > 0 === q > 0) continue
      const spot = between(a, b, p / (p - q)),
        [, v, h] = section(spot),
        z = spot[2]
      // Ways above the line, beyond its ends or through the station are no concern here.
      if (Math.abs(v) > 1 || h > 0 || inside(z)) continue
      const clear = underside(z) - h
      assert.ok(clear > (isWalk(r) ? 2.5 : 4), `${r.id} at z ${z.toFixed(1)}: ${clear.toFixed(2)} m`)
      count++
    }
  assert.ok(count > 10, `${count}`)
})

test('The camera is stopped by the piers down to the ground, and passes between them', () => {
  for (const { s, z } of row) {
    const [x] = axis.at(s)
    const feet = built.hulls
      .filter(({ kind, a, b }) => {
        const [u, , w] = between(a, b)
        return kind === 'metro-pier' && Math.hypot(u - x, w - z) < 0.5
      })
      .map(({ a, low }) => a[1] + low)
    assert.ok(Math.min(...feet) < height(x, z), `z ${z}`)
  }
  for (const { kind, a, b, low } of built.hulls) {
    const [x, y, z] = between(a, b)
    if (kind === 'metro' && z < bank - 3 && !inside(z, 5))
      assert.ok(y + low > height(x, z) + 2, `z ${z.toFixed(1)}: ${(y + low - height(x, z)).toFixed(2)}`)
  }
})
