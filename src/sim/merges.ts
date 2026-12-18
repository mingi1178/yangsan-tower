// Zipper merges. A merge zone has two gates (one per approach) that cross each other. Instead of letting one car at a
// time hold the whole zone, the cars are put in one order by how soon they reach the merge point, and each one follows the
// one admitted before it by its distance to that point, so the two streams interleave without anyone stopping early.
import type { Gate, Lane, Passage, Vehicle } from './traffic'
import { iidm } from './driver'
import { STEP } from './path'

/** A minor approach car that has stood this long (s) is let in before the ranking by arrival time. */
export const STARVE = 8
/** An admitted car that has stood this long (s) before its line gives its place back to a standing car that is nearer the merge point. */
export const REVOKE = 5
/**
 * A head of the minor or an equal approach that has stood this long (s) within 10 m of its line may hold the zone's
 * reservation (see pickHolder): while only the car admitted last keeps it out, no car that is not nearer the merge
 * point is admitted ahead of it, so none becomes the car it has to follow. The promise has limits: it is for the one
 * head that has waited longest; it is off while the car admitted last has stood LAST_STUCK s since its admission; and it
 * holds only while every other head can still stop at 2.5 m/s2, so a fast car braking for its line from motorway speed
 * can pass a holder; a holder that stands back from its line (up to 10 m) keeps out only the cars that are not nearer
 * by their centre.
 */
export const HOLD = STARVE
/**
 * A major head holds it sooner: a driver on the priority road who stands at the line is not passed again and again by the
 * cars of the side road. With 8 s for every head, the stops at into-s (8 h, 7 seeds) came to 1.165 times the earlier base's,
 * with 4 s for the major head 1.007 times, and into-school keeps the stop-seconds it had before the reservation.
 */
export const HOLD_MAJOR = 4
/**
 * The reservation is not kept while the car admitted last has stood this long (s) since its admission: that car is held by
 * something else. Time it stood before its admission does not count: a car admitted from a standstill is not stuck yet.
 */
export const LAST_STUCK = 2
/** Speed difference (m/s) from which the faster approach is the major one when the data does not say. */
export const PRIORITY_GAP = 1.5

export type Rank = 'major' | 'minor' | 'equal'
export interface MergeZone {
  id: string
  gates: Gate[]
  /** Cars admitted in order, newest last, and not yet past the merge point. */
  order: { v: Vehicle; turn: Passage; at?: number }[]
  /** Smallest gap (m) to the car in front at the merge point seen within 40 m of it, report only. */
  gapMin: number
  /** Ticks seen, the clock of the admissions (an entry of the order is stamped with it; a test entry has no stamp). */
  ticks: number
}
/** A car admitted to a zone, with the passage it was admitted for. */
type Admitted = MergeZone['order'][number]

/** The merge point of a passage: the end of the entering lane, measured along the car's own route. */
export function mergePoint(turn: Passage): number {
  return (turn.mp ??= turn.line - turn.gate.sM + turn.gate.enterLen)
}

/** Build the merge zones. Sets rank and feed on each merge gate and empties its blockers (the order replaces them). */
export function setupMerges(gates: Map<string, Gate>, lanes: Map<string, Lane>): MergeZone[] {
  const by = new Map<string, Gate[]>()
  for (const g of gates.values()) {
    if (g.signal) continue
    let list = by.get(g.zone)
    if (!list) by.set(g.zone, (list = []))
    list.push(g)
  }
  const zones: MergeZone[] = []
  for (const [id, list] of by) {
    const speed = list.map((g) => lanes.get(g.enter)!.source.speedMps)
    let rank: Rank[]
    if (list.every((g) => g.priority)) rank = list.map((g) => g.priority!)
    else if (list.length === 2 && Math.abs(speed[0] - speed[1]) >= PRIORITY_GAP)
      rank = speed.map((s, i) => (s > speed[1 - i] ? 'major' : 'minor'))
    else rank = list.map(() => 'equal')
    const zone: MergeZone = { id, gates: list, order: [], gapMin: Infinity, ticks: 0 }
    list.forEach((g, i) => {
      const enter = lanes.get(g.enter)!
      g.blockers = []
      g.rank = rank[i]
      g.mz = zone
      g.enterLen = enter.length
      g.feed = [enter, ...[...lanes.values()].filter((q) => q.next.includes(enter))]
    })
    zones.push(zone)
  }
  return zones
}

interface Head {
  v: Vehicle
  turn: Passage
  g: Gate
  dist: number
  /** Distance of the car's centre to the merge point (the order of the zipper, and the gap between two cars). */
  D: number
  /** Distance of the car's front to the merge point (which car is nearer, whatever the lengths). */
  Df: number
  near: boolean
  starving: boolean
  /** Holds the zone's reservation (see pickHolder). */
  holds: boolean
  eta: number
}

