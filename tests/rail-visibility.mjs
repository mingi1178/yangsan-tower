import { launch, open } from './browser.mjs'
import assert from 'node:assert/strict'
const b = await launch(),
  { page } = await open(b, 1000, 625, false, { reducedMotion: 'reduce' })
try {
  const log = await page.evaluate(async () => {
    const { explorer: e, c, world: w } = ys
    w.sim.paused = true
    const issues = {},
      zlist = [],
      bad = []
    let samples = 0
    const others = w.scene.children.filter((obj) => ['bridges', 'Line 2', 'city'].includes(obj.name))
    // Line of sight from the default, settled chase position to the centre of the rear cab.
    for (const { run: t } of w.trains) {
      await e.enter('rail', t.id)
      if (e.tracking !== t.id) throw new Error('missed ' + t.id)
      for (let s = 258; s < t.path.length - 312; s += 2.5) {
        samples++
        t.current = t.previous = s + 52.5
        e.snap = true
        e.tick(0.0166)
        const cam = c.perspective,
          anchor = t.follow(1).position
        const point = cam.position.clone().set(...anchor)
        point.y += 2
        const distance = point.distanceTo(cam.position)
        const p = point.clone().project(cam)
        if (Math.abs(p.x) > 0.7 || Math.abs(p.y) > 0.75) bad.push(anchor[2])
        const hit = c.pick(((p.x + 1) * c.w) / 2, ((1 - p.y) * c.h) / 2, others)
        if (hit && hit.distance < distance - 0.25) {
          const name = hit.object.name
          issues[name] = (issues[name] || 0) + 1
          if (zlist.length < 12) zlist.push([name, anchor[2].toFixed(1), s])
        }
      }
      e.exit()
    }
    return { issues, zlist, outOfFrame: bad.slice(0, 10), samples }
  })
  console.log(log)
  assert.ok(log.samples > 1600)
  assert.deepEqual(log.issues, {})
  assert.deepEqual(log.outOfFrame, [])
} finally {
  await b.close()
}
