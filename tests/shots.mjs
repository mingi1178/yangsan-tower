import { launch, open, shot } from './browser.mjs'
import assert from 'node:assert/strict'
const b = await launch()
try {
  const mobile = !!process.env.MOBILE
  const { page, errors } = await open(
    b,
    +process.env.W || (mobile ? 390 : 1440),
    +process.env.H || (mobile ? 844 : 900),
    mobile,
  )
  console.log(
    await page.evaluate(() => {
      const { renderer } = window.ys,
        g = renderer.getContext()
      return [
        g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL),
        renderer.info.render,
        renderer.info.memory,
        performance.getEntriesByName('interactive')[0].startTime,
      ]
    }),
  )
  const list = process.argv.slice(2)
  for (const id of list.length ? list : ['all', 'plan', 'tower', 'river', 'station', 'ic']) {
    await page.evaluate(
      ([id, hour]) => {
        if (hour !== null) window.ys.day.minute = hour * 60
        window.ys.c.go(id, true)
      },
      [id, process.env.HOUR ? Number(process.env.HOUR) : null],
    )
    if (process.env.CLEAN)
      await page.addStyleTag({ content: '.hud,header,.source{display:none!important}' })
    await page.waitForTimeout(230)
    await shot(page, id, process.env.PREFIX || (mobile ? 'm-' : ''))
  }
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
