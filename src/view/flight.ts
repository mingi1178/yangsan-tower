import { towerSite } from '../world/towerSite'
import * as T from 'three'
import { clamp } from '../world/batch'
import type { Obstacles } from '../world/collision'
import type { Height, Point } from '../model'

/** Vertical field of view; portrait screens widen it to keep the sides in frame. */
export const droneFov = (aspect: number) => 55 + 10 * clamp((0.8 - aspect) * 3, 0, 1)

export class Drone {
  readonly ceiling = 5000
  readonly floor = 10
  readonly edge = 980
  readonly radius = 0.72
  position = new T.Vector3()
  private next = new T.Vector3()
  private top = new T.Vector3()
  private delta = new T.Vector3()
  private prior = new T.Vector3()
  blocked = false
  get altitude() {
    return this.position.y - this.height(this.position.x, this.position.z)
  }
  get heading() {
    return Math.atan2(towerSite.x - this.position.x, this.position.z - towerSite.z)
  }
  constructor(
    private height: Height,
    private obstacles: Obstacles,
  ) {}
  place() {
    this.position.set(184, this.height(184, -143) + 80, -143)
    this.blocked = false
  }
  private within(p: T.Vector3) {
    return (
      Math.abs(p.x) <= this.edge &&
      Math.abs(p.z) <= this.edge &&
      p.y <= this.height(p.x, p.z) + this.ceiling
    )
  }
  /** Clamp to the airspace the pan and altitude limits allow. */
  private limit(p: T.Vector3) {
    p.x = clamp(p.x, -this.edge, this.edge)
    p.z = clamp(p.z, -this.edge, this.edge)
    const ground = this.height(p.x, p.z)
    p.y = clamp(p.y, ground + this.floor, ground + this.ceiling)
    return p
  }
  /** Clear of solids, and not shut in by a roof: walls have no thickness at the centre of a floorplate. */
  private free(p: T.Vector3) {
    const o = this.obstacles
    if (o.sweep(p, p, this.radius) < 1) return false
    if (p.y >= 216) return true
    this.top.set(p.x, 216, p.z)
    return o.sweep(p, this.top, this.radius, true) === 1 || o.last !== 'roof'
  }
  /** Slide along the line from `eye` to `subject` to where it enters the airspace. */
  private approach(eye: T.Vector3, subject: T.Vector3) {
    const n = 64,
      at = (s: number) => this.position.lerpVectors(eye, subject, s)
    let i = 1
    while (i < n && !this.within(at(i / n))) i++
    let lo = (i - 1) / n,
      hi = i / n
    for (let k = 0; k < 30; k++) {
      const mid = (lo + hi) / 2
      if (this.within(at(mid))) hi = mid
      else lo = mid
    }
    at(hi)
  }
  /** Look for a free point along `dir` from `from`, in half-metre steps. */
  private probe(from: T.Vector3, dir: T.Vector3, reach: number, both = false) {
    for (let s = 0.5; s <= reach; s += 0.5) {
      if (this.free(this.limit(this.position.copy(from).addScaledVector(dir, s)))) return true
      if (both && this.free(this.limit(this.position.copy(from).addScaledVector(dir, -s)))) return true
    }
    return false
  }
  /** Begin at a viewer's eye. With a subject (a diorama pivot), an eye outside the airspace comes in
   * along the line of sight; a subject past the edge first moves 20 m inside it (the caller's vector is
   * updated). `forward` is used only without a subject. Inside a solid, look towards the subject or
   * ahead, then away from the subject, then straight up; without a subject, the nearer of ahead and
   * behind. Returns false after taking the fixed start. */
  launch(eye: T.Vector3, forward: T.Vector3, subject?: T.Vector3) {
    const finite = (v: T.Vector3) => Number.isFinite(v.x + v.y + v.z)
    if (!finite(eye) || !finite(forward) || (subject && !finite(subject))) {
      this.place()
      return false
    }
    const p = this.position.copy(eye)
    this.blocked = false
    if (subject && !this.within(p)) {
      const inward = (v: number) => (Math.abs(v) > this.edge - 20 ? Math.sign(v) * (this.edge - 20) : v)
      subject.set(inward(subject.x), subject.y, inward(subject.z))
      this.approach(eye, subject)
    }
    this.limit(p)
    if (this.free(p)) return true
    const from = this.prior.copy(p)
    const ahead = subject ? this.delta.subVectors(subject, from) : this.delta.copy(forward)
    const reach = subject ? Math.min(120, 0.75 * ahead.length()) : 60
    ahead.normalize()
    if (this.probe(from, ahead, reach, !subject)) return true
    if (subject && this.probe(from, ahead.negate(), 120)) return true
    p.copy(from)
    for (let y = from.y + 1; y <= this.height(from.x, from.z) + this.ceiling; y++) {
      p.y = y
      if (this.free(p)) return true
    }
    this.place()
    return false
  }
  private moveBy(x: number, y: number, z: number) {
    const last = this.position,
      next = this.limit(this.next.set(last.x + x, last.y + y, last.z + z))
    if (this.obstacles.sweep(last, next, this.radius) < 1) return false
    last.copy(next)
    return true
  }
  private travel(x: number, y: number, z: number) {
    // The swept radius also covers the near-plane corners. Short steps
    // let a flyer slide along a wall, climb out and resume forward flight.
    const n = Math.ceil(Math.max(1, Math.hypot(x, y, z) / 1.1))
    x /= n
    y /= n
    z /= n
    this.blocked = false
    for (let i = 0; i < n; i++) {
      this.prior.copy(this.position)
      if (this.moveBy(x, y, z)) continue
      this.blocked = true
      if (y) this.moveBy(0, y, 0)
      if (x) this.moveBy(x, 0, 0)
      if (z) this.moveBy(0, 0, z)
      if (this.obstacles.sweep(this.prior, this.position, this.radius) < 1) {
        this.position.copy(this.prior)
        break
      }
    }
  }
  step(forward: number, right: number, up: number, yaw: number, dt: number, fast = false) {
    const speed = clamp(9 + 0.225 * this.altitude, 10, 460) * (fast ? 1.9 : 1) * Math.min(0.1, dt)
    const sin = Math.sin(yaw),
      cos = Math.cos(yaw),
      f = speed / Math.max(1, Math.hypot(forward, right))
    this.travel(
      f * (forward * sin + right * cos),
      clamp(up, -1, 1) * speed * 0.71,
      f * (-forward * cos + right * sin),
    )
  }
  dolly(k: number, camera: T.PerspectiveCamera) {
    const limit = Math.max(24, this.altitude * 0.17)
    const m = clamp(-Math.log(k) * Math.max(12, this.altitude * 0.38), -limit, limit)
    const v = camera.getWorldDirection(this.delta).multiplyScalar(m)
    this.travel(v.x, v.y, v.z)
  }
}

