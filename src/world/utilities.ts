import { heatingHall, tankCourt } from './cogeneration'
import { annex } from './annex'
import type { Obstacles } from './collision'
import * as T from 'three'
import type { Building, Point } from '../model'
import { canvasMap } from './architecture'
import { Batch, TAU, lerp, local, surface } from './batch'
import { glassDepth, returnOutline, reveal } from './plantLayout'
import { campusBlock, coolers, flue, link, squareFlue, tankRadius, tanks } from './plantLayout'

const silver = 0xbcc7ca,
  zinc = 0x82929b,
  gold = 0xd6b152,
  chalk = 0xe6e7e2
const radial = (x: number, z: number, r: number, a: number, y: number): Point => [
  x + r * Math.cos(a),
  y,
  z + r * Math.sin(a),
]

// Unroll the painted metal cladding to keep the lettering and bands attached
// to the cylinder, including at grazing angles. No source photographs in the texture.
function tankPaint(low: boolean) {
  const sheet = document.createElement('canvas')
  sheet.width = low ? 1024 : 2048
  sheet.height = sheet.width / 2
  const p = sheet.getContext('2d')!
  p.scale(sheet.width / 2048, sheet.height / 800)
  p.fillStyle = '#eae7dd'
  p.fillRect(0, 0, 2048, 800)
  // The earlier river photo shows blue strokes. In the later west view
  // the warmer horizontal bands read more strongly than the old graphics.
  p.globalAlpha = 0.24
  for (const x of [-2048, 0, 2048]) {
    p.save()
    p.translate(x, 0)
    for (const [i, c] of ['#bacedd', '#d3dde5', '#b3c9d9'].entries()) {
      p.fillStyle = c
      p.beginPath()
      p.moveTo(-440, 820 + i * 72)
      p.bezierCurveTo(80, 700 + i * 70, 490, 295 + i * 70, 800 + i * 60, -70)
      p.lineTo(865 + i * 60, -70)
      p.bezierCurveTo(620, 380 + i * 84, 60, 780 + i * 93, -400, 878 + i * 84)
      p.closePath()
      p.fill()
    }
    p.beginPath()
    p.moveTo(450, 785)
    p.bezierCurveTo(860, 536, 1040, 447, 1310, 40)
    p.bezierCurveTo(1212, 367, 884, 611, 691, 808)
    p.fillStyle = '#c4d6e0'
    p.fill()
    p.beginPath()
    p.moveTo(700, 850)
    p.quadraticCurveTo(1220, 510, 1484, 324)
    p.quadraticCurveTo(1160, 659, 932, 827)
    p.fillStyle = '#b9cedc'
    p.fill()
    p.restore()
  }
  p.globalAlpha = 1
  for (const y of [42, 240, 362]) {
    p.fillStyle = '#918776'
    p.fillRect(0, y, 2048, 28)
    p.fillStyle = '#cec3ae'
    p.fillRect(0, y, 2048, 6)
  }
  p.fillStyle = '#3b3936'
  p.font = 'bold 66px "Apple SD Gothic Neo",sans-serif'
  p.textBaseline = 'middle'
  p.fillText('한국지역난방공사', 848, 147, 404)
  p.fillStyle = '#963b44'
  p.beginPath()
  p.arc(801, 144, 30, Math.PI, 2 * Math.PI)
  p.fill()
  for (let k = 0; k < 4; k++) p.fillRect(765 + 7 * k, 148 + 8 * k, 72 - 14 * k, 5)
  p.fillStyle = 'rgba(79,94,104,.18)'
  for (let j = 0; j < 20; j++) {
    p.fillRect(0, j * 40, 2048, 0.75)
    for (let i = 0; i < 48; i++) p.fillRect(((i + 0.5 * (j % 2)) * 2048) / 48, j * 40, 0.69, 40)
  }
  const tex = canvasMap(sheet, false)
  return surface({ map: tex })
}

