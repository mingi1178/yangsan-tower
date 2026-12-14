import { test } from 'node:test'
import assert from 'node:assert/strict'
import { projectedHeight, rings } from '../src/world/valleyGrid'

for (const low of [true, false]) {
  test(
    'roads lie on the rendered triangles of all four expanding terrain strips (' +
      (low ? 'small' : 'large') +
      ')',
    () => {
      const { distances: r, count: n } = rings(low)
      const dem = (x: number, z: number) => Math.sin(0.0812 * x) + Math.cos(0.0421 * z)
      const at = projectedHeight(dem, low)
      assert.equal(at(998, 132), dem(998, 132))
      assert.equal(at(17300, -1110), dem(17300, -1110))
      for (let side = 0; side < 4; side++) {
        const pt = (d: number, j: number) => {
          let x = r[d] * ((2 * j) / n - 1),
            z = -r[d]
          for (let a = 0; a < side; a++) [x, z] = [-z, x]
          return [x, dem(x, z), z]
        }
        for (let d = 0; d < r.length - 1; d += 3)
          for (let j = 0; j < n; j += 5) {
            const a = pt(d, j),
              c = pt(d + 1, j + 1)
            for (const b of [pt(d + 1, j), pt(d, j + 1)]) {
              const [x, h, z] = a.map((v, k) => v * 0.24 + b[k] * 0.53 + c[k] * 0.23)
              assert.ok(Math.abs(at(x, z) - h) < 1e-8)
            }
            if (j === 0) assert.ok(Math.abs(at(a[0], a[2]) - a[1]) < 1e-7)
          }
      }
    },
  )
}
