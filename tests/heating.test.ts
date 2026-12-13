import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Vector3 } from 'three'
import type { City, Data } from '../src/model'
import { Obstacles } from '../src/world/collision'
import { heatingHall, tankCourt } from '../src/world/cogeneration'
import { Batch } from '../src/world/batch'

test('camera distinguishes each stepped roof, steel ties and the open southern bay', () => {
  const city: City = JSON.parse(gunzipSync(readFileSync('public/scene/city.json.gz')).toString())
  const obs = new Obstacles({ city, height: () => 0 } as Data)
  const b = new Batch()
  heatingHall(
    b,
    city.buildings.find((x) => x.id === 'heating-extension')!,
    obs,
  )
  tankCourt(b, obs)
  assert.ok(b.pos.every(Number.isFinite))
  for (const [z, h] of [
    [187, 28.1],
    [213, 18.5],
    [241, 8.65],
  ]) {
    const fall = obs.sweep(new Vector3(-150, 39, z), new Vector3(-150, 0, z), 0.25)
    assert.equal(obs.last, 'roof')
    assert.ok(Math.abs(39 * (1 - fall) - (h + 2.24 + 0.25)) < 0.01)
  }
  const across = (y: number, z: number) => obs.sweep(new Vector3(-170, y, z), new Vector3(-147, y, z))
  assert.equal(across(22, 222), 1)
  assert.ok(across(27, 222) < 1)
  assert.equal(obs.last, 'truss')
  assert.ok(across(22, 217.33) < 1)
  assert.equal(obs.last, 'frame-post')
  assert.ok(across(15, 244) < 1)
  assert.equal(obs.last, 'incline')
  assert.equal(across(23, 244), 1)
})
