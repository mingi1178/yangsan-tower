import type { BusService } from '../model'

const ease = (x: number) => {
  const f = Math.max(0, Math.min(1, x))
  return f * f * (3 - 2 * f)
}

// Service stops are measured from the start of the itinerary, so entering
// the next lane cannot advance an unserved call or reset a dwell timer.
export class BusTrip {
  index = 0
  elapsed = 0
  dwell = 0
  door = 0
  previous = 0

  constructor(
    public service: BusService,
    public serial: number,
  ) {}

  get next() {
    return this.service.calls[this.index]
  }
  get line() {
    return this.service.line
  }
  get label() {
    return this.line + '번'
  }
  get boarding() {
    return this.dwell > 0
  }

  // Keep the geometric path independent of the current door state. The
  // follow camera samples behind and ahead, including after departure.
  shift(d: number) {
    for (const call of this.service.calls) {
      const delta = d - call.sM
      const a = Math.abs(delta)
      if (a > 70) continue
      // A tangent profile at the stopping line keeps the trailing
      // corner inside the bay while the nose turns out into traffic.
      // 5139 stands behind the zebra of 1500221266, where the kerb draws in by 1.6 m 20 to 40 m before the
      // stop; a short turn-out keeps the bus inside it.
      const reach = call.bay
        ? call.bay > 2.5
          ? 48.5
          : 32
        : call.id === 3411 || call.id === 5139
          ? 32
          : Math.min(61, 18 + call.shift * 7.2)
      return call.shift * ease(1 - a / reach)
    }
    return 0
  }
  // Called every fixed step, even when boxed in at a signal or behind
  // another bus. Open only after the whole vehicle has come to rest.
  tick(d: number, speed: number, dt: number) {
    this.previous = this.door
    const next = this.next
    if (!next || next.sM - d > 0.0001 || speed > 0.001) return
    if (!this.boarding) this.dwell = 6.7 + ((next.id + this.serial) % 7) * 0.55
    this.elapsed += dt
    const remaining = this.dwell - this.elapsed
    this.door = ease((Math.min(this.elapsed, remaining) - 0.36) / 0.78)
    if (remaining <= 0) {
      this.index++
      this.dwell = this.elapsed = this.door = 0
    }
  }
}

// State belongs to the platform, not to the camera or the visual LOD.
// Use the same fixed-step clock as the doors, even with rendering paused.
export class Queue {
  passenger: number
  arrival?: BusTrip
  newcomer = -1
  constructor(public id: number) {
    this.passenger = this.id % 4 ? this.id : -1
  }
  visit(bus: BusTrip) {
    if (!bus.boarding) {
      this.passenger = this.newcomer
      this.arrival = undefined
      return
    }
    if (this.arrival === bus) return
    this.arrival = bus
    const seed = bus.serial + this.id * 3
    this.newcomer = seed % 5 ? seed : -1
  }
}

type Gait = (
  seed: number,
  along: number,
  out: number,
  bearing: number,
  walk: number,
  stride: number,
) => void
// The waiting spot is just behind the tactile band. Walk parallel to
// the kerb until aligned with the door, then step onto the extended sill.
export function boarding(queue: Queue, lag: number, pose: Gait) {
  const t = queue.arrival ? Math.max(0, queue.arrival.elapsed - lag) : 0
  const stand = (v: number) => 1.48 + (v % 7) * 0.091
  const angle = (v: number) => -1.79 - (v % 4) * 0.254
  const current = queue.passenger
  if (current >= 0) {
    const u = stand(current)
    const dist = Math.max(0, (t - 0.53) * 1.242),
      across = dist - (3.944 - u)
    if (across < 2.08) {
      const turn = ease((across + 0.35) / 0.64)
      const facing = angle(current) * (1 - ease((t - 0.17) / 0.45)) - (turn * Math.PI) / 2
      pose(
        current,
        u + Math.min(3.944 - u, dist),
        0.83 - Math.max(0, across),
        facing,
        dist,
        ease(dist / 0.27),
      )
    }
  }
  const next = queue.newcomer
  if (queue.arrival && next >= 0 && t > 1.23) {
    const u = stand(next)
    const dist = (t - 1.23) * 1.238
    const end = 2.08 + u + 0.571
    const turn = ease((dist - 1.79) / 0.58)
    const facing = ((1 - turn) * Math.PI) / 2 + angle(next) * ease((dist - end + 0.084) / 0.56)
    pose(
      next,
      Math.min(u, Math.max(0, dist - 2.08) - 0.571),
      Math.min(0.83, dist - 1.25),
      facing,
      dist,
      ease((end - dist) / 0.34),
    )
  }
}
