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
      // A 61 cm offset can put a walker outside a narrow landing.
      const shoulder = Math.min(limit, 0.61)
      for (const side of [0, shoulder, -shoulder]) {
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
    // Distance between two linked paths, from the vertices of either to the other.
    const apart = (a, b) =>
      Math.min(
        ...a.points.map(([x, y, z]) => {
          const q = b.at(b.project(x, z))
          return Math.hypot(q[0] - x, q[1] - y, q[2] - z)
        }),
      )
    for (const { id, path, next } of walker.ways.values())
      for (const key of next) {
        const dest = walker.ways.get(key).path
        const nearest = Math.min(apart(path, dest), apart(dest, path))
        if (nearest > 0.2) gaps.push([id, key, nearest])
      }
    const walking = []
    for (const hz of [30, 60, 120]) {
      walker.place('')
      const start = walker.feet.clone()
      let largestOffset = 0,
        minimumStride = Infinity
      for (let frame = 0; frame < 40 * hz; frame++) {
        const prev = walker.feet.clone()
        walker.move(1, 0, 1 / hz, walker.heading)
        const { x, z } = walker.feet
        const path = walker.on.path
        const q = path.at(path.project(x, z))
        largestOffset = Math.max(largestOffset, Math.hypot(x - q[0], z - q[2]) - walker.on.limit)
        minimumStride = Math.min(minimumStride, prev.distanceTo(walker.feet))
      }
      walking.push({ hz, minimumStride, largestOffset, distance: start.distanceTo(walker.feet) })
    }
    return { samples, blocked, gaps, walking }
  })
  console.log(report)
  if (process.env.REPORT) await fs.writeFile(process.env.REPORT, JSON.stringify(report, null, 2) + '\n')
  assert.deepEqual(errors, [])
  assert.deepEqual(report.blocked, {})
  assert.deepEqual(report.gaps, [])
  for (const walk of report.walking) {
    assert.ok(walk.distance > 59 && walk.distance < 60.1)
    assert.ok(walk.largestOffset < 0.002)
    assert.ok(walk.minimumStride * walk.hz > 1.2)
  }
} finally {
  await b.close()
}
