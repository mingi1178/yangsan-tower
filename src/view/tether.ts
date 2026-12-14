import { Vector3 } from 'three'
import type { Obstacles } from '../world/collision'

const up = new Vector3(0, 1, 0)
const offsets = [0.25, 0.52, 0.82, 1.15, 1.5, 2.08, 2.68, Math.PI]

/** Resolve visibility independently of the selected actor. An obstruction can
 * change the camera, but it cannot cancel the follow or select a new actor. */
export class Tether {
  readonly eye = new Vector3()
  private anchor = new Vector3()
  private carried = new Vector3()
  private ideal = new Vector3()
  private candidate = new Vector3()
  private chosen = new Vector3()
  private resume = new Vector3()
  private projection = new Vector3()
  private future = new Vector3()
  private narrow = 1
  private bypass = false
  constructor(
    private obstacles: Obstacles,
    private radius: number,
  ) {}

  private clear(a: Vector3, b: Vector3) {
    return this.obstacles.sweep(a, b, this.radius) === 1
  }

  /** First compress along the requested line. Unwind compression using
   * wall-clock time, independently of the actor's speed or the frame rate. */
  private clip(point: Vector3, max = 1) {
    const d = point.distanceTo(this.anchor)
    const hit = this.obstacles.sweep(this.anchor, point, this.radius)
    const fraction = Math.min(max, hit === 1 ? 1 : Math.max(0, hit - 0.15 / Math.max(d, 0.15)))
    if (fraction < 1) point.lerp(this.anchor, 1 - fraction)
    return fraction
  }

  /** Interpolate around the actor instead of cutting across their body. */
  private arc(to: Vector3, t: number) {
    const a = this.anchor
    const p = this.resume.copy(this.carried).sub(a)
    const dx = to.x - a.x,
      dz = to.z - a.z
    const yaw = Math.atan2(p.z * dx - p.x * dz, p.x * dx + p.z * dz)
    const scale = Math.hypot(p.x, p.z)
    if (scale < 0.001) return p.copy(this.carried).lerp(to, t)
    p.y = 0
    p.applyAxisAngle(up, t * yaw).multiplyScalar(1 + (Math.hypot(dx, dz) / scale - 1) * t)
    p.add(a)
    p.y = this.carried.y + (to.y - this.carried.y) * t
    return p
  }

