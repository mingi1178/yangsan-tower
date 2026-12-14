import * as T from 'three'
import type { City } from '../model'
import { end, fan, islands, mid, Plaza, split, start } from '../sim/toll'
import { Batch, lerp, surface } from './batch'
import type { Obstacles } from './collision'
import type { Lamp } from './night'
import { canopy, tollOffice } from './tollCanopy'
import { hiPass, tollSigns } from './tollSigns'
import { asphalt, mix3 } from './transport'

const outward = [37377941, 468186413, 957203199],
  inward = [37377942, 468186415, 468186414]
const ice = 0xe2e2da,
  yellow = 0xf1b43a,
  grey = 0x8c979b,
  black = 0x2e3536,
  blue = 0x3b9ec6
// Remove the original line-width guardrails and painted edges only inside
// the widened approaches. Preserve the road heights and bridge support mask.
export function reservePlaza(city: City) {
  const axes = new Plaza(city.toll)
  for (const road of city.roads) {
    if (!outward.includes(road.id) && !inward.includes(road.id)) continue
    road.edge = road.points.slice(1).map((next, i) => {
      const s = axes.along(mix3(road.points[i], next, 0.5))
      const edge = road.edge?.[i] ?? 15
      return s >= start - 1 && s <= end + 1 ? edge & 4 : edge
    })
  }
}

