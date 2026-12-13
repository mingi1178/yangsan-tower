import * as T from 'three'
import type { Obstacles } from './collision'
import type { Building, Point } from '../model'
import { Batch, local } from './batch'

const white = 0xe7e6df,
  dark = 0x393b40,
  metal = 0x92989d,
  trim = 0xc4c6c3,
  graphite = 0x555860,
  windowColor = 0x26343c

/** Three adjacent roof heights and an open end frame in the views
 * from the riverside. Only the black steelwork reaches across the void. */
export function heatingHall(b: Batch, building: Building, obstacles: Obstacles) {
  const stages = building.parts!
  const [high, middle, low] = stages.map((p) => p.h)
  const west = -161.16
  for (const [level, part] of stages.entries()) {
    const h = part.h,
      ring = part.rings[0]
    const outline = ring.map(([x, z]) => new T.Vector2(x, z))
    const at = (i: number): Point => [ring[i][0], h, ring[i][1]]
    for (const [i, j, k] of T.ShapeUtils.triangulateShape(outline, []))
      b.tri(at(i), at(k), at(j), [0x46554c, 0x506858, 0x416c53][level])
    for (const [i, [x, z]] of ring.entries()) {
      const [u, v] = ring[(i + 1) % ring.length]
      const len = Math.hypot(u - x, v - z),
        a = Math.atan2(v - z, u - x)
      const bar = (s: number, y: number, d: number, w: number, r: number, depth: number, c: number) =>
        b.box(...local(x, y, z, a, s, -d), w, r, depth, c, a)
      const full = (y: number, r: number, d: number, c: number, off = 0) =>
        bar(len / 2, y, off, len, r, d, c)
      const darkSide = level === 0 && (i === 3 || i === 4 || i === 5)
      const joint = z === v && (z === 208 || z === 229)
      if (joint && i === 0) continue
      const foot = joint ? stages[level + 1].h : building.base
      b.quad([u, foot, v], [u, h, v], [x, h, z], [x, foot, z], level === 2 ? 0x82716c : white, 0.72)
      full(h + 0.18, 0.45, 0.26, level === 2 ? 0x97938b : trim)
      full(h + 0.418, 0.089, 0.38, white)
      if (!level || level === 2) full(h - 0.28, 0.63, 0.31, level === 2 ? 0x5c514c : dark, 0.035)
      if (darkSide) {
        full(h - 4.37, 8.74, 0.182, 0x4d5059, 0.049)
        for (let j = 1; j < len / 2.49; j++) bar(j * 2.49, h - 4.4, 0.165, 0.055, 8.41, 0.069, 0x373b46)
        full(9.45, 1.65, 0.153, windowColor, 0.039)
        for (let j = 0.68; j < len; j += 1.13) bar(j, 9.45, 0.146, 0.056, 1.6, 0.105, metal)
      }
      if (joint) continue
      for (let j = 0.71; j < h - 0.57; j += 0.96) {
        if (darkSide && j > h - 8.71) break
        full(j, 0.027, 0.034, level === 2 ? 0x594f4d : 0xbbbdbb, 0.012)
      }
      for (let j = 1; j < len / 3.45; j++)
        bar(j * 3.45, h * 0.5, 0.016, 0.027, h, 0.043, level === 2 ? 0x5d5753 : 0xc3c2c0)
      full(0.04, 2.19, 0.18, level === 2 ? 0x4a4445 : 0x655052)
      if (x === u && x === west) continue
      if (len > 8 && level === 2) {
        for (let j = 0; j < 5; j++) {
          const c = len * (0.15 + 0.17 * j)
          bar(c, 3.46, 0.109, 1.27, 4.86, 0.14, windowColor)
          for (let n = 0; n < 5; n++) bar(c, 1.43 + n, 0.207, 1.32, 0.112, 0.095, metal)
        }
      }
      if ((level === 0 && (i === 4 || i === 5)) || (level === 1 && i === 2)) {
        for (let j = 4; j < len - 2.4; j += 7.45) {
          bar(j, 3.07, 0.142, 4.36, 5.9, 0.154, graphite)
          for (let k = 0; k < 14; k++) bar(j, 0.42 + k * 0.389, 0.253, 4.15, 0.214, 0.079, metal)
          bar(j, 6.21, 0.589, 4.79, 0.233, 1.48, trim)
        }
      }
    }
  }
  // The long mullioned strip is low on the west elevation.
  const face = (z: number, y: number, w: number, h: number, c: number, off = 0.086, d = 0.118) =>
    b.box(west - off, y, z, d, h, w, c)
  const panes = (s: number, end: number, y: number, h: number, n: number) => {
    face((s + end) / 2, y, end - s + 0.19, h + 0.17, graphite)
    face((s + end) / 2, y, end - s, h, windowColor, 0.152, 0.062)
    for (let j = 1; j < n; j++) face(s + ((end - s) * j) / n, y, 0.071, h + 0.065, metal, 0.191, 0.072)
    face((s + end) / 2, y - 0.5 * h, end - s + 0.21, 0.081, metal, 0.179, 0.27)
  }
  panes(180.72, 193.91, 19.33, 1.12, 12)
  panes(196.21, 206.78, 19.33, 1.12, 10)
  panes(182.32, 214.51, 3.16, 1.07, 24)
  panes(215.45, 221.14, 9.85, 1.16, 5)
  for (const z of [181.64, 184.58, 187.51, 191.84, 198.63, 202.17, 205.13, 208.23])
    panes(z - 1.04, z + 1.04, 12.92, 1.19, 2)
  for (const y of [6.46, 12.36]) panes(179.14, 180.33, y, 1.42, 1)
  for (const z of [177.43, 196.78, 206.41, 214.52]) {
    const h = z > 208 ? middle : high
    face(z, h * 0.5, 0.18, h - 0.92, trim, 0.223, 0.218)
    for (let y = 0.78; y < h; y += 2.93) face(z, y, 0.239, 0.146, metal, 0.243, 0.284)
  }
  face(187.11, 20.19, 21.87, 0.441, dark, 0.364, 0.656)
  face(192.17, high + 0.079, 32.74, 1.22, dark, 0.124, 0.671)
  for (const z of [232.2, 235.88, 239.52, 243.18, 246.86]) {
    panes(z, z + 1.39, 3.47, 5.01, 1)
    for (let j = 0; j < 5; j++) face(z + 0.71, 1.34 + j, 1.45, 0.116, 0x968984, 0.239)
  }
  openFrame(b, high, middle, obstacles)
  roofVents(b, high, middle, low)
}

