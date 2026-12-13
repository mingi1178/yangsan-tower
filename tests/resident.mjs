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
          (v === 'resident'
            ? e.walker.resident
            : v === 'yangju'
              ? e.walker.yangju
              : e.pedestrian?.way.cycling)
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
    await place('yangju')
    await shot(p, 'yangju-walk-' + width)
    const hall = await p.evaluate(() => {
      const { world: w, explorer: e } = ys,
        a = e.walker
      const name = document.querySelector('#field-name')
      const start = a.feet.toArray()
      const yaw = Math.atan2(30.7, 15.14)
      for (let i = 0; i < 250; i++) a.move(1, 0, 0.1, yaw)
      const door = a.feet.toArray()
      for (let i = 0; i < 250; i++) a.move(-1, 0, 0.1, yaw)
      const walkers = w.crowd.walkers.filter((t) => t.way.id === 'walk-yangju').length
      return {
        start,
        door,
        back: a.feet.toArray(),
        name: name.textContent,
        fits: name.scrollWidth <= name.clientWidth + 2,
        walkers,
      }
    })
    console.log(width, hall)
    assert.equal(hall.name, '양주문화체육센터')
    assert.ok(hall.fits && hall.walkers === 2)
    assert.ok(hall.start[0] < -95 && Math.abs(hall.door[0] + 64.8) < 0.09 && hall.back[0] < -95.4)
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
