import { axis as parkAngle, court, level } from '../world/musicSite'
import { entryFrame } from '../world/towerSite'
import { Vector3 } from 'three'
import { Path } from '../sim/path'
import type { Data, Point } from '../model'
import { clamp } from '../world/batch'
import type { Obstacles } from '../world/collision'

type Walkway = { id: string; path: Path; next: string[]; limit: number }
export class Walker {
  ways = new Map<string, Walkway>()
  feet = new Vector3()
  heading = 0
  fromParking = false
  on!: Walkway
  get lobby() {
    return [
      'walk-lobby',
      'walk-forecourt',
      'walk-parking',
      'walk-ramp',
      'walk-stairs',
      'walk-landing',
    ].includes(this.on?.id)
  }
  get parking() {
    return this.on?.id === 'walk-parking'
  }
  get ramp() {
    return this.on?.id === 'walk-ramp'
  }
  get yangju() {
    return this.on?.id === 'walk-yangju'
  }
  get fountain() {
    return this.on?.id === 'walk-fountain'
  }
  get seoksan() {
    return this.on?.id === 'walk-seoksan' || this.on?.id === 'walk-cooling'
  }
  get resident() {
    return this.on?.id === 'walk-resident'
  }
  constructor(
    public data: Data,
    private obstacles: Obstacles,
  ) {
    for (const route of data.mobility.paths) {
      if (route.mode !== 'walk') continue
      const allowance = route.id === 'walk-lobby' ? 0.3 : 0.48
      this.ways.set(route.id, {
        id: route.id,
        path: new Path(route.points),
        next: route.next,
        limit: (route.width ?? 2.7) * 0.5 - allowance,
      })
    }
  }
  start(choice: string) {
    if (choice === 'parking') return this.ways.get('walk-parking')
    if (choice === 'yangju') return this.ways.get('walk-yangju')
    if (choice === 'fountain') return this.ways.get('walk-fountain')
    if (choice === 'seoksan') return this.ways.get('walk-seoksan')
    if (choice === 'resident') return this.ways.get('walk-resident')
    return this.ways.get(
      choice === 'lobby'
        ? 'walk-lobby'
        : choice === 'footbridge'
          ? 'walk-1381404489'
          : 'walk-892174888',
    )
  }
  get footbridge() {
    return this.on?.id === 'walk-1381404489'
  }
  place(choice: string) {
    this.on = this.start(choice)!
    this.fromParking = this.parking
    const p = this.on.path
    if (this.parking) {
      this.feet.fromArray(p.at(p.length - 1.65))
      this.heading = -2.104
      return
    }
    if (this.fountain) {
      this.feet.fromArray(p.at(p.length * 0.5))
      this.heading = parkAngle
      return
    }
    if (this.seoksan) {
      const s = p.length - 0.79
      const [x, , z] = p.at(s),
        [dx, , dz] = p.tangent(s)
      // The long edge of the jets should fit a narrow portrait viewport.
      const portrait = innerWidth / innerHeight < 0.54
      const offset = portrait ? 0.17 : 3.04
      this.feet.set(x - offset * dz, 0, z + offset * dx)
      this.feet.y = this.data.height(this.feet.x, this.feet.z) + 0.067
      this.heading = portrait ? -3.095 : -3.02
      return
    }
    if (this.yangju) {
      this.feet.fromArray(p.at(p.length - 0.39))
      this.heading = 1.009
      return
    }
    if (this.resident) {
      this.feet.fromArray(p.at(p.length - 0.58))
      this.heading = -0.199
      return
    }
    const lobby = this.lobby
    const [x, , z] = this.data.views.anchors.walk
    this.feet.fromArray(p.at(lobby ? p.length - 2.75 : this.footbridge ? 51 : p.project(x, z)))
    this.heading = lobby
      ? -2.2284
      : this.footbridge
        ? innerWidth / innerHeight < 0.7
          ? 1.262
          : 1.46
        : 0.192
  }
  move(forward: number, right: number, dt: number, yaw: number) {
    const v = Math.hypot(forward, right)
    if (!v || !this.on) return
    const stride = Math.min(0.15, 1.5 * dt) / Math.max(1, v)
    const x = this.feet.x + stride * (forward * Math.sin(yaw) + right * Math.cos(yaw))
    const z = this.feet.z + stride * (-forward * Math.cos(yaw) + right * Math.sin(yaw))
    if (Math.max(Math.abs(x), Math.abs(z)) > 980) return
    let best = Infinity,
      selected: Walkway | undefined,
      goal: Point | undefined
    for (const key of [this.on.id, ...this.on.next]) {
      const way = this.ways.get(key)
      if (!way) continue
      const p = way.path,
        s = p.project(x, z),
        point = p.at(s)
      const tangent = p.tangent(s, 0.4)
      if (Math.abs(tangent[1]) > Math.tan(Math.PI / 6) || Math.abs(point[1] - this.feet.y) > 0.2)
        continue
      const dx = x - point[0],
        dz = z - point[2]
      // Inside a bend, keep the requested position. Reconstructing it from
      // a smoothed normal pulls the walker back into the previous segment
      // every frame, eventually cancelling a small forward step completely.
      const end = s <= 0 || s >= p.length
      const scale = Math.min(1, way.limit / (Math.hypot(dx, dz) || 1))
      const lateral = clamp(dz * tangent[0] - dx * tangent[2], -way.limit, way.limit)
      const a = point[0] + (end ? -tangent[2] * lateral : dx * scale),
        b = point[2] + (end ? tangent[0] * lateral : dz * scale)
      const cost = Math.hypot(x - a, z - b) + 0.00001 * (dx * dx + dz * dz)
      if (cost >= best || cost > 0.24) continue
      goal = [a, point[1], b]
      selected = way
      best = cost
    }
    if (!goal || !selected) return
    if (this.lobby) {
      const [u, v] = entryFrame(goal[0], goal[2])
      if (Math.abs(u + 0.26) < 2.4 && v > 19.88 && v < 21.58) return
    }
    if (this.seoksan) goal[1] = this.data.height(goal[0], goal[2]) + 0.067
    if (this.fountain) goal[1] = court.ground + level(Math.hypot(goal[0] - court.x, goal[2] - court.z))
    // Capsule sampled at both ends and the torso. The centre-line projection
    // already clamps lateral motion against the path or parapet.
    const current = this.feet.clone(),
      target = new Vector3(...goal)
    for (const y of [0.34, 0.93, 1.5]) {
      current.y = this.feet.y + y
      target.y = goal[1] + y
      if (this.obstacles.sweep(current, target, 0.3) < 1) return
    }
    this.feet.fromArray(goal)
    this.on = selected
  }
}
