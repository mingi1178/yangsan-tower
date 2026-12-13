import { launch, open } from './browser.mjs'
import assert from 'node:assert/strict'

// Verify the rendered obstruction grid. It includes barriers, parked
// vehicles, station piers and school gates that the source map omits.
const browser = await launch()
try {
  const { page, errors } = await open(browser, 1100, 770, false, { reducedMotion: 'reduce' })
  const results = await page.evaluate(() => {
    const { world, data, c } = ys
    const ob = world.obstacles
    const hits = {}
    const report = { platforms: 0, posts: 0, samples: 0, hits }
    for (const r of data.city.roads) {
      if (!r.platforms) continue
      const pts = r.points.map((a) => c.active.position.clone().fromArray(a))
      const s = [0]
      for (let i = 1; i < pts.length; i++)
        s.push(s[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z))
      const axis = (u) => {
        const i = s.findIndex((n) => n >= u)
        return pts[i - 1].clone().lerp(pts[i], (u - s[i - 1]) / (s[i] - s[i - 1]))
      }
      for (const stop of r.platforms) {
        report.platforms++
        if (stop.post) report.posts++
        const { side, sM } = stop
        const at = (u, h, t) => {
          const q = sM + u * side
          const a = axis(q + 1.25).sub(axis(q - 1.25))
          const p = axis(q)
          const offset = (t * side) / Math.hypot(a.x, a.z)
          p.x -= a.z * offset
          p.z += a.x * offset
          p.y += h
          return p
        }
        const check = (key, a, b, r) => {
          report.samples++
          if (ob.sweep(a, b, r) < 1) {
            const tag = stop.id + ' ' + key + ' ' + ob.last
            hits[tag] = (hits[tag] || 0) + 1
          }
        }
        const edge = r.width / 2 + stop.bay
        // Footprint of a full-length bus and a clear strip to its right.
        for (const d of [0.326, 1.43, 2.53]) {
          for (const h of [0.4, 1.516, 2.98]) {
            check('bus', at(-4.856, h, edge - d), at(4.856, h, edge - d), 0.128)
          }
        }
        for (const u of [3.54, -0.674]) {
          for (const h of [0.521, 1.708])
            check('doors', at(u, h, edge - 0.08), at(u, h, edge + 0.587), 0.241)
        }
        if (!stop.post) {
          for (const u of [-1.99, 0, 1.99]) {
            for (const h of [0.537, 1.748])
              check('access', at(u, h, edge + 0.188), at(u, h, stop.offset - 0.011), 0.188)
          }
        }
      }
    }
    return report
  })
  console.log(results)
  assert.equal(results.platforms, 51)
  assert.equal(results.posts, 7)
  assert.deepEqual(results.hits, {})
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
