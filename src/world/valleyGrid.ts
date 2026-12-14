import type { Height } from '../model'
import { clamp, lerp } from './batch'

export function rings(low: boolean) {
  const count = low ? 98 : 148
  const distances = [1000, 1005, 1011, 1020, 1032, 1048, 1068, 1092, 1120, 1150]
  for (let d = 1180; d < 11960; d += low ? 155 : 93) distances.push(d)
  return { count, distances }
}

/** Exact triangle elevation, including the expanding width of each ring.
 * Place paving on the drawn triangles instead of the unsimplified DEM.
 * The diagonal of each Batch.quad runs from its first to its third corner. */
export function projectedHeight(height: Height, low: boolean): Height {
  const { count, distances } = rings(low)
  const cache = new Map<number, number>()
  return (x, z) => {
    const r = Math.max(Math.abs(x), Math.abs(z))
    if (r < 1000 || r >= distances[distances.length - 1]) return height(x, z)
    const side = Math.abs(z) >= Math.abs(x) ? (z < 0 ? 0 : 2) : x > 0 ? 1 : 3
    const along = side === 0 ? x : side === 1 ? z : side === 2 ? -x : -z
    let k = 0
    while (distances[k + 1] < r) k++
    const step = 2 / count
    const j = clamp(Math.floor((along / r + 1) / step), 0, count - 1)
    const value = (row: number, n: number) => {
      const id = (side * distances.length + row) * (count + 1) + n
      const known = cache.get(id)
      if (known !== undefined) return known
      const d = distances[row],
        q = (n * step - 1) * d
      const y =
        side === 0
          ? height(q, -d)
          : side === 1
            ? height(d, q)
            : side === 2
              ? height(-q, d)
              : height(-d, -q)
      cache.set(id, y)
      return y
    }
    const lo = distances[k],
      hi = distances[k + 1]
    const f = (r - lo) / (hi - lo)
    const centre = along - (step * j - 1) * r
    const delta = centre - step * f * hi
    const a = value(k, j),
      c = value(k + 1, j + 1)
    const diagonal = lerp(a, c, f)
    return delta > 0
      ? diagonal + (delta / (step * lo)) * (value(k, j + 1) - a)
      : diagonal + (delta / (step * hi)) * (c - value(k + 1, j))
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
