import * as T from 'three'
import { clamp, lerp } from '../world/batch'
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
  active: T.Camera = this.ortho
  state: Pose = { center: new T.Vector3(), yaw: 0, pitch: 0, width: 1 }
  preset = 'all'
  w = 1
  h = 1
  views: Views
  ray = new T.Raycaster()
  drag = false
  custom = false
  findPivot?: (x: number, y: number) => T.Vector3 | undefined
  private pendingDepth = -1
  private settleDepth() {
    if (this.pendingDepth < 0 || this.active !== this.ortho) return
    this.pendingDepth = -1
    const p = this.findPivot?.(this.w / 2, this.h / 2)
    if (!p || Math.max(Math.abs(p.x), Math.abs(p.z)) > 1000) return
    this.state.center.copy(p)
    this.apply()
  }
  tween?: { from: Pose; to: Pose; elapsed: number; duration: number }
  constructor(public data: Data) {
    this.views = data.views
    this.resize(innerWidth, innerHeight)
  }
  resize(w: number, h: number) {
    const m = this.state.width / this.w
    this.w = w
    this.h = h
    this.perspective.aspect = w / h
    this.perspective.updateProjectionMatrix()
    if (!this.custom) {
      this.state = this.makePose(this.getPreset(this.preset))
      this.tween = undefined
    } else this.state.width = clamp(m * w, 30, 5400)
    this.apply()
  }
  /** Preserve angular scale on the plane through the orbit pivot. */
  matchPerspective(fov = 60) {
    const { center, width } = this.state
    const p = this.perspective
    p.fov = fov
    const d = (width * this.h) / this.w / (2 * Math.tan((fov * radians) / 2))
    p.position.subVectors(this.ortho.position, center).normalize().multiplyScalar(d).add(center)
    p.quaternion.copy(this.ortho.quaternion)
    p.updateProjectionMatrix()
    p.updateMatrixWorld()
    return d
  }
  getPreset(id: string) {
    return this.views.presets.find((p) => p.id === id) || this.views.presets[0]
  }
  makePose(p: Preset): Pose {
    const pitch = p.elevation * radians,
      yaw = p.bearing * radians
    const center = new T.Vector3(...p.pivot)
    const m = this.w / this.h
    const narrow = this.w < 740,
      compact = this.h < 540
    const header = compact ? 18 : narrow ? 95 : 53,
      footer = compact ? 76 : narrow ? 135 : 135
    const usable = Math.max(0.42, 1 - (header + footer) / this.h)
    let width = p.width
    if (!width) {
      const l = 2000 * (Math.abs(Math.sin(yaw)) + Math.abs(Math.cos(yaw)))
      const H = l * Math.sin(pitch) + Math.cos(pitch) * 201
      width = Math.max(l * (narrow ? 1.07 : 1.08), (H * m) / usable)
      const offset = ((footer - header) * 0.5 * width) / this.w
      if (p.id === 'plan') center.z = offset
      else
        center.addScaledVector(
          new T.Vector3(
            -Math.sin(yaw) * Math.sin(pitch),
            Math.cos(pitch),
            Math.cos(yaw) * Math.sin(pitch),
          ),
          -offset + 35,
        )
      if (narrow && m < 0.7) center.set(0, 10, 0)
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
      this.apply()
    }
  }
  apply() {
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
  }
  cancel() {
    this.custom = true
    this.tween = undefined
  }
  orbit(dx: number, dy: number) {
    this.cancel()
    // Bearing increases clockwise from north. Drag the near face with the cursor.
    this.settleDepth()
    const fine = T.MathUtils.smoothstep(this.state.width, 30, 330)
    const speed = lerp(this.w < 720 ? 0.59 : 0.36, 1, fine)
    this.state.yaw += dx * 0.006 * speed
    this.state.pitch = clamp(this.state.pitch + dy * 0.005 * speed, 7 * radians, 90 * radians)
    this.apply()
  }
  pan(dx: number, dy: number) {
    this.cancel()
    const { center, yaw, pitch, width } = this.state,
      scale = width / this.w
    const x = dx * scale
    const cs = Math.cos(pitch)
    const rise =
      clamp(center.y + dy * scale * cs * (1 - T.MathUtils.smoothstep(width, 330, 900)), -7, 168) -
      center.y
    const y = (dy * scale - rise * cs) / Math.sin(pitch)
    center.y += rise
    this.pendingDepth = width < 900 ? 0.09 : -1
    center.x = clamp(center.x + Math.cos(yaw) * x - Math.sin(yaw) * y, -1000, 1000)
    center.z = clamp(center.z + Math.sin(yaw) * x + Math.cos(yaw) * y, -1000, 1000)
    this.apply()
  }
  zoom(scale: number, x = this.w / 2, y = this.h / 2) {
    this.cancel()
    const width = this.state.width
    this.state.width = clamp(width * scale, 24, Math.max(5100, (this.w / this.h) * 3600))
    const k = 1 - width / this.state.width
    this.pan((x - this.w / 2) * k, (y - this.h / 2) * k)
  }
  pick(x: number, y: number, targets: T.Object3D[]) {
    this.ray.setFromCamera(new T.Vector2((2 * x) / this.w - 1, 1 - (2 * y) / this.h), this.active)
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