/** The first car of each approach that is not admitted yet. */
function buildHeads(z: MergeZone, heads: Head[]) {
  heads.length = 0
  for (const g of z.gates) {
    let best: Head | undefined
    for (const lane of g.feed) {
      for (let i = lane.cars.length - 1; i >= 0; i--) {
        const v = lane.cars[i],
          turn = v.turns[v.nextGate]
        if (turn?.gate !== g || v.adm === turn) continue
        const D = mergePoint(turn) - v.d
        if (!best || D < best.D) {
          const x = v.speed,
            d = v.drv,
            dist = turn.line - v.d - v.half,
            reach = Math.max(30, 1 + x * d.T + (x * x) / (2 * d.sqrtAB) + 10)
          best = {
            v,
            turn,
            g,
            dist,
            D,
            Df: D - v.half,
            near: dist <= reach,
            starving: g.rank === 'minor' && v.waiting >= STARVE,
            holds: false,
            eta: D / Math.max(3, x) + (g.rank === 'minor' ? 1.5 : 0) - v.waiting,
          }
        }
        break
      }
    }
    if (best) heads.push(best)
  }
}

/** Can h hold the reservation: near (a candidate), standing within 10 m of its line, having waited long enough. */
function mayHold(h: Head) {
  return (
    h.near &&
    h.v.speed < 0.5 &&
    h.v.waiting >= (h.g.rank === 'major' ? HOLD_MAJOR : HOLD) &&
    h.dist <= 10
  )
}

/** The reservation's order, strict and total: the longer wait, then the smaller front distance, then the smaller id. */
function holdsBefore(a: Head, b: Head) {
  if (a.v.waiting !== b.v.waiting) return a.v.waiting > b.v.waiting
  if (a.Df !== b.Df) return a.Df < b.Df
  // The id is the text car-N, so car-10 comes before car-9: any order will do as long as it is total.
  return a.v.id < b.v.id
}

/**
 * The one head that holds the reservation, marked by its holds flag: the first by holdsBefore of the heads that
 * mayHold, so two heads never both hold it. Nothing holds it while the car admitted last is itself stuck: whatever
 * stops that car (a pinch claim, a fork window) may need a farther car to go first, and the revoke path then decides
 * as before.
 */
function pickHolder(heads: Head[], last: Admitted | undefined, ticks: number) {
  if (
    last &&
    last.v.waiting >= LAST_STUCK &&
    (ticks - (last.at ?? -Infinity)) * STEP >= LAST_STUCK - 1e-9
  )
    return undefined
  let best: Head | undefined
  for (const h of heads) if (mayHold(h) && (!best || holdsBefore(h, best))) best = h
  if (best) best.holds = true
  return best
}

const stood = (h: Head) => h.v.speed < 0.5 && h.v.waiting >= REVOKE

/** Is the car c clear of the car admitted last: the gap across the streams and the following deceleration. */
function clearOfLast(c: Head, last: Admitted | undefined) {
  if (!last) return true
  const cd = c.v.drv
  const cross = last.turn.gate !== c.g
  const gap = c.D - (mergePoint(last.turn) - last.v.d) - c.v.half - last.v.half
  // Across the streams the bound on the virtual leader (gap - 1.8 per tick) must also leave room for one tick of travel.
  const need = cross ? Math.max(cd.s0 + 0.5, 1.8 + c.v.speed * STEP) : 0
  return (
    gap >= need &&
    iidm(c.v.speed, c.v.freeSpeed(c.v.lane), gap, last.v.speed, cd, cd.s0, cd.T) >= -Math.min(cd.b, 2)
  )
}

/**
 * Can the car c be admitted without forcing another head into a hard stop (the other heads; the car admitted last is
 * clearOfLast's). A head nearer the merge point than c must be able to stop. A farther head must be able to follow c;
 * failing that it must at least be able to stop, and that is enough only when c starves or holds the reservation, when
 * that head holds it (it stands, and the guard in admitFrom keeps its turn), or when that head is not near yet.
 */