// Each keyframe has an eye, a separate look-at and vertical field of view.
// One continuous flight skims the river, turns around the station and
// finishes with an arc around the crown seen from above.
type Key = [Point, Point, number]
const keys: Key[] = [
  [[-54, 212, 357], [-226, 2, 26], 45],
  [[-81, 164, 241], [-205, 1, 24], 44],
  [[-144, 116, 164], [-248, 5, 39], 42],
  [[-209, 91, 124], [-354, 13, 71], 40],
  [[-267, 76, 83], [-442, 17, 117], 41],
  [[-327, 55, 31], [-440, 20, 119], 41],
  [[-394, 43, -6], [-441, 20, 114], 43],
  [[-391, 49, -63], [-363, 23, 114], 44],
  [[-322, 72, -101], [-166, 38, 67], 44],
  [[-245, 89, -113], [-12, 64, 6], 44],
  [[-172, 94, -107], [0, 85, 0], 45],
  [[-102, 99, -87], [0, 107, 0], 42],
  [[-55, 114, -74], [0, 118, 0], 38],
  [[-9, 126, -66], [0, 121, 0], 36],
  [[35, 132, -51], [0, 121, 0], 35],
  [[68, 136, -22], [0, 119, 0], 37],
  [[98, 140, 22], [0, 115, 0], 41],
  [[158, 162, 99], [0, 91, 0], 45],
  [[244, 197, 193], [0, 74, 0], 45],
]
const curve = (index: 0 | 1) =>
  new T.CatmullRomCurve3(
    keys.map((k, i) => {
      const p = new T.Vector3(...k[index])
      const t = T.MathUtils.smoothstep(i, index ? 8 : 9, index ? 10 : 12)
      p.x += towerSite.x * t
      p.z += towerSite.z * t
      return p
    }),
    false,
    'catmullrom',
    0.43,
  )
const eyes = curve(0),
  aims = curve(1)
const chapters = [
  { title: '두 물길의 합류부', start: 0, still: 0.8 },
  { title: '남양산역', start: 3.2, still: 5.25 },
  { title: '양산타워', start: 8.32, still: 14.2 },
]
export class Tour {
  seconds = 0
  manual = false
  paused = false
  readonly duration = 72
  private aim = new T.Vector3()
  private verified = false
  get ratio() {
    return this.seconds / this.duration
  }
  get chapter() {
    return this.ratio * (keys.length - 1) < chapters[1].start
      ? 0
      : this.ratio * (keys.length - 1) < chapters[2].start
        ? 1
        : 2
  }
  get name() {
    return chapters[this.chapter].title
  }
  constructor(private obstacles: Obstacles) {}
  validate() {
    if (this.verified) return true
    const a = eyes.getPoint(0),
      b = new T.Vector3()
    const n = this.duration * 60
    for (let i = 1; i <= n; i++) {
      eyes.getPoint(i / n, b)
      if (Math.max(Math.abs(b.x), Math.abs(b.z)) > 980 || this.obstacles.sweep(a, b, 1.1) < 1)
        return false
      a.copy(b)
    }
    return (this.verified = true)
  }
  start(manual: boolean) {
    this.manual = manual
    this.paused = manual
    this.seconds = manual ? (chapters[0].still * this.duration) / (keys.length - 1) : 0
  }
  skip() {
    if (this.chapter === 2) return false
    const ch = chapters[this.chapter + 1]
    this.seconds = ((this.manual ? ch.still : ch.start + 0.02) * this.duration) / (keys.length - 1)
    return true
  }
  tick(dt: number, camera: T.PerspectiveCamera) {
    if (!this.paused && !this.manual) this.seconds = Math.min(this.duration, this.seconds + dt)
    const k = clamp(this.ratio, 0, 1)
    eyes.getPoint(k, camera.position)
    aims.getPoint(k, this.aim)
    camera.lookAt(this.aim)
    const i = k * (keys.length - 1),
      b = Math.min(keys.length - 2, Math.floor(i))
    camera.fov = T.MathUtils.smoothstep(i - b, 0, 1) * (keys[b + 1][2] - keys[b][2]) + keys[b][2]
    // Maintain lateral context in portrait, notably the edges of the observation rings.
    const fit = clamp(0.78 / camera.aspect, 1, 1.58)
    camera.fov = (2 * Math.atan(Math.tan((camera.fov * Math.PI) / 360) * fit) * 180) / Math.PI
    camera.updateProjectionMatrix()
    return k < 1
  }
}
