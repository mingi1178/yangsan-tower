import {
  BackSide,
  Box3,
  DoubleSide,
  InstancedMesh,
  Matrix4,
  Mesh,
  Ray,
  Vector3,
  type Object3D,
  type Raycaster,
} from 'three'

type SurfaceHit = { point: Vector3; object: Object3D; distance: number; instanceId?: number }

// Static façades are batched in construction order. Adjacent triangles often
// belong to a single house, storey or railing. Keep the GPU's index order and
// reject whole runs of triangles using compact boxes in local mesh space.
const chunk = 48
function partition(obj: Mesh) {
  const g = obj.geometry
  if (Array.isArray(obj.material) || obj instanceof InstancedMesh || obj.morphTargetInfluences) return
  const p = g.attributes.position,
    idx = g.index?.array
  const count = idx?.length ?? p.count
  if (count < 3 * 2048 || p.itemSize !== 3 || p.normalized || !('isBufferAttribute' in p)) return
  const pos = p.array
  const bounds = new Float32Array(Math.ceil(count / (3 * chunk)) * 6)
  for (let start = 0, q = 0; start < count; start += 3 * chunk, q += 6) {
    const end = Math.min(count, start + 3 * chunk)
    let x0 = Infinity,
      y0 = Infinity,
      z0 = Infinity,
      x1 = -Infinity,
      y1 = -Infinity,
      z1 = -Infinity
    for (let i = start; i < end; i++) {
      const k = (idx ? idx[i] : i) * 3
      x0 = Math.min(x0, pos[k])
      y0 = Math.min(y0, pos[k + 1])
      z0 = Math.min(z0, pos[k + 2])
      x1 = Math.max(x1, pos[k])
      y1 = Math.max(y1, pos[k + 1])
      z1 = Math.max(z1, pos[k + 2])
    }
    bounds[q] = x0
    bounds[q + 1] = y0
    bounds[q + 2] = z0
    bounds[q + 3] = x1
    bounds[q + 4] = y1
    bounds[q + 5] = z1
  }
  return bounds
}

/** Return the nearest visible surface or the instance identity of a moving
 * vehicle. Shared geometry can have several world transforms. */
export function boardPicker(layers: Object3D[]) {
  const runs = new WeakMap<Mesh['geometry'], Float32Array | undefined>()
  for (const layer of layers)
    layer.traverse((o) => {
      if (o instanceof Mesh && !(o instanceof InstancedMesh) && !runs.has(o.geometry))
        runs.set(o.geometry, partition(o))
    })
  const box = new Box3(),
    inv = new Matrix4(),
    ray = new Ray()
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3(),
    hit = new Vector3()
  let first: SurfaceHit | undefined
  return (caster: Raycaster) => {
    first = undefined
    const check = (obj: Object3D) => {
      if (!(obj instanceof Mesh)) return
      const g = obj.geometry
      const bounds = runs.get(g)
      if (!bounds || Array.isArray(obj.material) || obj instanceof InstancedMesh) {
        const h = caster.intersectObject(obj, false)[0]
        if (h && (!first || h.distance < first.distance)) first = h
        return
      }
      ray.copy(caster.ray).applyMatrix4(inv.copy(obj.matrixWorld).invert())
      const side = obj.material.side
      const p = g.attributes.position,
        idx = g.index?.array
      const begin = g.drawRange.start,
        last = Math.min(idx?.length ?? p.count, begin + g.drawRange.count)
      for (let q = 0, i = 0; q < bounds.length; q += 6, i += chunk * 3) {
        box.min.fromArray(bounds, q)
        box.max.fromArray(bounds, q + 3)
        if (!ray.intersectsBox(box)) continue
        const end = Math.min(last, i + 3 * chunk)
        for (let j = Math.max(i, begin); j < end; j += 3) {
          a.fromBufferAttribute(p, idx ? idx[j] : j)
          b.fromBufferAttribute(p, idx ? idx[j + 1] : j + 1)
          c.fromBufferAttribute(p, idx ? idx[j + 2] : j + 2)
          if (
            !(side === BackSide
              ? ray.intersectTriangle(c, b, a, true, hit)
              : ray.intersectTriangle(a, b, c, side !== DoubleSide, hit))
          )
            continue
          hit.applyMatrix4(obj.matrixWorld)
          const distance = hit.distanceTo(caster.ray.origin)
          if (distance < caster.near || distance > caster.far || (first && distance >= first.distance))
            continue
          first = { point: hit.clone(), distance, object: obj }
        }
      }
    }
    for (const layer of layers) layer.traverseVisible(check)
    return first as SurfaceHit | undefined
  }
}
