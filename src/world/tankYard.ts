import * as T from 'three'
import plan from '../../data/overrides/yard-icd.json'
import type { Point } from '../model'
import { Batch, local, surface, TAU, ink } from './batch'
import { type Kit, shade, steel, patch, wallAt } from './buildingKit'

const [ox, oz, degrees] = plan.axis
const angle = (degrees * Math.PI) / 180
const pitch = 2.592
const frame = 0x303d4b

// Shared 20-foot chassis and barrel. Full framing is reserved for close
// views where the observer can see through the ends of stacked tanks.
function iso(level: number) {
  const b = new Batch()
  if (!level) {
    b.box(0, 1.298, 0, 6.01, 2.505, 2.379, 0xe2e2d8, 0, 0.53)
    for (const side of [-1, 1]) b.box(side * 2.881, 1.293, 0, 0.301, 2.593, 2.434, frame)
    return b.geometry(false)
  }
  const high = level === 2,
    n = high ? 16 : 8
  const ring = (i: number, x: number, r: number): Point => [
    x,
    1.28 + r * Math.cos((i * TAU) / n),
    r * Math.sin((i * TAU) / n),
  ]
  for (const sign of [-1, 1]) {
    const end = sign * 2.957
    for (const side of [-1, 1]) {
      b.box(end, 1.298, side * 1.145, 0.137, pitch, 0.134, frame)
      b.box(0, sign > 0 ? 2.523 : 0.076, side * 1.143, 6.04, 0.138, 0.123, frame)
      if (high) {
        b.beam(
          [end, sign > 0 ? 2.519 : 0.074, side * 0.31],
          [end, sign > 0 ? 1.77 : 0.82, side * 1.114],
          0.091,
          frame,
        )
        for (const y of [0.093, 2.499]) {
          b.box(end, y, side * 1.135, 0.169, 0.178, 0.158, 0x555752)
          b.box(sign * 2.558, y, side * 1.211, 0.371, 0.092, 0.019, 0xe5b35d)
        }
        if (sign > 0) {
          b.box(1.648, 1.288, side * 1.118, 0.483, 0.332, 0.057, 0x4f5e69)
          for (let j = 0; j < 3; j++)
            b.box(1.621, 1.205 + j * 0.081, side * 1.151, 0.33 - j * 0.058, 0.026, 0.014, 0xbebeb5)
        } else {
          b.box(-1.52, 1.307, side * 1.108, 1.133, 0.288, 0.061, 0x336b91)
          b.box(-1.969, 1.307, side * 1.147, 0.144, 0.277, 0.017, 0xe7a138)
          b.box(-1.429, 1.311, side * 1.147, 0.672, 0.071, 0.017, 0xe6e7d9)
        }
      }
    }
    for (const y of [0.079, 2.512]) b.box(end, y, 0, 0.155, 0.148, 2.4, frame)
    for (let i = 0; i < n; i++) {
      const j = i + 1
      const shell = 0xf2f2ea
      if (sign > 0)
        b.quad(
          ring(i, -2.64, 1.121),
          ring(i, 2.64, 1.121),
          ring(j, 2.64, 1.121),
          ring(j, -2.64, 1.121),
          shell,
        )
      const cap = sign * 2.872
      b.quad(
        ring(i, sign * 2.64, 1.121),
        ring(j, sign * 2.64, 1.121),
        ring(j, cap, 0.918),
        ring(i, cap, 0.918),
        0xc9cccb,
      )
      b.tri(ring(i, cap, 0.918), ring(j, cap, 0.918), ring(j, cap, 0), shell)
      if (high)
        for (const l of [0.981, 2.58])
          b.quad(
            ring(i, sign * l, 1.137),
            ring(j, sign * l, 1.137),
            ring(j, sign * (l + 0.06), 1.137),
            ring(i, sign * (l + 0.06), 1.137),
            steel,
          )
    }
    if (high) {
      b.box(end, 0.414, 0, 0.156, 0.453, 0.61, shade)
      b.box(end, 0.407, 0, 0.166, 0.21, 0.371, 0x819a9e)
      b.box(end, 1.441, -0.57, 0.106, 0.366, 0.381, 0x314f73)
      for (let i = 0; i < 7; i++) b.box(end, 0.41 + i * 0.317, 0.739, 0.098, 0.044, 0.45, steel)
      for (const z of [0.53, 0.954]) b.box(end, 1.298, z, 0.069, 2.496, 0.069, steel)
    }
  }
  if (high) {
    b.box(0, 2.446, 0, 3.455, 0.071, 0.946, steel)
    b.cylinder(0, 2.461, 0, 0.339, 0.125, shade, 12)
  }
  return b.geometry(false)
}

