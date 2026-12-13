import { launch, open } from './browser.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
const b = await launch()
try {
  const { page, errors } = await open(b, 1000, 700, false, { reducedMotion: 'reduce' })
  const report = await page.evaluate(() => {
    const { explorer: e, world: w } = ys
    let samples = 0,
      blocked = {},
      gaps = []
    const ob = w.obstacles,
      walker = e.walker
    for (const { path, id, limit } of walker.ways.values()) {
      for (const side of [0, 0.61, -0.61]) {
        const current = walker.feet.clone(),
          next = current.clone()
        let used = false
        for (let i = 1; i < path.length - 1; i += 0.5) {
          const p = path.at(i),
            t = path.tangent(i)
          next.set(p[0] - t[2] * side, p[1], p[2] + t[0] * side)
          if (!used) {
            current.copy(next)
            used = true
          }
          samples++
          for (const offset of [0.31, 0.92, 1.503]) {
            const a = current.clone(),
              b = next.clone()
            a.y += offset
            b.y += offset
            if (ob.sweep(a, b, 0.299) < 1) {
              const k = id + ' ' + ob.last,
                issue = blocked[k]
              blocked[k] = [
                issue?.[0] ?? Math.round(i),
                Math.round(i),
                (issue?.[2] || 0) + 1,
                next.toArray().map((v) => Math.round(v * 10) / 10),
              ]
              break
            }
          }
          current.copy(next)
        }
      }
    }
    for (const way of walker.ways.values())
      for (const key of way.next) {
        const dest = walker.ways.get(key).path
        let nearest = Infinity
        for (const [x, y, z] of way.path.points) {
          const q = dest.at(dest.project(x, z))
          nearest = Math.min(nearest, Math.hypot(q[0] - x, q[1] - y, q[2] - z))
        }
        if (nearest > 0.2) gaps.push([way.id, key, nearest])
      }
    return { samples, blocked, gaps }
  })
  console.log(report)
  if (process.env.REPORT) await fs.writeFile(process.env.REPORT, JSON.stringify(report, null, 2) + '\n')
  assert.deepEqual(errors, [])
  assert.deepEqual(report.blocked, {})
  assert.deepEqual(report.gaps, [])
} finally {
  await b.close()
}