function tank(body: Batch, b: Batch, x: number, z: number, top: number, rear: boolean) {
  const r = tankRadius
  const at = (a: number, y: number, d = r) => radial(x, z, d, a, y)
  const phase = rear ? 5.41 : 2.24
  const N = 80
  for (let i = 0; i < N; i++) {
    const a = TAU * (i / N - 0.5) + phase,
      c = a + TAU / N
    body.quad(at(a, 0), at(a, top), at(c, top), at(c, 0), 0xffffff, 0.84, 1, -1 / N, 1, 1 - i / N, 0)
  }
  b.cylinder(x, -1, z, r + 0.19, 1.62, 0x8b9699, 64)
  b.cylinder(x, top - 0.24, z, r + 0.14, 0.29, 0x98a4a7, 80)
  b.cylinder(x, top + 0.04, z, r + 0.15, 0.08, chalk, 80)
  b.cylinder(x, top + 0.12, z, r - 0.16, 0.34, 0xd9dddc, 80, 0.94)
  b.cylinder(x, top + 0.44, z, 1.04, 0.18, 0xa8b4b4, 24)
  b.cylinder(x, top + 0.21, z, r - 0.61, 0.081, 0xc0c6c6, 80, r - 0.61, false)
  // Perimeter rails and standing seams on a shallow pitched roof.
  for (let i = 0; i < 48; i++) {
    const a = (i * TAU) / 48,
      c = ((i + 1) * TAU) / 48
    b.beam(at(a, top + 0.12, r - 0.23), at(a, top + 1.16, r - 0.23), 0.061, zinc)
    for (const y of [0.61, 1.16])
      b.beam(at(a, top + y, r - 0.23), at(c, top + y, r - 0.23), 0.069, gold)
    if (i % 2 === 0) b.beam(at(a, top + 0.46, 1.05), at(a, top + 0.138, r - 0.16), 0.042, silver)
  }
  // The stairs start at the facing edges and descend around the OUTSIDE of
  // the tanks. Four flights, level landings and open twin stringers.
  const dir = rear ? 1 : -1,
    start = rear ? 2.21 : 4.17
  const outer = r + 1.17,
    inner = r + 0.12,
    rise = top - 0.2
  const stair = (t: number, e: number, y = 0) => {
    const k = 4 * t,
      j = Math.min(3, Math.floor(k))
    const climb = (j + Math.min(1, (k - j) / 0.904)) / 4
    return at(start + dir * 2.917 * t, top + 0.12 - climb * rise + y, e)
  }
  for (let i = 0; i < 160; i++) {
    const a = i / 160,
      c = (i + 1) / 160
    b.quad(
      stair(a, inner),
      stair(a, outer),
      stair(c, outer, stair(a, inner)[1] - stair(c, inner)[1]),
      stair(c, inner, stair(a, inner)[1] - stair(c, inner)[1]),
      0xaab6bd,
    )
    if (i % 4 !== 0) continue
    const d = (i + 4) / 160
    for (const e of [inner, outer]) b.beam(stair(a, e, -0.09), stair(d, e, -0.09), 0.105, zinc, 0.29)
    b.beam(stair(a, outer, -0.16), stair(a, outer, 1.03), 0.055, zinc)
    for (const h of [0.55, 1.03])
      b.beam(stair(a, outer, h), stair(d, outer, h), 0.058, h > 1 ? gold : silver)
    if (i % 16 === 0) b.beam(stair(a, r, -1.05), stair(a, outer, -0.15), 0.1, zinc)
  }
  const a = start - dir * 0.05
  b.beam(at(a, top + 0.04, r - 0.94), at(start, top + 0.04, outer + 0.08), 1.79, silver, 0.16, true)
  for (let i = 0; i < 3; i++) {
    const ang = (rear ? 1.18 : 4.95) + 0.035 * i
    b.cylinder(...at(ang, 0.16, r + 0.27), 0.108, top + 0.3, i === 1 ? gold : silver, 8)
    b.beam(at(ang, top + 0.44, r + 0.27), at(ang, top + 0.44, r - 0.87), 0.21, silver)
  }
}

