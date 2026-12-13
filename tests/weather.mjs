import { launch, open, shot } from './browser.mjs'
import assert from 'node:assert/strict'
const b = await launch()
const names = ['spring', 'summer', 'autumn', 'winter']
const env = process.env
try {
  const m = !!env.MOBILE
  const { page: p, errors } = await open(b, +env.W || (m ? 390 : 1440), +env.H || (m ? 844 : 900), m, {
    reducedMotion: 'reduce',
  })
  if (env.CLEAN !== '0') await p.addStyleTag({ content: '.hud,header{display:none!important}' })
  const list = process.argv.slice(2)
  const count = await p.evaluate(() => ys.world.furniture.lamps.length)
  console.log(count, 'lamps')
  const cases = list.length ? list : names.flatMap((n) => [8, 15, 21].map((h) => n + '-' + h + '-all'))
  for (const s of cases) {
    const [n, h, place = 'all'] = s.split('-')
    const a = await p.evaluate(
      async ([season, minute, mode]) => {
        const { day, c, explorer: e } = ys
        if (e.inside) e.exit()
        day.season = season
        day.minute = minute
        if (mode === 'lobby' || mode === 'bridge')
          await e.enter('walk', mode === 'bridge' ? 'footbridge' : mode)
        else if (['tour', 'drone', 'walk', 'rail', 'deck', 'drive'].includes(mode)) await e.enter(mode)
        else c.go(mode, true)
        e.tick(0)
        day.update(0)
        return [day.sun.altitude, day.sun.bearing, day.lights].map((x) => Number(x.toFixed(2)))
      },
      [names.indexOf(n), Math.round(+h * 60), place],
    )
    console.log(s, a)
    await p.waitForTimeout(210)
    await shot(p, s, env.PREFIX || (m ? 'm-' : ''))
  }
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
