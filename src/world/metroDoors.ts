import * as T from 'three'
import type { Batch } from './batch'

/** Identical leaves on one side share geometry. Move the two halves in the
 * local X direction. The screen and the car sample the very same dwell. */
export function slidingLeaves(
  parent: T.Object3D,
  leaf: Batch,
  material: T.Material,
  name: string,
  centres: readonly number[],
  half: number,
) {
  const mesh = new T.InstancedMesh(leaf.geometry(false), material, centres.length * 2)
  mesh.name = name
  mesh.receiveShadow = true
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
  parent.add(mesh)
  return (open: number) => placeLeaves(mesh, centres, half, open)
}

const shift = new T.Matrix4()
export function placeLeaves(
  mesh: T.InstancedMesh,
  centres: readonly number[],
  half: number,
  open: number,
) {
  let i = 0
  for (const x of centres)
    for (const k of [-1, 1])
      mesh.setMatrixAt(i++, shift.makeTranslation(x + k * half * (0.5 + open), 0, 0))
  mesh.instanceMatrix.needsUpdate = true
  mesh.boundingSphere = null
}
