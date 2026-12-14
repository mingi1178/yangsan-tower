import assert from 'node:assert/strict'
import { launch, open, shot } from './browser.mjs'

const browser = await launch()
try {
  for (const [width, height] of [
    [1440, 900],
    [390, 844],
    [320, 568],
    [844, 390],
  ]) {
    const touch = width < 900
    const { page: p, errors } = await open(browser, width, height, touch, { reducedMotion: 'reduce' })
    const click = (s) => (touch ? p.tap(s) : p.click(s))
    await click('#modes')
    await click('[data-go=seoksan]')
    await p.waitForFunction(
      () => ys.explorer.mode === 'walk' && ys.explorer.walker.seoksan && !ys.explorer.switching,
    )
    const pose = await p.evaluate(() => {
      const { world: w, explorer: e, c } = ys
      const { core } = w.splash
      c.active.updateMatrixWorld()
      const point = core.geometry.boundingSphere.center.clone().project(c.active)
      const heading = e.walker.heading
      const name = document.querySelector('#field-name')
      return {
        name: name.textContent,
        fit: name.scrollWidth <= name.clientWidth + 1,
        eye: c.active.position.y - e.walker.feet.y,
        x: point.x,
        y: point.y,
        heading,
        walkers: w.crowd.walkers.filter((t) => t.way.id === 'walk-seoksan').length,
        ports: core.geometry.instanceCount,
      }
    })
    console.log(width, pose)
    assert.equal(pose.name, '석산근린공원')
    assert.ok(pose.fit && Math.abs(pose.eye - 1.7) < 0.001)
    assert.ok(Math.abs(pose.x) < 0.37 && Math.abs(pose.y) < 0.5)
    assert.equal(pose.walkers, 2)
    assert.equal(pose.ports, 245)
    const switchTime = async (season, minute, jets, mist) => {
      await p.evaluate(
        ([s, t]) => {
          ys.day.season = s
          ys.day.minute = t
          ys.day.invalidate()
        },
        [season, minute],
      )
      await p.waitForFunction(
        ([jets, mist]) => {
          const { core, spray, fog, floor } = ys.world.splash
          return (
            core.visible === jets && spray.visible === jets && fog.visible === mist && floor.visible
          )
        },
        [jets, mist],
      )
    }
    await switchTime(1, 14 * 60, true, true)
    await shot(p, 'splash-day-' + width)
    await switchTime(1, 14 * 60 + 30, false, true)
    await switchTime(1, 17 * 60, true, false)
    await switchTime(1, 20 * 60 + 9, true, false)
    await shot(p, 'splash-night-' + width)
    await click('#play')
    await p.waitForFunction(() => ys.world.splash.clock.value > 0.45)
    await click('#play')
    const t = await p.evaluate(() => ys.world.splash.clock.value)
    await switchTime(1, 20 * 60 + 30, false, false)
    await switchTime(2, 15 * 60, false, true)
    await switchTime(3, 15 * 60, false, false)
    assert.equal(t, await p.evaluate(() => ys.world.splash.clock.value))
    await switchTime(1, 15 * 60, true, true)
    const track = await p.evaluate(() => {
      const w = ys.explorer.walker
      const path = w.on.path
      const at = path.length - 1
      const start = path.at(at)
      const [x, , z] = path.tangent(at)
      const a = Math.atan2(x, -z)
      const trips = []
      for (const slide of [0, -0.66, 0.66]) {
        w.place('seoksan')
        w.feet.fromArray(start)
        w.feet.x -= z * slide
        w.feet.z += x * slide
        const entry = w.feet.clone()
        let hop = 0
        for (const dir of [-1, 1]) {
          const pt = w.feet.clone()
          for (let j = 0; j < 550; j++) {
            const y = w.feet.y
            w.move(dir, 0, 0.1, a)
            hop = Math.max(hop, Math.abs(y - w.feet.y))
          }
          trips.push({ way: w.on.id, m: w.feet.distanceTo(pt), hop, drift: w.feet.distanceTo(entry) })
        }
      }
      return trips
    })
    console.log(track)
    track.forEach(({ way, m, hop, drift }, i) => {
      assert.equal(way, i % 2 ? 'walk-seoksan' : 'walk-cooling')
      assert.ok(hop < 0.065 && m > 82 && m < 83)
      if (i % 2) assert.ok(drift < 0.07)
    })
    await click('#back')
    await p.waitForFunction(() => ys.c.onBoard && ys.c.active === ys.c.board)
    assert.deepEqual(errors, [])
    await p.close()
  }
} finally {
  await browser.close()
}
