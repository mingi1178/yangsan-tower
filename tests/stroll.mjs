import { launch, open } from './browser.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'

const b = await launch()
try {
  const { page: p, errors } = await open(b, 1200, 780, false, { reducedMotion: 'reduce' })
  const report = await p.evaluate(async () => {
    const { explorer: e, world: w, c } = ys
    const ways = new Set(),
      ob = w.obstacles,
      eye = c.perspective.position,
      prior = eye.clone(),
      chest = eye.clone()
    let samples = 0,
      aborts = 0,
      occluded = 0,
      contacts = 0,
      turns = 0,
      cycling = 0,
      clipped = 0
    const issues = {}
    const log = (way, issue, d) => {
      const k = way.id + ' ' + issue
      if (!(k in issues)) issues[k] = Math.round(d * 10) / 10
    }
    for (const person of w.crowd.byId.values()) {
      const way = person.way
      if (ways.has(way)) continue
      ways.add(way)
      await e.enter('walk', person.id)
      const dt = 1 / 30
      for (let tick = 0; tick * dt * way.speed <= way.length + 0.16; tick++) {
        const d = tick * dt * way.speed
        w.sim.elapsed = (d + way.length - person.start) / way.speed
        prior.copy(eye)
        const q = way.sample(d)
        chest.set(q.x, q.y + 1.08 * person.scale, q.z)
        e.tick(dt)
        if (way.cycling) {
          cycling++
          for (const [h, r, fore, aft] of [
            [0.34, 0.21, 0.66, 0.66],
            [1.02, 0.31, 0.44, 0.21],
            [1.56, 0.2, 0.21, 0.03],
          ]) {
            const a = chest.clone().set(q.x - q.dx * aft, q.y + h, q.z - q.dz * aft)
            const b = chest.clone().set(q.x + q.dx * fore, q.y + h, q.z + q.dz * fore)
            if (ob.sweep(a, b, r) < 1) {
              log(way, 'rider ' + ob.last, d)
              clipped++
              break
            }
          }
        }
        if (!e.pedestrian) {
          log(way, 'exit', d)
          aborts++
          break
        }
        if (ob.sweep(chest, eye, 0.16) < 1) {
          occluded++
          log(way, 'anchor ' + ob.last, d)
        }
        if (tick && ob.sweep(prior, eye, 0.15) < 1) {
          contacts++
          log(way, 'travel ' + ob.last, d)
        }
        if ((d > way.run && d < way.length / 2) || d > way.run + way.length / 2) turns++
        samples++
      }
      e.exit()
    }
    return { ways: ways.size, samples, turns, cycling, clipped, aborts, occluded, contacts, issues }
  })
  console.log(report)
  if (process.env.REPORT) await fs.writeFile(process.env.REPORT, JSON.stringify(report, null, 2) + '\n')
  assert.equal(report.aborts + report.contacts + report.occluded + report.clipped, 0)
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
