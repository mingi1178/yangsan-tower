import * as T from 'three'
import { Cameras, type Pose, reduced, radians } from './camera'
import { clamp, lerp } from '../world/batch'
import type { World } from '../world'
import type { Follow } from '../sim/path'

export type Mode = 'diorama' | 'rail' | 'deck'
type External = Exclude<Mode, 'diorama'>
type Remember = { pose: Pose; custom: boolean; preset: string; viewport: number }
const copy = (s: Pose) => ({ ...s, center: s.center.clone() })
const step = (x: number) => {
  const t = clamp(x, 0, 1)
  return t * t * (3 - 2 * t)
}
const U = new T.Vector3(0, 1, 0)

export class Explorer {
  mode: Mode = 'diorama'
  pending: External | null = null
  private request = 0
  private memo?: Remember
  private tracking = ''
  private elapsed = 0
  private idle = 0
  private rotation = 0
  private tilt = 0
  distance = 1
  private chaseEye = new T.Vector3()
  private poseFrom?: { eye: T.Vector3; rotation: T.Quaternion; reference: T.Vector3 }
  private phase: 'approach' | 'fly' | 'done' = 'done'
  private snap = true
  private forward = new T.Vector3()
  notice: (msg: string) => void = () => {}
  reset: () => void = () => {}
  changed: () => void = () => {}
  constructor(
    public c: Cameras,
    public world: World,
  ) {}
  get drag() {
    return this.c.drag
  }
  set drag(v: boolean) {
    this.c.drag = v
  }
  get inside() {
    return this.mode !== 'diorama'
  }
  get angle() {
    if (this.c.active === this.c.ortho) return this.c.state.yaw
    const f = this.c.perspective.getWorldDirection(this.forward)
    return Math.atan2(-f.x, f.z)
  }
  get switching() {
    return this.pending !== null || this.phase !== 'done'
  }
  private remember() {
    const c = this.c
    this.memo = {
      pose: copy(c.tween?.to ?? c.state),
      custom: c.custom,
      preset: c.preset,
      viewport: c.w,
    }
    c.tween = undefined
  }
  async enter(mode: External) {
    const id = ++this.request
    const train = this.world.train
    if (mode === 'rail' && !train?.run.canFollow(this.world.sim.alpha)) return
    const target = mode === 'rail' ? train!.run.id : ''
    this.pending = mode
    this.changed()
    try {
      await this.world.beyond.prepare()
    } catch {
      if (id === this.request) {
        this.pending = null
        this.notice('원경을 읽지 못했습니다. 다시 선택해 주세요.')
        this.changed()
      }
      return
    }
    if (id !== this.request) return
    this.pending = null
    if (mode === 'rail' && (!train?.run.canFollow(this.world.sim.alpha) || target !== train.run.id)) {
      this.notice('선택한 열차가 구간을 벗어났습니다.')
      this.changed()
      return
    }
    if (!this.inside) this.remember()
    this.reset()
    this.tracking = target
    this.mode = mode
    this.elapsed = 0
    this.snap = true
    this.recenter()
    this.phase = 'done'
    const c = this.c,
      p = c.perspective
    p.fov = mode === 'rail' ? 50 : 60
    p.near = mode === 'deck' ? 0.29 : 0.33
    p.updateProjectionMatrix()
    if (mode === 'rail' && !reduced() && c.active === c.ortho) {
      const f = train!.run.follow(this.world.sim.alpha)
      // Keep the ortho and perspective views matched at the rear coupler.
      c.fly({
        center: new T.Vector3(...f.position).addScaledVector(U, 2.1),
        width: Math.min(204, (122 * c.w) / c.h),
        yaw: Math.atan2(-f.tangent[0], f.tangent[2]) - 0.16,
        pitch: 32 * radians,
      })
      if (c.tween) c.tween.duration = 0.39
      this.phase = 'approach'
    } else this.activate()
    this.changed()
  }
  private activate() {
    const { beyond, terrain, landmark } = this.world
    this.c.active = this.c.perspective
    terrain.base.visible = false
    beyond.toggle(true)
    landmark.interior.visible = this.mode === 'deck'
    landmark.trim.visible = !landmark.interior.visible
    landmark.panes.side = T.FrontSide
  }
  exit(msg = '') {
    this.request++
    this.pending = null
    const m = this.memo,
      c = this.c
    this.mode = 'diorama'
    this.phase = 'done'
    this.poseFrom = undefined
    if (m) {
      this.reset()
      c.active = c.ortho
      c.preset = m.preset
      c.custom = m.custom
      c.tween = undefined
      if (m.viewport !== c.w) {
        if (m.custom) m.pose.width *= c.w / m.viewport
        else m.pose = c.makePose(c.getPreset(m.preset))
      }
      c.state = m.pose
      c.apply()
      this.world.beyond.toggle(false)
      this.world.terrain.base.visible = true
      this.world.landmark.interior.visible = false
      this.world.landmark.trim.visible = true
      this.memo = undefined
    }
    if (msg) this.notice(msg)
    this.changed()
  }
  select(id: string) {
    if (this.inside || this.pending) this.exit()
    this.reset()
    this.c.go(id)
  }
  private interrupt() {
    if (this.pending) {
      this.pending = null
      this.request++
      this.changed()
    }
    if (this.phase !== 'done') {
      this.phase = 'done'
      this.poseFrom = undefined
      this.c.tween = undefined
      this.activate()
      this.snap = true
    }
  }
  recenter() {
    this.rotation = 0
    this.tilt = 0
    this.distance = 1
    this.idle = 0
    this.snap = true
  }
  zoom(k: number, x?: number, y?: number) {
    this.interrupt()
    if (!this.inside) this.c.zoom(k, x, y)
    else if (this.mode === 'rail') this.distance = clamp(this.distance * k, 0.36, 1.86)
  }
  pan(dx: number, dy: number) {
    if (this.inside) return
    this.interrupt()
    this.c.pan(dx, dy)
  }
  orbit(dx: number, dy: number) {
    this.interrupt()
    if (!this.inside) return this.c.orbit(dx, dy)
    this.idle = 0
    this.rotation -= dx * 0.0049
    this.tilt = clamp(this.tilt + dy * 0.0045, -1.05, 1.08)
  }
  private deck() {
    const p = this.c.perspective,
      a = this.c.views.anchors.deck
    p.position.set(a[0], a[1] + 1.6, a[2])
    p.rotation.set(-0.205 + this.tilt, Math.PI / 2 + 0.269 - this.rotation, 0, 'YXZ')
  }
  private follow(f: Follow, dt: number) {
    const p = this.c.perspective
    this.idle += dt
    if (this.idle > 2 && !reduced() && !this.drag) {
      const decay = Math.exp(-2.52 * dt)
      this.rotation = Math.atan2(Math.sin(this.rotation), Math.cos(this.rotation)) * decay
      this.tilt *= decay
    }
    const anchor = new T.Vector3(...f.position)
    const heading = new T.Vector3(...f.tangent)
    heading.y = 0
    heading.normalize()
    const right = heading.clone().cross(U)
    const offset = 24 * this.distance
    const pathAhead = new T.Vector3(...f.ahead(18)).sub(anchor)
    const z = anchor.z
    // Lower the boom under the barrel roof before the eye reaches either portal.
    const station = step(Math.min((z + 34) / 43, (273 + offset - z) / 44))
    const overpass = step((54 - Math.abs(z - 635)) / 28)
    const clear = 1 - Math.max(station, overpass)
    const orbitAngle = this.rotation * clear
    const back = lerp(Math.min(12 * this.distance, 16), offset, clear)
    const lookHeight = lerp(2.23, 2.94, clear)
    const boomHeight = clamp(
      lerp(4.27, 2.95 + 2.97 * Math.sqrt(this.distance), clear) + this.tilt * 8 * clear,
      1.93,
      18,
    )
    const boom = heading
      .clone()
      .multiplyScalar(-back)
      .addScaledVector(right, -(2.64 - 0.64 * step((z - 580) / 115)) * clear)
    boom.applyAxisAngle(U, -orbitAngle)
    const desired = anchor.clone().add(boom)
    desired.y = anchor.y + boomHeight
    if (this.snap) this.chaseEye.copy(desired)
    else this.chaseEye.lerp(desired, 1 - Math.exp(-6 * dt))
    this.chaseEye.y = Math.min(this.chaseEye.y, anchor.y + lerp(4.67, 20, clear))
    if (clear < 0.2) this.chaseEye.lerp(desired, 0.56)
    const eye = this.chaseEye.clone()
    const aim = anchor
      .clone()
      .addScaledVector(pathAhead, lerp(0.33, 1, clear) * Math.max(0, Math.cos(orbitAngle)))
      .addScaledVector(U, lookHeight)
    const target = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(eye, aim, U))
    if (this.phase === 'fly' && this.poseFrom) {
      const a = step(this.elapsed / 0.82),
        last = this.poseFrom
      p.position.copy(last.eye).add(anchor).sub(last.reference).lerp(eye, a)
      p.quaternion.copy(last.rotation).slerp(target, a)
      if (a >= 1) {
        this.phase = 'done'
        this.poseFrom = undefined
      }
    } else {
      p.position.copy(eye)
      if (this.snap) p.quaternion.copy(target)
      else p.quaternion.slerp(target, 1 - Math.exp(-9 * dt))
    }
    this.snap = false
  }
  tick(dt: number) {
    const c = this.c
    c.tick(dt)
    if (!this.inside) return
    const { train, sim } = this.world
    this.elapsed += dt
    if (this.mode === 'rail') {
      if (!train || this.tracking !== train.run.id || !train.run.canFollow(sim.alpha)) {
        this.exit('열차가 관람 구간을 벗어났습니다.')
        return
      }
      const f = train.run.follow(sim.alpha)
      if (this.phase === 'approach') {
        if (c.tween) {
          c.tween.to.center.fromArray(f.position).y += 2.1
          return
        }
        c.matchPerspective(50)
        this.poseFrom = {
          eye: c.perspective.position.clone(),
          rotation: c.perspective.quaternion.clone(),
          reference: new T.Vector3(...f.position),
        }
        this.phase = 'fly'
        this.elapsed = 0
        this.activate()
        // Avoid flying through the roof of the station during entry.
        if (f.position[2] > -80 && f.position[2] < 268) {
          this.phase = 'done'
          this.poseFrom = undefined
        }
      }
      this.follow(f, dt)
    } else if (this.mode === 'deck') this.deck()
    c.perspective.updateMatrixWorld()
    this.world.beyond.sky.dome.position.copy(c.perspective.position)
  }
}
