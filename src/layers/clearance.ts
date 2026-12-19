import * as T from 'three'
import type { Point } from '../model'
import type { Stroke } from './lines'
import type { Band } from './medians'

/**
 * A way's own furniture at grade (a median, a traffic island, a kerb, a hump, steps) stands a few
 * decimetres above the way's own level, where its line lies. The depth pass would hide the line under it,
 * so the line is lifted over every static surface that lies up to `WINDOW` above it, the same way the lines
 * of decks sit on their decks. What really stands over a way (a deck, a roof, a booth, a wall) is higher
 * than that and keeps hiding the line.
 */
export const WINDOW = 0.7
/** A lifted line sits this far above the surface it was lifted over. */
export const MARGIN = 0.06
/** Metres between two samples of a line. */
const STEP = 1
/** Share of a triangle's area that must show from above: below this it is a wall. */
const FLAT = 0.5
/** Slack of the inside test, in barycentric units. */
const EPS = 1e-5
/** Metres of a grid cell. */
const CELL = 4
/**
 * A lift never ends inside a solid: when another face lies above the lifted level by up to this much
 * (the solid goes on upward), the lift is dropped and the line stays hidden there, like under a roof.
 */
const OVER = 0.3
/** Metres of a grid cell of the median footprints. */
const BAND_CELL = 8
/** A line takes part in a median's lift when it lies this far under or over the road surface there. */
const BAND_BELOW = 0.5
const BAND_ABOVE = 0.6

