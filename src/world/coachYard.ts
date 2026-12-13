import site from '../../data/overrides/terminal.json'
import { local, TAU } from './batch'
import { type Kit, patch, wallAt, chalk, steel } from './buildingKit'
import { axis, at } from './terminalSite'

// The depot continues north of the walkable square. Follow the valley
// mesh through the seam, then use the same heightfield as the footpaths.
function grade(k: Kit, u: number, v: number) {
  const [x, , z] = at(u, 0, v)
  const rise = Math.max(0, -z - 1000)
  return k.height(x, Math.max(-1000, z)) + 0.084 + rise * (0.0015 + rise * 0.00031)
}

function coach(k: Kit, u: number, v: number, degrees: number, colour: number) {
  const angle = axis + (degrees * Math.PI) / 180
  const c = Math.cos((degrees * Math.PI) / 180),
    s = Math.sin((degrees * Math.PI) / 180)
  const [x, , z] = at(u, 0, v)
  const ground = (l: number) => grade(k, u + c * l, v + s * l)
  const slope = (ground(3.27) - ground(-3.06)) / 6.33
  const y = ground(-3.06) + slope * 3.06
  const p = (l: number, h: number, d: number) => local(x, y + h + slope * l, z, angle, l, d)
  const paint = k.detail,
    glass = k.glazing
  const rubber = 0x20252c,
    midnight = 0x233643
  const body = (l: number, h: number, d: number, w: number, a: number, b: number, col: number) => {
    const p0 = p(l - w / 2, h, d),
      p1 = p(l + w / 2, h, d)
    k.solid.beam(p0, p1, b, col, a, true)
  }
  body(0, 1.86, 0, 11.51, 3.01, 2.45, chalk)
  body(0, 0.845, 0, 11.57, 0.89, 2.485, colour)
  body(-0.44, 3.375, 0, 10.47, 0.13, 2.224, 0xe7e6dd)
  body(-1.2, 3.51, 0, 3.15, 0.25, 1.91, steel)
  for (let i = 0; i < 6; i++)
    paint.beam(
      p(-2.44 + i * 0.31, 3.647, -0.71),
      p(-2.44 + i * 0.31, 3.647, 0.71),
      0.079,
      0x4d595c,
      0.02,
    )
  // An almost full-height curved windshield, banded luggage doors,
  // tinted panes with gathered curtains and paired rear wheels.
  for (const side of [-1, 1]) {
    const q = (l: number, h: number, r = 1.25) => p(l, h, side * r)
    const strip = (l: number, r: number, b: number, t: number, col: number, d = 1.25) =>
      paint.quad(q(l, b, d), q(l, t, d), q(r, t, d), q(r, b, d), col)
    strip(-5.62, 5.59, 1.76, 3.197, rubber)
    strip(-5.68, 5.7, 1.364, 1.488, colour)
    strip(-5.68, 5.7, 1.499, 1.544, 0xe4b250)
    for (let i = 0; i < 8; i++) {
      const l = i * 1.201 - 5.521
      glass.quad(
        q(l, 1.9, 1.265),
        q(l, 3.12, 1.265),
        q(l + 1.132, 3.12, 1.265),
        q(l + 1.132, 1.9, 1.265),
        midnight,
        0.58,
        1.235,
      )
      paint.quad(
        q(l + 0.01, 1.91, 1.274),
        q(l + 0.01, 3.09, 1.274),
        q(l + 0.226, 3.09, 1.274),
        q(l + 0.127, 1.91, 1.274),
        0x536a76,
      )
    }
    for (const l of [-2.21, -1.01, 0.19, 1.39, 2.59]) {
      strip(l, l + 0.023, 0.444, 1.287, midnight)
      strip(l - 0.66, l - 0.476, 1.105, 1.165, steel)
    }
    for (let i = 0; i < 6; i++) strip(-5.43, -4.23, 0.686 + i * 0.077, 0.72 + i * 0.077, midnight)
    strip(4.22, 5.59, side === 1 ? 0.425 : 1.054, 3.218, rubber, 1.264)
    for (const l of [4.292, 4.934]) strip(l, l + 0.554, side === 1 ? 0.6 : 1.224, 3.11, 0x29404c, 1.284)
    paint.beam(q(5.517, 2.98), q(5.985, 2.94, 1.491), 0.087, rubber)
    paint.beam(q(5.98, 2.93, 1.5), q(5.98, 2.47, 1.5), 0.145, rubber, 0.205)
    for (const l of [-3.06, 3.27]) {
      const a = (i: number, r: number, d: number) =>
        q(l + Math.cos((i * TAU) / 14) * r, 0.517 + Math.sin((i * TAU) / 14) * r, d)
      for (let i = 0; i < 14; i++) {
        const m = i + 1
        paint.quad(a(i, 0.511, 1.035), a(m, 0.511, 1.035), a(m, 0.511, 1.29), a(i, 0.511, 1.29), rubber)
        paint.quad(a(i, 0.511, 1.29), a(m, 0.511, 1.29), a(m, 0.327, 1.282), a(i, 0.327, 1.282), rubber)
        paint.tri(
          a(i, 0.327, 1.282),
          a(m, 0.327, 1.282),
          q(l, 0.52, 1.299),
          i % 2 ? 0x849199 : 0xbec8ce,
        )
      }
    }
    const sideLabel = wallAt(q(-1.74 * side, 0), q(1.74 * side, 0))
    patch(k.name('시 외 버 스', '', '#eff2ed', 167, 26), sideLabel, 0, 3.48, y + 0.74, y + 1.077, 0.048)
    paint.beam(q(5.827, 0.792, 0.68), q(5.827, 0.832, 1.116), 0.122, 0xe6e6d4, 0.171)
    paint.beam(q(-5.789, 0.733, 1.02), q(-5.789, 1.443, 1.02), 0.133, 0xa62d25, 0.184)
  }
  for (const sign of [-1, 1]) {
    const c = sign > 0 ? 1.106 : 2.015
    const a = (h: number, r: number) => p(sign * (5.837 - 0.029 * (h - c)), h, r)
    glass.quad(a(c, -1.185), a(3.231, -1.185), a(3.231, 1.185), a(c, 1.185), midnight, 0.541, 1.24)
    const plate = sign * 5.806
    paint.beam(p(plate, 0.633, -0.239), p(plate, 0.633, 0.239), 0.052, 0xd8a037, 0.128)
  }
  const dest = wallAt(p(5.825, 0, 0.8), p(5.825, 0, -0.8))
  patch(k.name('양  산', '#11181c', '#e4b95c', 112, 26), dest, 0, 1.6, y + 2.777, y + 3.062, 0.045)
  k.obstacles.add('coach', p(-4.86, 0, 0), p(4.86, 0, 0), 2.81, -0.34, 3.7)
}

