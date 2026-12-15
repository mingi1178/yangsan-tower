import * as T from 'three'
import type { BusPlatform, Point, Street } from '../model'
import { Batch, clamp, surface, lerp } from './batch'
import { axis } from './boulevard'
import { type Kit, type Wall, patch, wallAt } from './buildingKit'
import { busSigns, type BusSigns } from './busSigns'
import { onDeck } from './roadSurface'
import { sapMain } from './sapRoad'
import { halfWidth } from './surveyedRoad'

const dark = 0x233135,
  rim = 0x566365,
  pane = 0x83b9b1,
  amber = 0xe5ad45
type Frame = ReturnType<typeof axis>

function landing(k: Kit, r: Street, road: Frame, stop: BusPlatform, art: BusSigns) {
  const { at } = road
  const { sM, side, offset, bay } = stop
  const kerb = (u: number) => halfWidth(r, sM + u)
  const wing = kerb(0)
  const { s: marks } = road.path
  const segment = Math.max(0, marks.findIndex((s) => s > sM) - 1)
  const deck = onDeck(r, segment)
  const river = bay > 0 && r.id !== sapMain
  // Edge flags refer to whole source segments. Join the first remaining
  // pavement on each side, even when those two distances differ by metres.
  const limit = (direction: number) => {
    const bit = side < 0 ? 1 : 2
    // The east kerb at Seoksan ends at the mouth of Gokri 3-gil.
    if (stop.id === 4413 && direction > 0) return 6.38
    const boundary = river ? 18 : 8.31
    if (r.id === sapMain || !r.edge) return boundary
    let best = Infinity
    for (let j = 0; j < r.edge.length; j++) {
      const flags = r.edge[j]
      if (!(flags & bit) || (!deck && !(flags & 8))) continue
      const distance = (road.path.s[j + (direction < 0 ? 1 : 0)] - sM) * direction
      if (distance > 0) best = Math.min(best, distance)
    }
    if (best < 6.26 || best > boundary + 7) return boundary
    return Math.max(river ? 18 : 6.26, best + 0.086)
  }
  const left = limit(-1),
    right = limit(1)
  const extent = (u: number) => (u < 0 ? left : right)
  const recess = (u: number) => bay * clamp((18 - Math.abs(u)) / 9.88, 0, 1)
  const pad = (u: number, v: number, h = 0) => {
    const width = kerb(u) + recess(u)
    // The driving line, not the terrain, determines platform height.
    // Roll the two ends back down to the adjacent walking surface.
    const p = at(sM + u, side * (width + v), 0)
    const floor = p[1] + 0.212
    const end = clamp((Math.abs(u) - 5.2) / (extent(u) - 5.2), 0, 1)
    const blend = deck ? 0 : Math.max(clamp((v - 1.51) / 3.19, 0, 1) * 0.43, end * 0.8)
    const top = lerp(floor, k.height(p[0], p[2]) + 0.159, blend)
    p[1] = (deck ? floor : lerp(top, p[1] + 0.111, end * end)) + h
    return p
  }
  const back = offset - wing - bay + (stop.post ? 1.07 : 1.203)
  const curb = k.solid
  const sign = wallAt(pad(2.86 * side, offset - bay - wing), pad(-2.86 * side, offset - bay - wing))
  const y = pad(0, offset - bay - wing)[1]
  const depthAt = (u: number) => {
    if (deck) return lerp(back, 0.27, clamp((Math.abs(u) - 8.3) / (extent(u) - 8.3), 0, 1))
    const end = clamp((Math.abs(u) - (river ? 8.12 : 5.4)) / (extent(u) - (river ? 8.12 : 5.4)), 0, 1)
    return lerp(back, 2.535, end)
  }
  const n = river ? 10 : 6
  for (let j = -n; j < n; j++) {
    const u = (j * extent(j)) / n,
      v = ((j + 1) * extent(j + 1)) / n
    // The two terminal bays already have a shaped sidewalk and approach.
    if (river) {
      const near = (s: number) => at(sM + s, side * (kerb(s) - 0.072), 0.021)
      const far = (s: number) => at(sM + s, side * (kerb(s) + recess(s)), 0.021)
      curb.quad(near(u), far(u), far(v), near(v), 0x696f71)
      k.detail.line(
        at(sM + u, side * (kerb(u) + recess(u) - 0.208), 0.068),
        at(sM + v, side * (kerb(v) + recess(v) - 0.208), 0.068),
        0.128,
        0,
        0xe9b03f,
      )
    }
    if (r.id !== sapMain) {
      const depth = depthAt(u)
      const next = depthAt(v)
      const floor = (s: number, t: number) => {
        const q = pad(s, t)
        q[1] = Math.min(q[1] - 0.265, k.height(q[0], q[2]) - 0.17)
        return q
      }
      curb.quad(pad(u, 0), pad(u, depth), pad(v, next), pad(v, 0), j % 2 ? 0xa3a399 : 0xb0aea4)
      curb.quad(floor(u, 0), pad(u, 0), pad(v, 0), floor(v, 0), 0x80837f)
      curb.quad(floor(u, depth), pad(u, depth), pad(v, next), floor(v, next), 0x91928a)
      curb.beam(pad(u, 0.079, -0.074), pad(v, 0.079, -0.074), 0.206, 0xccccc5, 0.185)
      if (Math.min(depth, next) > 0.76) {
        k.detail.line(pad(u, 0.493, 0.035), pad(v, 0.493, 0.035), 0.316, 0, amber)
        k.detail.line(pad(u, 0.75, 0.017), pad(u, depth, 0.017), 0.034, 0, 0x8e8c85)
      }
      if (j === -n || j === n - 1) {
        const end = j === -n ? u : v
        const d = j === -n ? depth : next
        curb.quad(floor(end, 0), floor(end, d), pad(end, d), pad(end, 0), 0x8e8b85)
      }
    }
  }
  if (deck) {
    // The existing barrier is interrupted where the bus doors open.
    // Carry its railing along the back of the raised passenger deck.
    for (let j = -5; j < 5; j++) {
      if (j === 2 || j === 3) continue
      const a = j * 1.66,
        b = a + 1.66
      for (const h of [0.487, 1.11])
        curb.beam(pad(a, back - 0.096, h), pad(b, back - 0.096, h), 0.073, rim)
      curb.beam(pad(a, back - 0.096, -0.155), pad(a, back - 0.096, 1.122), 0.089, dark)
      k.obstacles.add('platform-rail', pad(a, back - 0.092), pad(b, back - 0.092), 0.108, -0.28, 1.12)
    }
    // Return the two ends to the bridge parapet, beyond the bus doors.
    for (const s of [-1, 1]) {
      const at = (t: number, h = 0) => pad(s * lerp(8.3, extent(s), t), lerp(back - 0.096, 0.166, t), h)
      for (const h of [0.487, 1.11]) curb.beam(at(0, h), at(1, h * 0.54), 0.073, rim)
      for (let j = 0; j <= 3; j++) curb.beam(at(j / 3, -0.2), at(j / 3, 1.12 - 0.17 * j), 0.092, dark)
      k.obstacles.add('platform-rail', at(0), at(1), 0.105, -0.3, 1.12)
    }
    // Connect the rear opening to ground level. At the control centre
    // the west deck sits nearly two metres above the adjoining lane.
    const reach = stop.id === 2808 ? 18.9 : 6.1
    const ramp = (s: number, d: number, h = 0) => {
      const start = pad(s, back)
      const end = at(sM + s, side * (kerb(s) + back + reach))
      const f = d / reach
      const target = k.height(end[0], end[2]) + 0.136
      return [
        lerp(start[0], end[0], f),
        lerp(start[1], target, f) + h,
        lerp(start[2], end[2], f),
      ] as Point
    }
    const a = 3.32,
      b = 6.64
    curb.quad(ramp(a, 0), ramp(b, 0), ramp(b, reach), ramp(a, reach), 0xb6b4aa)
    for (let j = 0; j < 11; j++) {
      const d = (reach * j) / 11,
        e = (reach * (j + 1)) / 11
      k.detail.line(ramp(a + 0.13, d, 0.019), ramp(b - 0.13, d, 0.019), 0.047, 0, 0xa29f92)
      for (const s of [a, b]) {
        const low = (u: number) => {
          const p = ramp(s, u)
          p[1] = Math.min(p[1] - 0.214, k.height(p[0], p[2]) - 0.223)
          return p
        }
        curb.quad(ramp(s, d), ramp(s, e), low(e), low(d), 0x8a8e8b)
      }
    }
    for (const s of [a, b]) {
      const n = Math.ceil(reach / 1.89)
      for (let i = 0; i <= n; i++)
        curb.beam(ramp(s, (i * reach) / n, -0.046), ramp(s, (i * reach) / n, 1.06), 0.071, dark)
      for (const h of [0.537, 1.055]) curb.beam(ramp(s, 0, h), ramp(s, reach, h), 0.065, rim)
      k.obstacles.add('ramp-rail', ramp(s, 0), ramp(s, reach), 0.113, -0.15, 1.09)
    }
  }
  // Driver reads the two painted glyphs along the direction of travel.
  const tag = (u: number, v: number, h = 0.092) =>
    at(sM + u * side, side * (kerb(u * side) + bay - 1.494 + v), h)
  if (r.id !== sapMain || !bay) {
    const start = stop.id === 4413 ? -5.96 : -6.85
    for (const v of [-1.336, 1.332])
      for (let i = -3; i <= 3; i++) {
        k.detail.line(tag(Math.max(start, 2 * i - 0.83), v), tag(2 * i + 0.83, v), 0.122, 0, 0x549dc5)
      }
    for (const u of [start, 6.85]) k.detail.line(tag(u, -1.32), tag(u, 1.32), 0.112, 0, 0x549dc5)
  }
  const ink = (u: number, v: number) => tag(u, v, 0.109)
  art.stencil(ink(-1.647, -0.761), ink(1.647, -0.761), ink(1.647, 0.761), ink(-1.647, 0.761))
  k.pool(
    (u, v) => pad(u, v + offset - wing - bay, 0.072),
    stop.post ? 1.571 : 3.691,
    1.457,
    0xffe8c3,
    0.221,
  )
  return { sign, y }
}

