import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { mobileBoard } from '../src/world/mobileBoard'

function batch() {
  const g = new T.BufferGeometry()
  // A tiny face, an entirely offscreen face, and a long face that starts
  // outside but crosses the view. Deliberately interleave the indices.
  g.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [1, 0, 0, 1.01, 0, 0, 1, 0.01, 0, 800, 0, 0, 810, 0, 0, 800, 9, 0, 500, 0, 0, -4, 0, 0, -4, 1, 0],
      3,
    ),
  )
  const indices = []
  for (let i = 0; i < 4000; i++) indices.push(0, 1, 2, 3, 4, 5, 6, 7, 8)
  g.setIndex(indices)
  const mesh = new T.Mesh(g, new T.MeshBasicMaterial())
  mesh.name = 'streets'
  return mesh
}

test('board draw keeps crossing faces, restores fine detail and renders complete shadow casters', () => {
  const mesh = batch(),
    g = mesh.geometry,
    mat = mesh.material
  const draw = mobileBoard(new T.Scene().add(mesh))
  for (const camera of [
    new T.OrthographicCamera(-50, 50, 50, -50, 1, 500),
    new T.PerspectiveCamera(60, 1, 1, 500),
  ]) {
    camera.position.z = 100
    camera.updateMatrixWorld()
    const submissions: number[] = []
    const renderer = {
      shadowMap: { needsUpdate: false },
      render() {
        if (!Array.isArray(mesh.material)) return submissions.push(g.index!.count)
        for (const { start, count } of g.groups) {
          for (let i = start; i < start + count; i += 3) submissions.push(g.index!.getX(i))
        }
      },
    }
    const run = (moving: boolean, lite = false) => {
      submissions.length = 0
      draw(renderer as unknown as T.WebGLRenderer, camera, 390, moving, lite)
      assert.equal(mesh.material, mat)
      assert.equal(g.groups.length, 0)
      return new Set(submissions)
    }
    assert.deepEqual(run(true), new Set([6]))
    assert.equal(submissions.length, 4000)
    assert.deepEqual(run(false, true), new Set([6]))
    assert.deepEqual(run(false), new Set([6, 0]))
    assert.equal(submissions.length, 8000)
    renderer.shadowMap.needsUpdate = true
    assert.deepEqual(run(true), new Set([6]))
    assert(renderer.shadowMap.needsUpdate)
    assert.deepEqual(run(false), new Set([36000]))
    renderer.render = () => {
      throw Error('interrupted')
    }
    assert.throws(() => run(true), /interrupted/)
    assert(renderer.shadowMap.needsUpdate)
    assert.equal(mesh.material, mat)
    assert.equal(g.groups.length, 0)
  }
})

test('shared geometry and translucent batches retain original triangle order', () => {
  const a = batch(),
    b = batch()
  b.material.transparent = true
  const indices = a.geometry.index!.array.slice()
  mobileBoard(new T.Scene().add(a, a.clone(), b))
  for (const mesh of [a, b]) assert.deepEqual(mesh.geometry.index!.array, indices)
})