function chimney(b: Batch) {
  const { x, z, top: h, radius: r } = flue
  const radius = (y: number) => r - (0.36 * y) / h
  const at = (a: number, y: number, off = 0.04) => radial(x, z, radius(y) + off, a, y)
  const ring = (y: number, depth: number, offset: number, color: number, cap = false) =>
    b.cylinder(x, y, z, radius(y) + offset, depth, color, 48, radius(y + depth) + offset, cap)
  ring(-1, h + 0.87, 0, 0xe9e9e4)
  ring(-1, 2.12, 0.34, 0xb2b5b0, true)
  for (let j = 1; j < 40; j++) ring(j * 2, 0.025, 0.008, 0xb7bcb9)
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12
    b.beam(at(a, 0.84, 0.004), at(a, h - 0.21, 0.004), 0.032, silver)
  }
  // Three long tapered ochre strokes wrap around the foot of the flue.
  const stripe = (a: number, lo: number, hi: number, w: number, wEnd: number, color: number) => {
    const atBand = (t: number, d: number) =>
      at(a - 0.025 * (hi - lo) * t + d * lerp(w, wEnd, t), lerp(lo, hi, t), 0.053)
    for (let j = 0; j < 24; j++) {
      const t = j / 24,
        u = (j + 1) / 24
      b.quad(atBand(t, -1), atBand(u, -1), atBand(u, 1), atBand(t, 1), color)
    }
  }
  for (let i = 0; i < 3; i++) {
    const a = 3.42 + (TAU * i) / 3
    stripe(a, 0.7, 39, 0.29, 0.006, 0xdbcd93)
    stripe(a + 0.35, 18.3, 52, 0.19, 0.018, 0xe7dfbe)
    stripe(a + 0.5, 15.2, 18.07, 0.35, 0.26, 0xdcc36c)
    stripe(a + 0.811, 1.05, 17, 0.108, 0.051, 0xeee3c7)
    for (const y of [13.4, 27.7, 45.8, 63.85]) {
      b.box(...at(a - 0.26, y), 0.099, 0.61, 0.55, zinc, a - 0.26)
      b.box(...at(a - 0.26, y, 0.1), 0.07, 0.411, 0.386, 0x3c494b, a - 0.26)
    }
  }
  // The more recent photographs from the gallery show neutral horizontal bands.
  for (const [y, w] of [
    [26.22, 1.1],
    [29.56, 1.6],
    [33.88, 2.01],
    [49.55, 2.47],
  ])
    ring(y, w, 0.072, 0x858d92)
  for (const y of [71.53, 72.68, 73.83, 78.1, 79.31]) ring(y, 0.37, 0.16, 0xd6c794)
  for (const y of [74.86, 75.9, 76.94, 77.98, 79.24]) {
    ring(y, 0.126, 0.47, 0xd5bd70)
    for (let i = 0; i < 16; i++) {
      const a = (i * TAU) / 16
      b.beam(at(a, y), at(a, y, 0.47), 0.087, silver)
    }
  }
  ring(79.38, 0.46, 0.45, 0xd5c183, true)
  b.cylinder(x, 79.83, z, 3.46, 0.08, 0x676866, 48)
  b.cylinder(x, 79.899, z, 2.88, 0.042, 0x293339, 48)
  for (let j = 0; j < 32; j++) {
    const a = (j * TAU) / 32,
      c = ((j + 1) * TAU) / 32
    b.beam(at(a, 79.78, 0.34), at(a, 80.68, 0.34), 0.071, zinc)
    b.beam(at(a, 80.68, 0.34), at(c, 80.68, 0.34), 0.059, gold)
    if (j % 4 === 0) b.cylinder(...at(a, 80.55, 0.34), 0.132, 0.29, 0xb95b42, 8)
  }
}

