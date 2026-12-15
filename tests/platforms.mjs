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
    // Stops whose shelters are tilted against the straight access strip (see the check below).
    const TILTED = new Set(['1429', '5139'])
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
      // A surveyed street changes width along a stop. Its platform and
      // shelter keep their distance from the kerb, not from the axis.
      const kerb = (u) => {
        if (!r.widths) return r.width / 2
        const i = s.findIndex((n) => n >= u)
        if (i < 1) return r.widths[i < 0 ? r.widths.length - 1 : 0] / 2
        const f = (u - s[i - 1]) / (s[i] - s[i - 1])
        return (r.widths[i - 1] + (r.widths[i] - r.widths[i - 1]) * f) / 2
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
        const edge = (u) => kerb(sM + u * side) + stop.bay
        // The shelter is straight between its ends, 2.86 m either side.
        const ends = [-2.86, 2.86].map((u) => kerb(sM + u * side) - kerb(sM))
        const front = (u) => stop.offset + ends[0] + ((ends[1] - ends[0]) * (u + 2.86)) / 5.72
        // Footprint of a full-length bus and a clear strip to its right.
        for (const d of [0.326, 1.43, 2.53]) {
          for (const h of [0.4, 1.516, 2.98]) {
            check('bus', at(-4.856, h, edge(-4.856) - d), at(4.856, h, edge(4.856) - d), 0.128)
          }
        }
        for (const u of [3.54, -0.674]) {
          for (const h of [0.521, 1.708])
            check('doors', at(u, h, edge(u) - 0.08), at(u, h, edge(u) + 0.587), 0.241)
        }
        if (!stop.post) {
          const gap = TILTED.has(String(stop.id)) ? 0.05 : 0.011
          for (const u of [-1.99, 0, 1.99]) {
            for (const h of [0.537, 1.748])
              // The access strip stops 0.011 m short of the shelter front. 1429 and 5139 stand on surveyed kerbs that
              // draw in along the shelter (0.08 and 0.17 m over its 5.72 m), so their shelters are tilted against the
              // straight strip and the strip needs 0.05 m.
              check('access', at(u, h, edge(u) + 0.188), at(u, h, front(u) - gap), 0.188)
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
