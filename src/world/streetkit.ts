import parks from '../../data/overrides/public-parks.json'
import { circulatingIsland, gokCircle, gokStripes, leftPocket } from './gokCircle'
import { wolriLights } from './wolriLane'
import { crossings } from './crosswalk'
import { courtyard } from './courtyard'
import { sapMain, sapFootway, sideStreet } from './sapRoad'
import { beomguStreet } from './beomguStreet'
import gateway from '../../data/overrides/beomgu3-road.json'
import beomgu from '../../data/overrides/beomgu-road.json'
import { shopRoad, shopWalk, shopPassage, streetWells } from './geumo16Walk'
import { sinjuWalk, sinjuRoad } from './sinjuRoad'
import { yangju, yangjuWalk } from './yangjuRoad'
import { geumoStreet, geumoWalk } from './geumoRoad'
import { cheongun, cheongunWalk } from './boulevard'
import { footbridgeWays } from './footbridge'
import { tollGate } from './toll'
import { screens } from './screens'
import * as T from 'three'
import { Batch, surface, random, pick, WATER, ink as lensColor } from './batch'
import { onStairs, stairways } from './leveeStairs'
import type { Lamp } from './night'
import { label, litSurface } from './signs'
import { drop, express, onDeck } from './roadSurface'
import { kerbside } from './roadDeck'
import { edgeBits, halfWidth, surveyed } from './surveyedRoad'
import { pavers, move, signedYaw, strip, length } from './transport'
import { Path } from '../sim/path'
import type { Traffic, Gate } from '../sim/traffic'
import type { Data, Point } from '../model'
import type { Obstacles } from './collision'
const steel = 0x6a7479,
  white = 0xf4f1db,
  ink = 0x273033,
  al = 0xacaea7