// A real void behind the U-shaped curtain wall is essential. In an oblique
// view, a ray can enter the north face and exit through the far return.
export function rectangularStack(b: Batch, parent: T.Group) {
  const { x, z, half: r, top } = squareFlue
  const { bottom: lo, top: hi, elbowLow, elbowHigh } = reveal
  const width = r * 2,
    north = z - r,
    bend = north + glassDepth
  const chalk = 0xf2efe8,
    rim = 0x74888a,
    steel = 0x576e6e
  const glass = new Batch()
  b.box(x, (lo - 1) / 2, z, width, lo + 1, width, chalk, 0, 0.87)
  b.box(x, (hi + 85) * 0.5, z, width, 85 - hi, width, chalk, 0, 0.94)
  b.box(x, (hi + lo) * 0.5, (z + r + bend) / 2, width, hi - lo, width - glassDepth, chalk, 0, 0.97)
  const at = (u: number, y: number, d = 0): Point => [x + u, y, north + d]
  const panel = 0x28585a
  // The north sill and lintel are level across the entire face.
  glass.quad(at(-r, lo), at(-r, hi), at(r, hi), at(r, lo), panel, 0.86, 1)
  for (const y of [lo, hi]) b.box(x, y, north, width + 0.14, 0.193, 0.17, rim)
  for (let j = 0; j <= 8; j++) {
    const u = (width * j) / 8 - r
    b.box(x + u, (lo + hi) / 2, north, j === 0 || j === 8 ? 0.105 : 0.059, hi - lo, 0.106, steel)
  }
  // Recessed lining, with the diagonal soffit and sill only on the sides.
  const east = returnOutline(1),
    west = returnOutline(-1)
  b.quad(west[0], west[1], east[1], east[0], 0x6d7b7c, 0.62, 0.75)
  b.quad(west[3], east[3], east[2], west[2], 0x2c3f42, 0.67, 0.69)
  b.box(
    x,
    (elbowLow + elbowHigh) / 2,
    bend - 0.04,
    width - 0.14,
    elbowHigh - elbowLow + 0.04,
    0.106,
    0x162e33,
  )
  for (const side of [-1, 1] as const) {
    const [a, p, q, d] = side > 0 ? east : west
    if (side > 0) glass.quad(a, d, q, p, panel, 0.8, 1)
    else glass.quad(a, p, q, d, panel, 0.8, 1)
    b.tri(a, [a[0], lo, bend], p, chalk)
    b.tri(q, [a[0], hi, bend], d, chalk)
    b.beam(a, p, 0.161, rim)
    b.beam(p, q, 0.161, rim)
    b.beam(q, d, 0.161, rim)
    for (let j = 1; j < 4; j++) {
      const f = j * 0.25
      b.beam(
        at(side * r, lerp(lo, elbowLow, f), f * glassDepth),
        at(side * r, lerp(hi, elbowHigh, f), f * glassDepth),
        0.067,
        steel,
      )
    }
  }
  // Each transom stops exactly at the sloping edge of the return.
  for (let y = lo + 3; y < hi; y += 3) {
    const depth = glassDepth * Math.min(1, (y - lo) / (elbowLow - lo), (hi - y) / (hi - elbowHigh))
    b.box(x, y, north, width, 0.078, 0.113, steel)
    for (const side of [-1, 1] as const) b.beam(at(side * r, y), at(side * r, y, depth), 0.079, steel)
  }
  for (let j = 0; j < 4; j++) {
    const u = (width * j) / 4 - r + 0.147
    for (let k = 0; k < 5; k++) {
      const y = elbowLow + k * 6.4
      b.beam([x + u, y, bend - 0.17], [x + u + 2.17, y + 6.36, bend - 0.17], 0.117, rim)
      b.beam([x + u + 2.17, y, bend - 0.17], [x + u, y + 6.36, bend - 0.17], 0.093, steel)
    }
  }
  // Flush, very fine horizontal joints on the white rear and side panels.
  for (let i = 0; i < 33; i++) {
    const y = 22.7 + i * 1.87
    b.box(x, y, z + r + 0.008, width, 0.031, 0.023, 0xcacfcc)
    const f = Math.max(0, Math.min(1, (y - lo) / (elbowLow - lo), (hi - y) / (hi - elbowHigh)))
    const depth = width - glassDepth * f - 0.043
    for (const s of [-1, 1])
      b.box(x + s * (r + 0.008), y, z + r - depth / 2, 0.019, 0.031, depth, 0xcacfcc)
    if (y < lo || y > hi) b.box(x, y, north - 0.008, width, 0.031, 0.023, 0xcacfcc)
  }
  // Double-sided glass draws back faces first. Transmit the actual river
  // and far edge lights instead of baking a green patch into the facade.
  // Cross braces can be seen through both side panes in the western
  // street view and the construction aerial. Leave the volume hollow.
  for (const s of [-1, 1]) {
    const u = s * (r - 0.196)
    for (let j = 0; j < 4; j++) {
      const y = elbowLow + j * 8
      for (const k of [0, 1]) {
        b.beam(
          at(u, y + 0.15, 0.21 + k * (glassDepth - 0.49)),
          at(u, y + 7.85, glassDepth - 0.28 - k * (glassDepth - 0.49)),
          0.086,
          steel,
        )
      }
      b.beam(at(u, y, 0.18), at(u, y, glassDepth - 0.22), 0.14, rim)
    }
  }
  // The 2024 photo shows a dark rectangle on the upper south wall.
  // Its material is unknown. The wall behind the panel stays opaque.
  b.box(x, 68.53, z + r + 0.071, 6.84, 13.45, 0.119, 0x9ba5a7)
  b.box(x, 68.53, z + r + 0.152, 6.57, 13.16, 0.116, 0x25343d)
  for (let j = -2; j <= 2; j++) b.box(x + j * 1.31, 68.53, z + r + 0.218, 0.084, 13.07, 0.071, 0x4c585e)
  for (let j = -4; j <= 4; j++) b.box(x, 68.53 + j * 1.46, z + r + 0.225, 6.54, 0.046, 0.047, 0x3e494a)
  const windows = new T.MeshPhongMaterial({
    vertexColors: true,
    transparent: true,
    side: T.DoubleSide,
    opacity: 0.455,
    depthWrite: false,
    specular: 0x94aaa9,
    shininess: 42,
  })
  const pane = glass.add(parent, windows, 'square-flue-glass', false, false)
  pane.renderOrder = 10
  b.box(x, 94.83, z, 10.61, 20.31, 10.61, 0x21373e)
  for (let i = 0; i < 4; i++) {
    const y = 84.85 + i * 4.94
    b.box(x, y, z, 10.93, 1.44, 10.93, 0xbdb5a5)
    b.box(x, y + 0.72, z, 11.12, 0.179, 11.12, 0xe0d6bf)
    for (let k = 0; k < 4; k++)
      for (let j = 0; j < 8; j++) {
        const a = (k * TAU) / 4
        b.box(...local(x, y + 2.45, z, a, -5.32 + 1.33 * j, -5.345), 0.097, 3.47, 0.102, 0x556064, a)
      }
  }
  b.box(x, top - 0.19, z, 11.22, 0.52, 11.22, 0x9f998d)
  b.cylinder(x, top + 0.04, z, 3.67, 0.52, 0x707573, 32)
  b.cylinder(x, top + 0.53, z, 3.21, 0.049, 0x2d3334, 32)
  for (const k of [-1, 1])
    for (const j of [-1, 1]) b.cylinder(x + 5 * k, top, z + 5 * j, 0.092, 0.91, 0xab6445, 8)
}

