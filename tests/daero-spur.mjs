import assert from 'node:assert/strict'
import { launch, open } from './browser.mjs'

const browser = await launch()
try {
  for (const mobile of [false, true]) {
    const { page, errors } = await open(browser, mobile ? 390 : 1360, mobile ? 845 : 844, mobile, {
      reducedMotion: 'reduce',
    })
    const result = await page.evaluate(() => {
      const obs = ys.world.obstacles
      // Heights count from the ground at the origin of each site.
      function sweep(x, z, angle, u, lo, hi, y) {
        const p = (v) =>
          ys.explorer.walker.feet
            .clone()
            .set(
              x + u * Math.cos(angle) - v * Math.sin(angle),
              obs.height(x, z) + y,
              z + u * Math.sin(angle) + v * Math.cos(angle),
            )
        const d = obs.sweep(p(lo), p(hi), 0.29)
        return d === 1 ? 'pass' : obs.last
      }
      const shed = (u, v, y = 1.64) =>
        sweep(623.74, 508.13, (50.86 * Math.PI) / 180, u - 13, -9, v - 6.19, y)
      const lpg = (u, y = 1.72) => sweep(583.33, 487.52, (-85.01 * Math.PI) / 180, u, -6, 6, y)
      const range = (u, lo, hi, y) => sweep(838, 522, Math.PI / 45, u, lo, hi, y)
      const axis = (45.6 * Math.PI) / 180
      const centre = (u, v, y = 1.67) => sweep(-716, 605.25, axis, u - 10.215, 12, v - 8.22, y)
      const diamond = (u, v, y) => sweep(-710, 616, axis, u, -23.53, v, y)
      const freighter = (u, l, r, y) => sweep(-572, 833, (6.1 * Math.PI) / 180, u, l, r, y)
      return [
        freighter(-83, 24, 43, 2.3),
        freighter(-83, 24, 43, 6.5),
        freighter(-74, 25, 38, 1.63),
        freighter(-74, 25, 38, 6.8),
        freighter(22.05, -27, -38, 2.3),
        freighter(22.05, -27, -38, 5.46),
        freighter(38, -22, -26.42, 2.1),
        freighter(43, -22, -26.42, 2.1),
        centre(13.86, 5.16),
        centre(10.04, 7.01),
        centre(13.86, 1.05),
        centre(13.86, 8.13, 4.16),
        centre(13.86, 8.13, 3.27),
        diamond(-205.81, -18.31, 1.85),
        diamond(-192, -16.13, 1.85),
        diamond(-192, -16.13, 15.27),
        shed(10.2, 5),
        shed(20, 5),
        shed(15.45, 4),
        shed(10.2, 10),
        shed(20, 4, 6.32),
        shed(20, 4, 5.25),
        lpg(0),
        lpg(4, 1.43),
        lpg(4, 4.3),
        lpg(0, 6.82),
        lpg(0, 5.96),
        range(-9, -30, -12, 2.11),
        range(-9, -30, -12, 11.91),
        range(-5, -30, -18, 2.11),
        range(61, 23, 51, 20),
        range(61, 23, 51, 49.31),
        range(-14.8, -16, 20, 1.83),
      ]
    })
    console.log({ mobile, result })
    assert.deepEqual(errors, [])
    assert.deepEqual(result, [
      'pass',
      'canopy',
      'tank-container',
      'pass',
      'pass',
      'canopy',
      'pass',
      'sign',
      'pass',
      'wall',
      'wall',
      'wall',
      'pass',
      'pass',
      'ball-net',
      'pass',
      'pass',
      'pass',
      'column',
      'wall',
      'roof',
      'pass',
      'pass',
      'island',
      'column',
      'wall',
      'pass',
      'pass',
      'wall',
      'wall',
      'range-net',
      'pass',
      'pass',
    ])
    const detail = []
    for (const [x, y, z] of [
      [-634, 3.8, 868],
      [-419, 115, 756],
      [15, 181, 15],
    ]) {
      await page.evaluate(
        ([x, y, z]) => {
          const { c, day } = ys
          c.cancel()
          c.active = c.perspective
          c.active.position.set(x, y, z)
          c.active.lookAt(-621, 3, 836)
          c.active.updateMatrixWorld()
          day.invalidate()
        },
        [x, y, z],
      )
      await page.evaluate(
        () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(0)))),
      )
      const view = await page.evaluate(() => {
        const group = ys.world.scene.getObjectByName('terminal-stacks')
        const counts = [0, 0, 0]
        for (const zone of group.children) {
          if (zone.children.filter((o) => o.visible).length !== 1) throw Error('overlapping levels')
          for (const [j, m] of zone.children.entries()) {
            if (m.visible) counts[j] += m.count
            const ref = zone.children[0].instanceMatrix.array
            if (!m.instanceMatrix.array.every((n, i) => n === ref[i]))
              throw Error('stack moved between levels')
          }
        }
        return counts
      })
      assert.equal(
        view.reduce((a, b) => a + b, 0),
        582,
      )
      detail.push(view)
    }
    console.log({ mobile, detail })
    assert.ok(detail[0][2] > 0)
    assert.ok(detail[1][1] > 0)
    assert.equal(detail[2][0], 582)
    await page.close()
  }
} finally {
  await browser.close()
}
