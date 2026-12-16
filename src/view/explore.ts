import { TRIAL } from '../sim/yangsanLine'
import { HALF } from '../sim/train'
import { towerSite } from '../world/towerSite'
import * as T from 'three'
import { Cameras, type Pose, reduced, radians } from './camera'
import { clamp, lerp } from '../world/batch'
import type { World } from '../world'
import type { Follow } from '../sim/path'
import { Walker } from './walk'
import { Tether } from './tether'
import { Chase } from './drive'
import { Drone, Tour, droneFov } from './flight'

const towerAim = new T.Vector3(towerSite.x, 67.4, towerSite.z)

export type Mode = 'diorama' | 'rail' | 'deck' | 'drive' | 'walk' | 'drone' | 'tour'
/** Bearings in radians east of north. The eye is at the centre of a pane,
 * independently of the heading, so a mullion never cuts the reference view. */
export const windows = {
  north: {
    name: '체육공원',
    direction: '북',
    yaw: 0,
    tilt: -0.44905,
    fov: 57.83,
    aim: [-6, 5, -213, 94],
  },
  northeast: {
    name: '다방천',
    direction: '북동',
    yaw: 45 * radians,
    tilt: -0.236,
    fov: 54.5,
    aim: [232, -3.5, -207, 106],
  },
  east: {
    name: '물류센터',
    direction: '동',
    yaw: 90 * radians,
    tilt: -0.283,
    fov: 43.48,
    aim: [521, 22, 78, 111],
  },
  southeast: {
    name: '남양산IC',
    direction: '남동',
    yaw: 135 * radians,
    tilt: -0.349,
    fov: 46.2,
    aim: [346.92, 4.4, 333.19, 48],
  },
  south: {
    name: '석산리',
    direction: '남',
    yaw: 180 * radians,
    tilt: -0.212,
    fov: 56.32,
    aim: [103, 32, 337, 106],
  },
  southwest: {
    name: '고속도로',
    direction: '남서',
    yaw: 225 * radians,
    tilt: -0.10922,
    fov: 60.39,
    aim: [-135, 53, 170, 117],
  },
  west: {
    name: '남양산역',
    direction: '서',
    yaw: 270 * radians,
    tilt: -0.151,
    fov: 56.47,
    aim: [-432, 12, 120, 96],
  },
  northwest: {
    name: '양산천',
    direction: '북서',
    yaw: 315 * radians,
    tilt: -0.261,
    fov: 54,
    aim: [-286, 6.95, -297, 135],
  },
} as const
export type DeckWindow = keyof typeof windows
type External = Exclude<Mode, 'diorama'>
type Remember = { pose: Pose; custom: boolean; preset: string; viewport: number; height: number }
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
  deckWindow: DeckWindow = 'west'
  tracking = ''
  readonly walker: Walker
  readonly chase: Chase
  readonly drone: Drone
  readonly tour: Tour
  private heading = 0
  private strideYaw = 0
  private strideEye: Tether
  private rear = new T.Vector3()
  private strideTargets = [new T.Vector3(), new T.Vector3()]
  get pedestrian() {
    return this.mode === 'walk' ? this.world.crowd.byId.get(this.tracking) : undefined
  }
  get car() {
    return this.world.traffic.find(this.tracking)
  }
  private elapsed = 0
  private idle = 0
  private rotation = 0
  private tilt = 0
  private autoTilt = false
  private subject = new T.Vector3()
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
  ) {
    this.walker = new Walker(c.data, world.obstacles)
    this.strideEye = new Tether(world.obstacles, 0.19)
    this.chase = new Chase(world.obstacles)
    this.drone = new Drone(c.data.height, world.obstacles)
    this.tour = new Tour(world.obstacles)
  }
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
    if (this.c.onBoard) return this.c.state.yaw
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
      height: c.h,
    }
    c.tween = undefined
  }
  async enter(mode: External, choice = '') {
    const train = this.world.findTrain(choice)
    if (
      mode === 'rail' &&
      (!train?.run.canFollow(this.world.sim.alpha) || (choice && choice !== train.run.id))
    )
      return this.notice('다음 도시철도를 기다려 주세요.')
    if (mode === 'tour' && !this.tour.validate()) {
      this.notice('투어 경로에 장애물이 있어 출발할 수 없습니다.')
      return
    }
    const person = mode === 'walk' ? this.world.crowd.byId.get(choice) : undefined
    if (mode === 'walk' && !person && !this.walker.start(choice)) return
    const traffic = this.world.traffic
    const target =
      mode === 'rail'
        ? train!.run.id
        : mode === 'drive'
          ? choice || traffic.choices()[0]?.car?.id || ''
          : (person?.id ?? '')
    if (mode === 'drive' && !traffic.find(target)?.canFollow) {
      this.notice('선택한 차량이 구간을 벗어났습니다.')
      this.changed()
      return
    }
    const id = ++this.request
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
      this.notice('선택한 도시철도가 구간을 벗어났습니다.')
      this.changed()
      return
    }
    if (mode === 'drive' && !traffic.find(target)?.canFollow) {
      this.notice('선택한 차량이 구간을 벗어났습니다.')
      this.changed()
      return
    }
    if (!this.inside) this.remember()
    this.reset()
    this.tracking = target
    this.world.fleet.select(mode === 'drive' ? target : '')
    if (mode === 'walk' && !person) this.walker.place(choice)
    if (mode === 'deck') this.deckWindow = 'west'
    if (mode === 'tour') this.tour.start(reduced())
    const flying = this.mode === 'drone'
    this.mode = mode
    this.elapsed = 0
    this.snap = true
    if (mode !== 'drone') this.recenter()
    else if (!flying) this.takeOff()
    this.phase = 'done'
    const c = this.c,
      p = c.perspective
    p.fov = mode === 'rail' ? 50 : mode === 'walk' ? (this.walker.lobby ? 54.1 : 65) : 60
    if (mode === 'drone') p.fov = droneFov(p.aspect)
    p.near = mode === 'walk' || mode === 'drive' ? 0.14 : mode === 'deck' ? 0.29 : 0.33
    p.updateProjectionMatrix()
    if ((mode === 'rail' || mode === 'drive') && !reduced() && c.onBoard) {
      const f = (mode === 'rail' ? train!.run : this.car!).follow(this.world.sim.alpha)
      // Align the chase view with the diorama at the rear coupler.
      c.fly({
        center: new T.Vector3(...f.position).addScaledVector(U, 2.1),
        width: Math.min(204, (122 * c.w) / c.h),
        yaw: Math.atan2(-f.tangent[0], f.tangent[2]) - 0.16,
        pitch: 32 * radians,
      })
      if (c.tween) {
        c.tween.duration = 0.39
        c.tween.entryFov = mode === 'rail' ? 50 : 55 + 15 * clamp(f.speedMps / 25, 0, 1)
      }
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
    this.tracking = ''
    this.world.fleet.select('')
    this.phase = 'done'
    this.poseFrom = undefined
    if (m) {
      this.reset()
      c.active = c.ortho
      c.preset = m.preset
      c.custom = m.custom
      c.tween = undefined
      if (m.viewport !== c.w || m.height !== c.h) {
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
    this.autoTilt = this.mode === 'drone'
    if (this.autoTilt) {
      this.subject.copy(towerAim)
      this.heading = this.drone.heading
      this.lookDown()
    }
    this.distance = 1
    this.idle = 0
    this.snap = true
  }
  private lookDown() {
    const { x, y, z } = this.drone.position
    // While climbing from the start, keep the start pivot (the tower after align) in frame.
    // A manual pitch takes over until the viewer presses the align button again.
    const s = this.subject
    this.tilt = Math.atan2(s.y - y, Math.hypot(x - s.x, z - s.z))
  }
  /** Start a flight from the view on screen. A diorama view keeps its pivot centred, at the same scale
   * where that eye lies in the airspace. */
  private takeOff() {
    const c = this.c,
      v = c.perspective
    const subject = c.onBoard ? this.subject.copy(c.state.center) : undefined
    const eye = subject ? c.matchEye(droneFov(c.w / c.h)) : v.position
    if (!this.drone.launch(eye, v.getWorldDirection(new T.Vector3()), subject)) {
      this.notice('현재 시점에서 출발할 수 없어 기본 위치에서 시작합니다.')
      return this.recenter()
    }
    this.rotation = 0
    this.distance = 1
    this.idle = 0
    this.autoTilt = !!subject
    if (subject) {
      const { x, z } = this.drone.position
      // Straight above the pivot there is no bearing; keep the view's own.
      this.heading =
        Math.hypot(subject.x - x, subject.z - z) > 0.01
          ? Math.atan2(subject.x - x, z - subject.z)
          : c.state.yaw + Math.PI
      this.lookDown()
    } else {
      const e = new T.Euler().setFromQuaternion(v.quaternion, 'YXZ')
      this.heading = -e.y
      this.tilt = e.x
    }
  }
  zoom(k: number, x?: number, y?: number) {
    if (this.mode === 'tour') return this.exit()
    this.interrupt()
    if (this.pedestrian) {
      this.distance = clamp(this.distance * k, 0.68, 2.35)
      return
    }
    if (this.mode === 'drone') return this.drone.dolly(k, this.c.perspective)
    if (!this.inside) this.c.zoom(k, x, y)
    else if (this.mode === 'deck') this.zoomWindow(k, x, y)
    else if (this.mode === 'drive') this.distance = clamp(this.distance * k, 0.65, 2.6)
    else if (this.mode === 'rail') this.distance = clamp(this.distance * k, 0.36, 1.86)
  }
  pan(dx: number, dy: number) {
    if (this.mode === 'tour') return this.exit()
    if (this.inside) return
    this.interrupt()
    this.c.pan(dx, dy)
  }
  /** Drag the scene under the cursor. Leave two-finger pinch behaviour unchanged. */
  dragMove(dx: number, dy: number) {
    if (!this.inside) return this.pan(dx, dy)
    this.interrupt()
    // Subdivide long pointer jumps so the same obstacle and path checks as WASD
    // apply at both high and low mouse polling rates.
    const dt = (Math.hypot(dx, dy) / this.c.h) * (this.mode === 'walk' ? 2.4 : 3.2)
    const n = Math.ceil(dt / 0.1)
    for (let i = 0; i < n; i++) this.move(dy, -dx, 0, dt / n)
  }
  orbit(dx: number, dy: number, mouse = false) {
    if (this.mode === 'tour') return this.exit()
    this.interrupt()
    if (!this.inside) return this.c.orbit(dx, dy)
    this.idle = 0
    // An orbit moves the eye around a subject. A look-around turns in place.
    const orbiting = this.mode === 'rail' || this.mode === 'drive' || this.pedestrian
    // A mouse turns the drone towards the drag, as the arrow keys do. A finger and the walk
    // still drag the scenery.
    const steer = mouse && this.mode === 'drone' ? -1 : 1
    const speed =
      this.mode === 'deck' ? (2 * this.windowScale() * this.distance) / (this.c.h * 0.0049) : 1
    this.rotation += dx * (orbiting ? 0.0049 : -0.0049) * speed * steer
    if (dy !== 0) this.autoTilt = false
    this.tilt = clamp(
      this.tilt + dy * 0.0045 * speed * steer,
      this.mode === 'drone' ? -Math.PI / 2 : -1.05,
      this.mode === 'drone' ? Math.PI / 2 : 1.08,
    )
  }
  move(forward: number, right: number, up: number, dt: number, fast = false) {
    if (this.mode === 'drone') {
      this.drone.step(forward, right, up, this.heading + this.rotation, dt, fast)
      if (this.autoTilt && up) this.lookDown()
    }
    if (this.mode === 'walk' && !this.pedestrian)
      this.walker.move(forward, right, dt, this.walker.heading + this.rotation)
  }
  private stroll(dt: number) {
    const person = this.pedestrian!
    const sim = this.world.sim
    const pose = person.way.sample(person.start + person.way.speed * (sim.elapsed + sim.remainder))
    const a = Math.atan2(pose.dx, -pose.dz)
    const difference = a - this.strideYaw
    this.strideYaw = this.snap
      ? a
      : this.strideYaw +
        Math.atan2(Math.sin(difference), Math.cos(difference)) * (1 - Math.exp(-6 * dt))
    const yaw = this.strideYaw + this.rotation
    const p = this.c.perspective
    const anchor = this.forward.set(pose.x, pose.y + 1.08 * person.scale, pose.z)
    const back = (person.way.cycling ? 4.55 : 3.94) * this.distance
    const eye = this.chaseEye
      .set(
        -Math.sin(yaw) * back,
        Math.max(0.05, (1.12 + this.tilt * 2.65) * Math.sqrt(this.distance)),
        Math.cos(yaw) * back,
      )
      .add(anchor)
    this.rear.set(-Math.sin(this.strideYaw), 0, Math.cos(this.strideYaw))
    this.strideTargets[0].copy(anchor).y += 0.37 * person.scale
    this.strideTargets[1].copy(anchor).y -= 0.34 * person.scale
    this.strideEye.update(anchor, eye, this.rear, Math.sqrt(1.24), this.snap, dt, {
      body: this.strideTargets,
    })
    this.snap = false
    p.position.copy(this.strideEye.eye)
    p.lookAt(anchor)
  }
  private walk() {
    const p = this.c.perspective
    const fov = this.walker.fromParking
      ? clamp((2 * Math.atan(0.705 / p.aspect)) / radians, 59, 97)
      : this.walker.seoksan
        ? clamp((2 * Math.atan(0.766 / p.aspect)) / radians, 48, 99)
        : this.walker.fountain
          ? clamp((2 * Math.atan(1.117 / p.aspect)) / radians, 53, 95)
          : this.walker.yangju
            ? clamp((2 * Math.atan(1.096 / p.aspect)) / radians, 55, 99)
            : this.walker.resident
              ? clamp((2 * Math.atan(0.828 / p.aspect)) / radians, 58, 95)
              : this.walker.lobby
                ? clamp((2 * Math.atan(0.458 / p.aspect)) / radians, 54.1, 99)
                : 65
    if (p.fov !== fov) {
      p.fov = fov
      p.updateProjectionMatrix()
    }
    p.position.copy(this.walker.feet).y += 1.7
    p.rotation.set(
      (this.walker.fromParking
        ? -0.043
        : this.walker.fountain
          ? 0.106
          : this.walker.yangju
            ? 0.125
            : this.walker.resident
              ? 0.197
              : this.walker.lobby
                ? 0.126
                : this.walker.footbridge
                  ? 0.049
                  : -0.031) + this.tilt,
      -this.walker.heading - this.rotation,
      0,
      'YXZ',
    )
  }
  changeWindow(id: DeckWindow) {
    if (this.mode !== 'deck') return
    this.deckWindow = id
    this.recenter()
    this.deck()
  }
  private windowScale() {
    const { fov } = windows[this.deckWindow]
    const fit = Math.min(1, 1.64 / this.c.perspective.aspect)
    return Math.tan(fov * radians * 0.5) * fit
  }
  // Preserve the bearing AND the elevation of the ray under the mouse or
  // pinch centre. Merely narrowing the FOV loses small, off-axis subjects.
  private zoomWindow(k: number, x = this.c.w / 2, y = this.c.h / 2) {
    const next = clamp(this.distance * k, 0.078, 1.25)
    const u = (2 * x - this.c.w) / this.c.h,
      v = 1 - (2 * y) / this.c.h
    const a = this.windowScale() * this.distance,
      b = this.windowScale() * next
    const { tilt } = windows[this.deckWindow]
    const theta = this.tilt + tilt
    const h = (Math.sin(theta) + v * a * Math.cos(theta)) / Math.hypot(1, a * u, a * v)
    const beta =
      Math.asin(clamp((h * Math.hypot(1, b * u, b * v)) / Math.hypot(1, b * v), -1, 1)) -
      Math.atan(v * b)
    const delta = (f: number, t: number) => Math.atan2(u * f, Math.cos(t) - v * f * Math.sin(t))
    if (Math.abs(theta) < 1.48 && Math.abs(beta) < 1.48) {
      this.rotation += delta(a, theta) - delta(b, beta)
      this.tilt = beta - tilt
    }
    this.distance = next
  }
  inspectWindow() {
    if (this.mode !== 'deck') return
    this.recenter()
    this.deck()
    const {
      yaw,
      tilt,
      aim: [x, y, z, span],
    } = windows[this.deckWindow]
    const v = this.c.perspective
    const target = new T.Vector3(x, y, z).sub(v.position)
    this.rotation = Math.atan2(target.x, -target.z) - yaw
    this.tilt = Math.asin(target.y / target.length()) - tilt
    this.distance = clamp(
      span / (2 * target.length() * this.windowScale() * clamp(v.aspect, 0.75, 1)),
      0.078,
      1,
    )
    this.deck()
  }
  private deck() {
    const p = this.c.perspective,
      a = this.c.views.anchors.deck
    const { yaw, tilt } = windows[this.deckWindow]
    // Rotate the reference eye around the shaft by six window bays per
    // compass step. A pane's centre is slightly offset from its bearing.
    const offset = yaw - windows.west.yaw
    const x = a[0] - towerSite.x,
      z = a[2] - towerSite.z
    const cos = Math.cos(offset),
      sin = Math.sin(offset)
    p.position.set(towerSite.x + x * cos - z * sin, a[1] + 1.6, towerSite.z + x * sin + z * cos)
    const view = (2 * Math.atan(this.windowScale() * this.distance)) / radians
    // Zoomed views face through the clear part of the window. Shift the
    // near plane outward only there, resolving centimetre-scale road signs
    // hundreds of metres away while keeping the interior visible on turns.
    const near =
      0.29 +
      3.2 *
        clamp((26 - view) / 14, 0, 1) *
        clamp((Math.cos(this.rotation) - 0.8) * 9, 0, 1) *
        clamp((0.72 - Math.abs(tilt + this.tilt)) * 7, 0, 1)
    if (p.fov !== view || p.near !== near) {
      p.fov = view
      p.near = near
      p.updateProjectionMatrix()
    }
    p.rotation.set(tilt + this.tilt, -yaw - this.rotation, 0, 'YXZ')
  }
  private follow(f: Follow, dt: number) {
    const p = this.c.perspective
    this.idle += dt
    if (this.idle > 2 && !reduced() && !this.drag) {
      const decay = Math.exp(-2.52 * dt)
      this.rotation = Math.atan2(Math.sin(this.rotation), Math.cos(this.rotation)) * decay
      this.tilt *= decay
    }
    if (this.mode === 'drive') {
      const v = this.car!
      const fov = reduced() ? 60 : 55 + 15 * clamp(f.speedMps / 25, 0, 1)
      if (Math.abs(p.fov - fov) > 0.001) {
        p.fov = fov
        p.updateProjectionMatrix()
      }
      const chase = this.chase
      const sideways = Math.abs(Math.sin(this.rotation))
      const scale =
        clamp(Math.sqrt(0.86 / p.aspect), 1, 1.49) *
        (1 + (sideways * (v.half > 3 ? 0.31 : 0.12)) / Math.max(0.54, p.aspect))
      chase.update(v, f, this.rotation, this.tilt, this.distance * scale, this.snap, dt, p.aspect)
      if (this.phase === 'fly' && this.poseFrom) {
        const from = this.poseFrom,
          eye = from.eye
            .clone()
            .add(new T.Vector3(...f.position))
            .sub(from.reference)
        const a = step(this.elapsed / 0.82)
        if (a < 1 && this.world.obstacles.sweep(eye, chase.eye, 0.25) === 1) {
          p.position.lerpVectors(eye, chase.eye, a)
          p.quaternion.copy(from.rotation).slerp(chase.rotation, a)
          this.snap = false
          return
        }
        this.phase = 'done'
        this.poseFrom = undefined
      }
      p.position.copy(chase.eye)
      p.quaternion.copy(chase.rotation)
      this.snap = false
      return
    }
    const anchor = new T.Vector3(...f.position)
    const heading = new T.Vector3(...f.tangent)
    heading.y = 0
    heading.normalize()
    const right = heading.clone().cross(U)
    const trial = f.pathId === TRIAL
    const narrow = trial ? clamp(1 - p.aspect, 0, 0.68) : 0
    const offset = trial ? 11.2 + 11.5 * this.distance + 12.5 * narrow : 24 * this.distance
    const pathAhead = new T.Vector3(...f.ahead(trial ? 4.5 : 18)).sub(anchor)
    const z = anchor.z
    // Lower the boom under the barrel roof before the eye reaches either portal.
    const station = step(Math.min((z + 34) / 43, (273 + offset - z) / 44))
    const overpass = step((54 - Math.abs(z - 635)) / 28)
    const clear = 1 - Math.max(station, overpass)
    // Keep a low camera out of the neighbouring consist while it passes.
    // Use projected car centres so both directions and curved sections work.
    let separation = Infinity
    for (const t of this.world.trains) {
      if (t.run.id === this.tracking) continue
      const other = t.run.path.at(t.run.sample(this.world.sim.alpha))
      separation = Math.min(separation, Math.hypot(other[0] - anchor.x, other[2] - anchor.z) - HALF)
    }
    const passing = step((separation - offset - 9) / 51)
    const lateral = clear * passing
    const orbitAngle = this.rotation * lateral
    const back = lerp(Math.min(12 * this.distance, 16), offset, clear)
    const lookHeight = trial ? 1.98 : lerp(2.23, 2.94, clear)
    const boomHeight = clamp(
      lerp(4.27, 2.95 + 2.97 * Math.sqrt(this.distance), clear) + this.tilt * 8 * clear,
      trial ? 3.57 : 1.93,
      18,
    )
    // Retain a small line-side offset or the contact wire crosses the cab.
    const sideOffset = trial
      ? 4.48 - narrow * 2.01
      : lerp(1.22, 2.64 - 0.64 * step((z - 580) / 115), passing)
    const boom = heading
      .clone()
      .multiplyScalar(-back)
      .addScaledVector(right, -sideOffset * clear)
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
    const { sim } = this.world
    const train = this.mode === 'rail' ? this.world.findTrain(this.tracking) : undefined
    this.elapsed += dt
    if (this.mode === 'rail' || this.mode === 'drive') {
      const rail = this.mode === 'rail'
      if (
        rail
          ? !train || this.tracking !== train.run.id || !train.run.canFollow(sim.alpha)
          : !this.car?.canFollow
      ) {
        this.exit(rail ? '도시철도가 관람 구간을 벗어났습니다.' : '차량이 관람 구간을 벗어났습니다.')
        return
      }
      const f = (rail ? train!.run : this.car!).follow(sim.alpha)
      if (this.phase === 'approach') {
        if (c.tween) {
          c.tween.to.center.fromArray(f.position).y += 2.1
          if (!rail) c.tween.entryFov = 55 + 15 * clamp(f.speedMps / 25, 0, 1)
          return
        }
        c.matchPerspective(rail ? 50 : 55 + 15 * clamp(f.speedMps / 25, 0, 1))
        this.poseFrom = {
          eye: c.perspective.position.clone(),
          rotation: c.perspective.quaternion.clone(),
          reference: new T.Vector3(...f.position),
        }
        this.phase = 'fly'
        this.elapsed = 0
        this.activate()
        // Avoid flying through the roof of the station during entry.
        if (rail && f.position[2] > -80 && f.position[2] < 268) {
          this.phase = 'done'
          this.poseFrom = undefined
        }
      }
      this.follow(f, dt)
    } else if (this.mode === 'deck') this.deck()
    else if (this.pedestrian) this.stroll(dt)
    else if (this.mode === 'walk') this.walk()
    else if (this.mode === 'drone') {
      const fov = droneFov(c.perspective.aspect)
      const altitude = this.drone.altitude
      // Bring the near plane out as the city recedes to preserve depth-buffer
      // precision between road decks, markings and the ground at kilometre scale.
      const near = clamp((altitude - 215) * 0.19, 0.33, 180)
      this.world.beyond.fog.density = 0.000212 / Math.hypot(1, Math.max(0, altitude - 250) / 1960)
      if (c.perspective.fov !== fov || c.perspective.near !== near) {
        c.perspective.near = near
        c.perspective.fov = fov
        c.perspective.updateProjectionMatrix()
      }
      c.perspective.position.copy(this.drone.position)
      c.perspective.rotation.set(this.tilt, -this.heading - this.rotation, 0, 'YXZ')
    } else if (this.mode === 'tour') {
      if (reduced() && !this.tour.manual) {
        this.tour.manual = true
        this.tour.paused = true
      }
      if (!this.tour.tick(dt, c.perspective)) return this.exit('투어를 마쳤습니다.')
    }
    c.perspective.updateMatrixWorld()
    this.world.beyond.sky.dome.position.copy(c.perspective.position)
  }
}