function walkway(b: Batch) {
  const [p, q] = link,
    a = Math.atan2(q[2] - p[2], q[0] - p[0]),
    len = Math.hypot(q[0] - p[0], q[2] - p[2])
  const at = (s: number, y: number, d: number) => local(p[0], p[1] + y, p[2], a, len * s, d)
  b.beam(p, q, 3.55, 0x77838b, 0.55, true)
  b.beam(at(0, 3.28, 0), at(1, 3.28, 0), 3.69, 0xc7d4d4, 0.25, true)
  for (const d of [-1.66, 1.66]) {
    b.beam(at(0, 1.61, d), at(1, 1.61, d), 0.145, 0x466876, 3.03, true)
    for (let k = 0; k < 20; k++) {
      const side = Math.sign(d) * 1.791
      b.beam(at(k / 20, 0.13, side), at(k / 20, 3.19, side), 0.127, chalk)
      const y = k % 2 === 0 ? 0.22 : 3.13
      b.beam(at(k / 20, y, side), at((k + 1) / 20, 3.35 - y, side), 0.146, chalk)
      b.beam(at(k / 20, 0.174, side), at((k + 1) / 20, 0.174, side), 0.142, zinc)
      b.beam(at(k / 20, 3.06, side), at((k + 1) / 20, 3.06, side), 0.104, chalk)
    }
  }
  for (let i = 0; i < 31; i++) b.beam(at(i / 31, 3.429, -1.82), at(i / 31, 3.429, 1.82), 0.058, silver)
  for (const t of [0.21, 0.82])
    for (const d of [-1.43, 1.43]) b.beam(at(t, -5.71, d), at(t, -0.1, d), 0.36, zinc)
}