function openFrame(b: Batch, high: number, middle: number, obstacles: Obstacles) {
  const head = high + 0.25
  const truss = (a: Point, d: Point, depth: number, count: number) => {
    const at = (s: number, y: number): Point => [
      a[0] + ((d[0] - a[0]) * s) / count,
      a[1] + ((d[1] - a[1]) * s) / count - y,
      a[2] + ((d[2] - a[2]) * s) / count,
    ]
    obstacles.add('truss', a, d, 0.58, -depth - 0.23, 0.26)
    for (const dy of [0, depth]) b.beam(at(0, dy), at(count, dy), 0.49, dark, 0.51, true)
    for (let j = 0; j < count; j++) {
      b.beam(at(j, 0), at(j, depth), 0.136, graphite)
      b.beam(at(j, j % 2 ? depth : 0), at(j + 1, j % 2 ? 0 : depth), 0.111, graphite)
    }
  }
  for (const x of [-160.92, -141.34]) {
    truss([x, head, 207.72], [x, head, 249.57], 2.66, 24)
    for (const z of [208.31, 217.33, 226.22, 237.77, 249.27]) {
      const foot = z < 228 ? middle : 0.04
      obstacles.add('frame-post', [x - 0.35, 0, z], [x + 0.35, 0, z], 0.7, foot, head)
      b.box(x, (head + foot) / 2, z, 0.611, head - foot, 0.546, graphite)
      b.box(x - 0.305, (head + foot) / 2, z, 0.075, head - foot, 0.692, dark)
      b.beam([x, head - 4.18, z], [x, head - 2.66, z - 1.54], 0.168, graphite)
    }
  }
  for (const z of [208.31, 226.22, 249.27]) truss([-160.92, head, z], [-141.34, head, z], 2.66, 10)
  // The oblique dark enclosed run is outside the white west wall.
  const line = (x: number, y: number, k: number): Point => [
    -162.24 + x,
    0.55 + 17.52 * k + y,
    218.14 + 31.42 * k,
  ]
  obstacles.add('incline', line(0, 0, 0), line(0, 0, 1), 2.32, -1.32, 1.32)
  obstacles.add('incline', [-163.55, 0, 248.87], [-159.94, 0, 248.87], 3.13, 16.48, 19.82)
  b.beam(line(0, 0, 0), line(0, 0, 1), 2.16, 0x5b5653, 2.24, true)
  for (const dx of [-1.09, 1.09]) {
    for (const y of [-1.12, 1.12]) b.beam(line(dx, y, 0), line(dx, y, 1), 0.151, 0x777273)
    for (let j = 1; j < 24; j++)
      b.beam(line(dx, -1.13, j / 24), line(dx, 1.13, j / 24), 0.057, 0x45484c)
  }
  for (const d of [0.37, 0.68, 0.98]) {
    const p = line(0, -0.96, d)
    b.box(p[0], p[1] / 2, p[2], 0.39, p[1], 0.553, dark)
  }
  b.box(-161.74, 18.09, 248.87, 3.47, 3.12, 2.83, graphite)
  b.box(-161.74, 19.71, 248.87, 3.73, 0.167, 3.12, trim)
}

