import { launch, open, shot } from './browser.mjs'
import assert from 'node:assert/strict'
const b = await launch()
try {
  const mobile = process.env.MOBILE === '1'
  const { page, errors } = await open(b, mobile ? 390 : 1440, mobile ? 844 : 900, mobile, {
    reducedMotion: 'reduce',
  })
  const list = process.argv.slice(2)
  for (let id of list.length ? list : ['deck', 'rail', 'arrive', 'platform', 'bridge-rail', 'leave']) {
    await page.evaluate(async (id) => {
      const { explorer: e, world: w } = ys
      e.exit()
      const r = w.train?.run
      if (r)
        r.previous = r.current =
          r.stop +
          ({ rail: -195, arrive: -78, platform: 0, 'bridge-rail': -491, leave: 431 }[id] ?? -177)
      const mode = ['arrive', 'platform', 'bridge-rail', 'leave'].includes(id) ? 'rail' : id
      await e.enter(mode)
    }, id)
    if (process.env.CLEAN) await page.addStyleTag({ content: '.hud,header{display:none!important}' })
    await page.waitForTimeout(130)
    await shot(page, id, process.env.PREFIX || (mobile ? 'm-' : ''))
  }
  assert.equal(errors.length, 0)
} finally {
  await b.close()
}
