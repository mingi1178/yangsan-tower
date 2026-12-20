import * as T from 'three'
import { handheld } from '../phone'
import type { Point } from '../model'

const inkCache = new Map<number, T.Color>()
export function ink(color: number) {
  let c = inkCache.get(color)
  if (!c) {
    c = new T.Color(color)
    inkCache.set(color, c)
  }
  return c
}

export function random(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0
    return s / 4294967296
  }
}
export const pick = <A>(list: A[], u: number) => list[Math.floor(u * list.length)]
export const TAU = Math.PI * 2
/** Usual level of Yangsancheon, the same as WATER_Y in pipeline/levees.py. */
export const WATER = -6.2
/** Underside of the diorama, where its shadow lies. */
export const UNDERSIDE = -70
export const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(n, b))
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t
export function local(
  x: number,
  y: number,
  z: number,
  angle: number,
  along: number,
  across: number,
): Point {
  const c = Math.cos(angle),
    s = Math.sin(angle)
  return [x + c * along - s * across, y, z + s * along + c * across]
}

/** Orient the horizontal axis as a visitor facing the facade sees it.
 * Positive offset points towards the street at every exterior edge. */
export function wallAt(a: Point, q: Point) {
  const angle = Math.atan2(q[2] - a[2], q[0] - a[0]),
    w = Math.hypot(q[2] - a[2], q[0] - a[0])
  const at = (u: number, y: number, v = 0) => local(a[0], y, a[2], angle, u, v)
  const mid = w / 2
  return { at, w, angle, mid }
}
export function surface(options: T.MeshLambertMaterialParameters = {}) {
  return new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, ...options })
}