export function streetKit(parent: T.Scene, data: Data, traffic: Traffic, obs: Obstacles, low: boolean) {
  const poles = new Batch(),
    lights = new Batch(),
    mark = new Batch(),
    panels = new Batch()
  const light = litSurface(0.04)
  const lamps: Lamp[] = []
  wolriLights(data.height, poles, lights, lamps)
  const bulbs: { gate: Gate; pose: T.Matrix4; phase: string; tint?: number }[] = []
  const signs = new T.Group()
  signs.name = 'wayfinding'
  const walks = new Set(
    data.mobility.paths
      .filter((p) => p.mode === 'walk' || p.mode === 'cycle')
      .flatMap((p) => p.sourceWayIds),
  )
  const trails = data.city.roads
    .filter((r) => walks.has(r.id))
    .map((r) => ({ path: new Path(r.points), half: r.width / 2 }))
  /** Whether a lamp beside one path would stand on another that meets it. */
  const onTrail = ([x, y, z]: Point) =>
    trails.some(({ path, half }) => {
      const [u, v, w] = path.at(path.project(x, z))
      return Math.hypot(u - x, w - z) < half + 0.5 && Math.abs(v - y) < 2
    })
  const curb = new Batch(),
    park = new Batch()
  /** What stopped the last lamp that was refused: the pole or the arm, and the kind of hull it hit. */
  let refused = ''
  /** `second` is an extra arm that is drawn after the lamp (from, to); it is swept like the main one. */
  const lamp = (p: Point, ang: number, side: number, d = 2.5, h = 8.45, second?: [Point, Point]) => {
    const [x, y, z] = p
    refused = ''
    const at = (i: number, j: number, k: number) => move(p, ang, i, j, k)
    const top = new T.Vector3(x, y + h + 0.21, z)
    if (obs.sweep(new T.Vector3(x, y + 1.22, z), top, 0.13) < 1) {
      refused = `pole: ${obs.last}`
      return false
    }
    if (obs.sweep(top, new T.Vector3(...at(0, h, d * side)), 0.28) < 1) {
      refused = `arm: ${obs.last}`
      return false
    }
    if (second && obs.sweep(new T.Vector3(...second[0]), new T.Vector3(...second[1]), 0.28) < 1) {
      refused = `arm2: ${obs.last}`
      return false
    }
    lamps.push({ bulb: at(0, h - (h < 5 ? 0.082 : 0.152), d * side * (h < 5 ? 0.7 : 1)), height: h })
    if (h < 5) {
      poles.cylinder(x, y - 0.28, z, 0.073, h + 0.29, steel, 8, 0.045)
      poles.cylinder(x, y - 0.14, z, 0.092, 0.636, steel, 9, 0.081)
      poles.cylinder(x, y, z, 0.117, 0.106, 0x485458, 8)
      poles.cylinder(x, y + 0.474, z, 0.09, 0.038, 0xb09665, 9)
      poles.beam(at(0, h - 0.173, 0), at(0, h + 0.028, d * side * 0.59), 0.067, steel)
      poles.box(...at(0, h, d * side * 0.7), 0.203, 0.064, 0.608, 0x434f56, ang)
      lights.box(...at(0, h - 0.044, d * side * 0.7), 0.169, 0.034, 0.516, 0xffefce, ang)
      obs.add('park-lamp', at(-0.069, 0, 0), at(0.069, 0, 0), 0.165, -0.1, h)
      return true
    }
    poles.cylinder(x, y - 0.45, z, 0.133, h + 0.23, steel, 7, 0.077, false)
    poles.cylinder(x, y - 0.18, z, 0.18, 1.27, steel, 7, 0.155)
    poles.beam(at(0, h - 0.48, 0), at(0, h, d * 0.39 * side), 0.129, steel)
    poles.beam(at(0, h, d * 0.39 * side), at(0, h, d * side), 0.12, steel)
    poles.box(...at(0, h, d * side), 0.395, 0.153, 0.978, 0x495357, ang)
    lights.box(...at(0, h - 0.092, d * side), 0.344, 0.062, 0.89, 0xffedce, ang)
    obs.add('post', at(-0.116, 0, 0), at(0.116, 0, 0), 0.25, -0.18, h)
    return true
  }
  const benches: Point[] = []
  /** The surveyed lamps that `lamp` refused (way, side, station, and what hit the pole or the arm). */
  const dropped: { way: number; side: string; s: number; reason: string }[] = []
  const surveyedLamps = { count: 0 }
  const bench = (p: Point, ang: number) => {
    benches.push(p)
    for (let i = 0; i < 4; i++)
      park.box(...move(p, ang, 0, 0.493, (i - 1.5) * 0.146), 2.3, 0.077, 0.121, 0xa47550, ang)
    for (let i = 0; i < 3; i++)
      park.box(...move(p, ang, 0, 0.701 + i * 0.124, 0.273), 2.33, 0.109, 0.056, 0xa97550, ang)
    for (const s of [-1, 1]) {
      park.box(...move(p, ang, 0.82 * s, 0.228, 0), 0.098, 0.494, 0.36, ink, ang)
      park.box(...move(p, ang, 0.82 * s, 0.647, 0.317), 0.065, 0.79, 0.081, ink, ang)
    }
  }
  courtyard(parent, data, obs, curb, park, bench, lamp, low)
  for (const { lamps } of parks)
    for (const [x, z, yaw] of lamps)
      lamp([x, data.height(x, z), z], (yaw * Math.PI) / 180, 1, 1.03, 4.09)
  /** The acoustic fence along the outer edge of the expressway: lower courses, posts and blue-green panels. */
  const noiseFence = (A: Point, B: Point, angle: number, lh: boolean) => {
    const top = lh ? 5.5 : 4.2
    obs.add('noise-wall', A, B, 0.212, 0.22, top + 0.08)
    poles.line(move(A, 0, 0, 0.767, 0), move(B, 0, 0, 0.767, 0), 0.129, 1.51, 0xa2b4ae)
    for (const k of [0.92, 1.27, 1.63, 1.98, 2.29, 3.22, 4.18, ...(lh ? [4.83, 5.478] : [])])
      poles.line(move(A, 0, 0, k, 0), move(B, 0, 0, k, 0), 0.17, 0.055, steel)
    poles.box(...move(A, 0, 0, top * 0.5 + 0.314, 0), 0.122, top - 0.47, 0.22, 0x6d7777, angle)
    panels.quad(
      move(A, 0, 0, 2.34, 0),
      move(A, 0, 0, top, 0),
      move(B, 0, 0, top, 0),
      move(B, 0, 0, 2.34, 0),
      0x699397,
    )
  }
  for (const r of data.city.roads) {
    const p = r.points,
      w = r.width
    if (footbridgeWays.has(r.id) || stairways.has(r.id)) continue
    if (surveyed(r)) {
      if (r.id === 229418558) sideStreet(curb, r, data.height)
      // The expressway fences stood on the nominal edge; they stand on the surveyed right kerb now.
      if (r.kind === 'motorway')
        for (let i = 1; i < p.length; i++) {
          const a = p[i - 1],
            b = p[i],
            lh = r.id === 275739730 && a[0] > 546
          // The fence stands on the right kerb (bit 2) and, like the one below, not where furniture is kept off (bit 8).
          if ((edgeBits(r, i - 1) & 10) !== 10 || !(a[0] < -592 || lh || (a[0] > 596 && b[0] < a[0])))
            continue
          const angle = signedYaw(a, b),
            at = (q: Point, k: number) => move(q, angle, 0, 0, (r.widths?.[k] ?? w) / 2 - 0.11)
          noiseFence(at(a, i - 1), at(b, i), angle, lh)
        }
      kerbside(
        curb,
        park,
        poles,
        r,
        data.height,
        lamp,
        (side, s) => dropped.push({ way: r.id, side, s, reason: refused }),
        () => void surveyedLamps.count++,
      )
      if (r.id === sinjuRoad) sinjuWalk(curb, poles, r, data.height, obs, lamp)
      continue
    }
    if (walks.has(r.id) && r.id !== 471335246) {
      const path = new Path(p)
      if (r.id === 892174895) {
        const wood = random(895)
        for (let d = 0; d < path.length; d += 0.194) {
          park.line(
            path.at(d),
            path.at(d + 0.182),
            w - 0.06,
            0.032,
            pick([0x97694e, 0x956246, 0xa47555, 0x966950], wood()),
          )
        }
      } else if (!r.surface && !r.raised) {
        for (const side of [-1, 1])
          strip(curb, p, 0.106, 0.032, side * (w / 2 - 0.087), 0xdcd2b6, data.height)
        strip(curb, p, 0.058, 0.035, 0, 0xf7ecbd, data.height)
      }
      if (path.length < 68) continue
      for (let d = 14; d < path.length - 5; d += 31) {
        const side = r.id === 892174888 ? 1 : -1
        const place = (s: number): [Point, number, Point] => {
          const a = path.at(s),
            theta = signedYaw(a, path.at(s + 1))
          return [a, theta, move(a, theta, 0, 0, (w / 2 + (r.raised ? -0.31 : 0.82)) * side)]
        }
        // At a flight of stairs or at another path the lamp moves on.
        const taken = ([x, y, z]: Point) => onStairs(x, z) || (!r.raised && onTrail([x, y, z]))
        let s = d
        while (s < d + 16 && taken(place(s)[2])) s += 0.8
        const [a, theta, start] = place(s)
        if (taken(start)) continue
        if (!r.raised) start[1] = data.height(start[0], start[2])
        if (start[1] < WATER + 0.44) continue
        lamp(start, theta, -side, 0.74, 4.04)
        if (!r.raised && r.kind !== 'cycleway' && d % 3 < 1) {
          const q = move(a, theta, 5, 0, w / 2 + 0.93)
          q[1] = data.height(q[0], q[2])
          if (q[1] > WATER + 0.84) bench(q, theta)
        }
      }
      continue
    }
    if (r.id === 1323085243) shopPassage(curb, r, data.height)
    beomguStreet(r, data.height, curb, mark, lamp)
    if (r.id === gateway.way) {
      streetWells(curb, poles, r, obs, gateway, 0.14)
      streetWells(curb, poles, r, obs, { beds: gateway.opposite, offset: -gateway.offset }, 0.14)
    }
    if (!r.drive || r.tunnel) continue
    gokStripes(mark, r)
    if (r.id === gokCircle) {
      circulatingIsland(curb, mark, r)
      continue
    }
    if (r.id === beomgu.way) streetWells(curb, poles, r, obs, beomgu)
    if (r.id === shopRoad) {
      shopWalk(curb, poles, r, data.height, obs, lamp)
      continue
    }
    if (r.id === sinjuRoad) {
      sinjuWalk(curb, poles, r, data.height, obs, lamp)
      continue
    }
    if (r.id === sapMain) {
      sapFootway(curb, poles, r, data.height, obs, lamp)
      continue
    }
    if (r.id === yangju) yangjuWalk(curb, poles, r, data.height, obs, lamp, signs)
    if (r.id === geumoStreet) geumoWalk(curb, poles, r, data.height, obs)
    if (r.id === cheongun) cheongunWalk(curb, poles, r, data.height)
    const hw = r.kind.startsWith('motorway')
    const freeway = r.kind === 'motorway'
    const fast = express(r)
    let step = 9
    for (let i = 1; i < p.length; i++) {
      const a = p[i - 1],
        b = p[i],
        angle = signedYaw(a, b),
        edge = edgeBits(r, i - 1)
      const len = length(a, b)
      if (r.id === yangju && a[0] >= 229.3 && a[0] < 391.1) continue
      step -= len
      const deck = onDeck(r, i - 1)
      for (const s of [-1, 1]) {
        const flag = s < 0 ? 1 : 2
        if (!(flag & edge) || !(edge & 8)) continue
        // The westbound crossing spans the full paved roof at the north
        // portal. The outer footway on the apartment side remains.
        if (r.id === 664947823 && s < 0 && a[2] < -805) continue
        const offset = s * (w / 2 + (deck || fast ? -0.11 : 0.213))
        const A = move(a, angle, 0, 0, offset),
          B = move(b, angle, 0, 0, offset)
        const paved = !deck && !fast && drop(r, i - 1, s, data.height) < 0.9
        if (paved && r.id !== cheongun && !(r.id === geumoStreet && a[2] >= 654 && a[2] <= 774)) {
          curb.line(move(A, 0, 0, -0.35, 0), move(B, 0, 0, -0.35, 0), 0.324, 0.481, 0xb1afa4)
          const half = w / 2 + 1.36
          const x = move(a, angle, 0, -0.26, half * s),
            z = move(b, angle, 0, -0.26, half * s)
          curb.line(x, z, 2.35, 0.364, 0xb7b1a4)
          if (i % 3 === 1)
            curb.box(
              ...move(a, angle, 0.35, 0.008, (w / 2 - 0.205) * s),
              0.722,
              0.021,
              0.267,
              0x454e52,
              angle,
            )
        }
        // Absorptive lower courses and blue-green translucent upper panels
        // along model residential sections. Open sections at every ramp.
        // The 2017 LH7 plan gives 210 m x 5.5 m along the north shoulder.
        // Stop at the last unbroken segment before the merging lane.
        const lh = r.id === 275739730 && a[0] > 546
        const fence = freeway && s === 1 && (a[0] < -592 || lh || (a[0] > 596 && b[0] < a[0]))
        if (fence) noiseFence(A, B, angle, lh)
        if (step <= 0 && (s === 1 || !r.one)) {
          const safe = !(
            Math.abs(a[0] + 448) < 14 ||
            (Math.abs(a[2] - 642) < 21 && a[0] < -470) ||
            (Math.abs(a[0] - 541) < 21 && a[2] > 410 && a[2] < 499)
          )
          const under = hw && a[0] > 65 && a[0] < 158 && a[2] > 83 && a[2] < 169 && a[1] < 4
          if (safe && !under) {
            const base = move(A, angle, 0, 0, paved ? s * 0.4 : 0)
            lamp(base, angle, -s, hw ? 2.26 : 1.87, hw ? 8.6 : 7.81)
          }
        }
      }
      if (step <= 0) step += hw ? 42 : 36.6
    }
  }
  // Each mast and its stop bar are located on the same directed lane as the controller.
  leftPocket(mark, traffic)
  for (const gate of traffic.gates.values()) {
    if (!gate.signal) continue
    const lane = traffic.lanes.get(gate.enter)!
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
    const eastArm = gate.id === 'city-hall-sap-head'
    const schoolArm = lane.id.startsWith('seoksan-') || lane.id === 'geumo15-e'
    const bank = gate.zone === 'into-bank' && lane.id !== 'geumo-n'
    const zebra = traffic.crossings.find((w) => w.gate === gate)
    // The survey has painted this stop line, the crossing and the arrows.
    const painted = gate.kerbM !== undefined
    const [span, centre] = city
      ? [13.56, -5.24]
      : gok
        ? [9.74, 0]
        : sinjuSite
          ? sinju
            ? [8.34, 2.345]
            : [8.961, 2.435]
          : zebra
            ? [zebra.half - 0.5, zebra.half / 2 - zebra.offset]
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
    if (!sinju && !painted && (!beomeo || gate.zone !== 'beomeo'))
      mark.line(a(0, 0.073, centre - span / 2), a(0, 0.073, centre + span / 2), 0.54, 0, white)
    if (beomeo && gate.zone === 'beomeo-sap')
      for (let j = -6; j <= 6; j++) {
        const t = j * 0.93 - 3.94
        mark.line(a(2.661, 0.091, t), a(6.15, 0.091, t), 0.465, 0, white)
      }
    if (gate.zone.startsWith('yangju-') && !local && !sap) {
      const st = gate.zone === 'yangju-station'
      const color = st ? 0xf3c64b : white
      const left = st ? -11.34 : -6.63
      for (let i = 0; i < (st ? 14 : 10); i++)
        mark.line(a(2.684, 0.08, left + i * 0.968), a(6.153, 0.08, left + i * 0.968), 0.464, 0, color)
    }
    if (!eastArm && !painted && (gate.zone === 'sapyang' || sap || city)) {
      const shift = city ? -5.24 : sap ? -2.24 : -4.92,
        reach = city ? 6.54 : sinjuSite ? 9.272 : sap ? 9.733 : span
      for (let k = shift - reach; k < shift + reach - 0.2; k += 0.92)
        mark.line(a(3.07, 0.091, k), a(6.94, 0.091, k), 0.48, 0, white)
    }
    const shopping = gate.zone.startsWith('geumo-') || gate.zone === 'into-bank'
    if (schoolArm || gate.zone === 'into-bank') {
      const offset = schoolArm ? 2.03 : bank ? 2.44 : 4.72
      const stripes = bank ? 10 : 12
      for (let i = 0; i < stripes; i++) {
        const t = i - (stripes - 1) * 0.5 - offset
        mark.line(a(2.69, 0.089, t), a(6.17, 0.089, t), 0.475, 0, white)
      }
    }
    // The eastbound terminal bay is still tapering at the stop line.
    // The approach from the elevated line runs across the tunnel roof.
    // Mount the head over the far side so the post clears all turning lanes.
    const u = gate.kerbM
      ? gate.kerbM + 0.65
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
    const stand = eastArm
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
    const q = a(stand, 0, u)
    poles.cylinder(q[0], q[1] - 0.2, q[2], 0.15, 6.69, steel, 8, 0.105)
    obs.add('signal', a(stand - 0.12, 0, u), a(stand + 0.12, 0, u), 0.25, -0.2, 6.5)
    const foot = zebra ? -zebra.offset : city ? -3.95 : gok ? 0 : 1.92
    const armEnd = commercial || gok ? -4.72 : sap || sinju ? -1.856 : centre - 2.55
    poles.beam(
      a(stand, 6.31, u),
      // The downlight hangs from the arm: with a zebra the arm reaches past its foot.
      a(stand, 6.31, zebra ? Math.min(armEnd, foot - 0.3) : armEnd),
      0.144,
      steel,
    )
    if (zebra || sinjuSite || gok || gate.zone === 'city-hall') {
      // A downlight fixed to the arm throws a pool on the crossing.
      const mount = eastArm ? stand + 0.13 : 3.77
      poles.beam(a(stand, 6.31, foot), a(mount - 0.03, 6.15, foot), 0.096, steel)
      poles.box(...a(mount, 6.12, foot), 0.754, 0.147, 0.442, ink, ang)
      lights.box(...a(mount, 6.033, foot), 0.609, 0.044, 0.394, 0xfff4cf, ang)
      lamps.push({ bulb: a(mount, 6.033, foot), height: 6.033 })
    }
    for (const mid of city
      ? [-6.54, -1.1]
      : commercial || gok
        ? [-2.966, 2.86]
        : sinjuSite
          ? // The mast stands behind the surveyed kerb (kerbM + 0.65); the second head must not reach it.
            [0.02, gate.kerbM === undefined ? 4.91 : Math.min(4.91, gate.kerbM - 0.9)]
          : sap
            ? [0.041, 6.25]
            : [centre]) {
      poles.box(...a(stand - 0.05, 5.91, mid), 0.36, 0.648, 2.14, 0x1b2324, ang)
      for (const k of [-0.86, 0.86])
        poles.beam(a(stand - 0.06, 6.34, mid + k), a(stand - 0.06, 6.12, mid + k), 0.072, ink)
      for (const [idx, phase] of ['red', 'amber', 'green'].entries()) {
        const offset = mid + (idx - 1) * 0.65
        poles.box(...a(stand - 0.343, 6.158, offset), 0.432, 0.074, 0.523, 0x15191b, ang)
        const pose = new T.Matrix4().makeRotationY(-ang).scale(new T.Vector3(0.39, 1, 1))
        pose.setPosition(...a(stand - 0.262, 5.866, offset))
        bulbs.push({ gate, phase, pose })
      }
    }
    if (commercial || beomeo || shopping || sinju || zebra || painted) continue
    // Arrows run along the gradient of the incoming lane.
    for (const distance of [12, 40]) {
      const x = lane.at(gate.sM - distance),
        b = lane.at(gate.sM - distance - 4.55),
        theta = signedYaw(b, x)
      const at = (f: number, l: number): Point =>
        move(lane.at(gate.sM - distance - f), theta, 0, 0.086, l)
      mark.line(at(4.5, 0), at(1, 0), 0.36, 0, white)
      mark.tri(at(0, 0), at(1.52, 0.83), at(1.52, -0.83), white)
    }
  }
  /** Distance from a lane point to the right kerb of the surveyed road under it, less the old inset of the mast. */
  const surveyedRoads = data.city.roads.filter(surveyed).map((r) => ({ r, path: new Path(r.points) }))
  const kerb = (key: string, p: Point, ang: number) => {
    if (!['north1', 'south1', 'ne1', 'sw1', 'exit-w', 'west-in'].includes(key)) return undefined
    let best:
      { r: (typeof surveyedRoads)[number]['r']; path: Path; along: number; d: number } | undefined
    for (const { r, path } of surveyedRoads) {
      const along = path.project(p[0], p[2]),
        a = path.at(along)
      const d = Math.hypot(a[0] - p[0], a[2] - p[2])
      if (d < 12 && (!best || d < best.d)) best = { r, path, along, d }
    }
    // the 5.1 m that stood in here once put the mast on a lane line
    if (!best)
      throw new Error(
        `${key}: no surveyed road within 12 m of the sign board at (${p[0].toFixed(1)}, ${p[2].toFixed(1)})`,
      )
    const a = best.path.at(best.along),
      right = move(p, ang, 0, 0, 1)
    const lateral = (p[0] - a[0]) * (right[0] - p[0]) + (p[2] - a[2]) * (right[2] - p[2])
    return halfWidth(best.r, best.along) - lateral - 0.125
  }
  // A board stands at a station of its lane, or at the place nearest to a point where the lane has moved.
  const boards: [string, number | [number, number], string, string][] = [
    ['ne1', 699, '남양산IC   ↗', 'Nam-Yangsan    300 m'],
    ['sw1', 322, '남양산IC   ↗', 'Nam-Yangsan    300 m'],
    ['exit-w', 388, '양산   ·   물금   ↑', 'Yangsan      Mulgeum'],
    ['rivera', 790, '양산타워   ↑', 'Yangsan Tower'],
    ['riverb', 493.12, '양산천   ↑', 'Yangsancheon'],
    ['west-in', 415, '양산역    ↗', 'Yangsan Station'],
    ['east', [-119.98, -310.48], '양산시청   ↑', 'City Hall'],
    ['sapa', 1052.3, '양산역   ↶', 'Yangsan Station'],
    ['south1', 754, '남양산IC   ↗', 'Nam-Yangsan'],
    ['north1', 142.5, '남양산IC   ↗', 'Nam-Yangsan'],
  ]
  for (const [key, at0, text, sub] of boards) {
    const lane = traffic.lanes.get(key)
    if (!lane) continue
    const s = typeof at0 === 'number' ? at0 : lane.project(at0[0], at0[1])
    const p = lane.at(s),
      ang = signedYaw(p, lane.at(s + 1)),
      high = key === 'ne1' || key === 'sw1'
    const at = (u: number, h: number, k: number) => move(p, ang, u, h, k)
    const fallback = high
      ? 5.19
      : key.startsWith('river')
        ? 2.56
        : key.startsWith('toll') || key.startsWith('exit')
          ? 3.23
          : 2.58
    // on a surveyed road the mast stands at the right kerb, not 5.1 m from the lane
    const side = kerb(key, p, ang) ?? fallback
    const w = high ? 7.75 : 5.82,
      h = high ? 2.84 : 2.04
    const q = at(0, 0, side)
    poles.cylinder(q[0], q[1] - 0.46, q[2], 0.19, 8.35, steel, 9, 0.123)
    obs.add('guide', at(-0.15, 0, side), at(0.15, 0, side), 0.34, -0.27, 8.11)
    for (const y of [6.56, 7.53]) poles.beam(at(0, y, side), at(0, y, -w / 2), 0.127, al)
    const c = at(-0.17, 7, 0)
    poles.box(...c, 0.16, h + 0.09, w + 0.09, 0xcbd4cc, ang)
    obs.add('sign', at(-0.17, 0, w / 2), at(-0.17, 0, -w / 2), 0.217, 7 - h / 2, 7 + h / 2)
    label(signs, at(-0.259, 7, 0), w, h, ang + Math.PI / 2, text, sub, '#19634e', '#ffffee', 0.31)
  }
  tollGate(signs, data.city, mark, lights, lamps, obs)
  const updateCrossings = crossings(parent, traffic, mark, poles, curb, obs)
  screens(data.city, poles, panels, mark, obs, data.height)
  poles.add(parent, surface(), 'road-hardware')
  lights.add(parent, light, 'road-lights', false)
  park.add(parent, surface(), 'river-benches')
  curb.add(parent, pavers(true), 'pavement', false)
  panels.add(
    parent,
    surface({ transparent: true, opacity: 0.59, depthWrite: false }),
    'acoustic-screens',
  )
  mark.add(
    parent,
    surface({ polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
    'directions',
    false,
  )
  // One draw for every lens in the city. Transfer colours only on a phase change.
  const lenses = new T.InstancedMesh(
    new T.SphereGeometry(0.204, 10, 7),
    new T.MeshBasicMaterial(),
    bulbs.length,
  )
  lenses.name = 'junction-signals'
  bulbs.forEach(({ pose }, i) => lenses.setMatrixAt(i, pose))
  signs.add(lenses)
  parent.add(signs)
  function update() {
    updateCrossings()
    for (let i = 0; i < bulbs.length; i++) {
      const lamp = bulbs[i]
      const tint =
        lamp.gate.state !== lamp.phase
          ? 0x263233
          : lamp.phase === 'red'
            ? 0xff3125
            : lamp.phase === 'green'
              ? 0x21fa96
              : 0xffbf28
      if (lamp.tint === tint) continue
      lenses.setColorAt(i, lensColor(tint))
      lamp.tint = tint
      lenses.instanceColor!.needsUpdate = true
    }
  }
  update()
  return { light, bulbs, lamps, benches, update, dropped, surveyedLamps }
}
