import { launch, open, shot } from './browser.mjs'
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
const b = await launch()
const checks = []
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [320, 568],
    [736, 339],
  ]) {
    const touch = width < 1000
    const { page: p, errors } = await open(b, width, height, touch, { reducedMotion: 'reduce' })
    const hit = (selector) => (touch ? p.tap(selector) : p.click(selector))
    await hit('#modes')
    await p.waitForSelector('#voyages[open]')
    assert.equal(await p.locator('[data-go=parking]').count(), 0, 'explore menu has no parking entry')
    await p.evaluate(() => ys.explorer.enter('walk', 'parking'))
    await hit('#voyage-close')
    await p.waitForSelector('#voyages:not([open])', { state: 'attached' })
    await p.waitForFunction(
      () => ys.explorer.mode === 'walk' && !ys.explorer.switching && ys.explorer.walker.parking,
    )
    await p.waitForTimeout(260)
    await shot(p, 'parking-walk-' + width)
    const report = await p.evaluate(() => {
      const { explorer: e, world: w, c } = ys
      const a = e.walker,
        ref = w.plant.entry
      const pose = () => [
        a.on.id,
        ...ref
          .worldToLocal(a.feet.clone())
          .toArray()
          .map((n) => +n.toFixed(3)),
      ]
      const walk = (n, heading) => {
        for (let i = 0; i < Math.abs(n); i++) a.move(Math.sign(n), 0, 0.1, heading)
        return pose()
      }
      const title = document.querySelector('#field-name')
      const start = pose()
      const eye = c.perspective.position.y - a.feet.y
      const straight = -2.2283958,
        left = straight - Math.PI / 2
      const corner = walk(156, straight),
        court = walk(102, left),
        heart = walk(70, straight)
      walk(-44, straight)
      const turn = walk(-102, left),
        back = walk(-156, straight)
      a.place('parking')
      walk(156, straight)
      const slope = walk(36, left)
      walk(25, straight)
      const high = walk(83, straight - 0.226)
      e.rotation = straight - Math.PI / 2 - a.heading
      return {
        width: innerWidth,
        title: title.textContent,
        fits: title.scrollWidth <= title.clientWidth + 2,
        eye,
        start,
        corner,
        court,
        heart,
        turn,
        back,
        slope,
        high,
      }
    })
    console.log(report)
    checks.push(report)
    assert.equal(report.title, '타워 주차장')
    assert.ok(report.fits && Math.abs(report.eye - 1.7) < 0.001)
    assert.ok(Math.abs(report.start[1] - 15.3) < 0.04 && report.start[3] > 51)
    assert.ok(report.court[1] < 0.24 && report.heart[3] >= 21.58 && report.heart[3] < 21.76)
    assert.equal(report.heart[0], 'walk-lobby')
    assert.ok(report.back[3] > 51)
    assert.equal(report.high[0], 'walk-ramp')
    assert.ok(report.high[2] > 1.87 && report.high[3] < 12.54)
    await p.waitForFunction(() => document.querySelector('#field-name').textContent === '정문 경사로')
    await shot(p, 'ramp-' + width)
    const down = await p.evaluate(() => {
      const { explorer: e, world: w } = ys
      const a = e.walker
      const walk = (n, yaw) => {
        for (let j = 0; j < n; j++) a.move(1, 0, 0.1, yaw)
        return [a.on.id, ...w.plant.entry.worldToLocal(a.feet.clone()).toArray()]
      }
      const door = walk(47, -3.79919)
      const court = walk(40, 0.9132)
      const top = walk(50, -2.2283958)
      return { door, court, top }
    })
    console.log(down)
    report.return = down
    assert.ok(Math.abs(down.door[1]) < 0.21 && down.door[2] > 1.87)
    assert.ok(down.court[2] < 0.201 && down.court[3] > 18.1)
    assert.ok(down.top[2] > 1.87 && down.top[3] < 12.6)
    await hit('#back')
    await p.waitForFunction(() => !ys.explorer.inside)
    assert.deepEqual(errors, [])
    await p.close()
  }
  if (process.env.REPORT) await writeFile(process.env.REPORT, JSON.stringify(checks, null, 2) + '\n')
} finally {
  await b.close()
}