type Entry = [T.Matrix4, T.Color]
export function tankYard(parent: T.Group, k: Kit) {
  const at = (u: number, v: number, h = 0) => {
    const p = local(ox, 0, oz, angle, u, v)
    p[1] = k.height(p[0], p[2]) + h
    return p
  }
  const stacks = new Map<number, Entry[]>()
  for (const [u, v, heading, n, tiers] of plan.tanks) {
    const r = (heading * Math.PI) / 180,
      a = angle + r
    const dx = heading === 90 ? 1 : -Math.sin(r),
      dz = heading === 90 ? 0 : Math.cos(r)
    for (let i = 0; i < n; i++) {
      const x = u + 2.64 * i * dx,
        z = v + 2.64 * i * dz
      const base = at(x, z, 0.016)
      const corner = (s: number, t: number, h = 0.041) => local(base[0], base[1] + h, base[2], a, s, t)
      const cluster = Math.floor((x + 160) / 82) + 10 * Math.floor((z + 100) / 76)
      const instances = stacks.get(cluster) ?? []
      stacks.set(cluster, instances)
      const count = i % 6 === 4 ? Math.max(1, tiers - 1) : tiers
      for (let t = 0; t < count; t++) {
        const m = new T.Matrix4().makeRotationY(-a + (i % 2) * Math.PI)
        m.setPosition(base[0], base[1] + t * pitch, base[2])
        instances.push([m, ink([0xf2f1df, 0xf5f3f0, 0xffffff, 0xdae6e9][(i + t + n) % 4])])
      }
      k.obstacles.add(
        'tank-container',
        corner(-3.019, 0),
        corner(3.019, 0),
        2.446,
        -0.134,
        count * pitch,
      )
      k.detail.quad(
        corner(-3.153, -1.303),
        corner(-3.153, 1.303),
        corner(3.153, 1.303),
        corner(3.153, -1.303),
        0x605e55,
      )
    }
  }
  const group = new T.Group()
  group.name = 'terminal-stacks'
  parent.add(group)
  const geometry = [0, 1, 2].map(iso)
  const material = surface()
  for (const entries of stacks.values()) {
    const zone = new T.Group()
    const center = new T.Vector3()
    const v = new T.Vector3()
    for (const [m] of entries) center.add(v.setFromMatrixPosition(m))
    center.divideScalar(entries.length)
    zone.position.copy(center)
    group.add(zone)
    for (const [m] of entries) m.setPosition(v.setFromMatrixPosition(m).sub(center))
    for (const [i, shape] of geometry.entries()) {
      const mesh = new T.InstancedMesh(shape, material, entries.length)
      for (const [j, [matrix, color]] of entries.entries()) {
        mesh.setMatrixAt(j, matrix)
        mesh.setColorAt(j, color)
      }
      mesh.name = 'terminal-tank-' + i
      mesh.visible = !i
      mesh.castShadow = mesh.receiveShadow = true
      mesh.computeBoundingSphere()
      zone.add(mesh)
    }
  }

  const [u, v, w, d] = plan.shed
  const box = (u: number, v: number, h: number, w: number, l: number, d: number, c: number) =>
    k.solid.box(...at(u, v, h), w, l, d, c, angle)
  // Separate the two access points from the through lane. The paving
  // rises to meet the road crown only along the opening in the fence.
  for (const [a, b] of [
    [-11.7, 6.9],
    [9.83, 77],
    [81, 99.3],
    [125.04, 163.27],
  ]) {
    const n = Math.ceil((b - a) / 3.81)
    const start = at(plan.fenceU, a),
      end = at(plan.fenceU, b)
    k.obstacles.add('fence', start, end, 0.166, -0.12, 2.33)
    k.solid.line(at(plan.fenceU, a, -0.11), at(plan.fenceU, b, -0.11), 0.284, 0.418, 0x979992)
    k.net.quad(
      start,
      at(plan.fenceU, a, 2.337),
      at(plan.fenceU, b, 2.337),
      end,
      0x4a8882,
      1,
      1,
      b - a,
      2.1,
    )
    for (let j = 0; j <= n; j++)
      box(plan.fenceU, a + ((b - a) * j) / n, 1.212, 0.086, 2.334, 0.093, shade)
    for (const h of [0.366, 2.342])
      k.detail.beam(at(plan.fenceU, a, h), at(plan.fenceU, b, h), 0.069, shade)
  }
  for (const [x, z] of [
    [plan.fenceU, -11.7],
    [41.1, -25.9],
    [plan.fenceU, 99.35],
    [plan.fenceU, 124.87],
  ]) {
    box(x, z, 1.277, 0.587, 2.601, 0.587, shade)
    box(x, z, 2.634, 0.64, 0.143, 0.628, steel)
    k.lights.box(...at(x, z, 2.514), 0.67, 0.11, 0.661, 0xffecc0, angle)
    k.obstacles.add('post', at(x - 0.18, z), at(x + 0.18, z), 0.629, 0, 2.72)
  }
  const sign = wallAt(at(40.934, -25.72), at(45.081, -25.72))
  const y = k.base(sign)
  box(43.006, -25.89, 1.725, 4.157, 1.174, 0.339, 0x214367)
  box(44.828, -25.89, 0.634, 0.172, 1.247, 0.181, shade)
  patch(
    k.name('양산ICD  1단지', '#214367', '#f2f4f5', 313, 54),
    sign,
    0.097,
    sign.w - 0.093,
    y + 1.44,
    y + 2.149,
    0.026,
  )
  k.obstacles.add('sign', at(40.98, -25.89), at(45.061, -25.89), 0.396, 0, 2.36)
  const apron = (u: number, v: number) => at(u, v, 0.052 + Math.max(0, u - 31) * 0.009)
  k.detail.quad(
    apron(23, -25.37),
    apron(23, -12.24),
    apron(37.8, -12.24),
    apron(44.78, -25.37),
    0x807f77,
  )
  k.detail.line(at(28.8, -18.58, 0.2), at(40.85, -18.58, 0.2), 0.131, 0, 0xe4b542)
  k.detail.line(at(36.2, -13.26, 0.202), at(38.67, -17.781, 0.202), 0.248, 0, 0xf2ead5)
  for (const z of [-14.22, -22.94]) {
    const dir = z === -14.22 ? 1 : -1
    k.detail.line(at(31 - dir * 2.1, z, 0.195), at(31 + dir * 2.1, z, 0.195), 0.191, 0, 0xf6f0db)
    k.detail.tri(
      at(31 + dir * 2.517, z, 0.195),
      at(31 + dir * 0.944, z - 0.526, 0.195),
      at(31 + dir * 0.944, z + 0.526, 0.195),
      0xf6f0db,
    )
  }
  box(u + w / 2, v + d / 2, 5.93, w, 0.247, d, 0x3f7197)
  for (const s of [u + 0.12, u + w - 0.12]) {
    for (let i = 0; i <= 4; i++) {
      const t = v + 0.125 + ((d - 0.25) * i) / 4
      box(s, t, 2.956, 0.171, 5.91, 0.176, steel)
      k.obstacles.add('post', at(s - 0.03, t), at(s + 0.03, t), 0.2, -0.12, 6)
      k.detail.beam(at(s, t, 4.6), at(s + (s < u + w / 2 ? 1.56 : -1.56), t, 5.871), 0.138, shade)
    }
  }
  k.obstacles.add('canopy', at(u + w / 2, v), at(u + w / 2, v + d), w, 5.806, 6.062)
  for (let x = 0.28; x < w; x += 0.59)
    k.detail.beam(at(u + x, v, 6.051), at(u + x, v + d, 6.051), 0.059, 0x6388a3)
  for (const [a, b, w, d] of plan.racks) {
    const l = w > d
    const mid = (s: number, t: number, h: number) => (l ? at(a + s, b + t, h) : at(a + t, b + s, h))
    const length = Math.max(w, d),
      width = Math.min(w, d)
    for (const r of [0.235, width - 0.235])
      k.solid.beam(mid(0, r, 0.63), mid(length, r, 0.63), 0.162, 0x87705a)
    for (let v = 0.31; v < length; v += 2.4) {
      k.detail.beam(mid(v, 0.061, 0.37), mid(v, width - 0.061, 0.37), 0.169, 0x775f4c)
      for (const r of [0.246, width - 0.246])
        k.detail.beam(mid(v, r, 0), mid(v, r, 1.497), 0.105, steel)
    }
    k.obstacles.add('rack', mid(0, width / 2, 0), mid(length, width / 2, 0), width, 0, 1.497)
  }
  for (const [a, b] of [
    [-48, -46],
    [-116, 16],
    [23, 27],
    [23, 87],
    [-41, 109],
    [-117, 128],
  ]) {
    k.solid.cylinder(...at(a, b, -0.14), 0.142, 12.39, steel, 8, 0.083)
    k.obstacles.add('pole', at(a - 0.031, b), at(a + 0.031, b), 0.245, 0, 12.29)
    for (const s of [-1, 1]) {
      box(a + s * 0.362, b, 12.193, 0.633, 0.239, 0.632, shade)
      k.lights.box(...at(a + s * 0.362, b, 12.038), 0.603, 0.094, 0.582, 0xfff4dc, angle)
    }
    k.pool((x, z) => at(a + x, b + z, 0.17), 16, 15, 0xffedd2, 0.277)
  }
}