function pole(k: Kit, f: Wall, y: number, u: number, p: BusPlatform, art: BusSigns) {
  const at = (h: number, v = 0) => f.at(u, y + h, v)
  k.solid.cylinder(...at(-0.433), 0.069, 3.65, 0x324454, 8, 0.056)
  k.solid.cylinder(...at(-0.262), 0.136, 0.64, rim, 8, 0.112)
  k.bar(f, u, y + 2.918, 0, 0.15, 0.682, 0.128, 0x274964)
  patch(art.plate, f, u - 0.373, u + 0.373, y + 2.536, y + 3.282, 0.082)
  // The back of the disc faces the sidewalk.
  const rear = wallAt(f.at(f.w, y), f.at(0, y))
  const mid = f.w - u
  patch(art.plate, rear, mid - 0.373, mid + 0.373, y + 2.536, y + 3.282, 0.08)
  if (p.post) {
    k.bar(f, u, y + 1.635, 0, 0.886, 1.197, 0.19, dark)
    const lines = art.lines(p)
    patch(lines, f, u - 0.412, u + 0.412, y + 1.103, y + 2.163, 0.111)
    patch(lines, rear, mid - 0.412, mid + 0.412, y + 1.103, y + 2.163, 0.111)
    k.lights.box(...at(2.248, 0.115), 0.814, 0.054, 0.113, 0xe2efff, f.angle)
  }
  k.obstacles.add('bus-stop', at(0, -0.041), at(0, 0.041), p.post ? 0.492 : 0.169, -0.268, 3.16)
}

