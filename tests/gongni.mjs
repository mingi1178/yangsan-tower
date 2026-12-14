import assert from 'node:assert/strict'
import { launch, open } from './browser.mjs'

const browser = await launch()
try {
  for (const mobile of [false, true]) {
    const { page, errors } = await open(browser, mobile ? 390 : 1360, mobile ? 845 : 851, mobile, {
      reducedMotion: 'reduce',
    })
    const checks = await page.evaluate(() => {
      const obs = ys.world.obstacles
      const a = Math.PI / 30
      function point(x, y, z) {
        return ys.explorer.walker.feet
          .clone()
          .set(547 + x * Math.cos(a) - z * Math.sin(a), y, 918 + x * Math.sin(a) + z * Math.cos(a))
      }
      function cross(z, y = 1.88, from = 14, to = 2) {
        const fraction = obs.sweep(point(from, y, z), point(to, y, z), 0.299)
        return { fraction, hit: obs.last }
      }
      return {
        aisle: cross(-10.21),
        exit: cross(-10.21, 1.74, 2, 14),
        lift: cross(-7.96),
        column: cross(-15.24),
        fascia: cross(-10.21, 6.22),
        office: cross(-24, 1.79, 19, 12),
      }
    })
    console.log({ mobile, ...checks })
    assert.equal(checks.aisle.fraction, 1)
    assert.equal(checks.exit.fraction, 1)
    assert.equal(checks.lift.hit, 'vehicle-lift')
    assert.equal(checks.column.hit, 'column')
    assert.equal(checks.office.hit, 'wall')
    assert.equal(checks.fascia.hit, 'wall')
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await browser.close()
}
