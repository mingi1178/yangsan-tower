import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Group, Mesh } from 'three'
import section from '../data/overrides/geology.json'
import { gridHeight, type City } from '../src/model'
import { UNDERSIDE, WATER } from '../src/world/batch'
import { FLOOR, geologyFaces } from '../src/world/geology'
import { HALF, sides, spot, strata, type Side } from '../src/world/strata'

const open = (name: string) => Uint8Array.from(gunzipSync(readFileSync('public/scene/' + name)))
const height = gridHeight(new Int16Array(open('height.bin.gz').buffer))
const city: City = JSON.parse(new TextDecoder().decode(open('city.json.gz')))
const faces = Object.fromEntries(sides.map((side) => [side, strata(side, height)])) as Record<
  Side,
  (place: number) => number[]
>
const places = Array.from({ length: 2 * HALF + 1 }, (_, i) => i - HALF)
const close = (a: number, b: number, label: string, room = 1e-9) =>
  assert.ok(Math.abs(a - b) <= room, `${label}: ${a.toFixed(3)} and ${b.toFixed(3)}`)

test('Units keep their order on all four faces and bend without steps', () => {
  for (const side of sides) {
    let before = faces[side](-HALF)
    for (const place of places) {
      const now = faces[side](place)
      assert.equal(now.length, section.units.length)
      assert.equal(now[0], height(...spot[side](place)))
      for (let k = 1; k < now.length; k++) {
        assert.ok(now[k] <= now[k - 1], `${side} ${place} unit ${k}`)
        // Where the ground itself does not cut a bottom, it must not jump.
        if (now[k] < now[0] - 0.01 && before[k] < before[0] - 0.01)
          assert.ok(Math.abs(now[k] - before[k]) < 1, `${side} ${place} step ${now[k] - before[k]}`)
      }
      assert.ok(now[4] > FLOOR + 15, `${side} ${place}: too little rock in sight`)
      before = now
    }
  }
})

test('The section passes through the four borings', () => {
  const { origin, borings, faces: table } = section
  const measured = table.east.filter((row) => row[5] === 'measured').map((row) => row[0])
  assert.deepEqual(
    measured,
    borings.rows.map((hole) => hole.place),
  )
  for (const { name, place, ground, depths } of borings.rows) {
    const [top, ...bottoms] = faces.east(place)
    Object.values(depths).forEach((depth, k) => {
      if (depth === null) return close(bottoms[k], top, name + ' without fill')
      close(bottoms[k] + origin, ground - depth, `${name} unit ${k}`)
    })
  }
})

test('Faces meet at the corners and rock crops out where the map has it', () => {
  const ends: [Side, number, Side, number][] = [
    ['north', -HALF, 'west', -HALF],
    ['north', HALF, 'east', -HALF],
    ['south', -HALF, 'west', HALF],
    ['south', HALF, 'east', HALF],
  ]
  for (const [a, p, b, q] of ends)
    faces[a](p).forEach((y, k) => close(y, faces[b](q)[k], `${a} and ${b}, level ${k}`, 1e-6))
  for (const place of places) {
    for (const [side, from] of [
      ['east', -182],
      ['south', 625],
    ] as const)
      if (place >= from) close(faces[side](place)[4], faces[side](place)[0], `${side} ${place}`)
    if (place >= -545 && place <= -467) {
      const [, fill, , , rock] = faces.east(place)
      close(rock, fill, 'rock under the road bank')
      assert.ok(rock + section.origin > 7 && rock + section.origin < 10)
    }
  }
})

test('The river and the creek run in sand, not in fill', () => {
  const wet = { north: 0, east: 0, south: 0, west: 0 }
  // The creek enters through the east face, higher than the river.
  const [, from, , to, creek] = city.creek[city.creek.length - 1]
  for (const side of sides)
    for (const place of places) {
      const [ground, fill, sand] = faces[side](place)
      if (ground >= (side === 'east' && place > from && place < to ? creek : WATER)) continue
      wet[side]++
      close(fill, ground, `${side} ${place}`)
      assert.ok(sand < ground - 1, `${side} ${place}: the bed lies on the soft unit`)
    }
  assert.ok(wet.north > 25 && wet.south > 60 && wet.east > 15 && !wet.west, JSON.stringify(wet))
})

test('All signs lie on the faces between the ground and the base floor', () => {
  const base = new Group()
  geologyFaces(base, height)
  assert.equal(FLOOR, UNDERSIDE)
  for (const mesh of base.children) {
    assert.ok(mesh instanceof Mesh)
    const p = mesh.geometry.getAttribute('position')
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)]
      const off = Math.max(Math.abs(x), Math.abs(z)) - HALF
      assert.ok(off >= 0 && off < 0.25, `${mesh.name} ${x}, ${z}`)
      const ground = height(Math.max(-HALF, Math.min(HALF, x)), Math.max(-HALF, Math.min(HALF, z)))
      assert.ok(y >= FLOOR - 1e-3 && y < ground + 0.3, `${mesh.name} ${x}, ${y}, ${z} over ${ground}`)
    }
  }
})
