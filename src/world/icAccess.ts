import site from '../../data/overrides/yard-ic-commercial.json'
import { local } from './batch'
import { type Kit, type Wall, shade, steel, patch, wallAt } from './buildingKit'

const ivory = 0xf9f6ec

/** The two entry courts have different gradients. Sample each point at
 * its own height so the markings don't hover at the southern end. */
export function icAccess(k: Kit) {
  const [x, z, deg] = site.axis
  const yaw = (deg * Math.PI) / 180
  const at = (u: number, v: number, h = 0) => {
    const p = local(x, 0, z, yaw, u, v)
    p[1] = k.height(p[0], p[2]) + h
    return p
  }
  const stroke = (u: number, v: number, a: number, b: number, w: number, tone = ivory, h = 0.142) => {
    const n = Math.ceil(Math.hypot(a - u, b - v) / 1.45)
    const p = (i: number) => at(u + ((a - u) * i) / n, v + ((b - v) * i) / n, h)
    for (let i = 0; i < n; i++) k.detail.line(p(i), p(i + 1), w, 0, tone)
  }
  function arrow(u: number, v: number, angle: number) {
    const p = (s: number, t: number) =>
      at(
        u + s * Math.cos(angle) - t * Math.sin(angle),
        v + s * Math.sin(angle) + t * Math.cos(angle),
        0.145,
      )
    k.detail.line(p(-1.62, 0), p(0.51, 0), 0.269, 0, ivory)
    k.detail.tri(p(0.44, -0.68), p(0.44, 0.68), p(1.66, 0), ivory)
  }
  function banner(f: Wall, base: number, title: string, h: number, w: number) {
    if (Math.cos(f.angle) > 0) k.bar(f, f.mid, base + h / 2, 0, w, h, 0.248, shade)
    patch(
      k.name(title, '#283a36', '#fffdec', 184, 48),
      f,
      f.mid - w * 0.485,
      f.mid + w * 0.485,
      base + 0.037,
      base + h - 0.04,
      0.14,
    )
  }
  // The narrow verge is interrupted at both end junctions.
  for (const [u, v, end, radius] of [
    [-43.1, -117, -33, 7.236],
    [-52.13, 40, 82, 1.397],
  ]) {
    for (let t = v; t < end; t += 2.5) {
      const next = Math.min(end, t + 2.5)
      k.solid.quad(
        at(u - radius, t, 0.062),
        at(u + radius, t, 0.062),
        at(u + radius, next, 0.062),
        at(u - radius, next, 0.062),
        0x899c55,
      )
      for (const x of [u - radius, u + radius])
        k.solid.beam(at(x, t, -0.039), at(x, next, -0.039), 0.225, 0xb0b2a4, 0.274)
    }
    for (let t = v + 0.78; t < end - 0.52; t += 1.18) {
      const a = u + radius * 0.14 + Math.sin(0.16 * t) * 0.25
      for (const s of [-1, 1]) {
        const stem = at(a + s * 0.237, t + s * 0.275)
        const scale = 0.637 + 0.084 * Math.sin(13.28 * t + s)
        const h = 0.69 + 0.14 * Math.cos(t * 2.672 + s * 4.28)
        const c = Math.cos(t * 8.246 + s) > 0 ? 0x688844 : 0x537239
        const p = (j: number, d: number, dy: number) =>
          local(stem[0], stem[1] + dy * h, stem[2], (j * Math.PI) / 3 + t + 0.16 * s, d * scale, 0)
        for (let j = 0; j < 6; j++) {
          k.detail.quad(
            p(j, 0.91, -0.25),
            p(j + 1, 0.91, -0.25),
            p(j + 1, 1, 0.6),
            p(j, 1, 0.6),
            c,
            0.43,
            0.87,
          )
          k.detail.quad(
            p(j, 1, 0.6),
            p(j + 1, 1, 0.6),
            p(j + 1, 0.65, 0.93),
            p(j, 0.65, 0.93),
            c,
            0.87,
            1.08,
          )
          k.detail.tri(p(j, 0.65, 0.93), p(j + 1, 0.65, 0.93), p(0, 0, 1.19), c)
        }
      }
    }
  }
  // Inset pedestrian apron and a ramp with two rails outside the angled lounge.
  for (let i = 0; i < 8; i++) {
    const u = -20.41 + i * 1.69
    stroke(u, -31.73 - i * 0.14, u + 1.69, -31.87 - i * 0.14, 2.481, 0xb8b5ae, 0.137)
    stroke(u, -30.48 - i * 0.14, u + 1.69, -30.62 - i * 0.14, 0.115, 0x959892, 0.169)
  }
  const ramp = (t: number, v: number, h = 0) => {
    const p = at(-7.05 + 5.54 * t - v * 0.704, -32.42 + 5.602 * t + v * 0.71, h + 0.23 - 0.155 * t)
    return p
  }
  for (let i = 0; i < 8; i++) {
    const a = i / 8,
      b = (i + 1) / 8
    k.solid.quad(ramp(a, 0), ramp(b, 0), ramp(b, 1.7), ramp(a, 1.7), 0xc1b9a8)
    k.solid.quad(ramp(a, 1.7), ramp(b, 1.7), ramp(b, 1.7, -0.38), ramp(a, 1.7, -0.38), grey)
    for (const h of [0.52, 0.876]) k.detail.beam(ramp(a, 1.6, h), ramp(b, 1.6, h), 0.047, steel)
  }
  for (let j = 0; j <= 5; j++) k.detail.cylinder(...ramp(j / 5, 1.6, -0.088), 0.036, 0.973, steel, 6)
  k.obstacles.add('fence', ramp(0, 1.6), ramp(1, 1.6), 0.13, -0.07, 1.09)
  for (const i of [-19.87, -17.46, -12.92, -8.26]) {
    k.detail.cylinder(...at(i, -30.772, 0.111), 0.074, 0.894, shade, 8)
    k.lights.cylinder(...at(i, -30.772, 0.858), 0.08, 0.135, 0xffd999, 8)
  }
  for (let i = 0; i < 10; i++) stroke(-12.84, -30.244 + i * 0.709, -10.38, -30.244 + i * 0.709, 0.322)
  stroke(-24.31, -23.06, -15.4, -23.06, 0.125)
  stroke(-8.47, -23.06, 3.97, -23.06, 0.125)
  arrow(-23.55, -26.145, Math.PI)
  arrow(-25.53, -54.35, -1.23)
  arrow(6.01, -15.27, -1.577)
  // Mast and sign face the feeder road, clear of the travel lane.
  const z0 = -18.357
  const p = at(-31.19, z0)
  k.solid.cylinder(...p, 0.193, 6.03, shade, 10)
  for (const s of [-1, 1]) {
    const f = wallAt(at(-31.19 - s * 1.84, z0), at(-31.19 + s * 1.84, z0))
    banner(f, p[1] + 5.017, 'STARBUCKS', 1.051, 3.67)
    banner(f, p[1] + 4.246, 'DRIVE THRU', 0.651, 3.37)
  }
  k.obstacles.add('sign', p, at(-31.12, z0), 0.421, -0.071, 6.05)
  // Parking access and a pedestrian strip past the storefronts.
  for (let v = 14; v < 55; v += 1.22) {
    stroke(-41.237, v, -41.237, v + 0.593, 2.178, 0xae7861)
    stroke(-41.237, v + 0.593, -41.237, v + 1.22, 2.178, 0xd4beb0)
  }
  for (const u of [-42.48, -40.038]) stroke(u, 13.99, u, 55.84, 0.148, 0xbbb6b1)
  for (const t of [18.44, 42.4]) {
    for (let j = 0; j < 5; j++)
      stroke(-41.61 + j * 0.281, t - 1.158, -41.61 + j * 0.281, t + 1.184, 0.263, 0xe9b847, 0.16)
  }
  for (const t of [-105, -95.82]) arrow(-21.4, t, Math.PI * 0.5)
  for (const u of [-25.368, -18.54, -11.71]) {
    stroke(u, -110.89, u, -104.67, 0.142, 0xe8b14f)
    stroke(u, -90.16, u, -85.62, 0.145, 0xe8b14f)
  }
  for (const [u, v] of [
    [-25.87, -87.18],
    [-8.45, -85.38],
    [-24.44, -33.38],
    [7.78, -15.19],
  ]) {
    k.solid.box(...at(u, v, 0.078), 0.432, 0.069, 0.43, shade, yaw)
    k.detail.cylinder(...at(u, v, 0.105), 0.183, 0.652, 0xe05d26, 10, 0.04)
    k.detail.cylinder(...at(u, v, 0.416), 0.123, 0.119, ivory, 10, 0.094)
  }
}
const grey = 0x888b89
