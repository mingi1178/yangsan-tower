import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { Batch, WATER } from '../src/world/batch'
import { gridHeight } from '../src/model'
import { slopes } from '../src/world/valleyGrid'
import { riverbeds } from '../src/world/riverbeds'
import { streetMeshes, type OuterStreets } from '../src/world/valleyStreets'
import type { Lamp } from '../src/world/night'

const read = (file: string) =>
  Uint8Array.from(gunzipSync(readFileSync('public/scene/' + file + '.gz'))).buffer
const level = slopes(new Int16Array(read('ridge.bin')), gridHeight(new Int16Array(read('height.bin'))))
const roads: OuterStreets = JSON.parse(new TextDecoder().decode(read('outer-streets.json')))

for (const low of [false, true]) {
  test(`Outer paving clears the rendered DEM on both banks and at the 1 km seam (low=${low})`, () => {
    const { ground } = riverbeds(read('riverbeds.json'), level, low)
    const lamps: Lamp[] = []
    const works = { civil: new Batch(), trim: new Batch(), lit: new Batch(), lamps }
    const { paving, cycle, margins } = streetMeshes(roads, ground, low, works)
    assert.equal(margins.length * 3, paving.pos.length * 4)
    assert(lamps.filter((l) => l.height > 5).length > 400)
    assert(lamps.filter((l) => l.height < 5).length > 100)
    // The seam of each cycle strip shares the inner path's height, even
    // when a coarser DEM projects a different cross slope on that bank.
    const links = roads.paths.filter((r) => r.k >= 4 && r.start)
    assert.equal(links.length, 3)
    for (const path of links) {
      const [x, z] = path.p[0]
      const y = path.start![1]
      let matched = false
      for (let j = 0; j < cycle.uv.length; j += 2) {
        if (cycle.uv[j] !== 0) continue
        const i = j * 1.5
        if (Math.hypot(cycle.pos[i] - x, cycle.pos[i + 2] - z) > path.w * 0.51) continue
        assert.ok(Math.abs(cycle.pos[i + 1] - y) < 0.001)
        matched = true
      }
      assert(matched, path.id)
    }
    assert(paving.idx.length > 84000 && cycle.idx.length > 5900)
    for (const { pos, idx, uv, col } of [paving, cycle]) {
      assert.equal(pos.length, col.length)
      assert.equal(pos.length * 2, uv.length * 3)
      let worst = Infinity
      for (let i = 0; i < idx.length; i += 3) {
        const a = idx[i] * 3,
          b = idx[i + 1] * 3,
          c = idx[i + 2] * 3
        const area =
          (pos[b + 2] - pos[a + 2]) * (pos[c] - pos[a]) - (pos[c + 2] - pos[a + 2]) * (pos[b] - pos[a])
        assert(area > 0, `reversed or folded pavement at ${pos[a]},${pos[a + 2]}`)
        for (const [u, v] of [
          [1 / 3, 1 / 3],
          [0, 0.5],
          [0.5, 0],
          [0.5, 0.5],
        ]) {
          const at = (j: number) => u * pos[a + j] + v * pos[b + j] + (1 - u - v) * pos[c + j]
          const x = at(0),
            y = at(1),
            z = at(2)
          worst = Math.min(worst, y - ground(x, z))
          assert(y > WATER)
        }
      }
      assert(worst > 0, `minimum surface clearance ${worst}`)
    }
  })
}