export function tollGate(
  host: T.Group,
  city: City,
  mark: Batch,
  lights: Batch,
  lamps: Lamp[],
  obs: Obstacles,
) {
  const roof = city.toll,
    p = new Plaza(roof),
    a = p.angle,
    b = new Batch(),
    deck = new Batch()
  const survey = (ids: number[]) => {
    // The first link loops back toward the city. Only its straight approach
    // crosses this window. Work in the coordinate frame of the surveyed roof.
    const q = city.roads
      .filter((r) => ids.includes(r.id))
      .flatMap((r) =>
        r.points.map((v) => ({ s: p.along(v), d: p.across(v), y: v[1], radius: r.width * 0.5 })),
      )
      .filter((q) => q.s >= start - 17 && q.s <= end + 17 && Math.abs(q.d) < 24)
      .sort((a, b) => a.s - b.s)
    if (q.length < 2 || q[0].s > start || q[q.length - 1].s < end)
      throw new Error('요금소 연결도로 범위 오류')
    return (u: number) => {
      const i = Math.max(
        1,
        q.findIndex((v) => v.s >= u),
      )
      const l = q[i - 1],
        r = q[i]
      const f = (u - l.s) / (r.s - l.s || 1)
      return { d: lerp(l.d, r.d, f), y: lerp(l.y, r.y, f), radius: lerp(l.radius, r.radius, f) }
    }
  }
  const neg = survey(inward),
    pos = survey(outward)
  const section = (u: number) => {
    const left = neg(u),
      right = pos(u),
      f = fan(u)
    const lo = lerp(left.d - left.radius, islands[0] - 0.87, f)
    const hi = lerp(right.d + right.radius, islands[8] + 0.87, f)
    // Close the central verge gradually before the islands. The outer ends
    // match both surveyed road edges, including the curved departure.
    const k = Math.min(1, f * 3.2)
    const median = lerp((right.d + left.d) * 0.5, islands[split], f)
    const insideL = lerp(left.d + left.radius, median, k)
    const insideR = lerp(right.d - right.radius, median, k)
    const y = (v: number) =>
      lerp(left.y, right.y, Math.min(1, Math.max(0, (v - left.d) / (right.d - left.d)))) + 0.019
    const at = (v: number, dy = 0.0) => p.position(u, y(v) + dy, v)
    const via = (j: number, dy = 0.0) => at(lerp(j < split ? left.d : right.d, mid(j), f), dy)
    const edge = (k: number, dy = 0.0) => at(lerp(k <= split ? left.d : right.d, islands[k], f), dy)
    return { lo, hi, divider: insideR, insideL, insideR, at, via, edge }
  }
  for (let u = start; u < end; u += 2) {
    const l = section(u),
      r = section(u + 2)
    const across = (d: number, e: number, h: number, w: number, c: number) =>
      mark.line(l.at(d, h), r.at(e, h), w, 0, c)
    for (const [v, w, x, z] of [
      [l.lo, l.insideL, r.lo, r.insideL],
      [l.insideR, l.hi, r.insideR, r.hi],
    ]) {
      // Subdivide the slab itself across the wheel tracks. Separate nearly
      // coincident surfaces alias from the gallery, 470 m from the gate.
      if (Math.abs(u + 1) < 44) {
        const lo = v === l.lo ? 0 : split
        const hi = lo === 0 ? split : 8
        let A = l.at(v),
          D = r.at(x),
          shade = 1
        const next = (B: typeof A, C: typeof D, f = 1) => {
          deck.quad(A, B, C, D, 0x918a81, shade, f)
          A = B
          D = C
          shade = f
        }
        const tone = 1 - 0.195 * Math.min(1, (44 - Math.abs(u + 1)) / 17)
        for (let i = lo; i < hi; i++) {
          const L = p.across(l.via(i)),
            R = p.across(r.via(i))
          for (const t of [-0.82, 0.82]) {
            next(l.at(L + t - 0.51), r.at(R + t - 0.51))
            next(l.at(L + t), r.at(R + t), tone)
            next(l.at(L + t + 0.51), r.at(R + t + 0.51))
          }
        }
        next(l.at(w), r.at(z))
      } else deck.quad(l.at(v), l.at(w), r.at(z), r.at(x), Math.abs(u + 1) < 52 ? 0x877f79 : 0x767675)
      obs.add('plaza', l.at(v), l.at(w), 2.16, -0.81, 0.015)
    }
    for (const side of [-1, 1]) {
      const x = side < 0 ? l.lo : l.hi,
        z = side < 0 ? r.lo : r.hi
      const v = l.at(x),
        w = r.at(z)
      b.line(v, w, 0.395, 0.71, 0xb8b5a9)
      b.beam(l.at(x, 0.79), r.at(z, 0.79), 0.213, 0xa0a7a4, 0.148)
      obs.add('plaza-edge', v, w, 0.41, 0, 0.92)
      deck.quad(v, w, r.at(z, -1.78), l.at(x, -1.78), 0xa5aaa3)
      across(x - 0.51 * side, z - 0.51 * side, 0.033, 0.18, ice)
    }
    for (const side of [-1, 1]) {
      const d = side < 0 ? l.insideL : l.insideR,
        e = side < 0 ? r.insideL : r.insideR
      if (side > 0 || d !== l.insideR || e !== r.insideR) {
        b.line(l.at(d), r.at(e), 0.52, 0.52, 0xadafa9)
        b.beam(l.at(d, 0.65), r.at(e, 0.65), 0.23, grey, 0.23)
        obs.add('divider', l.at(d), r.at(e), 0.69, 0, 0.81)
        if (d !== l.insideR || e !== r.insideR || l.insideL !== l.insideR || r.insideL !== r.insideR)
          deck.quad(l.at(d), r.at(e), r.at(e, -1.78), l.at(d, -1.78), 0xa5aaa3)
      }
      across(d + side * 0.59, e + side * 0.59, 0.04, 0.17, yellow)
    }
    if (Math.abs(u) < 44 && u % 8 === 0)
      mark.line(l.at(l.lo + 0.51, 0.022), l.at(l.hi - 0.51, 0.022), 0.043, 0, 0x756f69)
    if (Math.abs(u) < 66)
      for (let k = 0; k < 8; k++) {
        if (!hiPass(k)) continue
        const w = k === 1 ? 0.26 : 0.314
        mark.line(l.via(k, 0.026), r.via(k, 0.026), w, 0, blue)
      }
    if (Math.abs(u) < 26 && Math.abs(u) > 9)
      for (const i of [1, 2, 4, 5, 6, 7]) {
        const edge = islands[i]
        for (const s of [-1, 1]) across(edge + s * 0.711, edge + s * 0.711, 0.047, 0.112, ice)
      }
    if (Math.abs(u) < 57 && Math.abs(u) > 14 && u % 6 !== 0)
      for (const k of [1, 2, 4, 5, 6, 7]) mark.line(l.edge(k, 0.049), r.edge(k, 0.049), 0.144, 0, ice)
  }
  const at = (u: number, y: number, v: number) => p.position(u, y + 0.32, v)
  const block = (
    u: number,
    y: number,
    v: number,
    w: number,
    h: number,
    d: number,
    c: number,
    set = b,
  ) => set.box(...at(u, y, v), w, h, d, c, a)
  canopy(host, p, roof.w, roof.d, b, obs)
  tollOffice(
    city.buildings.find((h) => h.id === 'toll-office')!,
    p,
    b,
    lights,
    obs,
  )
  tollSigns(host, p, b, (u, j) => section(u).via(j))

  for (const [i, d] of islands.entries()) {
    const width = i === split ? 1.44 : 1.19
    block(0, 0.186, d, 29.68, 0.395, width, 0xbebeb4)
    obs.add('island', at(-14.86, 0, d), at(14.86, 0, d), width, 0, 0.51)
    for (const s of [-1, 1]) {
      block(4.58 * s, 3.32, d, 0.61, 5.86, 0.53, ice)
      block(4.58 * s, 0.79, d, 0.81, 0.88, 0.83, yellow)
      obs.add('toll-post', at(s * 4.58 - 0.33, 0, d), at(s * 4.58 + 0.33, 0, d), 0.65, 0, 6.4)
      block(14.65 * s, 0.84, d, 0.65, 0.958, width - 0.04, 0x252827)
      for (const dir of [-1, 1])
        for (let j = 0; j < 2; j++)
          b.beam(
            at(15 * s, 1.17 - j * 0.373, d),
            at(15 * s, 0.74 - j * 0.373, d + dir * 0.52),
            0.124,
            yellow,
            0.105,
            true,
          )
      for (let j = 0; j < 4; j++)
        block((5.76 + j * 2.61) * s, 0.353, d, 1.14, 0.17, width + 0.035, yellow)
      block(10.81 * s, 1.58, d, 0.13, 2.61, 0.138, grey)
      block(10.84 * s, 2.864, d, 0.143, 0.277, 0.892, 0x276ca2)
      for (let j = 0; j < 2; j++) {
        const u = (7.63 + 6.11 * j) * s
        b.cylinder(...at(u, 0.38, d), 0.117, 0.934, yellow, 7)
        b.cylinder(...at(u, 1.12, d), 0.123, 0.08, black, 7)
      }
      block(4.58 * s, 3.4, d, 0.63, 0.126, 0.58, 0xb4b7af)
      block(4.58 * s, 5.94, d, 0.849, 0.42, 0.701, 0xbec2bf)
      obs.add('toll-marker', at(10.76 * s, 0, d), at(10.91 * s, 0, d), 0.76, 0, 2.97)
    }
    if (i === 0 || i === 8) continue
    block(0, 1.72, d, 3.26, 2.71, 1.28, 0xe9b53a)
    block(0, 2.18, d, 3.36, 1.29, 1.303, 0x345967)
    block(0, 3.17, d, 3.73, 0.246, 1.59, ice)
    for (const k of [-1, 1])
      for (const s of [-1, 1]) block(k * 1.62, 2.18, d + s * 0.667, 0.114, 1.52, 0.114, ice)
    for (const k of [-1, 1]) {
      block(0.32, 2.21, d + k * 0.677, 0.095, 1.43, 0.078, ice)
      block(0, 1.54, d + k * 0.679, 3.31, 0.124, 0.095, black)
      block(0, 1.023, d + k * 0.661, 2.91, 0.582, 0.052, 0xd17c29)
      block(2.89 * k, 1.327, d, 0.983, 1.89, 0.722, 0xe79d31)
      block(2.89 * k, 1.567, d, 0.997, 0.563, 0.754, 0x31424b)
      block(2.89 * k, 1.398, d, 1.021, 0.145, 0.788, ice)
      block(2.89 * k, 2.287, d, 1.09, 0.169, 0.805, 0xad7732)
      block(k * 3.747, 1.087, d, 0.123, 1.454, 0.114, grey)
      block(k * 3.747, 1.874, d, 0.305, 0.389, 0.342, black)
      obs.add('toll-reader', at(k * 2.345, 0, d), at(k * 3.435, 0, d), 0.805, 0.38, 2.372)
      obs.add('toll-sensor', at(k * 3.595, 0, d), at(k * 3.899, 0, d), 0.342, 0.36, 2.07)
    }
    obs.add('toll-booth', at(-1.9, 0, d), at(1.9, 0, d), 1.62, 0, 3.41)
  }
  for (let j = 0; j < 8; j++) {
    const side = j < split ? -1 : 1
    const v = mid(j)
    const head = v - 1.393 * side
    block(-7.154 * side, 6.282, v, 0.654, 0.123, 3.868, ice)
    for (const dir of [-1, 1]) {
      block(-6.764 * side, 6.102, v + dir * 1.527, 1.04, 0.132, 0.124, grey)
      b.beam(
        at(-7.4 * side, 5.599, head),
        at(-7.4 * side, 5.877, head + 0.269 * dir),
        0.113,
        0x68ef89,
        0.095,
        true,
      )
      lights.beam(
        at(-7.407 * side, 5.599, head),
        at(-7.407 * side, 5.877, head + 0.269 * dir),
        0.114,
        0x65ff86,
        0.104,
        true,
      )
    }
    block(-7.41 * side, 5.842, head, 0.104, 0.463, 0.108, 0x6bfd87, lights)
    for (const s of [-1, 1]) {
      block(3.3 * s, 6.09, v, 1.71, 0.16, 0.33, 0xf5f2d4, lights)
      lamps.push({ bulb: at(3.3 * s, 5.96, v), height: 5.96 })
    }
  }
  obs.add('toll-signals', at(-7.22, 0, -3.31), at(-7.22, 0, 22.5), 0.57, 5.38, 6.41)
  obs.add('toll-signals', at(7.22, 0, -22.5), at(7.22, 0, -3.31), 0.57, 5.38, 6.41)
  for (let j = 0; j < 21; j++) {
    const u = -16.51 - j * 2.636
    const q = section(u)
    const v = q.divider + 0.66
    b.cylinder(...q.at(v), 0.094, 0.792, 0xe6613e, 7, 0.087)
    b.cylinder(...q.at(v, 0.542), 0.099, 0.147, ice, 7)
  }
  deck.add(host, asphalt(), 'toll-paving', false)
  b.add(host, surface(), 'namyangsan-gate')
}
