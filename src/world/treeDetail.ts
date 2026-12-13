import * as T from 'three'

type Tree = T.InstancedMesh<T.BufferGeometry, T.Material>
type Region = {
  mesh: Tree
  type: number
  matrix: Float32Array
  color: Float32Array
  levels: Uint8Array
  dirty: boolean
}

function upload(mesh: Tree) {
  const colors = mesh.instanceColor!
  for (const buffer of [mesh.instanceMatrix, colors]) {
    buffer.clearUpdateRanges()
    if (mesh.count) {
      buffer.addUpdateRange(0, mesh.count * buffer.itemSize)
      buffer.needsUpdate = true
    }
  }
  mesh.visible = mesh.count > 0
}

/** Keep the wide area in its original cullable sectors. Tall trees near the
 * viewer move into four shared batches (two shapes at two levels of detail).
 * The source transforms never change when a draw list is compacted. */
export function treeDetail(parent: T.Scene, meshes: Tree[], types: number[], low: boolean) {
  const regions: Region[] = meshes.map((mesh, i) => {
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.instanceColor!.setUsage(T.DynamicDrawUsage)
    return {
      mesh,
      type: types[i],
      matrix: new Float32Array(mesh.instanceMatrix.array),
      color: new Float32Array(mesh.instanceColor!.array),
      levels: new Uint8Array(mesh.count),
      dirty: false,
    }
  })
  const nearer = [0, 1].map((t) => {
    const bins = regions.filter((r) => r.type === t)
    if (!bins.length) return []
    const capacity = bins.reduce((n, r) => n + r.mesh.count, 0)
    return Array.from({ length: low ? 1 : 2 }, (_, i) => {
      const base = bins[0].mesh
      const mesh = new T.InstancedMesh(base.geometry, base.material, capacity)
      mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
      mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(capacity * 3), 3).setUsage(
        T.DynamicDrawUsage,
      )
      mesh.count = 0
      mesh.visible = false
      mesh.castShadow = mesh.receiveShadow = true
      mesh.name = 'canopy-' + (i ? 'near-' : 'mid-') + t
      parent.add(mesh)
      return mesh
    })
  })
  const draws = nearer.flat()
  const last = new T.Vector3()
  let prevField = false,
    prevLite = false,
    prevScale = -1
  function recolor(i: number) {
    const r = regions[i]
    if (!r) return
    // On a season change the full array has just been repainted in input order.
    r.color.set(r.mesh.instanceColor!.array)
    r.dirty = true
    prevScale = -1
  }
  function update(
    camera: T.Camera,
    focus: T.Vector3,
    span: number,
    lite: boolean,
    shape: (t: number) => T.BufferGeometry[],
  ) {
    const field = camera instanceof T.PerspectiveCamera
    const origin = field ? camera.position : focus
    const scale = field ? camera.projectionMatrix.elements[5] : span
    const threshold = field ? 2.5 : Math.max(1.5, Math.min(32, span * 0.038))
    if (
      prevField === field &&
      lite === prevLite &&
      Math.abs(prevScale - scale) < scale * 0.036 &&
      last.distanceToSquared(origin) < threshold * threshold
    )
      return
    const reset = field !== prevField || lite !== prevLite || prevScale < 0
    prevField = field
    prevScale = scale
    prevLite = lite
    last.copy(origin)
    // Half of the projection's vertical scale times the crown height gives
    // the approximate fraction of a perspective viewport covered by a tree.
    const zoom = T.MathUtils.clamp(scale * 0.5, 0.42, 2.9)
    let changed = false
    for (const r of regions) {
      const { matrix: m, levels } = r
      for (let i = 0, k = 0; i < levels.length; i++, k += 16) {
        const dx = origin.x - m[k + 12],
          dz = origin.z - m[k + 14],
          height = m[k + 5]
        const dy = field ? origin.y - m[k + 13] - 0.62 * height : 0
        const d2 = dx * dx + dz * dz + dy * dy
        const near = field
          ? Math.min(111, Math.max(15, height * zoom * 11))
          : Math.min(295, span * 0.61 + 47)
        const mid = field
          ? Math.min(
              lite ? 89 : low ? 306 : 435,
              Math.max(32, height * zoom * (lite ? 16 : low ? 41 : 58)),
            )
          : Math.min(740, span * 0.74 + 105)
        // A small overlap keeps the same leaves at walking pace near a boundary.
        const old = reset ? 0 : levels[i]
        const hi =
          !low &&
          !lite &&
          (field || span < Math.min(395, 57 * height)) &&
          d2 < near * near * (old === 2 ? 1.23 : 1)
        const md =
          (field || span < Math.min(lite ? 440 : 1140, 193 * height)) &&
          d2 < mid * mid * (old ? 1.16 : 1)
        const level = hi ? 2 : md ? 1 : 0
        if (level !== levels[i]) {
          levels[i] = level
          r.dirty = true
        }
      }
      changed ||= r.dirty
    }
    if (!changed) return
    for (const [type, bins] of nearer.entries())
      for (const [i, mesh] of bins.entries()) {
        mesh.geometry = shape(type)[i + 1]
        mesh.material = regions.find((r) => r.type === type)!.mesh.material
        mesh.count = 0
      }
    for (const r of regions) {
      const { matrix, color, mesh, levels, type, dirty } = r
      if (dirty) {
        mesh.count = 0
        mesh.geometry = shape(type)[0]
      }
      for (let i = 0; i < levels.length; i++) {
        const level = levels[i]
        if (!level && !dirty) continue
        const to = level ? nearer[type][level - 1] : mesh
        const k = to.count++
        const dest = to.instanceMatrix.array
        for (let j = 0; j < 16; j++) dest[k * 16 + j] = matrix[i * 16 + j]
        const ink = to.instanceColor!.array
        for (let j = 0; j < 3; j++) ink[k * 3 + j] = color[i * 3 + j]
      }
      if (dirty) upload(mesh)
      r.dirty = false
    }
    for (const mesh of draws) {
      upload(mesh)
      if (mesh.count) {
        mesh.computeBoundingSphere()
        mesh.boundingSphere!.radius += 4
      }
    }
  }
  return { recolor, update, draws }
}
