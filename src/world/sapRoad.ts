import site from '../../data/overrides/sapnyang-road.json'
import type { Height, Point, Street } from '../model'
import { type Batch, clamp, lerp } from './batch'
import type { Obstacles } from './collision'
import { axis } from './boulevard'

export const sapMain = site.way
const white = 0xf2f0df,
  amber = 0xe6b744,
  steel = 0xb9c1be,
  blue = 0x488fbd
const half = site.width / 2
// Two service roads join beside the ramp of the bridge. Their lanes continue
// as the outermost lane on either side until the first junction.
const north = { width: 4.3, end: 73 }
// Chainages where the surfaces of the two service roads end.
const joined = { north: 55.5, south: 34 }
const bay = (s: number, side: number) => {
  if (side < 0 && s < north.end) return north.width
  const stop = site.stops.find(([, , sign]) => side === sign)!
  if (side > 0 && s < stop[1]) return site.bayWidth
  return clamp((18 - Math.abs(s - stop[1])) / 7.75, 0, 1) * site.bayWidth
}
const edge = (s: number, side: number) => half + bay(s, side)
const access = (s: number) => s > site.pumpAccess[0] && s < site.pumpAccess[1]

export function paintSap(mark: Batch, road: Batch, rail: Batch, r: Street, obs: Obstacles) {
  const { at, path } = axis(r)
  const cuts = [...path.s]
  for (const [, s] of site.stops) cuts.push(s - 18, s - 10.25, s + 10.25, s + 18)
  cuts.push(joined.north, joined.south, north.end)
  cuts.sort((a, b) => a - b)
  for (let i = 1; i < cuts.length; i++) {
    const s = cuts[i - 1],
      e = cuts[i]
    if (e - s < 0.002) continue
    road.quad(at(s, -half, 0), at(s, half, 0), at(e, half, 0), at(e, -half, 0), 0x747877)
    for (const side of [-1, 1]) {
      const mid = (s + e) / 2
      if (!bay(mid, side)) continue
      const a = side * half
      if (mid < (side < 0 ? joined.north : joined.south)) {
        // The service road still has its own surface here.
        const b = side * (half + 0.8)
        road.quad(at(s, a, 0), at(s, b, -0.09), at(e, b, -0.09), at(e, a, 0), 0x757979)
        continue
      }
      // Just inside the piece, so the north bay ends square at north.end.
      const b = side * edge(s, side),
        c = side * edge(e - 1e-6, side)
      road.quad(at(s, a, 0), at(s, b, 0), at(e, c, 0), at(e, a, 0), 0x757979)
      // At the first stop the bay is only marked inside the lane.
      const within = side > 0
      const stop = site.stops.find(([, , sign]) => side === sign)!
      if (Math.abs(mid - stop[1]) > (within ? 10.25 : 18)) continue
      for (const [x, z] of [within ? [11.4, 11.4] : [a, a], [b, c]])
        mark.line(at(s, x, 0.047), at(e, z, 0.047), 0.139, 0, blue)
    }
  }
  paintStart(mark, rail, at)
  // Faded red anti-skid surfacing on the two approaches to Yangsanyeok-ro.
  for (const [start, end, side] of [
    [208.43, 233.5, 1],
    [278.773, 305.765, -1],
  ]) {
    for (let a = start; a < end; a += 2.34) {
      const e = Math.min(end, a + 2.34)
      road.quad(
        at(a, side * 0.73, 0.021),
        at(a, side * 10.09, 0.021),
        at(e, side * 10.09, 0.021),
        at(e, side * 0.73, 0.021),
        0xb87364,
      )
    }
    for (let j = 0; j < 3; j++) {
      const t = (2.242 + 3.13 * j) * side
      const a = side > 0 ? end - 7.7 : start + 8.1
      mark.line(at(a - 2.32 * side, t), at(a + 1.219 * side, t), 0.241, 0, white)
      mark.tri(
        at(a + 1.12 * side, t - 0.636),
        at(a + 1.12 * side, t + 0.636),
        at(a + 2.57 * side, t),
        white,
      )
      if (j !== 1) {
        const v = (j - 1) * side
        mark.line(at(a - 0.864 * side, t), at(a + 0.08 * side, t + 0.673 * v), 0.219, 0, white)
        mark.tri(
          at(a + 0.592 * side, t + 0.426 * v),
          at(a - 0.456 * side, t + 0.426 * v),
          at(a + 0.214 * side, t + 1.251 * v),
          white,
        )
      }
    }
  }
  for (const [start, end] of [
    [0, 30],
    [57, 61],
    [99.2, 231],
    [281.51, 493.44],
    [530.8, site.eastCrossing - 2.15],
  ]) {
    for (let s = start; s < end; s += 2.927) {
      const e = Math.min(s + 2.927, end)
      for (const side of [-1, 1]) {
        const t = side * 0.711
        mark.line(at(s, t), at(e, t), 0.126, 0, amber)
        if (!bay(s, side) && !bay(e, side) && !(side < 0 && access(s)))
          mark.line(at(s, (half - 0.19) * side), at(e, (half - 0.19) * side), 0.124, 0, amber)
      }
    }
  }
  for (const [start, end] of [
    [0, 61],
    [99.2, 231],
    [281.51, 493.44],
    [530.8, site.eastCrossing - 2.15],
  ])
    for (let s = start + 1; s < end; s += 7.487)
      for (const t of [-6.964, -3.868, 3.868, 6.964])
        mark.line(at(s, t), at(Math.min(s + 3.823, end), t), 0.132, 0, white)
  for (const [start, end] of site.median) {
    for (let s = start; s < end; s += 4.8) {
      const e = Math.min(s + 4.8, end)
      const a = at(s, 0, 0.035),
        b = at(e, 0, 0.035)
      rail.line(a, b, 0.928, 0.117, 0x8a8985)
      rail.line(at(s, 0, 0.631), at(e, 0, 0.631), 0.251, 0.208, steel)
      rail.cylinder(...at(s, 0, 0.115), 0.078, 0.863, 0x818b91, 7)
      rail.cylinder(...at(s, 0, 0.959), 0.103, 0.124, amber, 7)
      obs.add('median', a, b, 0.55, 0, 0.969)
    }
    // The first rail continues the one on the ramp of the bridge.
    for (const s of [start, end]) if (s > 1) rail.box(...at(s, 0, 0.411), 0.54, 0.693, 0.746, 0xdd9d34)
  }
}