/** Samples of every line of a layer, in a grid, and the lift each one needs. */
export class Field {
  /** The unique runs this field lifts. */
  private runs: Point[][] = []
  /** Samples: position, own level, lift over it (>= 0). A run owns `first[r]..first[r + 1]`. */
  private x = new Float32Array(0)
  private z = new Float32Array(0)
  private y = new Float32Array(0)
  /** Lift over the faces found (the lowest rise of a face above the lift is in `over`) and over a median. */
  private lift = new Float32Array(0)
  private over = new Float32Array(0)
  private band = new Float32Array(0)
  private vertex = new Uint8Array(0)
  /** 1 for the last sample of a run: no piece starts there. */
  private last = new Uint8Array(0)
  private first: number[] = []
  /** Grid of the samples: cell start in `order`, lowest and highest own level. */
  private minX = 0
  private minZ = 0
  private cell = CELL
  private nx = 1
  private start = new Int32Array(0)
  private order = new Int32Array(0)
  private low = new Float32Array(0)
  private high = new Float32Array(0)
  private lo = 0
  private hi = 0
  /** Meshes already scanned and the geometry and instance count they were scanned with. */
  private done = new WeakMap<T.Mesh, string>()
  private job?: Job
  private reported = new WeakSet<T.Mesh>()
  /** True when a surface was found after the last `lifted()`. */
  dirty = false
  /** Samples, for the cost report. */
  get size() {
    return this.x.length
  }
  /** Bytes held by the sample and grid arrays. */
  get bytes() {
    return [
      this.x,
      this.z,
      this.y,
      this.lift,
      this.over,
      this.band,
      this.vertex,
      this.start,
      this.order,
      this.low,
      this.high,
    ].reduce((n, a) => n + a.byteLength, 0)
  }
  constructor(strokes: Stroke[], bands: readonly Band[] = []) {
    const seen = new Set<Point[]>()
    for (const s of strokes)
      for (const r of s.runs)
        if (!seen.has(r)) {
          seen.add(r)
          this.runs.push(r)
        }
    this.sample()
    this.grid()
    this.medians(bands)
  }
  /** Lift every sample that lies inside the footprint of a guard-rail median over that median's top. */
  private medians(bands: readonly Band[]) {
    const n = this.x.length
    if (!n || !bands.length) return
    const cells = new Map<number, number[]>()
    const key = (i: number, j: number) => i * 100003 + j
    bands.forEach((b, k) => {
      const xs = [b.c[0], b.c[2], b.c[4], b.c[6]],
        zs = [b.c[1], b.c[3], b.c[5], b.c[7]]
      const i0 = Math.floor(Math.min(...xs) / BAND_CELL),
        i1 = Math.floor(Math.max(...xs) / BAND_CELL)
      const j0 = Math.floor(Math.min(...zs) / BAND_CELL),
        j1 = Math.floor(Math.max(...zs) / BAND_CELL)
      for (let i = i0; i <= i1; i++)
        for (let j = j0; j <= j1; j++) {
          const l = cells.get(key(i, j))
          if (l) l.push(k)
          else cells.set(key(i, j), [k])
        }
    })
    for (let s = 0; s < n; s++) {
      const px = this.x[s],
        pz = this.z[s]
      const list = cells.get(key(Math.floor(px / BAND_CELL), Math.floor(pz / BAND_CELL)))
      if (!list) continue
      for (const k of list) {
        const b = bands[k]
        if (!inside(b.c, px, pz)) continue
        const surface = (b.y[0] + b.y[1] + b.y[2] + b.y[3]) / 4
        const dy = this.y[s] - surface
        if (dy < -BAND_BELOW || dy > BAND_ABOVE) continue
        this.band[s] = Math.max(
          this.band[s],
          b.share * Math.max(0, surface + b.top + MARGIN - this.y[s]),
        )
      }
    }
  }
  /** The lift of a sample: over the median, or over the faces unless a solid goes on upward from them. */
  private level(i: number) {
    const faces = this.over[i] <= this.lift[i] + OVER ? 0 : this.lift[i]
    return Math.max(this.band[i], faces)
  }
  private sample() {
    const xs: number[] = [],
      zs: number[] = [],
      ys: number[] = [],
      vs: number[] = []
    for (const run of this.runs) {
      this.first.push(xs.length)
      for (let i = 0; i < run.length; i++) {
        const [x, y, z] = run[i]
        if (i) {
          const [px, py, pz] = run[i - 1]
          const n = Math.ceil(Math.hypot(x - px, z - pz) / STEP)
          for (let k = 1; k < n; k++) {
            const t = k / n
            xs.push(px + (x - px) * t)
            ys.push(py + (y - py) * t)
            zs.push(pz + (z - pz) * t)
            vs.push(0)
          }
        }
        xs.push(x)
        ys.push(y)
        zs.push(z)
        vs.push(1)
      }
    }
    this.first.push(xs.length)
    this.x = Float32Array.from(xs)
    this.y = Float32Array.from(ys)
    this.z = Float32Array.from(zs)
    this.vertex = Uint8Array.from(vs)
    this.last = new Uint8Array(xs.length)
    for (let r = 1; r < this.first.length; r++) this.last[this.first[r] - 1] = 1
    this.lift = new Float32Array(xs.length)
    this.over = new Float32Array(xs.length).fill(Infinity)
    this.band = new Float32Array(xs.length)
  }
  private grid() {
    const n = this.x.length
    let x0 = Infinity,
      x1 = -Infinity,
      z0 = Infinity,
      z1 = -Infinity
    for (let i = 0; i < n; i++) {
      x0 = Math.min(x0, this.x[i])
      x1 = Math.max(x1, this.x[i])
      z0 = Math.min(z0, this.z[i])
      z1 = Math.max(z1, this.z[i])
    }
    if (!n) return
    let cell = CELL
    while (((x1 - x0) / cell + 1) * ((z1 - z0) / cell + 1) > 2e6) cell *= 2
    this.cell = cell
    this.minX = x0
    this.minZ = z0
    this.nx = Math.floor((x1 - x0) / cell) + 1
    const nz = Math.floor((z1 - z0) / cell) + 1
    const cells = this.nx * nz
    const at = (i: number) =>
      Math.floor((this.x[i] - x0) / cell) + this.nx * Math.floor((this.z[i] - z0) / cell)
    const count = new Int32Array(cells + 1)
    for (let i = 0; i < n; i++) count[at(i) + 1]++
    for (let c = 0; c < cells; c++) count[c + 1] += count[c]
    this.start = count
    this.order = new Int32Array(n)
    const fill = count.slice(0, cells)
    this.low = new Float32Array(cells).fill(Infinity)
    this.high = new Float32Array(cells).fill(-Infinity)
    this.lo = Infinity
    this.hi = -Infinity
    for (let i = 0; i < n; i++) {
      const c = at(i)
      this.order[fill[c]++] = i
      this.low[c] = Math.min(this.low[c], this.y[i])
      this.high[c] = Math.max(this.high[c], this.y[i])
      this.lo = Math.min(this.lo, this.y[i])
      this.hi = Math.max(this.hi, this.y[i])
    }
  }
  private signature(m: T.Mesh) {
    return (
      (m.geometry?.uuid ?? '?') +
      ':' +
      ((m as T.InstancedMesh).isInstancedMesh ? (m as T.InstancedMesh).count : 1)
    )
  }
  /** True when every mesh of the list has been scanned with its present geometry. */
  complete(meshes: readonly T.Mesh[]) {
    return !this.job && meshes.every((m) => this.done.get(m) === this.signature(m))
  }
  /**
   * Scan for about `ms` milliseconds: the triangles of the meshes not scanned yet are laid over the
   * samples. Returns true when nothing is left to scan.
   */
  step(meshes: readonly T.Mesh[], ms: number) {
    const end = performance.now() + ms
    for (;;) {
      if (!this.job) {
        const m = meshes.find((m) => this.done.get(m) !== this.signature(m))
        if (!m) return true
        try {
          m.updateWorldMatrix(true, false)
          this.job = new Job(m, this.signature(m))
        } catch (e) {
          this.skip(m, e)
          continue
        }
      }
      let finished = false
      try {
        finished = this.job.run(this, end)
      } catch (e) {
        this.skip(this.job.mesh, e)
        this.job = undefined
        continue
      }
      if (finished) {
        this.done.set(this.job.mesh, this.job.signature)
        this.job = undefined
      }
      if (performance.now() >= end)
        return !this.job && meshes.every((m) => this.done.get(m) === this.signature(m))
    }
  }
  /** The lift is cosmetic: a mesh that cannot be scanned is reported once and counted as scanned. */
  private skip(m: T.Mesh, e: unknown) {
    if (!this.reported.has(m)) {
      this.reported.add(m)
      console.error('map layers: clearance scan skipped the mesh "' + (m.name || '?') + '"', e)
    }
    this.done.set(m, this.signature(m))
  }
  /**
   * A triangle in world space: raise the line pieces under it that it would hide. A piece is the stretch
   * between two neighbouring samples, so a post narrower than the step is found as well.
   */
  triangle(
    ax: number,
    ay: number,
    az: number,
    bx: number,
    by: number,
    bz: number,
    cx: number,
    cy: number,
    cz: number,
  ) {
    const ymin = Math.min(ay, by, cy),
      ymax = Math.max(ay, by, cy)
    if (ymax < this.lo - MARGIN || ymin > this.hi + WINDOW + OVER) return
    const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz)
    if (Math.abs(d) < 1e-7) return
    // Only a surface a way can lie under or on: a wall or a steep face is not lifted over.
    const ux = bx - ax,
      uy = by - ay,
      uz = bz - az,
      vx = cx - ax,
      vy = cy - ay,
      vz = cz - az
    const nx3 = uy * vz - uz * vy,
      nz3 = ux * vy - uy * vx
    if (Math.abs(d) < FLAT * Math.hypot(nx3, d, nz3)) return
    const {
      cell,
      minX,
      minZ,
      nx,
      start,
      order,
      x,
      z,
      y,
      lift,
      over,
      low: lows,
      high: highs,
      last,
    } = this
    const nz = (start.length - 1) / nx
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - STEP - minX) / cell))
    const i1 = Math.min(nx - 1, Math.floor((Math.max(ax, bx, cx) + STEP - minX) / cell))
    const j0 = Math.max(0, Math.floor((Math.min(az, bz, cz) - STEP - minZ) / cell))
    const j1 = Math.min(nz - 1, Math.floor((Math.max(az, bz, cz) + STEP - minZ) / cell))
    // Barycentric weights are linear in the position: w(p) = w0 + gx * px + gz * pz.
    const g1x = (bz - cz) / d,
      g1z = (cx - bx) / d,
      g2x = (cz - az) / d,
      g2z = (ax - cx) / d
    const k1 = -(g1x * cx + g1z * cz),
      k2 = -(g2x * cx + g2z * cz)
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const c = i + nx * j
        const a = start[c],
          b = start[c + 1]
        if (a === b || ymax < lows[c] - MARGIN || ymin > highs[c] + WINDOW + OVER) continue
        for (let k = a; k < b; k++) {
          const s = order[k]
          if (last[s]) continue
          const t = s + 1
          // Weights at both ends of the piece.
          const p1 = k1 + g1x * x[s] + g1z * z[s],
            p2 = k2 + g2x * x[s] + g2z * z[s]
          const q1 = k1 + g1x * x[t] + g1z * z[t],
            q2 = k2 + g2x * x[t] + g2z * z[t]
          // Clip the piece to the triangle: every weight must stay >= 0 on [t0, t1].
          let t0 = 0,
            t1 = 1
          for (const [p, q] of [
            [p1, q1],
            [p2, q2],
            [1 - p1 - p2, 1 - q1 - q2],
          ]) {
            if (p < -EPS && q < -EPS) {
              t1 = -1
              break
            }
            if (p < -EPS) t0 = Math.max(t0, (-EPS - p) / (q - p))
            else if (q < -EPS) t1 = Math.min(t1, (-EPS - p) / (q - p))
          }
          if (t1 < t0) continue
          // The surface above the way's own level at both ends of the overlap.
          let rise = -Infinity
          for (const u of [t0, t1]) {
            const w1 = p1 + (q1 - p1) * u,
              w2 = p2 + (q2 - p2) * u
            const h = w1 * ay + w2 * by + (1 - w1 - w2) * cy
            rise = Math.max(rise, h - (y[s] + (y[t] - y[s]) * u))
          }
          const need = rise + MARGIN
          if (rise > -MARGIN && rise <= WINDOW && (need > lift[s] || need > lift[t])) {
            lift[s] = Math.max(lift[s], need)
            lift[t] = Math.max(lift[t], need)
            this.dirty = true
          } else if (
            rise > WINDOW &&
            rise <= WINDOW + OVER + MARGIN &&
            (rise < over[s] || rise < over[t])
          ) {
            // A solid that goes on upward above the lifted level: the lift there is dropped.
            over[s] = Math.min(over[s], rise)
            over[t] = Math.min(over[t], rise)
            this.dirty = true
          }
        }
      }
  }
  /** The strokes with every run lifted over what it was found to need; the input strokes stay as they are. */
  lifted(strokes: Stroke[]): Stroke[] {
    this.dirty = false
    const made = new Map<Point[], Point[]>()
    this.runs.forEach((run, r) => made.set(run, this.rebuild(run, r)))
    return strokes.map((s) => ({ ...s, runs: s.runs.map((r) => made.get(r)!) }))
  }
  /** One run: the original vertices plus the points where the lift starts or ends (a ramp of one step). */
  private rebuild(run: Point[], r: number): Point[] {
    const a = this.first[r],
      b = this.first[r + 1]
    const { y, x, z, vertex } = this
    let any = false
    for (let i = a; i < b; i++) if (this.level(i) > 0) any = true
    if (!any) return run
    // A sample next to a lifted one is lifted as much: the surface may begin between the two.
    const d = new Float32Array(b - a)
    for (let i = a; i < b; i++)
      d[i - a] = Math.max(
        this.level(i),
        i > a ? this.level(i - 1) : 0,
        i < b - 1 ? this.level(i + 1) : 0,
      )
    const out: Point[] = []
    for (let i = a; i < b; i++) {
      const k = i - a
      const keep = vertex[i] === 1 || k === 0 || i === b - 1 || d[k] !== d[k - 1] || d[k] !== d[k + 1]
      if (keep) out.push([x[i], y[i] + d[k], z[i]])
    }
    return out
  }
}

