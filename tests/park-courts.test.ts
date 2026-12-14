import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Batch } from '../src/world/batch'
import { gridHeight } from '../src/model'
import { parkCourt } from '../src/world/parkCourt'
import parks from '../data/overrides/public-parks.json'

const grid = Uint8Array.from(gunzipSync(readFileSync('public/scene/height.bin.gz')))
const height = gridHeight(new Int16Array(grid.buffer))

test('Park court lines, goal frames, nets and posts stay on local terrain at each end', () => {
  let goals = 0
  for (const park of parks)
    for (const field of park.courts) {
      const solid = new Batch(),
        detail = new Batch(),
        ends = new Set<number>()
      const angle = (field.deg * Math.PI) / 180
      const along = (x: number, z: number) =>
        (z - field.z) * Math.cos(angle) - (x - field.x) * Math.sin(angle)
      parkCourt(
        {
          solid,
          detail,
          height,
          obstacles: {
            add(kind, a, b) {
              if (kind !== 'goal') return
              const v = along(a[0], a[2])
              assert.ok(Math.abs(v) > field.d * 0.5 - 1.37 && Math.abs(v) < field.d * 0.5)
              for (const [x, y, z] of [a, b]) assert.ok(Math.abs(y - height(x, z)) < 0.42)
              ends.add(Math.sign(v))
            },
          },
        },
        field,
      )
      for (const batch of [solid, detail]) {
        for (let i = 0; i < batch.pos.length; i += 3) {
          const x = batch.pos[i],
            z = batch.pos[i + 2],
            h = batch.pos[i + 1] - height(x, z)
          assert.ok(h > -0.57 && h < 4.35, park.name + ' ' + field.kind + ' ' + h)
        }
      }
      assert.equal(ends.size, field.kind === 'mini' ? 2 : 0)
      goals += ends.size
    }
  assert.ok(goals >= 4)
})
