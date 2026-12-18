import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Group, Scene } from 'three'
import { map, valley, valleyLow } from './tree-data'
import { forest } from '../src/world/trees'

const ground = (x: number, z: number) => 0.01 * x - 0.02 * z

/** Every drawn tree by place: its matrix and its colour in the summer, spring, autumn and winter. */
function looks(list: Int16Array, coords: Int16Array) {
  const t = forest(new Scene(), list.slice(), false)
  t.extend(new Group(), coords, ground)
  const seen = new Map<string, { matrix: number[]; colors: number[] }>()
  for (const season of [1, 0, 2, 3]) {
    t.setSeason(season)
    for (const mesh of t.instances) {
      const m = mesh.instanceMatrix.array,
        c = mesh.instanceColor!.array
      for (let k = 0; k < mesh.count; k++) {
        const key =
          (mesh.castShadow ? 'map ' : 'valley ') +
          Math.round(m[16 * k + 12] * 10) +
          ',' +
          Math.round(m[16 * k + 14] * 10)
        if (season === 1) {
          assert.ok(!seen.has(key), 'two trees at ' + key)
          seen.set(key, { matrix: Array.from(m.subarray(16 * k, 16 * k + 16)), colors: [] })
        }
        seen.get(key)!.colors.push(c[3 * k], c[3 * k + 1], c[3 * k + 2])
      }
    }
  }
  return seen
}

const rows = (list: Int16Array) =>
  Array.from({ length: list.length / 5 }, (_, i) => list.subarray(5 * i, 5 * i + 5))
const flat = (list: Int16Array[]) => Int16Array.from(list.flatMap((r) => Array.from(r)))
const base = looks(map, valley)

function roadWork() {
  const all = rows(map)
  const kept = all.filter((r, i) => !(r[4] < 3 && i % 9 === 4))
  const taken = new Set(all.map((r) => r[0] + ',' + r[2]))
  const added: Int16Array[] = []
  for (const [i, r] of all.entries()) {
    if (r[4] >= 3 || i % 50) continue
    const copy = Int16Array.from([r[0] + 3, r[1], r[2] + 3, r[3], r[4]])
    if (taken.has(copy[0] + ',' + copy[2])) continue
    taken.add(copy[0] + ',' + copy[2])
    added.push(copy)
  }
  return { list: flat([...added.slice(0, 200), ...kept, ...added.slice(200)]), coords: valleyLow }
}
function reversed() {
  const pairs = Array.from({ length: valley.length / 2 }, (_, i) => [
    valley[2 * i],
    valley[2 * i + 1],
  ]).reverse()
  return { list: flat(rows(map).reverse()), coords: Int16Array.from(pairs.flat()) }
}

for (const [name, make] of [
  ['road work (trees dropped, added, valley thinned)', roadWork],
  ['records in reverse order', reversed],
] as const) {
  test('A tree keeps its look when other records change: ' + name, () => {
    const { list, coords } = make()
    const now = looks(list, coords)
    const protectedKeys = rows(map)
      .filter((r) => r[4] >= 3)
      .map((r) => 'map ' + r[0] + ',' + r[2])
    assert.ok(protectedKeys.length > 0, 'the map data has protected trees (kinds 3-10)')
    assert.ok(
      protectedKeys.every((k) => now.has(k)),
      'every protected tree (kinds 3-10 in the map data) is still drawn',
    )
    let shared = 0,
      byHand = 0
    const changed: string[] = []
    for (const [key, a] of base) {
      const b = now.get(key)
      if (!b) continue
      shared++
      if (a.matrix.some((v, j) => v !== b.matrix[j]) || a.colors.some((v, j) => v !== b.colors[j])) {
        changed.push(key)
        if (protectedKeys.includes(key)) byHand++
      }
    }
    assert.ok(shared > 40000, 'only ' + shared + ' shared')
    assert.equal(
      changed.length,
      0,
      `${name}: ${changed.length} of ${shared} trees look different, ${byHand} of the ${protectedKeys.length} placed by hand`,
    )
  })
}
