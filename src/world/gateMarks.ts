import { move, signedYaw } from './roadSurface'
import { halfWidth, roadFrame, surveyed, type RoadFrame } from './surveyedRoad'
import { Path } from '../sim/path'
import type { Gate, Traffic, Lane } from '../sim/traffic'
import type { Point, Street } from '../model'

/**
 * Hand-drawn stop bars and stripes of a signal gate, and where a measured zebra overrules them.
 * streetKit draws from this plan, and the tests read the same plan.
 */
export type GatePlan = {
  id: string
  /** Offset and half-length of the hand stop bar, to the right of the lane. */
  span: number
  centre: number
  /** The survey painted this gate's stop row, crossing and arrows. */
  painted: boolean
  /** The hand stop bar is drawn at the gate point. */
  bar: boolean
  /** A measured zebra lies under the stop bar, so the bar is left out and the queue stands on the zebra. */
  barOnZebra: boolean
  /** The hand zebra stripes beside this gate are left out because a measured zebra stands there. */
  stripesDropped: boolean
  /** The signal mast stands this far to the right of the lane and this far ahead of the stop. */
  mastU: number
  mastStand: number
}

export type SurveyedPath = { r: Street; path: Path }

/** Distance from a lane point to the right kerb of the surveyed road under it, or undefined when none lies within `reach`. */
export function rightKerbOf(roads: SurveyedPath[], p: Point, ang: number, reach: number) {
  let best: (SurveyedPath & { along: number; d: number }) | undefined
  for (const { r, path } of roads) {
    const along = path.project(p[0], p[2]),
      a = path.at(along)
    const d = Math.hypot(a[0] - p[0], a[2] - p[2])
    if (d < reach && (!best || d < best.d)) best = { r, path, along, d }
  }
  if (!best) return undefined
  const a = best.path.at(best.along),
    right = move(p, ang, 0, 0, 1)
  const lateral = (p[0] - a[0]) * (right[0] - p[0]) + (p[2] - a[2]) * (right[2] - p[2])
  return halfWidth(best.r, best.along) - lateral
}

const frames = new WeakMap<Street, RoadFrame>()
const frameOf = (r: Street) => {
  let f = frames.get(r)
  if (!f) frames.set(r, (f = roadFrame(r as Parameters<typeof roadFrame>[0])))
  return f
}

/** The measured zebras as quadrangles in the plan. */
export function zebraQuads(roads: Street[]) {
  const quads: { way: number; corners: Point[]; centre: Point }[] = []
  for (const r of roads) {
    if (!surveyed(r)) continue
    const f = frameOf(r)
    for (const row of r.marks.zebra ?? []) {
      const [s0, s1, t0, t1] = row.slice(0, 4).map(Number)
      const corners = [f.at(s0, t0), f.at(s0, t1), f.at(s1, t1), f.at(s1, t0)]
      quads.push({ way: r.id, corners, centre: f.at((s0 + s1) / 2, (t0 + t1) / 2) })
    }
  }
  return quads
}

const inside = (q: Point[], x: number, z: number) => {
  let sign = 0
  for (let i = 0; i < q.length; i++) {
    const a = q[i],
      b = q[(i + 1) % q.length]
    const c = (b[0] - a[0]) * (z - a[2]) - (b[2] - a[2]) * (x - a[0])
    if (c === 0) continue
    if (sign && Math.sign(c) !== sign) return false
    sign = Math.sign(c)
  }
  return true
}

/** Whether a stop bar from a to b, `thick` metres wide, touches a measured zebra. */
export function barOnZebra(quads: ReturnType<typeof zebraQuads>, a: Point, b: Point, thick: number) {
  const length = Math.hypot(b[0] - a[0], b[2] - a[2])
  const ux = (b[0] - a[0]) / length,
    uz = (b[2] - a[2]) / length
  for (const { corners } of quads)
    for (let t = 0; t <= length; t += 0.25)
      for (const w of [-thick / 2, 0, thick / 2]) {
        const x = a[0] + ux * t - uz * w,
          z = a[2] + uz * t + ux * w
        if (inside(corners, x, z)) return true
      }
  return false
}

/**
 * Whether a measured zebra stands at or before the stop in the direction of travel and within `reach` of the point `p`
 * (where the hand stripes would stand). A zebra behind the stripes does not count: it is another crossing.
 */
function zebraBehind(
  quads: ReturnType<typeof zebraQuads>,
  stop: Point,
  ang: number,
  p: Point,
  reach: number,
) {
  const ahead = move(stop, ang, 1, 0, 0)
  const ux = ahead[0] - stop[0],
    uz = ahead[2] - stop[2]
  return quads.some(({ centre: q }) => {
    const along = (q[0] - stop[0]) * ux + (q[2] - stop[2]) * uz
    return along <= 0.5 && Math.hypot(q[0] - p[0], q[2] - p[2]) < reach
  })
}

