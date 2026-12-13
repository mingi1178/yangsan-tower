import { launch, open, shot } from './browser.mjs'
import assert from 'node:assert/strict'
const b = await launch()
try {
  const m = process.env.MOBILE === '1'
  const { page, errors } = await open(b, m ? 390 : 1344, m ? 844 : 825, m, { reducedMotion: 'reduce' })
  if (process.env.CLEAN !== '0')
    await page.addStyleTag({ content: '.hud,header{display:none!important}' })
  if (process.env.HOUR !== undefined)
    await page.evaluate((h) => {
      ys.day.minute = Math.round(h * 60)
      ys.day.update(0)
    }, Number(process.env.HOUR))
  const all = {
    lobbyWalk: 'lobby',
    walk: '',
    footbridge: 'footbridge',
    northWalk: -1.72,
    riverView: -3.15,
    passers: 'passers',
    metrocar: ['sapa', 702.3],
    drive: ['exit-w', 264],
    tollOut: ['toll-out', 109],
    tollIn: ['toll-in', 57],
    tollTruck: ['toll-out', 118, 0.25, 2],
    quarter: ['exit-w', 264, -0.88],
    bus: ['rivera', 1196, 0.85, 3],
    ramp: ['exit-w', 582],
    below: ['exit-w', 636],
    bridgecar: ['ne1', 691],
    gang: ['rivera', 1120],
    over: ['rivera', 1343],
    urban: ['sapa', 1138.3],
    yang: ['yangsan-s', 511],
    along: ['ne2', 323],
    sloop: ['join-w', 415],
  }
  for (const k of process.argv.length > 2 ? process.argv.slice(2) : Object.keys(all)) {
    const res = await page.evaluate(async (spec) => {
      const { explorer: e, world: w } = ys
      if (e.inside) e.exit()
      let v
      if (Array.isArray(spec)) {
        const [name, d, angle = 0, kind] = spec
        v = w.traffic.active.find(
          (c) =>
            c.itinerary.some((l) => l.id === name) &&
            (kind === undefined ? c.kind < 2 : c.kind === kind),
        )
        if (!v) return 'no car'
        v.index = v.itinerary.findIndex((l) => l.id === name)
        v.previous = v.d = v.starts[v.index] + d
        await e.enter('drive', v.id)
        e.rotation = angle
      } else {
        await e.enter('walk', spec === 'passers' ? 'footbridge' : spec)
        if (spec === 'passers') {
          e.walker.feet.fromArray(e.walker.on.path.at(66.74))
          e.walker.heading = 1.5
          e.tilt = -0.23
        }
        if (typeof spec === 'number') e.rotation = spec
      }
      e.tick(0.016)
      return [
        e.mode,
        v?.id,
        v?.lane.id,
        ys.c.perspective.position.toArray().map(Math.round),
        w.obstacles.last,
      ]
    }, all[k])
    console.log(k, res)
    await page.waitForTimeout(115)
    await shot(page, k, process.env.PREFIX || (m ? 'm-' : ''))
  }
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
