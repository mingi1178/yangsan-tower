import { Box3, InstancedMesh, Matrix4, Vector3 } from 'three'
import type { World } from '../world'
import type { Cameras } from './camera'

/** Depth of the solid under the reticle. An orthographic camera may shift the
 * pivot along a view ray without moving any pixel. Never keep chasing the hit
 * as the user rotates, or the object would slide out from under the pivot. */
export function orbitPivot(w: World, c: Cameras) {
  const layers = [
    c.data.terrain,
    w.terrain.plane,
    w.landmark.group,
    w.plant.group,
    w.buildings,
    w.station?.station,
    w.train?.group,
    w.fleet.group,
    ...['streets', 'paths', 'paired-viaduct'].map((name) => w.scene.getObjectByName(name)),
  ].filter((o): o is NonNullable<typeof o> => !!o)
  const photo = w.plant.entry.getObjectByName('visitor-photo-spot')
  photo?.updateWorldMatrix(true, true)
  const bounds = photo ? new Box3().setFromObject(photo) : null
  const middle = bounds?.getCenter(new Vector3())
  const instance = new Matrix4(),
    p = new Vector3()
  const closest = (x: number, y: number) => {
    const hit = c.pick(x, y, layers)
    if (!hit) return
    const ray = c.ray.ray
    const { point, object } = hit
    // Open forms (a sculpture or a cylindrical gallery) should rotate about
    // the centre of their volume even if the ray passes through a small gap.
    if (
      bounds &&
      middle &&
      ray.intersectsBox(bounds) &&
      hit.distance > ray.origin.distanceTo(middle) - 3
    )
      return ray.closestPointToPoint(middle, p)
    if (object instanceof InstancedMesh && hit.instanceId !== undefined) {
      object.getMatrixAt(hit.instanceId, instance)
      if (!object.geometry.boundingBox) object.geometry.computeBoundingBox()
      object.geometry.boundingBox!.getCenter(p).applyMatrix4(instance).applyMatrix4(object.matrixWorld)
      return ray.closestPointToPoint(p, new Vector3())
    }
    if (point.y > 33 && Math.hypot(point.x, point.z) < 14.5) {
      const d = ray.direction,
        horizontal = d.x * d.x + d.z * d.z
      if (horizontal > 0.045) {
        const t = -(point.x * d.x + point.z * d.z) / horizontal
        p.copy(point).addScaledVector(d, t)
        if (Math.hypot(p.x, p.z) < 6 && p.y < 161 && p.y > 30 && Math.abs(t) < 31) return p
      }
    }
    return point
  }
  return closest
}