/** Reuse one buffer per material. Angles rotate the local X axis towards positive Z. */
export class Batch {
  pos: number[] = []
  col: number[] = []
  uv: number[] = []
  idx: number[] = []
  private vertex(p: Point, c: T.Color, shade: number, u: number, v: number) {
    this.pos.push(...p)
    this.col.push(c.r * shade, c.g * shade, c.b * shade)
    this.uv.push(u, v)
  }
  quad(
    a: Point,
    b: Point,
    c: Point,
    d: Point,
    color: number,
    bottom = 1,
    top = 1,
    u = 1,
    v = 1,
    u0 = 0,
    v0 = 0,
  ) {
    const i = this.pos.length / 3,
      rgb = ink(color)
    this.vertex(a, rgb, bottom, u0, v0)
    this.vertex(b, rgb, top, u0, v0 + v)
    this.vertex(c, rgb, top, u0 + u, v0 + v)
    this.vertex(d, rgb, bottom, u0 + u, v0)
    this.idx.push(i, i + 1, i + 2, i, i + 2, i + 3)
  }
  /** Continuous vertex lighting on a sampled surface. Adjacent cells share
   * edge values rather than stamping separate light discs onto a slope. */
  grid(nx: number, nz: number, color: number, sample: (u: number, v: number) => [Point, number]) {
    const rgb = ink(color)
    for (let i = 0; i <= nx; i++) {
      for (let j = 0; j <= nz; j++) {
        const u = i / nx,
          v = j / nz
        const [point, factor] = sample(u, v)
        this.vertex(point, rgb, factor, u, v)
        if (!i || !j) continue
        const d = this.pos.length / 3 - 1,
          a = d - nz - 2
        this.idx.push(a, a + 1, d, a, d, d - 1)
      }
    }
  }
  tri(a: Point, b: Point, c: Point, color: number) {
    const i = this.pos.length / 3,
      rgb = ink(color)
    this.vertex(a, rgb, 1, 0, 0)
    this.vertex(b, rgb, 1, 0, 1)
    this.vertex(c, rgb, 1, 1, 1)
    this.idx.push(i, i + 1, i + 2)
  }
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: number,
    angle = 0,
    shade = 0.76,
    closed = true,
  ) {
    const c = Math.cos(angle),
      s = Math.sin(angle),
      ux = (c * w) / 2,
      uz = (s * w) / 2,
      vx = (-s * d) / 2,
      vz = (c * d) / 2
    const a: Point = [x - ux - vx, y - h / 2, z - uz - vz],
      b: Point = [x + ux - vx, y - h / 2, z + uz - vz]
    const f: Point = [x + ux + vx, y - h / 2, z + uz + vz],
      g: Point = [x - ux + vx, y - h / 2, z - uz + vz]
    const at: Point = [a[0], y + h / 2, a[2]],
      bt: Point = [b[0], y + h / 2, b[2]],
      ft: Point = [f[0], y + h / 2, f[2]],
      gt: Point = [g[0], y + h / 2, g[2]]
    this.quad(at, gt, ft, bt, color)
    this.quad(a, at, bt, b, color, shade)
    this.quad(b, bt, ft, f, color, shade)
    this.quad(f, ft, gt, g, color, shade)
    this.quad(g, gt, at, a, color, shade)
    if (closed) this.quad(a, b, f, g, color, shade * 0.7, shade * 0.7)
  }
  // Vertical cylinder with optional taper. Useful for architectural rings.
  cylinder(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    color: number,
    segments = 10,
    r2 = r,
    caps = true,
  ) {
    let a: Point = [x + r, y, z],
      b: Point = [x + r2, y + h, z]
    for (let k = 1; k <= segments; k++) {
      const u = Math.cos((k * TAU) / segments),
        v = Math.sin((k * TAU) / segments)
      const c: Point = [x + r2 * u, y + h, z + r2 * v],
        d: Point = [x + r * u, y, z + r * v]
      this.quad(a, b, c, d, color, 0.84)
      if (caps) {
        this.tri([x, y + h, z], c, b, color)
        this.tri([x, y, z], a, d, color)
      }
      a = d
      b = c
    }
  }
  line(a: Point, b: Point, w: number, h: number, color: number, side = 0) {
    const x = b[0] - a[0],
      z = b[2] - a[2]
    const l = Math.hypot(x, z)
    if (l < 0.001) return
    const u = -z / l,
      v = x / l
    const at = (p: Point, dy: number, k: number): Point => [
      p[0] + u * (side + (k * w) / 2),
      p[1] + dy,
      p[2] + v * (side + (k * w) / 2),
    ]
    const bl = at(a, 0, -1),
      br = at(a, 0, 1),
      fl = at(b, 0, -1),
      fr = at(b, 0, 1)
    const tl = at(a, h, -1),
      tr = at(a, h, 1),
      ql = at(b, h, -1),
      qr = at(b, h, 1)
    this.quad(tl, tr, qr, ql, color)
    if (h === 0) return
    this.quad(bl, tl, ql, fl, color, 0.66)
    this.quad(fr, qr, tr, br, color, 0.66)
    this.quad(br, tr, tl, bl, color, 0.66)
    this.quad(fl, ql, qr, fr, color, 0.66)
    this.quad(bl, fl, fr, br, color, 0.54, 0.54)
  }
  /** A rectangular member between two arbitrary points, including vertical trusses. */
  beam(a: Point, b: Point, w: number, color: number, h = w, caps = false) {
    const ax = b[0] - a[0],
      ay = b[1] - a[1],
      az = b[2] - a[2]
    const len = Math.hypot(ax, ay, az)
    if (len < 0.00001) return
    const horiz = Math.hypot(ax, az)
    const tx = horiz > 1e-7 ? -az / horiz : 0,
      tz = horiz > 1e-7 ? ax / horiz : 1
    const bx = (-ay * tz) / len,
      by = (ax * tz - az * tx) / len,
      bz = (ay * tx) / len
    const corner = (p: Point, i: number, j: number): Point => [
      p[0] + (tx * i * w + bx * j * h) / 2,
      p[1] + (by * j * h) / 2,
      p[2] + (tz * i * w + bz * j * h) / 2,
    ]
    const u = corner(a, -1, -1),
      v = corner(a, 1, -1),
      s = corner(a, -1, 1),
      t = corner(a, 1, 1)
    const U = corner(b, -1, -1),
      V = corner(b, 1, -1),
      S = corner(b, -1, 1),
      E = corner(b, 1, 1)
    this.quad(s, t, E, S, color)
    this.quad(u, s, S, U, color, 0.77)
    this.quad(V, E, t, v, color, 0.77)
    this.quad(v, u, U, V, color, 0.67, 0.67)
    if (caps) {
      this.quad(u, v, t, s, color)
      this.quad(V, U, S, E, color)
    }
  }
  geometry(uv = true) {
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    // Keep positions at centimetre precision. Large static meshes use normalized
    // colours and normals. Preserve floating-point HDR colours on lit assets.
    const compact = this.pos.length > 9000
    if (compact && this.col.every((c) => c >= 0 && c <= 1)) {
      const packed = handheld ? new Uint8Array(this.col.length) : new Uint16Array(this.col.length)
      const max = handheld ? 255 : 65535
      for (let i = 0; i < packed.length; i++) packed[i] = Math.round(this.col[i] * max)
      g.setAttribute('color', new T.BufferAttribute(packed, 3, true))
    } else g.setAttribute('color', new T.Float32BufferAttribute(this.col, 3))
    // Repeating world coordinates must retain their range. Unit-square
    // atlas coordinates fit normalized 16-bit values even on large sheets.
    if (uv && handheld && compact && this.uv.every((v) => v >= 0 && v <= 1)) {
      const packed = new Uint16Array(this.uv.length)
      for (let i = 0; i < packed.length; i++) packed[i] = Math.round(this.uv[i] * 65535)
      g.setAttribute('uv', new T.BufferAttribute(packed, 2, true))
    } else if (uv) g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    g.setIndex(this.idx)
    g.computeVertexNormals()
    if (compact) {
      const n = g.getAttribute('normal').array
      const packed = new Int8Array(n.length)
      for (let i = 0; i < n.length; i++) packed[i] = Math.round(n[i] * 127)
      g.setAttribute('normal', new T.BufferAttribute(packed, 3, true))
    }
    g.computeBoundingSphere()
    this.pos = []
    this.col = []
    this.uv = []
    this.idx = []
    return g
  }
  add(parent: T.Object3D, mat: T.Material = surface(), name = 'batch', cast = true, receive = true) {
    const uv =
      !(mat instanceof T.MeshLambertMaterial) ||
      !!mat.map ||
      !!mat.alphaMap ||
      mat.onBeforeCompile !== T.Material.prototype.onBeforeCompile
    const mesh = new T.Mesh(this.geometry(uv), mat)
    mesh.name = name
    mesh.castShadow = cast
    mesh.receiveShadow = receive
    parent.add(mesh)
    return mesh
  }
}