// The four visible fan wells along OSM 1448089985 have an open annulus
// and pitched blades. Use mesh geometry so oblique shadows remain legible.
function fans(b: Batch, y: number) {
  const a = 0.8835
  for (let j = 0; j < 4; j++) {
    const [x, , z] = local(-97.84, y, 82.96, a, (j - 1.5) * 10.04 - 0.42, 0)
    b.cylinder(x, y, z, 4.91, 0.71, 0x657976, 32, 4.53)
    b.cylinder(x, y + 0.71, z, 4.5, 0.12, 0x2b393b, 32)
    b.cylinder(x, y + 0.8, z, 4.56, 0.75, silver, 32, 4.58, false)
    b.cylinder(x, y + 1.46, z, 4.61, 0.14, chalk, 32, 4.62, false)
    b.cylinder(x, y + 0.77, z, 0.81, 0.84, 0x8f9d96, 16)
    for (let i = 0; i < 8; i++) {
      const f = (i * TAU) / 8 + j * 0.241
      const at = (d: number, dy: number, side: number) => local(x, y + dy, z, f, d, side)
      b.quad(
        at(0.62, 1.1, -0.18),
        at(4.31, 0.92, -0.73),
        at(4.26, 1.32, 0.1),
        at(0.67, 1.43, 0.38),
        0xbcc1b8,
      )
    }
    for (let i = 0; i < 4; i++) {
      const f = (i * TAU) / 4
      b.beam(radial(x, z, 0.6, f, y + 1.52), radial(x, z, 4.56, f, y + 1.52), 0.09, zinc)
    }
  }
}