/** The triangles of one mesh, scanned in pieces. */
class Job {
  private pos: T.BufferAttribute | T.InterleavedBufferAttribute
  private index: T.BufferAttribute | null
  private n: number
  private copies: number
  private inst: T.InstancedMesh | null
  private copy = 0
  private t = 0
  private world = new T.Matrix4()
  private matrix = new T.Matrix4()
  constructor(
    readonly mesh: T.Mesh,
    readonly signature: string,
  ) {
    const g = mesh.geometry
    this.pos = g.attributes?.position
    this.index = g.index
    this.n = !this.pos ? 0 : this.index ? this.index.count : this.pos.count
    this.inst = (mesh as T.InstancedMesh).isInstancedMesh ? (mesh as T.InstancedMesh) : null
    this.copies = this.inst ? this.inst.count : 1
    // No positions, or no copies (an instanced mesh with count 0): nothing to scan.
    if (this.pos && this.n >= 3 && this.copies > 0) this.place()
  }
  private place() {
    this.world.copy(this.mesh.matrixWorld)
    if (this.inst) {
      this.inst.getMatrixAt(this.copy, this.matrix)
      this.world.multiply(this.matrix)
    }
  }
  /** Scan until `end` (ms); true when the mesh is finished. */
  run(f: Field, end: number): boolean {
    if (!this.pos || this.n < 3 || this.copies < 1) return true
    const e = this.world.elements
    const pos = this.pos,
      idx = this.index
    const v = new Float64Array(9)
    for (;;) {
      for (let c = 0; c < 2048 && this.t + 2 < this.n; c++, this.t += 3) {
        for (let k = 0; k < 3; k++) {
          const i = idx ? idx.getX(this.t + k) : this.t + k
          const px = pos.getX(i),
            py = pos.getY(i),
            pz = pos.getZ(i)
          v[k * 3] = e[0] * px + e[4] * py + e[8] * pz + e[12]
          v[k * 3 + 1] = e[1] * px + e[5] * py + e[9] * pz + e[13]
          v[k * 3 + 2] = e[2] * px + e[6] * py + e[10] * pz + e[14]
        }
        f.triangle(v[0], v[1], v[2], v[3], v[4], v[5], v[6], v[7], v[8])
      }
      if (this.t + 2 >= this.n) {
        if (++this.copy >= this.copies) return true
        this.t = 0
        this.place()
      }
      if (performance.now() >= end) return false
    }
  }
}

/** True when (x, z) lies inside the convex quad given by its four corners. */
function inside(c: readonly number[], x: number, z: number) {
  let sign = 0
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    const cross =
      (c[j * 2] - c[i * 2]) * (z - c[i * 2 + 1]) - (c[j * 2 + 1] - c[i * 2 + 1]) * (x - c[i * 2])
    if (Math.abs(cross) < 1e-9) continue
    const k = cross > 0 ? 1 : -1
    if (sign && k !== sign) return false
    sign = k
  }
  return true
}