type Place = ReturnType<typeof axis>['at']
/** Paint between the end of the bridge and the first junction, as on the aerial picture. */
function paintStart(mark: Batch, rail: Batch, at: Place) {
  const line = (a: number, t: number, b: number, u: number, color: number, w = 0.14) =>
    mark.line(at(a, t), at(b, u), w, 0, color)
  // White blocks leave the turn to the opposite side open.
  for (let s = 31.5; s < 55.5; s += 2.1) line(s, 0, s + 1.1, 0, white, 0.35)
  // A painted island keeps the service road on the north side apart.
  for (const [a, t, b, u] of [
    [0, -11.3, 18, -11.2],
    [18, -11.2, 23.5, -10.2],
    [0, -9.7, 23.5, -9.75],
  ])
    line(a, t, b, u, white)
  for (let s = 1; s < 21; s += 3) {
    const t = lerp(-10.5, -10, clamp((s - 17) / 5, 0, 1))
    rail.cylinder(...at(s, t, 0.02), 0.11, 0.05, 0x2b2f30, 8)
    rail.cylinder(...at(s, t, 0.05), 0.045, 0.7, 0xd2472c, 7, 0.038)
    for (const h of [0.45, 0.61]) rail.cylinder(...at(s, t, h), 0.049, 0.075, 0xf4f1e6, 7)
  }
  for (let s = 24; s < 59; s += 7.487) line(s, -10.15, s + 3.823, -10.15, white)
  for (let s = 13; s < 57; s += 7.487) line(s, 10.4, s + 3.823, 10.4, white)
  // Yellow hatching where the lane on the south side begins.
  line(0, 10.2, 12.5, 10.4, amber)
  line(0, 11.6, 12.5, 10.5, amber)
  for (let s = 1; s < 10; s += 1.7) line(s, lerp(11.5, 10.5, s / 12.5), s + 0.9, 10.25, amber, 0.12)
}

function pad(r: Street, height: Height) {
  const { path, at } = axis(r)
  function deck(s: number, t: number, dy = 0) {
    const side = t < 0 ? -1 : 1
    const p = at(s, t, 0.138),
      ext = Math.abs(t) - edge(s, side)
    const level = height(p[0], p[2]) + 0.163
    p[1] = lerp(p[1], level, clamp(ext / 4.92, 0, 1)) + dy
    return p
  }
  return { path, at, deck }
}

