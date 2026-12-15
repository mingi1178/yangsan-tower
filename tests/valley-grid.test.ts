import { test } from 'node:test'
import assert from 'node:assert/strict'
import { orient, projectedHeight, rings, seam } from '../src/world/valleyGrid'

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
        for (let d = 1; d < r.length - 1; d += 3)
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
  test(`the first outer ring meets every node of the inner ground (low=${low})`, () => {
    const { distances: r, count: n } = rings(low)
    const dem = (x: number, z: number) => Math.sin(0.912 * x) + Math.cos(0.621 * z)
    const at = projectedHeight(dem, low)
    for (const [side, lines] of seam(dem, low).entries()) {
      for (let i = -1000; i <= 1000; i += 2.5) {
        const [x, z] = orient(side, 1000, i)
        assert.ok(Math.abs(at(x, z) - dem(x, z)) < 1e-7, `gap at ${x},${z}`)
      }
      // The far side of the ring is the straight line between its wide columns.
      for (const { u, far } of lines) {
        const t = ((u + 1) * n) / 2,
          j = Math.min(n - 1, Math.floor(t + 1e-6))
        const [a, b] = [j, j + 1].map((k) => dem(...orient(side, r[1], ((2 * k) / n - 1) * r[1])))
        assert.ok(Math.abs(far - a - (b - a) * (t - j)) < 1e-9)
      }
      // Places inside the triangles between two radial lines.
      for (let i = 1; i < lines.length; i += 7) {
        const [p, q] = [lines[i - 1], lines[i]]
        const a = [...orient(side, 1000, p.u * 1000), p.near],
          c = [...orient(side, r[1], q.u * r[1]), q.far]
        for (const b of [
          [...orient(side, 1000, q.u * 1000), q.near],
          [...orient(side, r[1], p.u * r[1]), p.far],
        ]) {
          const [x, z, h] = a.map((v, k) => v * 0.24 + b[k] * 0.53 + c[k] * 0.23)
          assert.ok(Math.abs(at(x, z) - h) < 1e-7)
        }
      }
    }
  })
}