function serviceBlock(b: Batch, building: Building) {
  const { h, base, id, levels } = building
  const walls = building.rings[0]
  const fan = id === coolers,
    works = id === '659270442',
    office = id === '659270439',
    head = id === 'heating-north',
    bank = id === 'heating-bank'
  const roofColor = fan
    ? 0x516467
    : office
      ? 0x67958c
      : works
        ? 0x77947c
        : head || bank
          ? 0x477e65
          : 0x5b7463
  const vertices = walls.map(([x, z]) => new T.Vector2(x, z))
  const at = (i: number): Point => [vertices[i].x, h, vertices[i].y]
  for (const [i, j, k] of T.ShapeUtils.triangulateShape(vertices, []))
    b.tri(at(i), at(k), at(j), roofColor)
  for (const [i, [x, z]] of walls.entries()) {
    const [u, v] = walls[(i + 1) % walls.length]
    const a = Math.atan2(v - z, u - x),
      len = Math.hypot(v - z, u - x)
    const bar = (s: number, y: number, off: number, w: number, dy: number, d: number, color: number) =>
      b.box(...local(x, y, z, a, s, -off), w, dy, d, color, a)
    b.quad([u, base, v], [u, h, v], [x, h, z], [x, base, z], fan ? 0x8a9a9e : 0xe8e9e3, 0.69)
    bar(len / 2, h + 0.22, 0, len + 0.21, 0.61, 0.34, chalk)
    bar(len / 2, h + 0.55, 0, len + 0.33, 0.09, 0.43, silver)
    bar(len / 2, 0.53, 0.06, len, 1.26, 0.14, 0xbabebc)
    if (fan) {
      if (len > 18)
        for (let j = 0; j < 10; j++) {
          const s = ((j + 0.5) * len) / 10
          bar(s, h * 0.55, 0.07, len / 10 - 0.46, h * 0.67, 0.189, 0x526166)
        }
      for (let k = 0; k < 13; k++) bar(len * 0.5, h * 0.25 + k * 0.479, 0.22, len, 0.12, 0.16, silver)
      continue
    }
    if (bank) {
      // Opaque horizontal returns on the small dark-sided riverside enclosure.
      const face = i % 2 === 0
      bar(len / 2, h * 0.5, 0.063, len - 0.155, h - 0.29, 0.145, face ? 0xb7ada5 : 0xe2dfd7)
      for (const s of [0.26, len - 0.26]) bar(s, h * 0.5, 0.21, 0.46, h, 0.21, 0x787574)
      for (const y of [3.1, 8.78, h - 0.87]) {
        bar(len / 2, y, 0.172, len, 0.91, 0.148, 0x403c39)
        bar(len / 2, y - 0.46, 0.285, len, 0.084, 0.21, silver)
        for (let j = 1; j <= 6; j++) bar((len * j) / 7, y, 0.26, 0.095, 0.89, 0.091, zinc)
      }
      continue
    }
    if (head) {
      for (let j = 1; j < len / 1.12; j++) bar(j * 1.12, h / 2, 0.009, 0.032, h, 0.043, 0xacaaa5)
      if (i === 2) continue
      const n = i === 0 ? 5 : 4
      for (let j = 0; j < n; j++) {
        const s = (len * (j + 0.55)) / (n + 0.1)
        for (let k = 0; k < 7; k++) {
          const y = 2.62 + k * 4.13
          if ((i === 3 && k % 3 === 1 && j === 1) || (i === 1 && j === 3)) continue
          const width = i === 3 && j === 2 ? 1.03 : i === 0 ? 1.88 : 1.51
          bar(s, y, 0.099, width + 0.16, 1.61, 0.31, 0xc5c3c0)
          bar(s, y, 0.238, width, 1.44, 0.082, 0x303940)
          bar(s, y, 0.308, 0.054, 1.41, 0.065, 0x8296a1)
          bar(s, y - 0.72, 0.32, width + 0.21, 0.097, 0.31, 0xaaa8a5)
        }
      }
      if (i === 0 || i === 3) {
        const s = i === 3 ? len - 0.34 : 0.36
        bar(s, h / 2, 0.152, 0.47, h, 0.427, 0x59606a)
      }
      continue
    }
    const n = Math.floor(len / (works ? 7.32 : 6.18))
    for (let j = 0; j < n; j++) {
      const s = (len / n) * (j + 0.5)
      for (let level = 0; level < levels; level++) {
        const y = ((level + 0.57) * h) / levels
        const w = works ? 4.25 : office && i % 2 === 0 ? 1.62 : 2.87
        if (!level && j === 1 && i % 2 === 0) {
          bar(s, 2.14, 0.039, 4.17, 4.56, 0.115, 0x889499)
          bar(s, 4.42, 0.68, 4.7, 0.22, 1.42, 0x658296)
          for (let q = 1; q < 14; q++) bar(s, q * 0.308, 0.132, 4.13, 0.041, 0.06, zinc)
          continue
        }
        if (works && (j + 2 * level) % 4 === 0) continue
        bar(s, y, 0.045, w + 0.25, 1.63, 0.099, silver)
        bar(s, y, 0.108, w, 1.35, 0.067, 0x3b5564)
        bar(s, y, 0.15, 0.071, 1.41, 0.085, 0x97acb0)
        bar(s, y - 0.75, 0.19, w + 0.27, 0.083, 0.35, 0x9aa7ad)
      }
    }
    for (let j = 1; j < h / 1.25; j++) bar(len * 0.5, j * 1.25, 0.012, len, 0.028, 0.037, 0xb4bdbf)
    if (len > 24) bar(len * 0.5, h - 0.84, 0.054, len, office ? 0.24 : 0.53, 0.14, 0x87a7bf)
  }
  if (fan) fans(b, h)
  if (head) {
    const a = -0.645
    const at = (u: number, v: number, y: number) => local(-86.49, h + y, 127.58, a, u, v)
    b.box(...at(-6.45, -1.53, 0.63), 6.67, 3.41, 8.18, 0x61666c, a)
    b.box(...at(-6.45, -1.53, 2.38), 6.84, 0.17, 8.46, 0xb7c8c5, a)
    b.box(...at(-6.45, -1.53, 2.51), 6.44, 0.11, 7.98, 0x455d55, a)
    for (let i = 0; i < 3; i++)
      for (let j = 0; j < 4; j++) {
        const pos = (y: number) => at(4.74 + i * 2.4, -4.39 + j * 2.09, y)
        b.box(...pos(0.656), 2.02, 1.31, 1.84, silver, a)
        b.cylinder(...pos(1.247), 0.759, 0.152, 0x666f70, 10)
        b.cylinder(...pos(1.39), 0.278, 0.08, 0xacb6b4, 10)
      }
    b.box(...at(0.52, -3.12, 0.97), 3.56, 2.02, 4.17, chalk, a)
    b.box(...at(0.52, -3.12, 2.01), 3.74, 0.139, 4.29, 0x76a092, a)
  }
  if (bank) {
    for (const u of [-4.2, 4.2]) {
      const at = local(-158.74, h, 127.72, -0.66, u, 0)
      b.cylinder(...at, 0.421, 0.55, 0x9c9fa4, 12)
      b.cylinder(at[0], h + 0.54, at[2], 0.529, 0.22, chalk, 12)
    }
  }
  if (works) {
    // Four rows, set back from the long south-east eave. Origin is the
    // actual southern corner, so even the end modules stay on the L-shaped roof.
    const [x, z] = walls[1]
    const a = Math.atan2(walls[0][1] - z, walls[0][0] - x)
    const place = (s: number, t: number, y: number) => local(x, h + y, z, a, s, -t)
    for (let i = 0; i < 4; i++) {
      const cross = 3.92 + i * 6.66
      for (let j = 0; j < 20; j++) {
        const at = (u: number, v: number, y: number) => place(3.61 + j * 2.59 + u, cross - v, y)
        for (const v of [-1.46, 1.46]) {
          const height = 1.19 - v * 0.222
          b.box(...at(0, v, height / 2), 0.145, height, 0.143, zinc, a)
        }
        b.quad(
          at(-1.26, -2.12, 1.67),
          at(-1.26, 2.12, 0.73),
          at(1.26, 2.12, 0.73),
          at(1.26, -2.12, 1.67),
          j % 3 === 0 ? 0x35475a : 0x2d3c4b,
        )
        b.beam(at(-1.27, 0, 1.21), at(1.27, 0, 1.21), 0.049, silver)
        b.beam(at(-1.26, -2.12, 1.699), at(-1.26, 2.12, 0.749), 0.039, 0x8798a8)
      }
      for (const v of [-2.12, 2.12])
        b.beam(
          place(2.28, cross - v, 1.18 - 0.222 * v),
          place(54.15, cross - v, 1.18 - 0.222 * v),
          0.11,
          zinc,
        )
    }
    for (let j = 0; j < 5; j++) {
      const s = 10.84 + j * 9.8
      b.box(...place(s, 13.94, 0.53), 1.12, 1.14, 1.34, silver, a)
      b.box(...place(s, 13.94, 1.16), 1.36, 0.16, 1.58, chalk, a)
    }
    for (let j = 0; j < 3; j++) {
      b.box(...place(51.41 + j * 4.2, 42.53, 0.51), 1.31, 1.04, 1.83, silver, a)
      b.box(...place(51.41 + j * 4.2, 42.53, 1.09), 1.58, 0.146, 1.94, chalk, a)
    }
  }
  if (office) {
    const center = [-61.6, 154.67]
    const p = (dx: number, dy: number, dz: number) => local(center[0], h + dy, center[1], 0.881, dx, dz)
    b.box(...p(0, 0.74, 2), 36, 1.55, 6.41, 0xe0e6e5, 0.881)
    b.box(...p(0, 1.55, 2), 36.42, 0.21, 6.72, 0xc3ceca, 0.881)
    for (let i = 0; i < 8; i++) {
      b.box(...p((i - 3.5) * 3.9, 0.78, -6.72), 2.96, 1.56, 2.08, silver, 0.881)
      b.cylinder(...p((i - 3.5) * 3.9, 1.57, -6.72), 0.768, 0.09, 0x455457, 10)
    }
  }
}