export function sapFootway(
  curb: Batch,
  poles: Batch,
  r: Street,
  height: Height,
  obs: Obstacles,
  lamp: (p: Point, angle: number, side: number, d: number, h: number) => void,
) {
  const { path, at, deck } = pad(r, height)
  const yaw = (s: number) => Math.atan2(path.tangent(s)[2], path.tangent(s)[0])
  const runs = [
    [-1, 48, 72],
    [-1, 88.5, 244.34],
    [1, joined.south, 244.34],
  ]
  for (const side of [-1, 1]) runs.push([side, 265.11, 501.9], [side, 517.47, site.eastCrossing + 3.08])
  for (const [side, start, end] of runs) {
    const corner = (s: number, ext: number, h = 0) => deck(s, (edge(s, side) + ext) * side, h)
    for (let s = start; s < end; s += 2.51) {
      const e = Math.min(s + 2.51, end)
      const driveway = side < 0 && access((s + e) * 0.5)
      const drop = driveway
        ? -0.134
        : site.islands.some((row) => row.some((x) => Math.abs(s - x) < 2.441))
          ? -0.084
          : 0
      const broad = side < 0 && s < 243
      const far = (u: number) => (broad ? Math.max(17.31 - edge(u, side), 3.432) : 3.914)
      const tone = driveway ? 0xabb3a9 : broad ? 0xb5ac9e : 0xafa99f
      curb.quad(corner(s, 0, drop), corner(e, 0, drop), corner(e, far(e)), corner(s, far(s)), tone)
      curb.beam(corner(s, 0, drop - 0.113), corner(e, 0, drop - 0.113), 0.262, 0xaeafaa, 0.258)
      if (broad && !driveway) {
        curb.line(corner(s, 0.964, 0.028), corner(e, 0.964, 0.028), 0.227, 0, 0xd5ba64)
        curb.line(corner(s, 0, 0.032), corner(s, far(s), 0.032), 0.042, 0, 0x897f78)
        curb.line(corner(s, 4.131, 0.022), corner(e, 4.131, 0.022), 0.171, 0, 0x628a7c)
      }
      if (s % 14 < 2.5)
        curb.box(...at(s, (edge(s, side) - 0.272) * side, 0.021), 0.729, 0.021, 0.278, 0x46494a, yaw(s))
    }
    for (let s = start + 7.582; s < end - 1; s += 31.156) {
      if (
        access(s) ||
        r.platforms?.some(
          (stop) => stop.side === side && Math.abs(stop.sM - s) < (stop.bay ? 18 : 7.2),
        ) ||
        site.beds.some((v) => Math.abs(s - v) < 3.261) ||
        site.islands.some((row) => row.some((v) => Math.abs(s - v) < 3.96))
      )
        continue
      lamp(deck(s, (edge(s, side) + 0.74) * side), yaw(s), -side, 1.987, 8.241)
    }
  }
  for (const s of site.beds) {
    const pt = (l: number, t: number, h: number) => deck(s + l, site.offset + t, h)
    curb.box(...pt(0, 0, 0.018), 1.57, 0.084, 1.57, 0x66594a, yaw(s))
    for (let j = -5; j <= 5; j++)
      poles.beam(pt(j * 0.134, -0.721, 0.073), pt(j * 0.134, 0.721, 0.073), 0.056, 0x454543)
    obs.add('trunk', pt(-0.042, 0, 0), pt(0.042, 0, 0), 0.277, 0, 2.651)
  }
}

// The OSM footpath on Yangsanyeok 5-gil runs between the shop doors and
// the kerb. Sample its full apron width against the actual terrain.
export function sideStreet(curb: Batch, r: Street, height: Height) {
  const { at } = axis(r)
  const surface = (s: number, t: number, dy = 0) => {
    const p = at(s, t, 0.146)
    p[1] = lerp(p[1], height(p[0], p[2]) + 0.193, clamp((t - 4.3) / 2.211, 0, 1)) + dy
    return p
  }
  for (let i = 0; i < 34; i++) {
    const s = 4.247 + i * 1.483,
      e = s + 1.483
    const tone = i % 4 === 0 ? 0x91a196 : 0x899d92
    curb.quad(surface(s, 4.308), surface(s, 8.399), surface(e, 8.399), surface(e, 4.308), tone)
    curb.line(surface(s, 4.48, 0.02), surface(s, 8.336, 0.02), 0.047, 0, 0x9d9b87)
    if (i % 3 === 1)
      for (const v of [4.936, 6.356, 7.766])
        curb.line(surface(s + 0.52, v, 0.022), surface(s + 0.836, v, 0.021), 0.282, 0, 0xc8b598)
  }
}

export { edge as sapEdge, pad as sapPad }
