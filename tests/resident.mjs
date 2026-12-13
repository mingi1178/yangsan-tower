import { launch, open, shot } from './browser.mjs'
import assert from 'node:assert/strict'

const b = await launch()
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [320, 568],
    [736, 339],
  ]) {
    const touch = width < 1000
    const { page: p, errors } = await open(b, width, height, touch, { reducedMotion: 'reduce' })
    const hit = async (s) => (touch ? p.tap(s) : p.click(s))
    const place = async (id) => {
      await hit('#modes')
      await p.waitForSelector('#voyages[open]')
      const fits = await p.evaluate(() => {
        const el = document.querySelector('#voyages')
        return el.scrollWidth - el.clientWidth
      })
      assert.ok(fits <= 2, 'Dialog overflows horizontally: ' + fits)
      if (id === 'resident') await shot(p, 'resident-menu-' + width)
      await hit('[data-go=' + id + ']')
      await p.waitForFunction((v) => {
        const e = ys.explorer
        return (
          e.mode === 'walk' &&
          !e.switching &&
          (v === 'resident' ? e.walker.resident : e.pedestrian?.way.cycling)
        )
      }, id)
    }
    await place('resident')
    await p.waitForTimeout(330)
    await shot(p, 'resident-walk-' + width)
    const report = await p.evaluate(() => {
      const { explorer: e, world: w, c } = ys
      const a = e.walker,
        g = w.scene.getObjectByName('양산주민편익시설')
      const pose = () => g.worldToLocal(a.feet.clone()).toArray()
      const visible = w.scene.getObjectByName('resident-envelope').visible
      const start = pose()
      const eye = c.perspective.position.y - a.feet.y
      const residents = w.crowd.walkers.filter((t) => t.way.id === 'walk-resident').length
      const name = document.querySelector('#field-name')
      const fits = name.scrollWidth <= name.clientWidth + 2
      for (let j = 0; j < 190; j++) a.move(1, 0, 0.1, -0.30716)
      const end = pose()
      for (let j = 0; j < 190; j++) a.move(-1, 0, 0.1, -0.30716)
      return { name: name.textContent, visible, fits, start, end, back: pose(), eye, residents }
    })
    console.log(width, report)
    assert.equal(report.name, '양산주민편익시설')
    assert.ok(report.visible && report.fits && report.residents === 2)
    assert.ok(Math.abs(report.eye - 1.7) < 0.001 && Math.abs(report.start[1]) < 0.002)
    assert.ok(
      report.start[2] > 46 && report.end[2] > 25.9 && report.end[2] < 26.7 && report.back[2] > 47,
    )
    await hit('#back')
    await p.waitForFunction(() => !ys.explorer.inside)
    await place('bicycle')
    await hit('#back')
    assert.deepEqual(errors, [])
    await p.close()
  }
} finally {
  await b.close()
}