function stand(k: Kit, v: number, y: number, n: number) {
  const f = wallAt(at(0, 0, v), at(0, 0, v + 8.823))
  const t = 4.196
  k.bay(f, 0.68, 7.97, y + 0.228, t - 0.39, 0.093, 'lobby', 6)
  for (const u of [0.114, 3.28, 5.33, 8.13]) k.bar(f, u, (t + y) / 2, 0.099, 0.118, t - y, 0.14, steel)
  for (const u of [1.79, 6.7]) k.bar(f, u, y + 1.278, 0.127, 2.68, 0.066, 0.086, steel)
  k.bar(f, 4.3, t - 0.602, 0.1, 1.998, 0.54, 0.167, 0x1c3941)
  patch(
    k.name('타는 곳  ' + n, '#264758', '#f2f1e5', 133, 38),
    f,
    3.34,
    5.28,
    t - 0.85,
    t - 0.34,
    0.197,
  )
  k.bar(f, 0, (y + t) * 0.5, 3.25, 0.182, t - y, 0.216, 0x515d60)
  k.bar(f, 0, t - 0.181, 1.712, 0.203, 0.253, 3.443, steel)
  k.bar(f, 0, t - 0.551, 3.359, 1.05, 0.762, 0.168, 0x244356)
  patch(k.name(String(n), '#254f62', '#faf2d4', 62, 45), f, -0.506, 0.51, t - 0.917, t - 0.192, 3.465)
  k.obstacles.add('pillar', f.at(-0.062, y, 3.25), f.at(0.062, y, 3.25), 0.295, -0.4, 4)
  k.lights.box(...f.at(4.38, t - 0.051, 1.741), 1.368, 0.055, 0.347, 0xffecce, f.angle)
  k.pool(
    (l, d) => f.at(4.38 + l, grade(k, -1.758 - d, v + 4.38 + l) + 0.255, d + 1.758),
    3.06,
    1.711,
    0xffe9bf,
    0.54,
  )
}

export function coachYard(k: Kit) {
  const [u, v, w, d] = site.apron
  const p = (u: number, v: number, dy = 0) => at(u, grade(k, u, v) + dy, v)
  for (const [from, to, left] of [
    [v, 13.73, -18.3],
    [13.73, v + d, u],
  ]) {
    const n = Math.ceil((to - from) / 3.7)
    for (let i = 0; i < n; i++) {
      const a = from + ((to - from) * i) / n,
        b = from + ((to - from) * (i + 1)) / n
      for (const [l, r] of [
        [left, -8.5],
        [-8.5, u + w],
      ])
        k.detail.quad(p(l, a), p(l, b), p(r, b), p(r, a), 0x858586)
      k.detail.beam(p(left + 0.143, a, 0.038), p(left + 0.143, b, 0.038), 0.115, 0xe8d6a7, 0.024)
    }
  }
  const from = 24.46,
    step = 8.823
  for (let i = 0; i < 7; i++) {
    const v = from + i * step,
      end = v + step
    const y = grade(k, 0, v),
      h = grade(k, 0, end)
    stand(k, v, (y + h) / 2, i + 1)
    k.solid.box(...at(-1.786, 4.379, v + step / 2), 3.733, 0.368, step + 0.003, 0x9e9b96, axis)
    k.detail.box(...at(-3.661, 4.42, v + step / 2), 0.09, 0.56, step, 0x6c737a, axis)
    k.detail.quad(
      p(-3.461, v, 0.219),
      p(-3.461, end, 0.219),
      at(0, h + 0.219, end),
      at(0, y + 0.219, v),
      0xbdbab5,
    )
    k.detail.quad(p(-3.461, v), p(-3.461, v, 0.219), p(-3.461, end, 0.219), p(-3.461, end), 0xcac8c3)
    k.detail.beam(p(-3.24, v, 0.237), p(-3.24, end, 0.237), 0.167, 0xe5ac39, 0.012)
    if (i < 5) k.detail.beam(p(-3.51, v, 0.044), p(-16.238, v + 9.914, 0.044), 0.108, 0xe9e4d3, 0.023)
  }
  for (const x of [-11.817, -7.758])
    k.detail.beam(p(x - 0.731, 68.49, 0.039), p(x + 0.691, 82.194, 0.039), 0.108, 0xe9e4d3, 0.024)
  for (const [u, v, deg, color] of site.coaches)
    coach(k, Number(u), Number(v), Number(deg), parseInt(String(color).slice(1), 16))
}