/** What the hand marks of one signal gate are. */
export function gatePlan(
  quads: ReturnType<typeof zebraQuads>,
  roads: SurveyedPath[],
  traffic: Traffic,
  gate: Gate,
  crossing?: { half: number; offset: number },
): GatePlan {
  const lane = traffic.lanes.get(gate.enter) as Lane
  const p = lane.at(gate.sM),
    ang = signedYaw(lane.at(gate.sM - 1), p)
  const a = (i: number, h: number, k: number) => move(p, ang, i, h, k)
  const beomeo = lane.id.startsWith('beomeo-')
  const commercial = !beomeo && ['beomeo', 'beomgu', 'leaders'].includes(gate.zone)
  const local = lane.id.startsWith('yangju-')
  const sap = lane.id.startsWith('sap')
  const sinju = lane.id === 'sinju-se'
  const sinjuSite = gate.zone === 'sinju'
  const gok = gate.zone === 'gok'
  const city = lane.id === 'city-in'
  const schoolArm = lane.id.startsWith('seoksan-') || lane.id === 'geumo15-e'
  const bank = gate.zone === 'into-bank' && lane.id !== 'geumo-n'
  const painted = gate.kerbM !== undefined
  const [span, centre] = city
    ? [13.56, -5.24]
    : gok
      ? [9.74, 0]
      : sinjuSite
        ? sinju
          ? [8.34, 2.345]
          : [8.961, 2.435]
        : crossing
          ? [crossing.half - 0.5, crossing.half / 2 - crossing.offset]
          : beomeo
            ? [5.98, -0.819]
            : schoolArm
              ? [5.83, 1.045]
              : bank
                ? [4.9, 0.135]
                : local
                  ? [5.55, 1.36]
                  : commercial
                    ? [9.74, 0.12]
                    : sap
                      ? [9.43, 3.112]
                      : [6.56, -1.64]
  // The dedicated street models already paint these stop bars.
  let bar = !sinju && !painted && (!beomeo || gate.zone !== 'beomeo')
  const onZebra =
    bar && barOnZebra(quads, a(0, 0.073, centre - span / 2), a(0, 0.073, centre + span / 2), 0.54)
  if (onZebra) bar = false
  // The hand stripes at a school arm or a bank gate would double a measured zebra: the survey paints it (painted gates),
  // or it stands at or before the stop (금오15길, whose stop row is not measured).
  const armOffset = schoolArm ? 2.03 : bank ? 2.44 : 4.72
  const armGate = schoolArm || gate.zone === 'into-bank'
  const stripesDropped =
    (armGate && (painted || zebraBehind(quads, p, ang, a(4.43, 0, -armOffset), 12))) ||
    (beomeo &&
      gate.zone === 'beomeo-sap' &&
      !painted &&
      zebraBehind(quads, p, ang, a(4.4, 0, -3.94), 16))
  const eastArm = gate.id === 'city-hall-sap-head'
  const shopping = gate.zone.startsWith('geumo-') || gate.zone === 'into-bank'
  const zebra = crossing
  // On a surveyed road without a painted stop row the mast stands 0.65 m behind the surveyed right kerb, as painted gates do.
  const edge =
    gate.kerbM === undefined && !eastArm && !zebra ? rightKerbOf(roads, p, ang, 8) : undefined
  const mastU = gate.kerbM
    ? gate.kerbM + 0.65
    : edge !== undefined
      ? edge + 0.65
      : eastArm
        ? 14.1
        : zebra
          ? zebra.half - zebra.offset + 0.73
          : beomeo
            ? 3.18
            : bank
              ? 3.25
              : schoolArm
                ? 4.604
                : gate.id === 'terminal-sapa'
                  ? 10.774
                  : local
                    ? 4.65
                    : gate.zone === 'yangju-station'
                      ? 2.37
                      : shopping
                        ? 2.38
                        : commercial
                          ? 6.086
                          : centre + span / 2 + 0.65
  const mastStand = eastArm
    ? 16.9
    : commercial ||
        beomeo ||
        shopping ||
        sap ||
        sinju ||
        gok ||
        city ||
        zebra ||
        gate.zone.startsWith('yangju-')
      ? 1.774
      : 5.29
  return {
    id: gate.id,
    span,
    centre,
    painted,
    bar,
    barOnZebra: onZebra,
    stripesDropped,
    mastU,
    mastStand,
  }
}
