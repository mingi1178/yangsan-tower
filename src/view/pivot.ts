import { Box3, InstancedMesh, Matrix4, Vector3 } from 'three'
import { towerSite } from '../world/towerSite'
import { flue, squareFlue, tanks, tankRadius } from '../world/plantLayout'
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
    w.plant.utilities,
    w.buildings,
    w.station?.station,
    ...w.railVehicles.map((t) => t.group),
    w.fleet.group,
    ...['streets', 'paths', 'paired-viaduct', 'namyangsan-gate', 'sports-and-courtyards'].map((name) =>
      w.scene.getObjectByName(name),
    ),
  ].filter((o): o is NonNullable<typeof o> => !!o)
  const photo = w.plant.entry.getObjectByName('visitor-photo-spot')
  photo?.updateWorldMatrix(true, true)
  const bounds = photo ? new Box3().setFromObject(photo) : null
  const middle = bounds?.getCenter(new Vector3())
  const axes = [
    { x: towerSite.x, z: towerSite.z, low: 30, high: 161, r: 14.5 },
    { ...squareFlue, low: 0, high: squareFlue.top + 1, r: 7.95 },
    { ...flue, low: 0, high: flue.top + 1, r: flue.radius + 0.62 },
    ...tanks.map((t) => ({
      ...t,
      low: 0,
      high: (c.data.city.buildings.find((b) => b.id === t.id)?.h ?? 0) + 1.28,
      r: tankRadius + 1.23,
    })),
  ]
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
    const d = ray.direction,
      horizontal = d.x * d.x + d.z * d.z
    if (horizontal > 0.045) {
      for (const axis of axes) {
        const { x, z, low, high, r } = axis
        if (point.y < low || point.y > high || Math.hypot(point.x - x, point.z - z) > r) continue
        if (axis !== axes[0] && object.parent !== w.plant.utilities) continue
        const t = -((point.x - x) * d.x + (point.z - z) * d.z) / horizontal
        p.copy(point).addScaledVector(d, t)
        if (
          Math.hypot(p.x - x, p.z - z) < r * 0.42 &&
          p.y < high &&
          p.y > low &&
          Math.abs(t) < 2.15 * r
        )
          return p
      }
    }
    return point
  }
  return closest
}
