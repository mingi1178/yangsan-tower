import { launch, open, shot } from './browser.mjs'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
const b = await launch()
try {
  const { page, errors } = await open(b, 1440, 900, false, { reducedMotion: 'reduce' })
  await page.evaluate(async () => {
    const e = ys.explorer
    await e.enter('drone')
    e.drone.place()
    e.recenter()
    for (let i = 0; i < 400 && e.drone.altitude < 2800; i++) e.move(0, 0, 1, 0.04, true)
    e.tick(0)
  })
  const apron = await page.evaluate(() => {
    const w = ys.world,
      outer = w.beyond.group.getObjectByName('outer-homes-glazing')
    const roads = w.beyond.group.getObjectByName('원경 · 도로와 보행로')
    const rides = w.beyond.group.getObjectByName('원경 · 양산천 자전거길')
    const sheet = w.beyond.group.getObjectByName('outer-rivers')
    const floating = w.beyond.group.getObjectByName('양산천 · 수상 음악분수')
    w.beyond.setTime(1, 1240)
    const flowing = floating?.visible
    w.beyond.setTime(3, 1240)
    const paused = !floating?.visible
    w.beyond.setTime(ys.day.season, ys.day.minute)
    const inner = w.scene.getObjectByName('apartment-glazing')
    const at = (x, z) => ys.c.active.position.clone().set(x, 15, z)
    const t = w.obstacles.sweep(at(991, -124), at(999.9, -124))
    const kind = w.obstacles.last
    return {
      roads:
        roads?.geometry.getAttribute('margins')?.itemSize === 4 &&
        roads.geometry.index.count > 84000 &&
        rides?.geometry.index.count > 5900 &&
        rides.material.customProgramCacheKey().endsWith('-lamps'),
      river:
        !!sheet &&
        sheet.material === w.terrain.water &&
        !sheet.layers.isEnabled(2) &&
        flowing &&
        paused,
      stadium: w.beyond.group.getObjectByName('양산종합운동장 · 경기장과 트랙')?.isMesh,
      signage: ['양산역', '양산중앙역', '증산역', '부산대양산캠퍼스역'].map(
        (name) => !!w.beyond.group.getObjectByName(name),
      ),
      shared: !!inner && inner.material === outer?.material,
      t,
      kind,
      lit: outer?.geometry.getAttribute('position').count ?? 0,
    }
  })
  assert.ok(apron.shared && apron.lit > 1800, JSON.stringify(apron))
  assert.ok(apron.kind === 'wall' && apron.t > 0 && apron.t < 0.82, JSON.stringify(apron))
  assert.ok(apron.river && apron.roads, JSON.stringify(apron))
  assert.ok(apron.stadium && apron.signage.every(Boolean), JSON.stringify(apron))
  console.log('outer homes', apron)
  const rows = {}
  for (const [name, season, hour] of [
    ['summer', 1, 15],
    ['winter', 3, 15],
    ['night', 1, 21],
  ]) {
    await page.evaluate(
      ([season, hour]) => {
        ys.day.minute = hour * 60
        ys.day.season = season
        ys.day.update(0.001)
      },
      [season, hour],
    )
    await shot(page, 'valley-' + name, process.env.PREFIX || '')
    rows[name] = await page.evaluate(() => {
      const r = ys.renderer,
        g = r.getContext(),
        cam = ys.c.active
      r.render(ys.world.scene, cam)
      const buffer = new Uint8Array(g.drawingBufferWidth * g.drawingBufferHeight * 4)
      g.readPixels(0, 0, g.drawingBufferWidth, g.drawingBufferHeight, g.RGBA, g.UNSIGNED_BYTE, buffer)
      const sample = (cx, cz, radius) => {
        const rgb = [[], [], []]
        for (let x = -radius; x <= radius; x += 2)
          for (let z = -radius; z <= radius; z += 2) {
            const pt = cam.position
              .clone()
              .set(cx + x, ys.world.terrain.plane.position.y, cz + z)
              .project(cam)
            const offset =
              Math.floor(((pt.x + 1) * g.drawingBufferWidth) / 2) +
              g.drawingBufferWidth * Math.floor(((pt.y + 1) * g.drawingBufferHeight) / 2)
            rgb.forEach((list, i) => list.push(buffer[offset * 4 + i]))
          }
        return rgb.map((list) => list.sort((a, b) => a - b)[Math.floor(list.length / 2)])
      }
      const compare = (a, b, r) => {
        const inside = sample(...a, r),
          outside = sample(...b, r)
        return { inside, outside, delta: Math.max(...inside.map((v, i) => Math.abs(v - outside[i]))) }
      }
      // Open water between Sapyang Bridge and the north edge. At 15:00 in
      // winter the shadow of its 31 m deck covers all of it.
      const shaded = ys.day.season === 3
      return {
        south: compare([-400, 960], [-400, 1040], 12),
        north: shaded ? null : compare([-183, -985], [-164, -1030], 6),
        east: compare([983, -299], [1020, -333], 2),
      }
    })
    console.log(name, JSON.stringify(rows[name]))
  }
  if (process.env.REPORT) await fs.writeFile(process.env.REPORT, JSON.stringify(rows, null, 2) + '\n')
  for (const edges of Object.values(rows)) {
    for (const [name, site] of Object.entries(edges)) {
      if (!site) continue
      assert.ok(site.delta <= (name === 'north' ? 32 : 17), JSON.stringify(site))
      assert.ok(site.outside[2] > site.outside[0])
    }
  }
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
