import fields from '../../data/overrides/beomeo-fields.json'
import { local } from './batch'
import type { Kit } from './buildingKit'

const [x, z, degrees] = fields.axis
const angle = (degrees * Math.PI) / 180
const green = 0x287161,
  zinc = 0x83959b,
  chalk = 0xfaf6db
type Field = (typeof fields.diamonds)[number]

export function beomeoBall(k: Kit) {
  const { solid, detail, obstacles } = k
  const at = (u: number, v: number, h = 0) => {
    const p = local(x, 0, z, angle, u, v)
    p[1] = k.height(p[0], p[2]) + h
    return p
  }
  // Each dugout has its own opening toward the field. The long axis
  // follows the service road, independently of the angle of the foul lines.
  function shelter([u, v, w, d]: number[]) {
    const length = Math.max(w, d),
      width = Math.min(w, d)
    const a = w > d ? angle : angle + Math.PI / 2
    const p = (r: number, t: number, h = 0) => (w > d ? at(u + r, v + t, h) : at(u + t, v + r, h))
    const span = (t: number, h: number, thick: number, width: number, color: number) =>
      detail.box(...p(length / 2, t, h), length, thick, width, color, a)
    span(width / 2, 2.92, 0.143, width, 0x388477)
    span(width / 2, 0.05, 0.245, width, 0xacab9d)
    span(0.1, 1.264, 2.41, 0.124, 0x4d776f)
    span(0.47, 0.569, 0.112, 0.464, 0xb88f70)
    span(0.27, 0.879, 0.234, 0.097, 0xb88f70)
    span(width - 0.08, 2.78, 0.19, 0.164, 0xb8c9bf)
    obstacles.add('bench', p(0.21, 0.341), p(length - 0.21, 0.341), 0.739, 0, 2.9)
    obstacles.add('dugout', p(0, 0.5 * width), p(length, 0.5 * width), width, 2.71, 3.017)
    const count = Math.ceil(length / 3.87)
    for (let i = 0; i <= count; i++) {
      const r = 0.143 + ((length - 0.286) * i) / count
      for (const t of [0.153, width - 0.14]) {
        solid.box(...p(r, t, 1.42), 0.125, 2.931, 0.125, green, a)
        obstacles.add('post', p(r - 0.03, t), p(r + 0.03, t), 0.166, 0, 2.886)
      }
      detail.box(...p(r, 0.46, 0.371), 0.104, 0.422, 0.416, zinc, a)
    }
  }
  function field({ limit, home: [u, v], mound: [mu, mv], shelters }: Field) {
    const yaw = Math.atan2(mv - v, mu - u) - Math.PI / 4
    const c = Math.cos(yaw),
      s = Math.sin(yaw)
    const base = (a: number, b: number, h = 0.066) => at(u + a * c - b * s, v + a * s + b * c, h)
    for (const [a, b] of [
      [27.43, 0],
      [0, 27.43],
      [27.43, 27.43],
    ])
      detail.box(...base(a, b, 0.095), 0.458, 0.137, 0.458, chalk, angle + yaw)
    const tip = base(0, 0, 0.113)
    const a = base(0.305, 0, 0.113),
      b = base(0, 0.305, 0.113)
    detail.tri(tip, b, a, chalk)
    detail.quad(a, b, base(0.153, 0.458, 0.113), base(0.458, 0.153, 0.113), chalk)
    solid.cylinder(...at(mu, mv, -0.064), 2.79, 0.324, 0xc29573, 24, 0.973)
    detail.box(...at(mu, mv, 0.288), 0.612, 0.075, 0.153, chalk, angle + yaw - Math.PI / 4)
    const paint = (a: number, b: number, e: number, f: number, w = 0.135) =>
      detail.line(base(a, b), base(e, f), w, 0, chalk)
    // Intersect each foul ray with the measured net perimeter. The west
    // field reaches the western clipping plane before the third-base corner.
    for (const side of [0, 1]) {
      let length = Infinity
      for (const [i, [l, r]] of limit.entries()) {
        const [q, t] = limit[(i + 1) % limit.length]
        const dx = side ? -s : c,
          dz = side ? c : s
        const det = dx * (t - r) - dz * (q - l)
        if (Math.abs(det) < 1e-6) continue
        const m = ((l - u) * (t - r) - (r - v) * (q - l)) / det
        const n = ((l - u) * dz - (r - v) * dx) / det
        if (m > 0 && n >= 0 && n <= 1) length = Math.min(length, m)
      }
      if (!Number.isFinite(length)) continue
      const ray = (a: number, b: number) => (side ? base(b, a) : base(a, b))
      for (let j = 1.71; j < length; j += 2)
        detail.line(ray(j, 0), ray(Math.min(j + 2, length), 0), 0.155, 0, chalk)
      const pole = ray(length, 0)
      if (pole[0] > -998.7) solid.cylinder(...pole, 0.082, 6.32, 0xffb929, 7)
      for (const a of [3.4, 7.12]) {
        detail.line(ray(a, -3.3), ray(a, -4.43), 0.13, 0, chalk)
      }
      detail.line(ray(3.4, -4.43), ray(7.12, -4.43), 0.13, 0, chalk)
    }
    for (const i of [-1, 1]) {
      const p = (t: number, r: number) =>
        base((t + 0.216 + i * r) * Math.SQRT1_2, (t + 0.216 - i * r) * Math.SQRT1_2)
      for (const r of [0.401, 1.621]) detail.line(p(-0.915, r), p(0.915, r), 0.089, 0, chalk)
      for (const t of [-0.915, 0.915]) detail.line(p(t, 0.401), p(t, 1.621), 0.089, 0, chalk)
    }
    paint(13.71, -0.936, 27.43, -0.936)
    paint(13.71, -0.936, 13.71, 0)
    // Tall net behind home, lower outfield fence. Gates are actual gaps
    // in both the collision lines and the mesh at the sheltered benches.
    for (const [i, [a, b]] of limit.entries()) {
      const [e, f] = limit[(i + 1) % limit.length]
      const distance = Math.hypot(e - a, f - b)
      const point = (r: number, h = 0) =>
        at(a + ((e - a) * r) / distance, b + ((f - b) * r) / distance, h)
      const level = (r: number) =>
        Math.min(
          13.14,
          Math.max(
            3.37,
            16.71 -
              0.146 * Math.hypot(a + ((e - a) * r) / distance - u, b + ((f - b) * r) / distance - v),
          ),
        )
      if (point(0)[0] < -998.7 && point(distance)[0] < -998.7) continue
      const spans = [[0, distance]]
      for (const [l, r, w, d] of shelters) {
        const x = l + (w > d ? w * 0.39 : w),
          z = r + (w > d ? d : d * 0.4)
        const t = ((x - a) * (e - a) + (z - b) * (f - b)) / distance
        if (
          t < 2 ||
          t > distance - 2 ||
          Math.abs((x - a) * (f - b) - (z - b) * (e - a)) / distance > 2.6
        )
          continue
        spans.splice(0, 1, [0, t - 0.994], [t + 0.994, distance])
      }
      for (const [start, end] of spans) {
        const bays = Math.ceil((end - start) / 9.68)
        const width = (end - start) / bays
        for (let j = 0; j <= bays; j++) {
          const l = start + j * width
          const h = level(l)
          if (j < bays || end < distance) {
            solid.cylinder(...point(l, -0.11), 0.093, h + 0.31, green, 6, 0.064)
            detail.cylinder(...point(l, -0.09), 0.155, 0.53, zinc, 6)
            if (h > 9 && j === 0) {
              detail.box(...point(l, h - 0.541), 0.74, 0.43, 0.422, zinc, angle)
              k.lights.box(...point(l, h - 0.776), 0.666, 0.089, 0.381, 0xffefcc, angle)
            }
          }
          if (j === bays) continue
          const r = l + width,
            high = level(r)
          const left = point(l, h),
            right = point(r, high)
          k.net.quad(point(l), left, right, point(r), 0x56ae93, 1, 1, width / 1.06, (h + high) / 2.12)
          detail.beam(left, right, 0.051, green)
          detail.beam(point(l, 1.122), point(r, 1.122), 0.053, green)
          if (h < 5 && high < 5) solid.line(point(l, -0.1), point(r, -0.1), 0.139, 1.528, 0x286e58)
          obstacles.add('ball-net', point(l), point(r), 0.189, -0.13, Math.max(h, high))
        }
      }
    }
    shelters.forEach(shelter)
  }
  fields.diamonds.forEach(field)
}
