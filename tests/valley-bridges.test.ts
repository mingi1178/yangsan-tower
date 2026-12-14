import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Mesh, Raycaster, Vector3 } from 'three'
import { Batch, local, surface } from '../src/world/batch'
import { valleyBridges } from '../src/world/valleyBridges'
import type { Lamp } from '../src/world/night'

for (const low of [false, true]) {
  test(`Three distinct decks stay clear of their substructures (low=${low})`, () => {
    const buffers = [new Batch(), new Batch(), new Batch()] as const
    const lamps: Lamp[] = []
    valleyBridges(...buffers, () => 3.2, low, lamps)
    const meshes = buffers.map((b) => new Mesh(b.geometry(false), surface()))
    assert(meshes.every((m) => Number.isFinite(m.geometry.boundingSphere?.radius)))
    assert(lamps.length > 40 && lamps.every((l) => Number.isFinite(l.bulb[1])))
    const ray = new Raycaster()
    const down = new Vector3(0, -1, 0)
    // Cast from pedestrian height so the mast stays and portal arches are
    // above the ray. Lane surfaces must be on top of the concrete slab.
    function probe(x: number, z: number, a: number) {
      return (u: number, v: number, y: number) => {
        ray.set(new Vector3(...local(x, y + 1.6, z, (a * Math.PI) / 180, u, v)), down)
        const hits = ray.intersectObjects(meshes)
        assert(hits.length, `Gap at ${u},${v}`)
        const result = hits[0].point.y
        assert(Math.abs(result - y) < 0.063, `${u},${v} deck at ${result}, expected ${y}`)
      }
    }
    const saed = probe(30.56, -1334.2, 29.94)
    for (const v of [-3.78, -2.58, -1, 0, 1, 2.58, 3.78])
      saed(-105.4, v, Math.abs(v) > 3.7625 ? 9.528 : 9.44)
    const swans = probe(589.29, -2184.95, 12.02)
    for (const u of [-56, -37.1, -34, -22, -8, 3, 23.12, 33, 38, 53]) swans(u, 0.47, 11.34)
    for (const v of [-7.43, 7.43]) swans(-0.68, v + 0.47, 13.82)
    const road = probe(427.66, -1957.12, 20.62)
    for (const u of [-54, -18.01, 1.19, 32.35, 54.62])
      for (const v of [-9.57, -6.13, -2.64, 2.64, 6.13, 9.57]) road(u, v, 7.43 - 0.972 * (u / 69) ** 2)
  })
}
