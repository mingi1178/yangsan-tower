import { launch, open, shot } from './browser.mjs'
import assert from 'node:assert/strict'
const b = await launch()
try {
  const mobile = process.env.MOBILE === '1'
  const { page: p, errors } = await open(b, mobile ? 390 : 1392, mobile ? 844 : 870, mobile, {
    reducedMotion: 'reduce',
  })
  if (process.env.CLEAN !== '0') await p.addStyleTag({ content: '.hud,header{display:none!important}' })
  const samples =
    process.argv.length > 2
      ? process.argv.slice(2).map(Number)
      : [-1, 0, 5, 10, 16, 21, 25, 28, 32, 35, 39, 45, 50, 56, 64, 71]
  await p.evaluate(async () => {
    const e = ys.explorer
    if (!e.tour.validate()) throw new Error(ys.world.obstacles.last)
  })
  for (const t of samples) {
    const res = await p.evaluate(async (t) => {
      const e = ys.explorer
      if (t < 0) await e.enter('drone')
      else {
        if (e.mode !== 'tour') await e.enter('tour')
        e.tour.seconds = t
      }
      e.tick(0)
      return [e.mode, ys.c.active.position.toArray().map(Math.round), e.tour.name]
    }, t)
    console.log(t, res)
    await p.waitForTimeout(95)
    await shot(p, t < 0 ? 'drone' : 'tour-' + t, process.env.PREFIX ?? (mobile ? 'm-' : ''))
  }
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
