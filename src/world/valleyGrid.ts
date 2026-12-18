import type { Height, XZ } from '../model'
import portals from '../../data/overrides/underpass-portals.json'
import { clamp, lerp } from './batch'

export function rings(low: boolean) {
  const count = low ? 98 : 148
  const distances = [1000, 1005, 1011, 1020, 1032, 1048, 1068, 1092, 1120, 1150]
  for (let d = 1180; d < 11960; d += low ? 155 : 93) distances.push(d)
  return { count, distances }
}

/** Plan position at a distance from the centre and an offset along one side. */
export const orient = (side: number, r: number, q: number): XZ =>
  side === 0 ? [q, -r] : side === 1 ? [r, q] : side === 2 ? [-q, r] : [-r, -q]

/** The inner ground has a node every 2.5 m along its border. The columns outside
 * are wider, so the first ring gets a radial line at each of these nodes as well.
 * Each line carries the height on the border and on the far side of the ring. */
export function seam(height: Height, low: boolean) {
  const { count, distances } = rings(low)
  const [edge, ring] = distances
  const lines = [
    ...Array.from({ length: 801 }, (_, i) => i / 400 - 1),
    ...Array.from({ length: count + 1 }, (_, i) => (2 * i) / count - 1),
  ]
    .sort((a, b) => a - b)
    .filter((u, i, all) => !i || u - all[i - 1] > 1e-6)
  return [0, 1, 2, 3].map((side) => {
    const far = Array.from({ length: count + 1 }, (_, i) =>
      height(...orient(side, ring, ((2 * i) / count - 1) * ring)),
    )
    return lines.map((u) => {
      const t = (u + 1) * count * 0.5,
        i = Math.min(count - 1, Math.floor(t + 1e-6))
      return { u, near: height(...orient(side, edge, u * edge)), far: lerp(far[i], far[i + 1], t - i) }
    })
  })
}

/** Exact triangle elevation, including the expanding width of each ring.
 * Place paving on the drawn triangles instead of the unsimplified DEM.
 * The diagonal of each Batch.quad runs from its first to its third corner. */
export function projectedHeight(height: Height, low: boolean): Height {
  const { count, distances } = rings(low)
  const first = seam(height, low)
  const cache = new Map<number, number>()
  return (x, z) => {
    const r = Math.max(Math.abs(x), Math.abs(z))
    if (r < 1000 || r >= distances[distances.length - 1]) return height(x, z)
    const side = Math.abs(z) >= Math.abs(x) ? (z < 0 ? 0 : 2) : x > 0 ? 1 : 3
    const along = side === 0 ? x : side === 1 ? z : side === 2 ? -x : -z
    let k = 0
    while (distances[k + 1] < r) k++
    const lo = distances[k],
      hi = distances[k + 1]
    const f = (r - lo) / (hi - lo)
    // Corners in the order of the quad: near left and right, far right and left.
    const cell = (u: number, v: number, a: number, b: number, c: number, d: number) => {
      const delta = along - u * r - (v - u) * f * hi
      const diagonal = lerp(a, c, f)
      return delta > 0
        ? diagonal + (delta / ((v - u) * lo)) * (b - a)
        : diagonal + (delta / ((v - u) * hi)) * (c - d)
    }
    if (!k) {
      const lines = first[side]
      let i = 0,
        j = lines.length - 1
      while (j - i > 1) {
        const m = (i + j) >> 1
        if (lines[m].u <= along / r) i = m
        else j = m
      }
      const p = lines[i],
        q = lines[j]
      return cell(p.u, q.u, p.near, q.near, q.far, p.far)
    }
    const step = 2 / count
    const j = clamp(Math.floor((along / r + 1) / step), 0, count - 1)
    const value = (row: number, n: number) => {
      const id = (side * distances.length + row) * (count + 1) + n
      const known = cache.get(id)
      if (known !== undefined) return known
      const y = height(...orient(side, distances[row], (n * step - 1) * distances[row]))
      cache.set(id, y)
      return y
    }
    return cell(
      step * j - 1,
      step * (j + 1) - 1,
      value(k, j),
      value(k, j + 1),
      value(k + 1, j + 1),
      value(k + 1, j),
    )
  }
}

export function slopes(data: Int16Array, inner: Height) {
  const sample = (x: number, z: number) => {
    const ix = clamp(200 + x / 60, 0, 400),
      iz = clamp(200 + z / 60, 0, 400)
    const x0 = Math.min(399, Math.floor(ix)),
      z0 = Math.min(399, Math.floor(iz)),
      i = z0 * 401 + x0
    return (
      lerp(lerp(data[i], data[i + 1], ix - x0), lerp(data[i + 401], data[i + 402], ix - x0), iz - z0) *
      0.1
    )
  }
  return (x: number, z: number) => {
    const d = Math.max(Math.abs(x), Math.abs(z))
    if (d <= 1000) return inner(x, z)
    const h = sample(x, z),
      f = clamp((d - 1000) / 112, 0, 1)
    const city = lerp(Math.min(4, h), h, clamp((h - 17) / 46, 0, 1))
    return f >= 1 ? city : lerp(inner((x * 1000) / d, (z * 1000) / d), city, f)
  }
}

/** Where the model edge would open a trench into the outer ground. The 다방지하차도 east trench ends at the east edge
 * (data `border` of `dabang-east`), and the outer ground carries the at-grade roads beside it, so over its width the
 * outer ground is sealed: it starts at the level of the roads' kerbs, not in the notch of the trench. */
export const seals = Object.values(portals.portals).flatMap((p) =>
  'border' in p ? [p.border as { x: number; seal: [number, number]; levels: [number, number] }] : [],
)

/** The kerb level of the sealed edge at a place on it, or undefined if no seal lies there. */
export function sealLevel(x: number, z: number) {
  for (const { x: edge, seal, levels } of seals)
    if (Math.abs(x - edge) < 1e-6 && z >= seal[0] && z <= seal[1])
      return lerp(levels[0], levels[1], (z - seal[0]) / (seal[1] - seal[0]))
}

/** The inner ground with the seals closed: on a sealed edge never below the kerb level. */
export const sealed =
  (inner: Height): Height =>
  (x, z) => {
    const level = sealLevel(x, z)
    const h = inner(x, z)
    return level === undefined ? h : Math.max(h, level)
  }
