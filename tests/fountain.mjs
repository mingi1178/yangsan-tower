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
    const touch = width < 900
    const { page: p, errors } = await open(b, width, height, touch, { reducedMotion: 'reduce' })
    const click = (s) => (touch ? p.tap(s) : p.click(s))
    await click('#modes')
    await p.waitForSelector('[data-go=fountain]')
    await shot(p, 'music-menu-' + width)
    await click('[data-go=fountain]')
    await p.waitForFunction(
      () => ys.explorer.mode === 'walk' && ys.explorer.walker.fountain && !ys.explorer.switching,
    )
    await p.waitForTimeout(245)
    await shot(p, 'music-walk-' + width)
    const report = await p.evaluate(() => {
      const { world: w, c, explorer: e } = ys
      const a = e.walker
      const name = document.querySelector('#field-name')
      const eye = c.active.position.y - a.feet.y
      const walkers = w.crowd.walkers.filter((t) => t.way.id === 'walk-fountain').length
      const start = a.feet.clone()
      let maxStep = 0
      let high = -Infinity
      for (let i = 0; i < 180; i++) {
        const y = a.feet.y
        a.move(1, 0, 0.1, a.heading)
        maxStep = Math.max(maxStep, Math.abs(a.feet.y - y))
        high = Math.max(high, a.feet.y)
      }
      const end = a.feet.distanceTo(start)
      a.place('fountain')
      return {
        eye,
        name: name.textContent,
        fit: name.scrollWidth <= name.clientWidth + 2,
        walkers,
        end,
        rise: high - start.y,
        maxStep,
        park: w.fountain.show.spray.visible,
        clock: w.fountain.show.clock.value,
      }
    })
    console.log(width, JSON.stringify(report))
    assert.equal(report.name, '양산음악분수공원')
    assert.ok(report.fit && report.park && report.walkers === 2)
    assert.equal(report.clock, 0)
    assert.ok(Math.abs(report.eye - 1.7) < 0.001 && report.end > 15.4 && report.end < 15.9)
    assert.ok(report.maxStep < 0.09 && report.rise > 0.17)
    await p.evaluate(() => {
      ys.day.minute = 20 * 60 + 9
      ys.day.invalidate()
    })
    await p.waitForTimeout(240)
    await shot(p, 'music-night-' + width)
    await click('#play')
    await p.waitForFunction(() => ys.world.fountain.show.clock.value > 0.55)
    await click('#play')
    const pause = await p.evaluate(() => ys.world.fountain.show.clock.value)
    await p.waitForTimeout(200)
    assert.equal(pause, await p.evaluate(() => ys.world.fountain.show.clock.value))
    await p.evaluate(() => {
      ys.day.season = 3
      ys.day.minute = 12 * 60
      ys.day.invalidate()
    })
    await p.waitForFunction(() => !ys.world.fountain.show.spray.visible)
    await shot(p, 'music-winter-' + width)
    await click('#back')
    await p.waitForFunction(() => !ys.explorer.inside)
    assert.deepEqual(errors, [])
    await p.close()
  }
} finally {
  await b.close()
}
