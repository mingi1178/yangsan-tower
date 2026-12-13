import * as T from 'three'
import type { City } from '../model'
import { end, fan, islands, mid, Plaza, split, start } from '../sim/toll'
import { Batch, lerp, surface } from './batch'
import type { Obstacles } from './collision'
import type { Lamp } from './night'
import { label } from './signs'
import { mix3 } from './transport'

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
      deck.quad(l.at(v), l.at(w), r.at(z), r.at(x), Math.abs(u) < 46 ? 0x989387 : 0x747876)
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
    if (Math.abs(u) < 66)
      for (const k of [1, 5, 6, 7]) {
        const w = k === 1 ? 0.27 : 0.389
        mark.line(l.via(k, 0.026), r.via(k, 0.026), w, 0, blue)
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
  // Travelling direction is local X. Clear headroom is measured below the
  // signal gantry as well as below the covered walkway and the projecting sign.
  block(0, 7.03, 0, roof.d, 1.68, roof.w, 0xd1d1ca)
  block(0, 7.95, 0, roof.d + 0.24, 0.19, roof.w + 0.36, ice)
  block(0, 8.09, 0, roof.d - 0.45, 0.12, roof.w - 0.37, 0xc9c8bd)
  obs.add('toll-roof', at(0, 0, -23.64), at(0, 0, 23.64), roof.d + 0.26, 6.13, 8.27)
  for (const s of [-1, 1]) block(0, 8.104, (roof.w / 2 - 0.13) * s, roof.d, 0.19, 0.247, grey)
  block(0, 9.55, 0, 0.47, 1.92, 10.72, 0x91b3c2)
  for (let i = -2; i <= 2; i++) block(0, 8.54, i * 2.17, 0.122, 0.85, 0.118, grey)
  for (const sign of [-1, 1]) {
    const x = (roof.d * 0.5 + 0.032) * sign
    block(x, 6.97, 0, 0.154, 1.14, roof.w, 0x627278)
    for (const y of [6.35, 6.77, 7.54, 7.89])
      block(x + 0.105 * sign, y, 0, 0.124, 0.082, roof.w + 0.16, ice)
    for (let j = -22; j <= 22; j++)
      block(x + 0.102 * sign, 6.92, j, 0.155, 1.21, 0.058, j % 4 ? grey : ice)
    const angle = a - (sign * Math.PI) / 2
    for (const korean of [true, false]) {
      const name = label(
        host,
        at(sign * 0.31, 9.55, (korean ? 2.91 : -2.39) * sign),
        korean ? 4.74 : 5.77,
        1.82,
        angle,
        korean ? '남양산' : 'Namyangsan',
        '',
        korean ? '#4595af' : '#558da4',
        '#fffef1',
        0.38,
      )
      name.material.polygonOffset = true
      name.material.polygonOffsetFactor = -1
      name.material.polygonOffsetUnits = -2
    }
    // The outer open stair and its two stringers.
    const v = sign * (roof.w * 0.5 + 0.76)
    for (let j = 0; j < 29; j++)
      block(sign * (j * 0.282 - 4.6), 0.21 + j * 0.226, v, 0.302, 0.13, 1.24, grey)
    for (const t of [-0.56, 0.56])
      for (const h of [-0.03, 1.22])
        b.beam(
          at(-4.74 * sign, h, v + t),
          at(3.63 * sign, h + 6.5, v + t),
          0.099,
          ice,
          h > 0 ? 0.11 : 0.34,
        )
    obs.add('toll-stair', at(-4.71, 0, v), at(4.71, 0, v), 1.4, 0, 7.6)
  }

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
      block(10.84 * s, 2.7, d, 0.126, 0.52, 0.79, 0x246aa7)
      obs.add('toll-marker', at(10.76 * s, 0, d), at(10.91 * s, 0, d), 0.76, 0, 2.97)
    }
    if (i === 0 || i === 8) continue
    block(0, 1.72, d, 3.26, 2.71, 1.28, 0xe9b53a)
    block(0, 2.18, d, 3.36, 1.29, 1.303, 0x345967)
    block(0, 3.17, d, 3.73, 0.246, 1.59, ice)
    for (const k of [-1, 1])
      for (const s of [-1, 1]) block(k * 1.62, 2.18, d + s * 0.667, 0.114, 1.52, 0.114, ice)
    obs.add('toll-booth', at(-1.9, 0, d), at(1.9, 0, d), 1.62, 0, 3.41)
  }
  const glyph = document.createElement('canvas')
  glyph.width = 256
  glyph.height = 512
  const ctx = glyph.getContext('2d')!
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.strokeStyle = '#faf9ec'
  ctx.fillStyle = ctx.strokeStyle
  ctx.lineWidth = 9
  ctx.beginPath()
  ctx.arc(128, 98, 82, 0, Math.PI * 2)
  ctx.stroke()
  ctx.font = 'bold 92px sans-serif'
  ctx.fillText('30', 128, 99)
  ctx.font = 'bold 66px "Apple SD Gothic Neo",sans-serif'
  ctx.fillText('천천히', 128, 257)
  ctx.fillRect(118, 368, 20, 137)
  ctx.beginPath()
  ctx.moveTo(128, 302)
  ctx.lineTo(61, 389)
  ctx.lineTo(193, 389)
  ctx.fill()
  const map = new T.CanvasTexture(glyph)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  const material = new T.MeshLambertMaterial({
    map,
    alphaTest: 0.31,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    polygonOffsetUnits: -4,
  })
  const decals = new T.InstancedMesh(new T.PlaneGeometry(2.64, 9.82), material, 8)
  decals.name = 'lane-instructions'
  for (let j = 0; j < 8; j++) {
    const side = j < split ? -1 : 1
    const v = mid(j)
    const y = 5.78
    block(-6.58 * side, y, v, 0.3, 0.72, 2.87, black)
    block(-6.58 * side, y + 0.448, v, 0.48, 0.165, 3.25, ice)
    block(-6.77 * side, y + 0.028, v, 0.095, 0.464, 0.112, 0x56ee84)
    block(-6.82 * side, y + 0.028, v, 0.095, 0.464, 0.112, 0x36ef75, lights)
    const m = new T.Matrix4()
      .makeRotationY(-a - (side * Math.PI) / 2)
      .multiply(new T.Matrix4().makeRotationX(-Math.PI / 2))
    decals.setMatrixAt(j, m.setPosition(...at(-21 * side, 0.144, v)))
    for (const s of [-1, 1]) {
      b.beam(
        at(-6.77 * side, y - 0.21, v),
        at(-6.77 * side, y + 0.13, v + s * 0.37),
        0.107,
        0x56ee84,
        0.15,
        true,
      )
      lights.beam(
        at(-6.82 * side, y - 0.21, v),
        at(-6.82 * side, y + 0.13, v + s * 0.37),
        0.102,
        0x36ef75,
        0.12,
        true,
      )
      block(3.3 * s, 6.09, v, 1.71, 0.16, 0.33, 0xf5f2d4, lights)
      lamps.push({ bulb: at(3.3 * s, 5.96, v), height: 5.96 })
    }
  }
  obs.add('toll-signals', at(-6.66, 0, -3.31), at(-6.66, 0, 22.5), 0.44, 5.38, 6.41)
  obs.add('toll-signals', at(6.66, 0, -22.5), at(6.66, 0, -3.31), 0.44, 5.38, 6.41)
  for (let j = 0; j < 21; j++) {
    const u = -16.51 - j * 2.636
    const q = section(u)
    const v = q.divider + 0.66
    b.cylinder(...q.at(v), 0.094, 0.792, 0xe6613e, 7, 0.087)
    b.cylinder(...q.at(v, 0.542), 0.099, 0.147, ice, 7)
  }
  host.add(decals)
  deck.add(
    host,
    surface({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -3 }),
    'toll-paving',
    false,
  )
  b.add(host, surface(), 'namyangsan-gate')
}
