import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { Drone, droneFov } from '../src/view/flight'
import { Obstacles } from '../src/world/collision'
import type { City, Data } from '../src/model'

const world = () =>
  new Obstacles({ height: () => 0, city: { buildings: [] as unknown } as City } as Data)
const setup = () => {
  const o = world()
  const d = new Drone(() => 0, o)
  const free = (p: Vector3) => o.sweep(p, p, 0.72) === 1
  return { o, d, free }
}
const v = (x: number, y: number, z: number) => new Vector3(x, y, z)
const bearing = (a: Vector3, b: Vector3) => Math.atan2(b.x - a.x, a.z - b.z)
const elevation = (a: Vector3, b: Vector3) => Math.atan2(b.y - a.y, Math.hypot(b.x - a.x, b.z - a.z))

test('The drone field of view widens on portrait screens', () => {
  assert.equal(droneFov(1.6), 55)
  assert.ok(Math.abs(droneFov(0.462) - 65) < 1e-9)
  assert.ok(Math.abs(droneFov(0.7) - 58) < 1e-9)
})

test('A free eye is kept', () => {
  const { d } = setup()
  assert.ok(d.launch(v(500, 120, 500), v(0, 0, -1), v(520, 0, 400)))
  assert.deepEqual(d.position.toArray(), [500, 120, 500])
})

test('An eye beyond the box slides in along the line of sight', () => {
  const { d } = setup()
  const eye = v(-1501.5, 1246, 1501.5),
    subject = v(-332.3, 0, 332.3)
  assert.ok(d.launch(eye, v(0, 0, 0), subject))
  const p = d.position
  assert.ok(Math.abs(p.x + 980) < 0.01 && Math.abs(p.z - 980) < 0.01, p.toArray().join())
  assert.ok(Math.abs(p.y - 690.25) < 0.05, String(p.y))
  assert.ok(Math.abs(bearing(p, subject) - bearing(eye, subject)) < 1e-6)
  assert.ok(Math.abs(elevation(p, subject) - elevation(eye, subject)) < 1e-6)
  assert.deepEqual(subject.toArray(), [-332.3, 0, 332.3])
})

test('An eye above the ceiling comes down to it', () => {
  const { d } = setup()
  assert.ok(d.launch(v(500, 8662, 500), v(0, 0, 0), v(500, 0, 500)))
  assert.ok(Math.abs(d.position.y - 5000) < 0.01)
  assert.ok(Math.abs(d.position.x - 500) < 1e-6 && Math.abs(d.position.z - 500) < 1e-6)
})

test('A subject past the edge moves inside it', () => {
  const { d } = setup()
  const eye = v(-1500, 300, 0),
    subject = v(-995, 0, 0)
  assert.ok(d.launch(eye, v(0, 0, 0), subject))
  assert.ok(Math.abs(subject.x + 960) < 1e-9)
  assert.ok(Math.abs(d.position.x + 980) < 0.01 && Math.abs(d.position.y - 11.11) < 0.05)
  assert.ok(Math.abs(bearing(d.position, subject) - Math.PI / 2) < 1e-6)
})

test('An eye under the floor is raised in place', () => {
  const { d } = setup()
  assert.ok(d.launch(v(500, 3, 500), v(0, 0, -1)))
  assert.deepEqual(d.position.toArray(), [500, 10, 500])
})

test('Inside a solid, the drone first moves towards the subject', () => {
  const { o, d, free } = setup()
  o.add('block', [490, 0, 500], [510, 0, 500], 20, 0, 200)
  assert.ok(d.launch(v(500, 100, 500), v(0, 0, 0), v(500, 100, 620)))
  assert.deepEqual(d.position.toArray(), [500, 100, 511])
  assert.ok(free(d.position))
})

test('A subject inside the solid sends the drone away from it', () => {
  const { d, free } = setup()
  const eye = v(4.2, 120, 6.95),
    subject = v(18.2, 116, 6.95)
  assert.ok(d.launch(eye, v(0, 0, 0), subject))
  const p = d.position
  assert.ok(free(p) && p.x < 3.58)
  assert.ok(p.distanceTo(eye) <= 1.001 && p.clone().sub(eye).dot(subject.clone().sub(eye)) < 0)
})

test('A first-person eye inside the deck steps forward out of the ring', () => {
  const { d, free } = setup()
  const eye = v(6.111, 121.6, 7.077),
    forward = v(-Math.cos(0.151), -Math.sin(0.151), 0)
  assert.ok(!free(eye.clone()))
  assert.ok(d.launch(eye, forward))
  const p = d.position
  assert.ok(free(p) && p.x < 3.58)
  assert.ok(Math.abs(p.distanceTo(eye) - 3) < 0.5)
  assert.ok(p.clone().sub(eye).normalize().dot(forward) > 1 - 1e-9)
})

test('A solid that surrounds the eye is cleared by climbing', () => {
  const { o, d } = setup()
  o.add('block', [500, 0, 300], [500, 0, 700], 10, 0, 30)
  assert.ok(d.launch(v(500, 20, 500), v(0, 0, 1)))
  assert.deepEqual(d.position.toArray(), [500, 31, 500])
})

test('When nothing is free, the fixed start is taken', () => {
  const { o, d } = setup()
  o.add('block', [300, 0, 500], [700, 0, 500], 400, -10, 6000)
  assert.ok(!d.launch(v(500, 100, 500), v(0, 0, -1)))
  assert.deepEqual(d.position.toArray(), [184, 80, -143])
})

test('A hollow building interior is not a start', () => {
  const { o, d } = setup()
  o.exterior(
    [
      [480, 480],
      [510, 480],
      [510, 510],
      [480, 510],
    ],
    0,
    40,
  )
  assert.ok(d.launch(v(495, 20, 495), v(0, 0, 0), v(540, 0, 540)))
  const p = d.position
  assert.ok(p.y > 40 || Math.max(Math.abs(p.x - 495), Math.abs(p.z - 495)) > 15, p.toArray().join())
})

test('A non-finite eye takes the fixed start', () => {
  const { d } = setup()
  assert.equal(d.launch(v(NaN, 5, 5), v(0, 0, -1)), false)
  assert.deepEqual(d.position.toArray(), [184, 80, -143])
})

test('Without a subject the nearer of ahead and behind is used', () => {
  const { o, d, free } = setup()
  o.add('block', [490, 0, 500], [510, 0, 500], 20, 0, 200)
  assert.ok(d.launch(v(500, 100, 505), v(0, 0, -1)))
  assert.ok(d.position.z > 505 && free(d.position))
})
