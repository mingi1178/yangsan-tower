import * as T from 'three'
import { clamp, lerp } from '../world/batch'
import { convergence, fitBoard, margins, type boardClearance } from './board'
import type { Views, Preset, Data } from '../model'

export const radians = Math.PI / 180
const ease = (v: number) => v * v * (3 - 2 * v)
const interpolateYaw = (from: number, to: number) =>
  Math.atan2(Math.sin(to - from), Math.cos(to - from))
export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches
export type Pose = { center: T.Vector3; yaw: number; pitch: number; width: number }
const copy = (v: Pose): Pose => ({ ...v, center: v.center.clone() })

export class Cameras {
  ortho = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 6400)
  perspective = new T.PerspectiveCamera(60, 1, 0.18, 18500)
  board = new T.PerspectiveCamera()
  active: T.PerspectiveCamera | T.OrthographicCamera = this.board
  state: Pose = { center: new T.Vector3(), yaw: 0, pitch: 0, width: 1 }
  preset = 'all'
  w = 1
  h = 1
  views: Views
  ray = new T.Raycaster()
  drag = false
  custom = false
  clearance?: ReturnType<typeof boardClearance>
  findPivot?: (x: number, y: number) => T.Vector3 | undefined
  private pendingDepth = -1
  private settleDepth() {
    if (this.pendingDepth < 0 || !this.onBoard) return
    this.pendingDepth = -1
    const p = this.findPivot?.(this.w / 2, this.h / 2)
    if (!p || Math.max(Math.abs(p.x), Math.abs(p.z)) > 1000) return
    if (this.active === this.board) {
      // Refocusing changes the pivot, not the viewpoint or magnification.
      const eye = this.board.position
      const width = (this.state.width * eye.distanceTo(p)) / eye.distanceTo(this.state.center)
      if (width < 24 || width > 1800 || p.y > 168 || p.y < -8) return
      this.state.width = width
    }
    this.state.center.copy(p)
    this.apply()
  }
  tween?: { from: Pose; to: Pose; elapsed: number; duration: number; entryFov?: number }
  constructor(public data: Data) {
    this.views = data.views
    this.resize(innerWidth, innerHeight)
  }
  resize(w: number, h: number) {
    this.zoomAnchor = undefined
    const m = this.state.width / this.w
    this.w = w
    this.h = h
    this.perspective.aspect = w / h
    this.perspective.updateProjectionMatrix()
    if (!this.custom) {
      this.state = this.makePose(this.getPreset(this.preset))
      this.tween = undefined
    } else this.state.width = clamp(m * w, 24, Math.max(5100, (w / h) * 3600))
    this.apply()
  }
  /** Eye distance at which a vertical `fov` shows the pivot plane at the diorama's scale. */
  matchDistance(fov: number) {
    return (this.state.width * this.h) / this.w / (2 * Math.tan((fov * radians) / 2))
  }
  /** That eye on the diorama's line of sight. Writes only `target`. */
  matchEye(fov: number, target = new T.Vector3()) {
    const { center } = this.state
    return target.subVectors(this.ortho.position, center).setLength(this.matchDistance(fov)).add(center)
  }
  /** Preserve angular scale on the plane through the orbit pivot. */
  matchPerspective(fov = 60) {
    const p = this.perspective
    p.fov = fov
    this.matchEye(fov, p.position)
    p.quaternion.copy(this.ortho.quaternion)
    p.updateProjectionMatrix()
    p.updateMatrixWorld()
    return this.matchDistance(fov)
  }
  getPreset(id: string) {
    return this.views.presets.find((p) => p.id === id) || this.views.presets[0]
  }
  makePose(p: Preset): Pose {
    const pitch = p.elevation * radians,
      yaw = p.bearing * radians
    const center = new T.Vector3(...p.pivot)
    const m = this.w / this.h
    const narrow = this.w < 740
    const { header, footer } = margins(this.w, this.h)
    const usable = Math.max(0.42, 1 - (header + footer) / this.h)
    let width = p.width
    if (!width) {
      const fit = fitBoard(this.w, this.h, yaw, pitch, header, footer)
      width = fit.width
      center.copy(fit.center)
    } else {
      const minH = p.id === 'tower' ? 115 : p.width * 0.47
      width = Math.max(width, (minH * m) / usable)
      if (narrow && m < 1) width = Math.max(width * 0.66, (minH * m) / usable)
    }
    return { center, yaw, pitch, width }
  }
  go(id: string, instant = false) {
    this.pendingDepth = -1
    this.preset = id
    this.custom = false
    this.fly(this.makePose(this.getPreset(id)), instant)
  }
  fly(to: Pose, instant = false) {
    this.release()
    this.zoomAnchor = undefined
    if (instant || reduced()) {
      this.tween = undefined
      this.state = copy(to)
      this.apply()
    } else this.tween = { from: copy(this.state), to, elapsed: 0, duration: 0.84 }
  }
  tick(dt: number) {
    if (this.pendingDepth >= 0 && !this.drag && !this.tween) {
      this.pendingDepth = Math.max(0, this.pendingDepth - dt)
      if (!this.pendingDepth) this.settleDepth()
    }
    const t = this.tween
    if (t) {
      t.elapsed += dt
      const u = ease(Math.min(1, t.elapsed / t.duration))
      this.state.center.lerpVectors(t.from.center, t.to.center, u)
      this.state.yaw = t.from.yaw + interpolateYaw(t.from.yaw, t.to.yaw) * u
      this.state.pitch = lerp(t.from.pitch, t.to.pitch, u)
      this.state.width = Math.exp(lerp(Math.log(t.from.width), Math.log(t.to.width), u))
      if (u === 1) this.tween = undefined
      this.apply(t.entryFov, u)
    }
  }
  apply(entryFov?: number, progress = 0) {
    const { yaw, pitch, center, width } = this.state
    const cam = this.ortho
    const v = (width * 0.5 * this.h) / this.w
    cam.left = -width / 2
    cam.right = width / 2
    cam.bottom = -v
    cam.top = v
    const sn = Math.sin(yaw),
      cs = Math.cos(yaw),
      s = Math.sin(pitch),
      c = Math.cos(pitch)
    cam.position
      .set(sn * c, s, -cs * c)
      .multiplyScalar(3200)
      .add(center)
    cam.up.set(-sn * s, c, cs * s)
    cam.lookAt(center)
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    this.applyBoard(entryFov, progress)
  }
  private zoomAnchor?: { x: number; y: number; time: number; point: T.Vector3 }
  private zoomTarget(x: number, y: number) {
    const { center, width } = this.state
    const anchor = this.zoomAnchor,
      now = performance.now()
    // Wheel streams and pinches often deliver well over 60 events/s. Keep
    // one ray hit per gesture, including the depth of a roof under the cursor.
    if (anchor && now - anchor.time < 220 && Math.hypot(anchor.x - x, anchor.y - y) < 0.5) {
      anchor.time = now
      return anchor.point
    }
    const p = this.findPivot?.(x, y)
    const point =
      p?.clone() ??
      new T.Vector3(((x - this.w / 2) * width) / this.w, ((this.h / 2 - y) * width) / this.w, 0)
        .applyQuaternion(this.ortho.quaternion)
        .add(center)
    this.zoomAnchor = { x, y, time: now, point }
    return point
  }
  /** The board has a finite, floating base. Visibility and terrain tile
   * budgets follow its pivot even when its optical centre is far outside. */
  get onBoard() {
    return this.active !== this.perspective
  }
  get detailCamera() {
    return this.onBoard ? this.ortho : this.perspective
  }
  private applyBoard(entryFov: number | undefined, progress: number) {
    const { pitch, center, width } = this.state
    const b = this.board,
      aspect = this.w / this.h
    let k = convergence(pitch, aspect)
    if (entryFov !== undefined) k = lerp(k, 2 * aspect * Math.tan((entryFov * radians) / 2), progress)
    if (k < 0.002) {
      if (this.onBoard) this.active = this.ortho
      return
    }
    b.quaternion.copy(this.ortho.quaternion)
    const out = b.position.set(0, 0, 1).applyQuaternion(b.quaternion)
    const distance = this.clearance?.(center, out, width / k, width, aspect) ?? width / k
    b.aspect = aspect
    b.fov = (2 * Math.atan(width / (2 * distance * aspect))) / radians
    b.position.multiplyScalar(distance).add(center)
    // distance / 480 left glazing and the frame plate 2.8 cm behind it
    // flickering on facades beyond the pivot while orbiting (z-fighting).
    b.near = Math.max(0.14, distance / 100, distance - 3240)
    b.far = distance + 3250
    b.updateProjectionMatrix()
    b.updateMatrixWorld()
    if (this.onBoard) this.active = b
  }

  cancel() {
    this.custom = true
    this.tween = undefined
  }
  orbit(dx: number, dy: number) {
    this.zoomAnchor = undefined
    this.cancel()
    // Bearing increases clockwise from north. Drag the near face with the cursor.
    this.settleDepth()
    const fine = T.MathUtils.smoothstep(this.state.width, 30, 330)
    const speed = lerp(this.w < 720 ? 0.59 : 0.36, 1, fine)
    this.state.yaw += dx * 0.006 * speed
    this.state.pitch = clamp(this.state.pitch + dy * 0.005 * speed, 7 * radians, 90 * radians)
    this.apply()
  }
  private grip?: T.Vector3
  grab(x: number, y: number) {
    this.zoomAnchor = undefined
    this.grip = this.zoomTarget(x, y).clone()
  }
  release() {
    this.grip = undefined
  }
  pan(dx: number, dy: number) {
    this.zoomAnchor = undefined
    this.cancel()
    const { center, pitch, width } = this.state
    const s = Math.sin(pitch),
      c = Math.cos(pitch)
    const { position, quaternion } = this.active
    const anchor = (this.grip ?? center)
      .clone()
      .sub(position)
      .applyQuaternion(quaternion.clone().invert())
    const depth = -anchor.z
    const f =
      this.active === this.board ? this.h * 0.5 * this.board.projectionMatrix.elements[5] : Infinity
    const scale = Number.isFinite(f) ? depth / f : width / this.w
    const u = anchor.x / scale + dx,
      v = anchor.y / scale - dy
    // At city scale, slide along the ground. Up close, slide parallel to
    // the image so a roof or window can be brought into the centre too.
    // The change in depth also affects the horizontal and vertical scale.
    const lift =
      clamp(center.y + dy * scale * c * (1 - T.MathUtils.smoothstep(width, 330, 900)), -7, 168) -
      center.y
    const slope = s - (v * c) / f
    const shift = slope < 0.09 ? 0 : clamp((lift - dy * scale * c) / slope, -0.84 * depth, 0.84 * depth)
    const delta = new T.Vector3(
      -dx * scale - (u * shift) / f,
      dy * scale - (v * shift) / f,
      shift,
    ).applyQuaternion(quaternion)
    center.add(delta)
    center.y = clamp(center.y, -7, 168)
    center.x = clamp(center.x, -1000, 1000)
    center.z = clamp(center.z, -1000, 1000)
    this.pendingDepth = width < 900 ? 0.09 : -1
    this.apply()
  }
  zoom(scale: number, x = this.w / 2, y = this.h / 2) {
    this.cancel()
    const width = this.state.width
    const next = clamp(width * scale, 24, Math.max(5100, (this.w / this.h) * 3600))
    const { center } = this.state
    const ratio = next / width
    if (ratio === 1) return
    const anchor = this.grip ?? this.zoomTarget(x, y)
    this.state.width = next
    center.lerp(anchor, 1 - ratio)
    center.x = clamp(center.x, -1000, 1000)
    center.y = clamp(center.y, -7, 168)
    center.z = clamp(center.z, -1000, 1000)
    this.pendingDepth = this.state.width < 900 ? 0.09 : -1
    this.apply()
  }
  aim(x: number, y: number) {
    this.ray.setFromCamera(new T.Vector2((2 * x) / this.w - 1, 1 - (2 * y) / this.h), this.active)
  }
  pick(x: number, y: number, targets: T.Object3D[]) {
    this.aim(x, y)
    return this.ray.intersectObjects(targets, true)[0]
  }
  focus(target: T.Vector3) {
    this.cancel()
    this.pendingDepth = -1
    this.fly({ ...this.state, center: target.clone(), width: Math.max(24, this.state.width * 0.38) })
  }
  north() {
    this.settleDepth()
    this.cancel()
    this.fly({ ...this.state, yaw: Math.PI })
  }
}