function roofVents(b: Batch, high: number, middle: number, low: number) {
  const vent = (x: number, y: number, z: number) => {
    b.box(x, y + 0.324, z, 1.226, 0.73, 1.36, metal)
    b.box(x, y + 0.72, z, 1.37, 0.15, 1.48, white)
    b.box(x, y + 0.23, z, 1.32, 0.286, 1.44, trim)
  }
  for (let row = 0; row < 4; row++)
    for (let col = 0; col < 3; col++) {
      const x = -157.86 + col * 7.23,
        z = 181.81 + row * 6.46
      if (row !== 2 || col === 1) vent(x, high, z)
    }
  for (let i = 0; i < 5; i++) {
    vent(-134.42 + 4.98 * (i % 2), high, 170.79 + 4.21 * i)
    vent(-158.53 + (i % 2) * 13.38, middle, 212.83 + Math.floor(i / 2) * 5.53)
  }
  for (let i = 0; i < 9; i++) b.box(-157.64 + i * 1.74, high + 0.32, 190.55, 1.57, 0.65, 1.86, 0xb4b9bc)
  b.box(-151.73, low + 1.1, 235.32, 9.72, 2.25, 7.72, trim)
  b.box(-151.73, low + 2.26, 235.32, 9.91, 0.278, 7.96, white)
  for (let i = 0; i < 4; i++) b.box(-151.73, low + 2.45, 232.56 + i * 1.83, 9.8, 0.071, 0.19, metal)
  b.box(-154.33, low + 1.46, 244.3, 5.67, 2.88, 3.89, 0x2d5b9a)
  b.box(-154.33, low + 2.93, 244.3, 5.96, 0.145, 4.1, 0x738da8)
}