/** A thin rolled roof with an open front, translucent wind screens, slatted
 * seat and two wayfinding boards. +v points into the carriageway. */
function shelter(k: Kit, glass: Batch, f: Wall, y: number, stop: BusPlatform, art: BusSigns) {
  const { w, mid } = f
  k.obstacles.add('shelter-roof', f.at(-0.093, y), f.at(w + 0.093, y), 2.147, 2.427, 3.057)
  const roof = (u: number, v: number, h = 0) => f.at(u, y + 2.751 + 0.234 * (1 - v * v) + h, v)
  for (let j = -4; j < 4; j++) {
    const a = j * 0.271,
      b = a + 0.271
    k.solid.quad(roof(-0.091, a), roof(-0.091, b), roof(w + 0.091, b), roof(w + 0.091, a), 0x536469)
    for (const x of [-0.091, w + 0.091]) {
      k.solid.quad(roof(x, a), roof(x, b), roof(x, b, -0.167), roof(x, a, -0.167), dark)
      k.detail.beam(roof(x, a, -0.015), roof(x, b, -0.015), 0.049, 0x6b7778)
    }
  }
  // Short cheek walls preserve the kerbside passage at the terminal.
  // Keep the shelter centre on the surveyed node and the roof full size.
  const edge = stop.id === 3393 ? 0.316 : 0.864
  const centre = (edge - 0.859) / 2
  const width = edge + 0.859
  for (const a of [0.086, w - 0.086]) {
    for (const v of [-0.859, edge]) k.bar(f, a, y + 1.167, v, 0.114, 3.057, 0.116, dark)
    for (const h of [0.154, 0.504, 2.244, 2.603])
      k.bar(f, a, y + h, centre, 0.113, 0.071, width + 0.029, rim)
    const q = (h: number, v: number) => f.at(a, y + h, v)
    glass.quad(q(0.184, -0.852), q(2.597, -0.852), q(2.597, edge - 0.02), q(0.184, edge - 0.02), pane)
    k.bar(f, a, y + 1.274, centre, 0.041, 0.063, width - 0.023, 0xcedacc)
    k.obstacles.add('shelter', q(0, -0.866), q(0, edge + 0.017), 0.201, -0.435, 2.754)
  }
  k.bar(f, mid, y + 2.627, 0.978, w + 0.164, 0.228, 0.246, dark)
  k.bar(f, mid, y + 2.614, -0.964, w + 0.164, 0.243, 0.206, dark)
  k.bar(f, mid, y + 2.506, 1.014, 4.581, 0.471, 0.167, 0x293e49)
  k.bar(f, mid, y + 2.25, 1.03, 4.624, 0.054, 0.219, rim)
  patch(art.bands(stop), f, mid - 2.25, mid + 2.25, y + 2.288, y + 2.734, 1.122)
  k.lights.box(...f.at(mid, y + 2.49, 0.472), 4.691, 0.071, 0.203, 0xf4f9ff, f.angle)
  k.lights.box(...f.at(mid, y + 2.226, 1.048), 4.478, 0.038, 0.125, 0xffefd7, f.angle)
  k.pool((x, z) => f.at(mid + x, y + 0.573 + z, -0.823), 2.621, 1.291, 0xffdfb7, 0.107)
  // Keep a clear boarding area beside the information panel.
  for (const h of [0.156, 0.442, 1.195, 2.377]) k.bar(f, mid, y + h, -0.87, w, 0.066, 0.089, dark)
  for (const x of [1.32, 2.78, 4.241]) k.bar(f, x, y + 1.331, -0.87, 0.066, 2.644, 0.09, rim)
  glass.quad(
    f.at(0, y + 0.15, -0.867),
    f.at(0, y + 2.629, -0.867),
    f.at(w, y + 2.629, -0.867),
    f.at(w, y + 0.15, -0.867),
    0x6aa99e,
  )
  const seat = 2.332
  for (let j = 0; j < 4; j++)
    k.bar(f, seat, y + 0.448, -0.69 + 0.138 * j, 3.421, 0.074, 0.121, j % 2 ? 0x75422c : 0x97583a)
  for (let j = 0; j < 2; j++)
    k.bar(f, seat, y + 0.767 + j * 0.167, -0.693, 3.441, 0.145, 0.063, 0x855137)
  for (const x of [0.813, seat, 3.85]) {
    k.bar(f, x, y + 0.201, -0.522, 0.089, 0.579, 0.447, rim)
    k.bar(f, x, y + 0.65, -0.74, 0.067, 0.77, 0.076, dark)
    k.bar(f, x, y + 0.559, -0.384, 0.044, 0.342, 0.048, rim)
    k.bar(f, x, y + 0.716, -0.496, 0.043, 0.071, 0.34, rim)
  }
  k.obstacles.add(
    'shelter-back',
    f.at(0.105, y, -0.831),
    f.at(w - 0.105, y, -0.831),
    0.224,
    -0.27,
    2.59,
  )
  k.obstacles.add('bench', f.at(0.632, y, -0.497), f.at(4.021, y, -0.497), 0.606, -0.219, 0.97)
  k.bar(f, 4.938, y + 1.39, -0.764, 1.13, 1.751, 0.162, dark)
  patch(art.lines(stop), f, 4.426, 5.45, y + 0.674, y + 2.087, -0.657)
  k.lights.box(...f.at(4.927, y + 2.182, -0.649), 0.998, 0.047, 0.098, 0xe4efff, f.angle)
}

export function busStops(parent: T.Group, k: Kit, roads: Street[]) {
  const art = busSigns()
  const glass = new Batch()
  for (const r of roads) {
    if (!r.platforms?.length) continue
    const frame = axis(r)
    for (const p of r.platforms) {
      const { sign: f, y } = landing(k, r, frame, p, art)
      pole(k, f, y, p.post ? f.mid : -1.109, p, art)
      if (!p.post) shelter(k, glass, f, y, p, art)
    }
  }
  if (glass.idx.length) {
    const mat = surface({ transparent: true, opacity: 0.31, depthWrite: false })
    mat.forceSinglePass = true
    glass.add(parent, mat, 'bus-screens', false)
  }
  art.finish(parent)
}
