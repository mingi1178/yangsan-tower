import type { Building } from '../model'
import { type Kit, patch, wallAt, basalt } from './buildingKit'
import { frame } from './architecturalKit'
import { doorPair } from './commerce'

// The height record describes a seven-storey building. The roof slabs
// sit below a white, tapered corner screen visible from the north-west.
export function missionCentre(k: Kit, b: Building) {
  const tone = 0xf3f0e8
  const { angle, at, walls, top } = k.mass({ ...b, h: b.h - 1.26, base: b.h - 19.522 }, tone)
  const { solid, detail, bar, windows } = k
  const [x, , z] = at(0, 0, 0)
  const { box } = frame(solid, x, z, angle)
  const ground = k.base(walls[0])
  const vent = k.art.panel(100, 84, (c) => {
    c.fillStyle = '#b3aea4'
    c.fillRect(0, 0, 100, 84)
    c.fillStyle = '#545857'
    for (let j = 0; j < 14; j++) for (let i = 0; i < 16; i++) c.fillRect(2 + i * 6.1, 1 + j * 6, 4.2, 4)
  })
  for (const f of walls) {
    if (f.i >= 2) {
      patch(solid, f, 0, f.w, b.base, top - 17.98, 0, tone)
      for (let i = 0; i < 6; i++) {
        const y = ground + 1.5 + i * 3.811
        windows(f, 1.55, 6.243, y, y + 1.68, 4)
        windows(f, 11.6, 19.319, y, y + 1.68, 6)
      }
      bar(f, f.mid, top + 0.386, 0, f.w, 0.8, 0.273, tone)
      continue
    }
    const west = f.i === 0
    const len = west ? 14.849 : f.w
    const dist = (v: number) => (west ? v : f.w - v)
    const height = (d: number) => top + 0.59 + 11.725 * Math.pow(1 - d / len, 2.41)
    const pos = (d: number, v: number, y = height(d)) => f.at(dist(d), y, v)
    for (let i = 0; i < 18; i++) {
      const a = (i * len) / 18,
        e = ((i + 1) * len) / 18
      for (const v of [0, -0.312])
        solid.quad(pos(a, v, top - 0.04), pos(a, v), pos(e, v), pos(e, v, top - 0.04), tone)
      solid.quad(pos(a, 0), pos(a, -0.312), pos(e, -0.312), pos(e, 0), 0xd2cfc8)
    }
    for (const [d, y, size] of [
      [1, 6.89, 0.184],
      [0.841, 4.741, 0.348],
      [2.57, 4.42, 0.141],
      [1.38, 2.21, 0.201],
      [3.88, 2.35, 0.231],
      [6.3, 1.34, 0.301],
      [1.844, 0.22, 0.128],
      [4.745, 0.124, 0.21],
      [8.644, -0.31, 0.263],
      [11.784, -0.513, 0.347],
      [1.05, -0.87, 0.153],
      [3.531, -0.91, 0.237],
      [7.55, -1.01, 0.138],
    ]) {
      const u = dist(d)
      patch(detail, f, u - size / 2, u + size / 2, top + y, top + y + size * 1.14, 0.028, 0x5d5c58)
    }
    const count = west ? 8 : 10
    const bay = (len - 3.47) / count
    for (let j = 0; j < count; j++) {
      const u = dist(1.92 + (0.5 + j) * bay)
      const l = u - bay * 0.386,
        r = u + bay * 0.386
      patch(detail, f, l, r, top - 3.932, top - 1.773, 0.024, 0x505053)
      patch(k.glazing, f, l + 0.088, r - 0.207, top - 3.924, top - 2.049, 0.064, 0xa4745a)
      patch(detail, f, l + 0.088, r - 0.207, top - 2.371, top - 2.01, 0.079, 0xbecbd4)
    }
    const columns = west ? 4 : 5
    const pitch = (len - 3.626) / columns
    for (let j = 0; j < columns; j++) {
      const u = dist(1.933 + (0.5 + j) * pitch)
      patch(vent, f, u - pitch * 0.45, u + pitch * 0.45, top - 8.24, top - 5.749, 0.083)
    }
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < (west ? 2 : 5); i++) {
        const size = 0.311 + Math.sin(j * 631 + i * 128) * 0.164
        const u = dist(2.127 + i * (west ? 2.13 : 4.04) + Math.sin(j * 3.64 + i) * 0.942),
          y = top - 10.31 - 2.342 * j
        patch(
          i % 2 ? k.glazing : k.occupied,
          f,
          u - size / 2,
          u + size / 2,
          y,
          y + size * 1.31,
          0.036,
          0xa7a48c,
        )
      }
    // Both the parking portal and the west stair are cut out of the
    // envelope. A recessed curtain wall fills just the transom portion.
    const inner = west ? 0.866 : 1.537,
      outer = west ? 14.72 : f.w - 1.786
    const end = (n: number) => inner + ((outer - inner) * n) / 28
    const lite = (n: number) => ground + 7.672 * Math.sqrt(Math.max(0, 1 - (n / 14 - 1) ** 2))
    const upper = b.h - 19.522
    for (let n = 0; n < 28; n++) {
      const a = end(n),
        q = end(n + 1)
      solid.quad(
        pos(a, 0, lite(n)),
        pos(a, 0, upper),
        pos(q, 0, upper),
        pos(q, 0, lite(n + 1)),
        tone,
        0.827,
        0.881,
      )
      solid.quad(
        pos(a, 0, lite(n)),
        pos(a, -0.514, lite(n)),
        pos(q, -0.514, lite(n + 1)),
        pos(q, 0, lite(n + 1)),
        0x9c9487,
      )
    }
    for (const [a, q] of [
      [0, inner],
      [outer, f.w],
    ]) {
      solid.quad(pos(a, 0, b.base), pos(a, 0, upper), pos(q, 0, upper), pos(q, 0, b.base), tone)
    }
    const edge = ground + 3.721
    windows(
      f,
      Math.min(dist(inner), dist(outer)),
      Math.max(dist(inner), dist(outer)),
      edge,
      upper,
      11,
      -0.12,
      0x333742,
      west ? 0x475f78 : 0x8897a2,
    )
    for (let j = 0; j < 3; j++)
      bar(f, dist((inner + outer) / 2), edge + 1.27 * j, -0.215, outer - inner, 0.096, 0.29, 0x393b3b)
    bar(f, dist((inner + outer) * 0.5), edge + 0.084, -2.692, outer - inner, 0.188, 4.52, 0x716c64)
    if (west) {
      for (let i = 0; i < 11; i++)
        bar(f, 10.84, ground + 0.139 * i, 1.72 - 0.285 * i, 4.63, 0.267, 0.42, 0x9a6551)
      for (const u of [8.46, 13.21])
        solid.beam(f.at(u, ground + 0.91, 1.736), f.at(u, ground + 2.381, -1.126), 0.074, basalt)
      windows(f, 1.08, 14.68, ground, edge, 11, -1.181, 0x424a51, 0x3c5163)
      doorPair(k, f, 10.81, ground + 1.51, -1.099, 3.278)
    }
  }
  box(12.342, ground + 1.592, 13.25, 16.305, 4.182, 16.28, 0x50493e)
  for (const u of [2.14, 18.97]) box(u, ground + 1.55, 2.56, 0.704, 4.45, 0.699, 0xb7b1a9)
  const beacon = frame(k.lights, x, z, angle)
  k.entranceGlow(walls[0], 10.8)
  beacon.box(0.2, top + 13.391, 0.15, 0.172, 2.45, 0.181, 0xb9463b)
  for (const c of [0, 1])
    beacon.box(0.2, top + 13.868, 0.15, c ? 0.147 : 1.259, 0.141, c ? 1.259 : 0.147, 0xb9463b)
  box(2.53, (ground + top) * 0.5 + 0.38, 17.63, 6.211, top - ground + 1.671, 4.831, 0x38383b)
  box(2.65, (ground + top) * 0.5 + 0.48, 20.674, 6.903, top - ground + 2.26, 2.26, 0x30303a)
  box(0.39, top - 14.419, 9.66, 3.154, 10.444, 7.8, 0x71757b)
  const west = walls[0]
  windows(west, 6.45, 12.977, top - 18.69, top - 18.104, 7, 1.195, 0x555c66, 0x52748b)
  const name = k.art.panel(32, 359, (c) => {
    c.fillStyle = '#e4e4e0'
    c.font = 'bold 17px system-ui,sans-serif'
    c.translate(16, 179)
    c.rotate(Math.PI * 0.5)
    c.fillText('PODOWON   MISSION   CENTER', 0, 0, 348)
  })
  patch(name, west, 15.716, 16.49, ground + 8.601, ground + 17.784, 0.691)
  function glass(
    a: number,
    q: number,
    d: number,
    r: number,
    lo: number,
    hi: number,
    n: number,
    rows: number,
  ) {
    const f = wallAt(at(a, 0, q), at(d, 0, r))
    for (let i = 0; i < rows; i++) {
      const y = lo + ((hi - lo) * i) / rows
      windows(f, 0.022, f.w - 0.029, y, y + (hi - lo) / rows - 0.093, n, 0.071, 0x313947, 0x455979)
    }
  }
  glass(-1.196, 5.76, -1.196, 13.55, top - 15.05, top - 9.256, 7, 2)
  glass(0, 5.751, -1.196, 5.751, top - 15.05, top - 9.256, 1, 2)
  glass(-0.85, 18.43, -0.85, 20.726, ground + 0.194, top + 0.58, 2, 12)
  glass(-0.037, 13.614, -0.037, 15.202, ground + 0.218, top - 1.941, 2, 10)
  for (const v of [7.3, 11.33, 15.31]) box(17.4, top + 0.664, v, 2.482, 1.352, 2.419, 0xbfbeb4)
  box(9.895, top + 1.396, 14.77, 6.93, 2.832, 6.67, 0xdad7d3)
}
