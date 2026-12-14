import { launch, open, shot } from './browser.mjs'
import assert from 'node:assert/strict'
const b = await launch()
const env = process.env
const clockwise = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest']
try {
  for (const touch of env.DESKTOP ? [false] : [false, true]) {
    const { page: p, errors } = await open(b, touch ? 390 : 1440, touch ? 844 : 960, touch, {
      reducedMotion: 'reduce',
    })
    const press = (s) => (touch ? p.tap(s) : p.click(s))
    const prefix = (env.PREFIX || '') + (touch ? 'mobile-' : '') + 'window-'
    await press('#modes')
    await press('[data-go="deck"]')
    await p.waitForSelector('[data-window="west"][aria-pressed="true"]')
    await p.evaluate(
      ([s, h]) => {
        ys.day.season = s
        ys.day.minute = h * 60
        ys.day.update(0)
      },
      [Number(env.SEASON ?? 1), Number(env.HOUR || 13)],
    )
    assert.deepEqual(
      await p
        .locator('#deck-windows button')
        .evaluateAll((items) => items.map((i) => i.dataset.window)),
      clockwise,
    )
    const cases = touch
      ? [
          [390, 844, 'north'],
          [320, 694, 'northeast'],
          [360, 740, 'south'],
          [744, 360, 'southeast'],
          [844, 390, 'east'],
          [390, 844, 'west'],
          [412, 830, 'southwest'],
          [568, 320, 'northwest'],
          [320, 694, 'northwest'],
        ]
      : [
          [1440, 1080, 'north'],
          [1440, 1080, 'northeast'],
          [1440, 1080, 'southeast'],
          [1400, 1050, 'south'],
          [1440, 1080, 'east'],
          [1440, 1080, 'west'],
          [1440, 960, 'southwest'],
          [1440, 960, 'northwest'],
        ]
    for (const [width, height, id] of cases) {
      if (process.argv.length > 2 && !process.argv.includes(id)) continue
      await p.setViewportSize({ width, height })
      await p.waitForFunction(([w, h]) => ys.c.w === w && ys.c.h === h, [width, height])
      const selector = '[data-window="' + id + '"]'
      await press(selector)
      await p.waitForSelector(selector + '[aria-pressed="true"]')
      await p.waitForTimeout(125)
      const result = await p.evaluate(() => {
        const { c, explorer: e } = ys
        const rect = (s) => document.querySelector(s).getBoundingClientRect()
        const frame = rect('#deck-windows')
        const overlaps = ['#transport', '#modes', '.tools'].filter((s) => {
          const r = rect(s)
          return (
            Math.min(frame.right, r.right) > Math.max(frame.left, r.left) &&
            Math.min(frame.bottom, r.bottom) > Math.max(frame.top, r.top)
          )
        })
        const ray = c.active.getWorldDirection(c.active.position.clone())
        const bearing = (Math.atan2(ray.x, -ray.z) * 180) / Math.PI
        const hidden = [
          ...document.querySelectorAll('#deck-windows button, .tools button:not([hidden])'),
        ]
          .filter((button) => {
            const r = button.getBoundingClientRect()
            return (
              r.width &&
              document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('button') !==
                button
            )
          })
          .map((button) => button.title)
        const inside = frame.left >= 0 && frame.right <= innerWidth && frame.bottom <= innerHeight
        return {
          overlaps,
          hidden,
          toolsClear: ['#transport', '#modes'].every((s) => {
            const r = rect(s),
              t = rect('.tools')
            return (
              Math.min(t.right, r.right) <= Math.max(t.left, r.left) ||
              Math.min(t.bottom, r.bottom) <= Math.max(t.top, r.top)
            )
          }),
          inside,
          bearing,
          eye: c.active.position.toArray(),
          angle: c.active.fov,
          id: e.deckWindow,
        }
      })
      console.log(prefix + id, result)
      if (env.CLEAN)
        await p.evaluate(() => (document.querySelector('.hud').style.visibility = 'hidden'))
      await shot(p, id, prefix)
      if (env.CLEAN) await p.evaluate(() => (document.querySelector('.hud').style.visibility = ''))
      assert.equal(result.id, id)
      assert.equal(result.inside, true)
      assert.equal(result.toolsClear, true)
      const target = 45 * clockwise.indexOf(id)
      assert.ok(Math.abs(((result.bearing - target + 540) % 360) - 180) < 1e-6, id + ' bearing')
      const [x, , z] = result.eye
      const radial = (Math.atan2(x - 18.2, 6.95 - z) * 180) / Math.PI
      assert.ok(Math.abs(((radial - target + 540) % 360) - 180) < 1, id + ' pane')
      assert.equal(result.eye[1], 121.6)
      assert.deepEqual(result.overlaps, [])
      assert.deepEqual(result.hidden, [])
      if (!touch) {
        const x = Math.round(width * 0.63),
          y = Math.round(height * 0.42)
        const ray = await p.evaluate(
          ([x, y]) => {
            const { active: cam, w, h } = ys.c
            return cam.position
              .clone()
              .set((2 * x) / w - 1, 1 - (2 * y) / h, 0)
              .unproject(cam)
              .sub(cam.position)
              .normalize()
              .toArray()
          },
          [x, y],
        )
        await p.mouse.move(x, y)
        await p.mouse.wheel(0, -216)
        await p.waitForFunction((fov) => ys.c.active.fov < fov, result.angle)
        const drift = await p.evaluate(
          ([ray, x, y]) => {
            const { active: cam, w, h } = ys.c
            const q = cam.position
              .clone()
              .fromArray(ray)
              .multiplyScalar(465)
              .add(cam.position)
              .project(cam)
            return Math.hypot(((1 + q.x) * w) / 2 - x, ((1 - q.y) * h) / 2 - y)
          },
          [ray, x, y],
        )
        console.log('cursor error (px)', drift)
        assert.ok(drift < 0.05)
      } else await press('#zoom-in')
      await press('#optics')
      await p.waitForFunction((angle) => ys.c.active.fov < angle * 0.89, result.angle)
      if (env.CLEAN)
        await p.evaluate(() => (document.querySelector('.hud').style.visibility = 'hidden'))
      await shot(p, id + '-close', prefix)
      if (env.CLEAN) await p.evaluate(() => (document.querySelector('.hud').style.visibility = ''))
      await press('#align')
      await p.waitForFunction((angle) => Math.abs(ys.c.active.fov - angle) < 0.001, result.angle)
    }
    await press('#back')
    await p.waitForSelector('#deck-windows', { state: 'hidden' })
    assert.deepEqual(errors, [])
    await p.close()
  }
} finally {
  await b.close()
}
