import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Batch } from '../src/world/batch'
import { gridHeight, type Point } from '../src/model'
import { exerciseRow, type ExerciseRow } from '../src/world/fitness'
import { court } from '../src/world/musicSite'
import parks from '../data/overrides/public-parks.json'

const grid = Uint8Array.from(gunzipSync(readFileSync('public/scene/height.bin.gz')))
const height = gridHeight(new Int16Array(grid.buffer))

test('Every registered machine stands on its pad and is enclosed for walkers', () => {
  let units = 0
  for (const park of parks)
    for (const row of park.equipment as ExerciseRow[]) {
      const a = (row.deg * Math.PI) / 180,
        pitch = row.pitch ?? 2.85
      const ground = row.deck ? () => court.ground + 0.047 : height
      for (const [j, kind] of row.items.entries()) {
        const at = pitch * (j - (row.items.length - 1) / 2)
        const one = { ...row, x: row.x + Math.cos(a) * at, z: row.z + Math.sin(a) * at, items: [kind] }
        const solid = new Batch(),
          detail = new Batch()
        const stops: [Point, Point, number][] = []
        const add = (_: string, p: Point, q: Point, w: number) => void stops.push([p, q, w])
        exerciseRow({ solid, detail, height, obstacles: { add } }, one)
        assert.ok(stops.length, kind)
        const label = park.name + ' ' + kind
        for (const { pos } of [solid, detail])
          for (let i = 0; i < pos.length; i += 3) {
            const [x, y, z] = [pos[i], pos[i + 1], pos[i + 2]]
            const u = (x - one.x) * Math.cos(a) + (z - one.z) * Math.sin(a),
              v = (z - one.z) * Math.cos(a) - (x - one.x) * Math.sin(a)
            // Half the pad at the ends, half the pitch between neighbours.
            assert.ok(Math.abs(u) < Math.min(1.37, pitch / 2), `${label} side ${u.toFixed(2)}`)
            assert.ok(Math.abs(v) < 1.8, `${label} depth ${v.toFixed(2)}`)
            const h = y - ground(x, z)
            assert.ok(h > -0.5 && h < 2.85, `${label} height ${h.toFixed(2)}`)
            // Anything at body height lies within 0.4 m of a blocked area,
            // except under the two open overhead bars.
            if (h < 0.1 || h > 1.6) continue
            const gap = Math.min(
              ...stops.map(([p, q, w]) => {
                const dx = q[0] - p[0],
                  dz = q[2] - p[2],
                  n = dx * dx + dz * dz
                const t = n ? Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[2]) * dz) / n)) : 0
                return Math.hypot(x - p[0] - t * dx, z - p[2] - t * dz) - w / 2
              }),
            )
            const open = /bar|pulley/.test(kind)
            assert.ok(gap < (open ? 0.95 : 0.4), `${label} uncovered ${gap.toFixed(2)}`)
          }
        units++
      }
    }
  assert.equal(units, 122)
})