  update(
    anchor: Vector3,
    request: Vector3,
    rear: Vector3,
    min: number,
    snap: boolean,
    dt: number,
    { body = [], lead, room = 1.72 }: { body?: Vector3[]; lead?: Vector3; room?: number } = {},
  ) {
    if (snap) {
      this.narrow = 1
      this.bypass = false
    }
    const { eye, ideal, candidate, chosen, carried } = this
    carried.copy(eye).sub(this.anchor).add(anchor)
    this.anchor.copy(anchor)
    const length = Math.max(request.distanceTo(anchor), min + 0.27)
    ideal.copy(request)
    this.narrow = this.clip(ideal, 1 - (1 - this.narrow) * Math.exp(-3.5 * dt))
    const enough = (q: Vector3) => q.distanceToSquared(anchor) >= min * min
    const reachable = (q: Vector3) => snap || this.clear(eye, q)
    const valid = (q: Vector3) => enough(q) && this.clear(anchor, q) && this.clear(q, q)
    // A ray to the roof alone can pass over a screen while the entire
    // body is hidden. Probe the centre and both ends of a long vehicle.
    const cover = (q: Vector3) => {
      let score = 0
      for (let i = 0; i < body.length; i++) {
        if (this.obstacles.sweep(q, body[i], i === 0 ? this.radius : 0.12, true) < 1)
          score += i === 0 ? 6 : 1.45
      }
      return score
    }
    // Anticipate the start of a noise wall. Once the moving eye is on
    // the far side there may no longer be a continuous way around its end.
    if (lead) this.future.copy(anchor).add(lead)
    const obstruction = (q: Vector3) => {
      if (!lead) return 0
      const point = this.projection.copy(q).add(lead)
      const travel = this.obstacles.sweep(q, point, this.radius)
      return (travel < 1 ? 2.8 - 1.84 * travel : 0) + (this.clear(this.future, point) ? 0 : 1.64)
    }
    const comfort = Math.max(min, Math.min(length * 0.84, min * room))
    const reach = Math.max(min, Math.min(length, carried.distanceTo(anchor)))
    const stride = Math.max(0.015, reach * (1 - Math.exp(-4.86 * dt)))
    const smallStep = (q: Vector3) => snap || q.distanceToSquared(carried) <= stride * stride
    const preferred =
      valid(ideal) &&
      ideal.distanceToSquared(anchor) >= comfort * comfort &&
      !cover(ideal) &&
      !obstruction(ideal)
    if (preferred && !this.bypass && smallStep(ideal) && reachable(ideal)) {
      eye.copy(ideal)
      return true
    }

    // Keep the requested yaw and zoom intact. Try neighbouring angles and
    // the lane behind the actor, with a small preference for the previous
    // side. The eye must have a clear route too, not just a clear sightline.
    let best = Infinity
    const along = (q: Vector3) => rear.x * (q.x - anchor.x) + rear.z * (q.z - anchor.z)
    const ahead = Math.min(0, along(request))
    const consider = (q: Vector3) => {
      if (!valid(q)) return
      const score =
        q.distanceToSquared(request) +
        (snap ? 0 : 0.32 * q.distanceToSquared(carried)) +
        11 * Math.max(0, comfort - q.distanceTo(anchor)) ** 2 +
        length * length * (cover(q) + obstruction(q)) +
        3.8 * Math.max(0, ahead - along(q)) ** 2 +
        0.21 * (length - along(q)) ** 2
      if (score < best && reachable(q)) {
        chosen.copy(q)
        best = score
      }
    }

    // Bound the angular change even on an abrupt drag or the leading edge
    // of a post. A short loss of sight is preferable to a cut across the lane.
    const blend = (q: Vector3) =>
      Math.min(1 - Math.exp(-6 * dt), stride / Math.max(0.001, carried.distanceTo(q) * 1.22))
    consider(ideal)
    if (preferred) {
      if (this.bypass && !snap && enough(carried)) {
        const next = this.arc(ideal, blend(ideal))
        if (
          valid(next) &&
          reachable(next) &&
          next.distanceToSquared(ideal) < carried.distanceToSquared(ideal)
        ) {
          eye.copy(next)
          this.bypass = next.distanceToSquared(ideal) > 0.001
          return true
        }
      }
    }
    const lift = request.y - anchor.y
    const span = Math.max(min + 0.22, Math.hypot(request.x - anchor.x, request.z - anchor.z))
    const sample = (dx: number, dz: number, dy: number) => {
      candidate.set(dx, dy, dz).add(anchor)
      this.clip(candidate)
      consider(candidate)
    }
    const yaw = Math.atan2(request.x - anchor.x, request.z - anchor.z)
    for (const a of offsets)
      for (const sign of [-1, 1]) {
        const angle = yaw + a * sign
        sample(Math.sin(angle) * span, Math.cos(angle) * span, lift)
      }
    // A low ceiling and a roadside rail require opposite height adjustments.
    for (const h of [0.22, lift, Math.max(2.3, lift + 1.4)]) {
      sample(rear.x * span, rear.z * span, h)
      sample(request.x - anchor.x, request.z - anchor.z, h)
    }
    if (!snap) {
      consider(carried)
      if (!Number.isFinite(best)) {
        // A barrier may have started between the eye and the actor during
        // the last step. Find a route above it from the SAME side first.
        // Both the ascent and the descent are swept, including on release.
        for (const h of [2.5, 4.5, 7, 10, 14]) {
          candidate.copy(carried).y = anchor.y + h
          consider(candidate)
          candidate.copy(eye).y = anchor.y + h
          consider(candidate)
          if (Number.isFinite(best)) break
        }
      }
    }
    this.bypass = true
    if (Number.isFinite(best)) {
      if (!snap) {
        const next = this.arc(chosen, blend(chosen))
        if (enough(next) && smallStep(next) && reachable(next)) chosen.copy(next)
        else if (!smallStep(chosen)) {
          // The ideal arc can graze the obstruction. Slide along the
          // already swept chord, retaining room for the subject itself.
          const step = stride + eye.distanceTo(carried)
          next.copy(eye).lerp(chosen, Math.min(1, step / Math.max(0.001, eye.distanceTo(chosen))))
          // The chord is shorter than the arc. Protect the minimum
          // radius on the inside of a bend as the eye slides past a wall.
          if (!enough(next))
            next
              .sub(anchor)
              .setLength(min + 0.01)
              .add(anchor)
          if (enough(next) && reachable(next)) chosen.copy(next)
          else if (enough(carried) && reachable(carried)) chosen.copy(carried)
        }
      }
      eye.copy(chosen)
      return true
    }

    // If the subject is completely enclosed, carry the eye without
    // crossing a wall. Keep looking for an exit each frame, even if the
    // simulation is paused. A later clear probe resumes from this position.
    if (snap) {
      eye.copy(request)
      if (!this.clear(eye, eye)) {
        eye.copy(anchor).addScaledVector(rear, span)
        for (const h of [0.28, 1.7, 3.2, 6, 12, 24, 48, 96, 192]) {
          eye.y = anchor.y + h
          if (this.clear(eye, eye)) break
        }
      }
    } else if (enough(carried) && reachable(carried)) eye.copy(carried)
    return false
  }
}