export function plantUtilities(
  scene: T.Scene,
  buildings: Building[],
  low: boolean,
  obstacles: Obstacles,
) {
  const group = new T.Group()
  group.name = 'district-heating'
  const detail = new Batch(),
    skins = new Batch()
  for (const building of buildings.filter(campusBlock)) {
    const t = tanks.find((t) => t.id === building.id)
    if (t) tank(skins, detail, t.x, t.z, building.h, t === tanks[0])
    else if (building.id === '659270498') annex(detail, building, obstacles)
    else if (building.id === 'heating-extension') heatingHall(detail, building, obstacles)
    else serviceBlock(detail, building)
  }
  tankCourt(detail, obstacles)
  chimney(detail)
  rectangularStack(detail, group)
  walkway(detail)
  const a = Math.atan2(tanks[1].z - tanks[0].z, tanks[1].x - tanks[0].x)
  // Link the high level landings across the gap.
  const h = buildings.find((b) => b.id === tanks[0].id)!.h
  const end = (i: number, dy: number, dz: number) =>
    local(tanks[i].x, h + dy, tanks[i].z, a, (1 - 2 * i) * 11.79, dz)
  detail.beam(end(0, 0.15, 0), end(1, 0.15, 0), 1.77, zinc, 0.26, true)
  for (const k of [-0.85, 0.85]) {
    detail.beam(end(0, 1.23, k), end(1, 1.23, k), 0.07, gold)
    for (const i of [0, 1]) detail.beam(end(i, 0.17, k), end(i, 1.23, k), 0.073, zinc)
  }
  skins.add(group, tankPaint(low), 'tank-cladding')
  detail.add(group, surface(), 'cooling-and-heating')
  scene.add(group)
  return group
}