function clearOfHeads(c: Head, heads: Head[], taken?: Set<Vehicle>) {
  for (const o of heads) {
    // A car that just gave its place back stands and follows the car that is admitted now.
    if (o === c || taken?.has(o.v)) continue
    const canStopO = o.v.speed < 0.5 || o.dist - 1.05 >= (o.v.speed * o.v.speed) / 5
    if (o.D <= c.D) {
      if (!canStopO) return false
      continue
    }
    const od = o.v.drv,
      gap = o.D - c.D - c.v.half - o.v.half
    const fine =
      gap >= od.s0 + 0.5 &&
      iidm(o.v.speed, o.v.freeSpeed(o.v.lane), gap, c.v.speed, od, od.s0, od.T) >=
        (o.g.rank === 'major' ? -2 : -3)
    if (!(fine || (canStopO && (c.starving || c.holds || o.holds || !o.near)))) return false
  }
  return true
}

/** Admit the best of the candidates that fits. Returns the car admitted. */
function admitFrom(
  z: MergeZone,
  heads: Head[],
  pool: Head[],
  taken?: Set<Vehicle>,
  holder?: Head,
): Head | undefined {
  const order = z.order
  const last = order.at(-1)
  const ranked = pool
    .filter((h) => h.near)
    .sort((a, b) => +b.holds - +a.holds || +b.starving - +a.starving || a.eta - b.eta)
  // The holder ranks first. When no other head refuses it, only the car admitted last can: then a car that is not
  // nearer than the holder is kept out, since it would become the car the holder has to follow, again and again.
  const guard = holder !== undefined && clearOfHeads(holder, heads, taken)
  for (const c of ranked) {
    if (guard && c !== holder && c.D >= holder.D) continue
    if (!clearOfLast(c, last) || !clearOfHeads(c, heads, taken)) continue
    c.v.adm = c.turn
    c.v.mpred = last ? { v: last.v, turn: last.turn } : undefined
    order.push({ v: c.v, turn: c.turn, at: z.ticks })
    return c
  }
  return undefined
}

/**
 * One tick: prune each zone's order, find the first waiting car of each approach and admit at most one. Returns how many
 * admitted cars gave their place back, and how many cars were admitted while a car of the same gate ahead of them was not.
 */
export function admit(zones: MergeZone[]) {
  let revokes = 0,
    inversions = 0
  const heads: Head[] = []
  for (const z of zones) {
    const order = z.order
    z.ticks++
    let k = 0
    for (let i = 0; i < order.length; i++) {
      const r = order[i]
      if (r.v.alive && r.v.d - r.v.half <= mergePoint(r.turn) + 5) order[k++] = r
    }
    order.length = k
    buildHeads(z, heads)
    if (!heads.length) continue
    // A car admitted behind a standing car that is nearer the merge point can hold it forever (the cars it waits for may wait
    // for that car: a pinch claim, a fork window). Take the admitted cars back, newest first, but only those that can still
    // stop before their line (the test of the amber take-back) and only for a standing car that is nearer by its front.
    // Then the standing car, and no other, is admitted in this tick; if it cannot be, nothing is taken back.
    const popped: { r: Admitted; mpred: Vehicle['mpred'] }[] = []
    let reach = -Infinity
    while (order.length) {
      const r = order[order.length - 1],
        v = r.v,
        front = v.d + v.half,
        x = v.speed
      if (x >= 0.5 || v.waiting < REVOKE || front >= r.turn.line) break
      if (r.turn.line - front - 0.83 - x * STEP < (x * x) / 9.2) break
      const mine = mergePoint(r.turn) - front
      if (!heads.some((h) => stood(h) && h.Df < mine)) break
      popped.push({ r, mpred: v.mpred })
      reach = Math.max(reach, mine)
      order.pop()
      v.adm = undefined
      v.mpred = undefined
    }
    let c: Head | undefined
    if (popped.length) {
      const triggers = new Set(heads.filter((h) => stood(h) && h.Df < reach).map((h) => h.v))
      buildHeads(z, heads)
      c = admitFrom(
        z,
        heads,
        heads.filter((h) => triggers.has(h.v)),
        new Set(popped.map((p) => p.r.v)),
      )
      if (c) revokes += popped.length
      else {
        for (let i = popped.length - 1; i >= 0; i--) {
          const { r, mpred } = popped[i]
          r.v.adm = r.turn
          r.v.mpred = mpred
          order.push(r)
        }
        buildHeads(z, heads)
      }
    }
    // Only now may a head hold the reservation: the revoke path above runs without it, as before.
    if (!c) c = admitFrom(z, heads, heads, undefined, pickHolder(heads, order.at(-1), z.ticks))
    if (c) {
      for (const lane of c.g.feed)
        for (const w of lane.cars) {
          const tw = w.turns[w.nextGate]
          if (w !== c.v && tw?.gate === c.g && w.adm !== tw && mergePoint(tw) - w.d < c.D - 0.01) {
            inversions++
            break
          }
        }
    }
  }
  return { revokes, inversions }
}
