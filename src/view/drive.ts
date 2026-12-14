import * as T from 'three'
import type { Obstacles } from '../world/collision'
import { clamp } from '../world/batch'
import type { Follow } from '../sim/path'
import type { Vehicle } from '../sim/traffic'
import { Tether } from './tether'
const up = new T.Vector3(0, 1, 0)

/** Camera tether anchored at the vehicle roof. Damping occurs in a
 * translating reference frame, so stopping a vehicle never reverses the view. */
export class Chase {
  private tether: Tether
  get eye() {
    return this.tether.eye
  }
  aim = new T.Vector3()
  rotation = new T.Quaternion()
  private last = new T.Vector3()
  private body = [new T.Vector3(), new T.Vector3(), new T.Vector3()]
  private lead = new T.Vector3()
  private basis = new T.Matrix4()
  private turn = new T.Quaternion()
  private boom = new T.Vector3()
  collisions = 0
  constructor(private obstacles: Obstacles) {
    this.tether = new Tether(obstacles, 0.25)
  }
  update(
    v: Vehicle,
    f: Follow,
    angle: number,
    tilt: number,
    zoom: number,
    snap: boolean,
    dt: number,
    aspect = 1,
  ) {
    const a = new T.Vector3(...f.position)
    const delta = a.clone().sub(this.last)
    if (delta.lengthSq() > 12) snap = true
    const heading = new T.Vector3(...f.tangent)
    heading.y = 0
    heading.normalize()
    const anchor = a.clone().addScaledVector(up, v.model.height + 0.19)
    const distance = (7 + Math.max(0, v.half - 2.3) * 1.3) * zoom
    const rise = (v.model.height > 2 ? 4.44 : 3.19) * Math.sqrt(zoom)
    // A long vehicle pivots across its lane on tight bends. Follow the
    // arc its rear just travelled so the camera doesn't swing over a
    // pavement or signal post. Keep side views relative to the body.
    const trail = a.clone().sub(new T.Vector3(...f.ahead(-distance)))
    trail.y = 0
    const preview = Math.max(0, Math.cos(angle)) ** 7
    if (trail.lengthSq() > 0.04) heading.lerp(trail.normalize(), 0.77 * preview).normalize()
    const rear = heading.clone().negate()
    const desired = a.clone().addScaledVector(heading.applyAxisAngle(up, -angle), -distance)
    desired.y += Math.max(1.08, rise + tilt * 4.2 - f.tangent[1] * distance)
    if (snap) this.boom.copy(desired)
    else this.boom.add(delta).lerp(desired, 1 - Math.exp(-6.5 * dt))
    const [centre, nose, tail] = this.body
    centre.copy(a).y += v.model.height * 0.59
    nose
      .fromArray(f.tangent)
      .multiplyScalar(v.half * 0.73)
      .add(centre)
    tail
      .fromArray(f.tangent)
      .multiplyScalar(-v.half * 0.73)
      .add(centre)
    const lateral = Math.abs(Math.sin(angle)) > 0.19 || Math.abs(tilt) > 0.28
    const lead =
      lateral && f.speedMps > 0.6
        ? this.lead.fromArray(f.ahead(Math.min(21, f.speedMps * 0.87))).sub(a)
        : undefined
    const clear = this.tether.update(anchor, this.boom, rear, v.half + 0.41, snap, dt, {
      body: this.body,
      lead,
      room: 1.72 * clamp(0.99 / aspect, 1, 2),
    })
    if (this.obstacles.sweep(this.eye, this.eye, 0.25) < 1) this.collisions++
    // Re-evaluate look-ahead from the resolved angle. An eye sliding along
    // a noise wall should keep the vehicle in frame throughout the turn.
    const axis = this.eye.clone().sub(anchor)
    axis.y = 0
    const sight = clear ? Math.max(0, axis.normalize().dot(rear)) ** 7 : 0
    const ahead = new T.Vector3(...f.ahead(clamp(3 + 0.4 * f.speedMps, 3, 15)))
    const target = a.clone().lerp(ahead, 0.86 * Math.min(preview, sight))
    target.y += v.model.height * 0.62
    this.last.copy(a)
    this.aim.copy(target)
    const q = this.turn.setFromRotationMatrix(this.basis.lookAt(this.eye, this.aim, up))
    if (snap) this.rotation.copy(q)
    else this.rotation.slerp(q, 1 - Math.exp(-9 * dt))
    // Damping lags behind a fast slide. On a tall phone the horizontal
    // field of view is especially narrow. Limit lag before the actor
    // leaves the frame, keeping the horizon level even in a tight turn.
    const view = axis.copy(centre).sub(this.eye).applyQuaternion(q.copy(this.rotation).invert())
    const width = Math.max(0.025, -view.z * aspect * 0.39)
    const height = Math.max(0.025, -view.z * 0.46)
    if (view.z > 0 || Math.abs(view.x) > width || Math.abs(view.y) > height) {
      view.x -= clamp(view.x, -width, width)
      view.y -= clamp(view.y, -height, height)
      view.applyQuaternion(this.rotation).add(this.eye)
      this.rotation.setFromRotationMatrix(this.basis.lookAt(this.eye, view, up))
    }
    return clear
  }
}
