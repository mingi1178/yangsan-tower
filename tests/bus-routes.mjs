import { launch, open, shot } from './browser.mjs'
import assert from 'node:assert/strict'

const browser = await launch()
try {
  for (const mobile of [false, true]) {
    const { page: p, errors } = await open(browser, mobile ? 390 : 1440, mobile ? 844 : 900, mobile, {
      reducedMotion: 'reduce',
    })
    if (!mobile) {
      const survey = await p.evaluate(() => {
        const { world: w, explorer: e } = ys,
          ob = w.obstacles
        const Car = w.traffic.active[0].constructor
        const Chase = e.chase.constructor
        const report = { samples: 0, rooms: 0, cameras: 0, contacts: {}, cameraHits: [] }
        const a = e.chase.eye.clone(),
          b = a.clone()
        const seen = new Set()
        for (const svc of w.traffic.net.buses) {
          const v = new Car(3, w.traffic.lanes.get(svc.path[0]), 3, 0, 1, () => 0, svc)
          const cam = new Chase(ob)
          let snap = true
          const sample = (d) => {
            v.d = v.previous = d
            v.index = v.segment(d)
            v.speed = v.freeSpeed(v.lane)
            return v.follow(0)
          }
          // Keep the same camera across lane boundaries, including short
          // turning arcs. A reset on every lane hides failures at junctions.
          for (let d = 0; d < v.total; d += v.speed / 30) {
            const f = sample(d)
            if (!v.canFollow) {
              snap = true
              continue
            }
            const ok = cam.update(v, f, 0, 0, 1, snap, 1 / 30)
            if ((!ok || cam.collisions > 0) && report.cameraHits.length < 12) {
              report.cameraHits.push([svc.line, v.lane.id, Math.round(v.s), ob.last])
            }
            snap = !ok
            report.cameras++
          }
          const inspect = (d, call) => {
            const f = sample(d),
              [x, y, z] = f.position,
              [u, , t] = f.tangent
            const at = (q, r, h, n) =>
              q.set(x + u * r - t * n, y + h + f.tangent[1] * r, z + t * r + u * n)
            const clear = (tag, lo, hi, offset, end, height, r) => {
              if (ob.sweep(at(a, lo, height, offset), at(b, hi, height, end), r) < 0.999) {
                const key = (call?.id ?? v.lane.id) + '/' + tag + '/' + ob.last
                report.contacts[key] ??= [Math.round(v.s), Math.round(x), Math.round(z), height, offset]
              }
            }
            if (!call) {
              for (const h of [0.43, 1.486, 2.939]) {
                for (const off of [-1.037, 0, 1.037]) {
                  clear('body', -4.688, 4.688, off, off, h, 0.215)
                  report.samples++
                }
              }
              return
            }
            const lip = call.bay ? 1.57 : 1.47
            for (const h of [0.556, 1.591, 1.866]) {
              for (const x of [-0.571, 3.944]) {
                clear('step', x, x, lip - 0.134, lip + 0.83, h, 0.275)
                report.rooms++
              }
              clear('queue', -0.571, 3.944, lip + 0.83, lip + 0.83, h, 0.275)
              report.rooms++
            }
          }
          for (let d = 0; d < v.total; d += 0.5) inspect(d)
          for (const call of svc.calls) {
            if (seen.has(call.id)) continue
            seen.add(call.id)
            inspect(call.sM, call)
          }
        }
        for (const walk of w.traffic.crossings) {
          for (const u of [-0.731, 0.746]) {
            for (const h of [0.47, 1.21, 1.75]) {
              a.fromArray(walk.at(u, -walk.half - 1.39, h))
              b.fromArray(walk.at(u, walk.half + 1.39, h))
              if (ob.sweep(a, b, 0.29) < 1) report.contacts[walk.gate.id + '/' + ob.last] = [u, h]
            }
          }
        }
        return report
      })
      console.log(JSON.stringify(survey).slice(0, 1570))
      assert.deepEqual(survey.contacts, {})
      assert.deepEqual(survey.cameraHits, [])
    }
    const click = (s) => (mobile ? p.tap(s) : p.click(s))
    await click('[data-place=ic]')
    await p.waitForFunction(() => !ys.c.tween)
    await click('#more')
    await p.waitForSelector('#ride-list [data-line]')
    const id = await p.locator('#ride-list [data-line]').getAttribute('data-run')
    await shot(p, 'bus-menu', mobile ? 'm-' : '')
    await click('#ride-list [data-line]')
    await p.waitForFunction(() => ys.explorer.mode === 'drive' && !ys.explorer.switching)
    const status = await p.evaluate((id) => {
      const { world: w, explorer: e } = ys
      if (!e.car || e.car.id !== id) throw Error('lost bus')
      const v = e.car
      const stop = v.bus.next
      for (let i = 0; i < 7800; i++) {
        if (v.bus.next !== stop) throw Error('missed stop')
        if (v.bus.door === 1 && v.bus.elapsed > 2.6) return [v.bus.label, stop.name]
        w.sim.update(0.05)
        w.sim.elapsed += 0.05
      }
    }, id)
    console.log(status)
    assert.ok(status)
    await p.waitForFunction(
      ([label, name]) =>
        document.querySelector('#field-name').textContent.includes(label) &&
        document.querySelector('#field-sub').textContent === '승하차 · ' + name,
      status,
      { timeout: 4200 },
    )
    await p.waitForTimeout(350)
    await shot(p, 'bus-tracking', mobile ? 'm-' : '')
    assert.deepEqual(errors, [])
    await p.close()
  }
} finally {
  await browser.close()
}
