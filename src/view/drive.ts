import * as T from 'three'
import type { Obstacles } from '../world/collision'
import { clamp } from '../world/batch'
import type { Follow } from '../sim/path'
import type { Vehicle } from '../sim/traffic'
const up = new T.Vector3(0, 1, 0)

/** Camera tether anchored at the vehicle roof. Damping occurs in a
 * translating reference frame, so stopping a vehicle never reverses the view. */
export class Chase {
  eye = new T.Vector3()
  aim = new T.Vector3()
  rotation = new T.Quaternion()
  private last = new T.Vector3()
  private narrow = 1
  private hidden = 0
  collisions = 0
  constructor(private obstacles: Obstacles) {}
  update(v: Vehicle, f: Follow, angle: number, tilt: number, zoom: number, snap: boolean, dt: number) {
    const a = new T.Vector3(...f.position)
    const delta = a.clone().sub(this.last)
    if (delta.lengthSq() > 12) snap = true
    const heading = new T.Vector3(...f.tangent)
    heading.y = 0
    heading.normalize()
    const anchor = a.clone().addScaledVector(up, v.model.height + 0.19)
    const distance = (7 + Math.max(0, v.half - 2.3) * 1.3) * zoom
    const rise = (v.model.height > 2 ? 4.44 : 3.19) * Math.sqrt(zoom)
    const desired = a.clone().addScaledVector(heading.applyAxisAngle(up, -angle), -distance)
    desired.y += Math.max(1.08, rise + tilt * 4.2 - f.tangent[1] * distance)
    const ahead = new T.Vector3(...f.ahead(clamp(3 + 0.4 * f.speedMps, 3, 15)))
    // Project the look-ahead along the sight line. At a side angle even
    // a modest 8 m preview would otherwise push a bus out of the frame.
    const preview = Math.max(0, Math.cos(angle)) ** 7
    const target = a.clone().lerp(ahead, 0.86 * preview)
    target.y += v.model.height * 0.62
    const prior = this.eye.clone()
    if (snap) {
      this.narrow = 1
      this.hidden = 0
      this.eye.copy(desired)
    } else {
      this.eye.add(delta).lerp(desired, 1 - Math.exp(-6.5 * dt))
    }
    const fraction = this.obstacles.sweep(anchor, this.eye, 0.25)
    const length = this.eye.distanceTo(anchor)
    const permitted = fraction === 1 ? 1 : Math.max(0, fraction - 0.15 / length)
    // Compress immediately, release gradually. Check the actual eye arc
    // between frames as well as the line of sight at the new position.
    this.narrow = permitted < this.narrow ? permitted : 1 - (1 - this.narrow) * Math.exp(-3.5 * dt)
    if (this.narrow < 1) this.eye.lerp(anchor, 1 - this.narrow)
    if (!snap) {
      const move = this.obstacles.sweep(prior, this.eye, 0.25)
      if (move < 1) {
        this.eye.lerpVectors(
          prior,
          this.eye,
          Math.max(0, move - 0.15 / Math.max(0.15, this.eye.distanceTo(prior))),
        )
      }
    }
    const inside = this.obstacles.sweep(this.eye, this.eye, 0.25) < 1
    if (
      inside ||
      this.eye.distanceTo(anchor) < v.half + 0.41 ||
      this.obstacles.sweep(anchor, this.eye, 0.25) < 0.999
    ) {
      if (inside) this.collisions++
      this.hidden += dt
      if (!snap) this.eye.copy(prior)
      if (snap || this.hidden > 0.52) return false
    } else this.hidden = 0
    this.last.copy(a)
    this.aim.lerp(target, 1)
    const q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(this.eye, this.aim, up))
    if (snap) this.rotation.copy(q)
    else this.rotation.slerp(q, 1 - Math.exp(-9 * dt))
    return true
  }
}
