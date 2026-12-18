import assert from 'node:assert/strict'
import { launch, open, shot } from './browser.mjs'

const b = await launch()
async function trial(touch) {
  const { page: p, errors } = await open(b, touch ? 390 : 1440, touch ? 844 : 900, touch, {
    reducedMotion: 'reduce',
  })
  const prefix = touch ? 'pick-m-' : 'pick-'
  const click = (s) => (touch ? p.tap(s) : p.click(s))
  const settle = () =>
    p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  const show = async (id) => {
    await click('[data-place=' + id + ']')
    await settle()
  }
  async function inspect(mode) {
    return p.evaluate(
      ({ mode, touch }) => {
        const { world: w, c, picker } = ys,
          list = []
        const add = (spot, id, label) => {
          spot.project(c.active)
          const x = Math.round(((1 + spot.x) * c.w) / 2)
          const y = Math.round(((1 - spot.y) * c.h) / 2)
          const margin = Math.min(x, c.w - x, y - 95, c.h - y - 145)
          if (margin < 8 || spot.z > 1 || spot.z < -1 || document.elementFromPoint(x, y).id !== 'view')
            return
          const target = picker.pick(x, y, touch)
          if (target?.id === id) list.push({ x, y, id, label, margin })
        }
        if (mode === 'drive')
          w.fleet.visitBodies((id, m, k) => {
            const car = w.traffic.find(id)
            if (car.canFollow && car.total - car.d > 200)
              add(
                c.state.center
                  .clone()
                  .set(0, car.model.height * 0.7, 0)
                  .applyMatrix4(m),
                id,
                k,
              )
          })
        if (mode === 'rail')
          for (const train of w.trains)
            for (const part of train.group.children)
              add(part.position.clone().setY(part.position.y + 2), train.run.id, train.run.route.id)
        if (mode === 'walk')
          for (const item of w.crowd.visible)
            if (item.shown)
              add(
                item.position.clone().setY(item.position.y + item.walker.scale),
                item.walker.id,
                item.walker.way.id,
              )
        return list.sort((a, b) => b.margin - a.margin)
      },
      { mode, touch },
    )
  }
  try {
    for (const [id, mode, line] of [
      ['ic', 'drive'],
      ['station', 'rail', 'track-A'],
      ['station', 'rail', 'track-B'],
      ['river', 'walk'],
    ]) {
      if (line)
        await p.evaluate((line) => {
          const { world: w } = ys
          w.sim.paused = true
          const train = w.trains.find((t) => t.run.route.id === line)
          train.run.previous = train.run.current = train.run.stop - 162
          // a paused scene is not redrawn, so refresh the matrices the picker reads
          train.update(w.sim.alpha)
          train.group.updateMatrixWorld(true)
        }, line)
      await show(id)
      const candidates = (await inspect(mode)).filter((h) => !line || h.label === line)
      const hit =
        mode === 'walk'
          ? (candidates.find((x) => x.label === 'walk-1381404489') ?? candidates[0])
          : candidates[0]
      console.log(touch ? 'touch' : 'mouse', mode, candidates.length, hit)
      assert.ok(hit)
      const { x, y } = hit
      if (!touch) {
        await p.mouse.move(x, y)
        await p.waitForSelector('#follow-target:not([hidden])', { timeout: 1800 })
        await shot(p, 'hover-' + mode, prefix)
        await p.mouse.down()
        await p.mouse.move(x + 25, y + 21, { steps: 6 })
        await p.mouse.up()
        await settle()
        assert.equal(await p.evaluate(() => ys.explorer.mode), 'diorama')
        await show(id)
        await p.mouse.move(x, y)
        await p.mouse.down()
        if (mode === 'drive') {
          await p.evaluate(() => (ys.world.sim.paused = false))
          await p.waitForTimeout(400)
          await p.evaluate(() => (ys.world.sim.paused = true))
        }
        await p.mouse.up()
      } else await p.touchscreen.tap(x, y)
      await p.waitForFunction((id) => ys.explorer.tracking === id, hit.id, { timeout: 5000 })
      await settle()
      assert.equal(await p.evaluate(() => ys.explorer.mode), mode)
      if (mode === 'walk') {
        assert.equal(await p.locator('#field-name').innerText(), '보행자 추적')
        assert.ok(!(await p.isVisible('#joystick')) && !(await p.isVisible('#keys')))
      }
      await shot(p, line === 'track-B' ? 'rail-b' : mode, prefix)
      await click('#play')
      const a = await p.evaluate(() => ys.c.active.position.toArray())
      await p.waitForTimeout(310)
      await click('#play')
      const last = await p.evaluate(() => [ys.explorer.tracking, ys.c.active.position.toArray()])
      assert.equal(last[0], hit.id)
      assert.notDeepEqual(last[1], a)
      if (line === 'track-B') {
        const snap = await p.evaluate(() => {
          const { world: w, explorer: e } = ys
          const run = w.findTrain(e.tracking).run
          run.run++
          e.tick(0.016)
          const check = [e.mode, w.findTrain()?.run.id]
          const a = w.train.run
          a.current = a.previous = 0
          check.push(w.findTrain()?.run.id)
          a.current = a.previous = a.stop - 155
          return check
        })
        assert.deepEqual(snap, ['diorama', 'track-A-1', 'track-B-2'])
      } else if (touch) await p.tap('#back')
      else await p.keyboard.press('Escape')
      assert.deepEqual(await p.evaluate(() => [ys.explorer.mode, ys.c.preset]), ['diorama', id])
    }
    // The car test needs the old fixed start, not the river view's.
    await p.evaluate(async () => {
      const e = ys.explorer
      await e.enter('drone')
      e.drone.place()
      e.recenter()
    })
    await settle()
    const car = (await inspect('drive'))[0]
    assert.ok(car)
    if (touch) await p.touchscreen.tap(car.x, car.y)
    else await p.mouse.click(car.x, car.y)
    await p.waitForFunction((id) => ys.explorer.tracking === id, car.id, { timeout: 1800 })
    await p.keyboard.press('Escape')
    await show('ic')
    const hidden = (await inspect('drive'))[0]
    assert.ok(hidden)
    const obscured = await p.evaluate(
      ({ x, y, id, touch }) => {
        const { picker, world: w, c } = ys
        const h = picker.pick(x, y, touch)
        const pt = h.point
          .clone()
          .addScaledVector(c.active.position.clone().sub(h.point).normalize(), 24)
        w.obstacles.add('test-building', [pt.x - 8, pt.y, pt.z], [pt.x + 8, pt.y, pt.z], 12, -5, 5)
        return picker.pick(x, y, touch)?.id !== id
      },
      { ...hidden, touch },
    )
    assert.ok(obscured)
    assert.deepEqual(errors, [])
  } finally {
    await p.close()
  }
}
try {
  await trial(false)
  await trial(true)
} finally {
  await b.close()
}
