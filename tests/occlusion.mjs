import { launch, open, shot } from './browser.mjs'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'

// These side views used to force a return to the overview, even with
// the simulation paused. Replay the same orbit in both viewport shapes.
const sites = [
  ['wall', 'ne-fast', 0, 1014, 1],
  ['toll', 'toll-out', 0, 144, -1],
  ['bus', 'ne1', 3, 264, -1],
  ['signal', 'market-n', 0, 44, -1],
  ['person', 'walk-1381404489', 0, 196.5, -1],
  ['cycle', 'cycle-east', 0, 107, 1],
]
const b = await launch()
const report = []
try {
  for (const mobile of [false, true]) {
    const width = mobile ? 390 : 1440,
      height = mobile ? 844 : 900
    const { page: p, errors } = await open(b, width, height, mobile, { reducedMotion: 'reduce' })
    const data = { width, height, holds: [], motion: null }
    for (const site of sites) {
      const result = await p.evaluate(async ([name, lane, kind, d, side]) => {
        const { world: w, explorer: e, c } = ys,
          person = name === 'cycle' || name === 'person'
        w.sim.paused = true
        w.sim.remainder = 0
        const dt = 1 / 30
        let id,
          centre = c.perspective.position.clone()
        if (person) {
          const target = [...w.crowd.byId.values()].find((v) => v.way.id === lane)
          id = target.id
          w.sim.elapsed = (d + target.way.length - target.start) / target.way.speed
          const q = target.way.sample(d)
          centre.set(q.x, q.y + 1.08 * target.scale, q.z)
        } else {
          const Vehicle = w.traffic.active[0].constructor
          const car = new Vehicle(71111, w.traffic.lanes.get(lane), kind, 0, 1, () => 0.1)
          car.previous = car.d = d
          car.speed = 0
          w.traffic.active.splice(0, w.traffic.active.length, car)
          id = car.id
          centre.fromArray(car.at(d)).y += car.model.height * 0.59
        }
        const mode = person ? 'walk' : 'drive'
        await e.enter(mode, id)
        let ticks = 0
        const tick = () => {
          e.tick(dt)
          if (e.mode !== mode || e.tracking !== id || c.active !== c.perspective)
            throw Error(name + ' lost target at ' + ticks)
          if (w.obstacles.sweep(c.active.position, c.active.position, 0.14) < 1)
            throw Error(name + ' eye entered ' + w.obstacles.last)
          ticks++
        }
        tick()
        for (let j = 0; j < 30; j++) {
          e.orbit((side * Math.PI) / (60 * 0.0049), 0)
          tick()
        }
        for (let i = 0; i < 100; i++) tick()
        // Block every line of sight to the subject for 6.1 seconds. Keep
        // the physical obstacles active for movement of the eye itself.
        const obstacles = w.obstacles,
          original = obstacles.sweep
        const baseline = c.active.position.clone()
        try {
          obstacles.sweep = function (a, b, ...args) {
            return a.distanceToSquared(b) > 0.01 &&
              (a.distanceToSquared(centre) < 4 || b.distanceToSquared(centre) < 4)
              ? 0
              : original.call(this, a, b, ...args)
          }
          e.zoom(1.13)
          for (let i = 0; i < 183; i++) tick()
          if (e.distance !== 1.13) throw Error('zoom was reset')
          e.zoom(1 / 1.13)
        } finally {
          obstacles.sweep = original
        }
        for (let i = 0; i < 116; i++) tick()
        c.active.updateMatrixWorld()
        const screen = centre.clone().project(c.active)
        const m = Math.max(Math.abs(screen.x), Math.abs(screen.y))
        if (!Number.isFinite(m) || m >= 1 || screen.z > 1) throw Error(name + ' subject off screen')
        return {
          name,
          mode,
          id,
          ticks,
          offset: +m.toFixed(4),
          shift: +baseline.distanceTo(c.active.position).toFixed(2),
        }
      }, site)
      assert.ok(result.shift < 0.12, 'did not recover the requested orbit')
      data.holds.push(result)
      if (process.env.CAPTURE) {
        await p.waitForTimeout(275)
        await shot(p, site[0], mobile ? 'arm-touch-' : 'arm-')
      }
      if (mobile) await p.tap('#back')
      else await p.keyboard.press('Escape')
      assert.equal(await p.evaluate(() => ys.explorer.mode), 'diorama')
    }
    // Hold a side view along each usable carriageway. A blocked sightline
    // is allowed. Crossing a solid with the eye, losing the centre of the
    // actor or flipping the camera to the opposite side is not.
    // An actual departure must still end the follow and restore the memo.
    const departed = await p.evaluate(async () => {
      const { world: w, explorer: e, c } = ys
      const target = w.traffic.active[0]
      await e.enter('drive', target.id)
      e.tick(1 / 30)
      if (e.tracking !== target.id) return false
      target.previous = target.d = target.total - 1
      e.tick(1 / 30)
      return e.tracking === '' && e.mode === 'diorama' && c.active === c.ortho
    })
    assert.ok(departed)
    data.motion = await p.evaluate(
      ({ width, height }) => {
        const { world: w, explorer: e } = ys,
          ob = w.obstacles,
          aspect = width / height
        const Vehicle = w.traffic.active[0].constructor,
          Chase = e.chase.constructor
        const chase = new Chase(ob)
        let frames = 0,
          covered = 0,
          maxAngle = 0,
          maxMotion = 0,
          sections = 0
        const prev = chase.eye.clone(),
          rot = chase.rotation.clone(),
          anchor = prev.clone(),
          last = prev.clone()
        const local = prev.clone(),
          centre = prev.clone()
        for (const lane of w.traffic.lanes.values()) {
          if (lane.length < 75) continue
          for (const kind of [0, 3]) {
            const car = new Vehicle(71111, lane, kind, 0, 1, () => 0.1)
            for (const angle of [-Math.PI / 2, Math.PI / 2]) {
              let snap = true
              const dt = 1 / 30
              for (let d = 28; d < lane.length - 31; d += lane.source.speedMps * dt) {
                car.previous = car.d = d
                if (!car.canFollow) {
                  snap = true
                  continue
                }
                const f = car.follow(1)
                prev.copy(chase.eye)
                rot.copy(chase.rotation)
                last.copy(anchor)
                anchor.fromArray(f.position)
                const zoom =
                  Math.min(1.49, Math.max(1, Math.sqrt(0.86 / aspect))) *
                  (1 + (kind === 3 ? 0.31 : 0.12) / Math.max(0.54, aspect))
                chase.update(car, f, angle, 0, zoom, snap, dt, aspect)
                frames++
                if (ob.sweep(snap ? chase.eye : prev, chase.eye, 0.25) < 1)
                  throw Error([lane.id, kind, angle, d, ob.last].join(' '))
                if (snap) sections++
                else {
                  maxMotion = Math.max(maxMotion, prev.sub(last).add(anchor).distanceTo(chase.eye))
                  maxAngle = Math.max(maxAngle, rot.angleTo(chase.rotation))
                }
                centre.copy(anchor).y += car.model.height * 0.59
                local.copy(centre).sub(chase.eye).applyQuaternion(rot.copy(chase.rotation).invert())
                if (
                  local.z > -0.14 ||
                  Math.abs(local.x) > -0.57735 * aspect * local.z ||
                  Math.abs(local.y) > -0.57735 * local.z
                )
                  throw Error('subject out of frame ' + [lane.id, d, angle, kind])
                if (ob.sweep(chase.eye, centre, 0.12, true) < 1) covered++
                snap = false
              }
            }
          }
        }
        return {
          sections,
          frames,
          covered,
          maxTurnDegrees: +((maxAngle * 180) / Math.PI).toFixed(2),
          maxMotionMetres: +maxMotion.toFixed(3),
          collisions: chase.collisions,
        }
      },
      { width, height },
    )
    console.log(JSON.stringify(data))
    assert.ok(data.motion.frames > 300000)
    assert.equal(data.motion.collisions, 0)
    assert.ok(data.motion.maxTurnDegrees < 18)
    assert.deepEqual(errors, [])
    report.push(data)
    await p.close()
  }
  if (process.env.REPORT) await fs.writeFile(process.env.REPORT, JSON.stringify(report, null, 2) + '\n')
} finally {
  await b.close()
}