// Exterior masses visible below the west tank. The silver pipe runs and
// steel frames are visual approximations of the silhouettes in the photos.
export function tankCourt(b: Batch, obstacles: Obstacles) {
  const vessel = (x: number, z: number, r: number, h: number) => {
    obstacles.add('vessel', [x - r, 0, z], [x + r, 0, z], 2 * r, 0, h + 1.2)
    b.cylinder(x, -0.84, z, r + 0.28, 1.54, metal, 28)
    b.cylinder(x, 0.68, z, r, h - 0.68, 0xd4d0c8, 32)
    for (const y of [0.92, h * 0.43, h * 0.8, h - 0.35])
      b.cylinder(x, y, z, r + 0.036, 0.096, 0xa8a6a0, 32)
    b.cylinder(x, h, z, r, 0.624, white, 32, 0.42)
    b.cylinder(x, h + 0.58, z, 0.468, 0.245, metal, 12)
    const at = (a: number, y: number): Point => [
      x + (r - 0.12) * Math.cos(a),
      h + y,
      z + (r - 0.12) * Math.sin(a),
    ]
    for (let j = 0; j < 18; j++) {
      const a = (Math.PI * j) / 9
      b.beam(at(a, 0), at(a, 1.02), 0.074, metal)
      b.beam(at(a, 1.02), at(a + Math.PI / 9, 1.02), 0.069, 0xe3b454)
    }
  }
  vessel(-155.86, 105.71, 5.24, 14.57)
  vessel(-131.03, 231.61, 3.75, 10.62)
  const rack = (a: Point, d: Point, n: number) => {
    const r = Math.atan2(d[2] - a[2], d[0] - a[0])
    const step = Math.hypot(a[0] - d[0], a[2] - d[2]) / n
    const at = (i: number, z: number, y: number) => local(a[0], a[1] + y, a[2], r, i * step, z)
    obstacles.add('pipe-rack', a, d, 3.72, -1.4, 1.21)
    for (const z of [-1.62, 1.62]) {
      for (const y of [-1.28, 0.85]) b.beam(at(0, z, y), at(n, z, y), 0.19, metal)
      for (let i = 0; i < n; i++)
        b.beam(at(i, z, i % 2 ? 0.85 : -1.28), at(i + 1, z, i % 2 ? -1.28 : 0.85), 0.132, trim)
    }
    for (let i = 0; i <= n; i++) {
      // The last span lands on the small roof across the service drive.
      const col = i === 0 || (n === 8 ? i === 3 : i === n || i % 3 === 0)
      b.beam(at(i, -1.91, -0.72), at(i, 1.91, -0.72), 0.25, graphite)
      for (const z of [-1.62, 1.62]) {
        b.beam(at(i, z, col ? -a[1] - 0.27 : -1.26), at(i, z, 0.905), col ? 0.271 : 0.135, metal)
        if (col)
          obstacles.add('post', at(i - 0.055, z, 0), at(i + 0.055, z, 0), 0.37, -a[1] - 0.28, 0.9)
      }
    }
    for (const z of [-1.17, -0.55, 0.29, 1.07]) {
      const y = z > 0 ? -0.243 : -0.32
      b.beam(at(0, z, y), at(n, z, y), z > 0 ? 0.69 : 0.54, z === 1.07 ? trim : 0xb1b5b6)
      for (let i = 1; i <= n; i++)
        b.beam(at(i - 0.61, z, y), at(i - 0.56, z, y), z > 0 ? 0.8 : 0.628, metal)
    }
  }
  rack([-157.48, 9.25, 116.23], [-158.48, 9.25, 121.77], 2)
  rack([-155.71, 10.45, 132.84], [-139.31, 10.45, 137.71], 5)
  rack([-119.32, 11.57, 114.35], [-100.92, 11.57, 137.61], 8)
  rack([-122.73, 11.57, 116.09], [-118.58, 11.57, 113.64], 2)
  for (let n = 0; n < 4; n++) {
    const z = 140.31 + 3.69 * n
    const x = -161.94
    const h = 5.58 + 0.5 * (n % 2)
    b.box(x, h * 0.5, z, 5.63, h, 2.98, 0xb2b5ae)
    b.box(x, h + 0.068, z, 5.91, 0.163, 3.23, trim)
    obstacles.add('enclosure', [x - 2.8, 0, z], [x + 2.8, 0, z], 3.1, -0.8, h + 0.25)
    for (let k = 0; k < 11; k++) b.box(x - 2.85, 2.7 + k * 0.19, z, 0.164, 0.081, 2.48, graphite)
    b.beam([x, h, z], [x, h + 1.12, z], 0.48, white)
    b.beam([x, h + 1.12, z], [x + 4.84, h + 1.12, z], 0.48, white)
    b.beam([x + 4.84, h + 1.12, z], [x + 4.84, -0.17, z], 0.48, white)
  }
  for (let n = 0; n < 10; n++) {
    const z = 135.34 + n * 2.08
    b.box(-167.5, 1.37, z, 0.09, 2.97, 0.094, metal)
    for (const y of [0.48, 1.64, 2.78]) b.box(-167.5, y, z + 1.04, 0.07, 0.061, 2.11, metal)
  }
  obstacles.add('fence', [-167.5, 0, 135.34], [-167.5, 0, 156.21], 0.12, 0, 2.83)
}
