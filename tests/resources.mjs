import { launch, open } from './browser.mjs'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'

const b = await launch()
const modes = ['drone', 'rail', 'drive', 'walk', 'tour', 'deck']
const report = { browser: b.version(), modes, groups: [] }
try {
  for (const touch of [false, true]) {
    const viewport = touch ? [390, 844] : [1440, 900]
    const { page: p, errors } = await open(b, ...viewport, touch, {
      reducedMotion: 'reduce',
      deviceScaleFactor: touch ? 3 : 1,
    })
    const cdp = await p.context().newCDPSession(p)
    const cycle = () =>
      p.evaluate(async (modes) => {
        const { world: w, explorer: e, c } = ys
        const frame = () => new Promise((r) => requestAnimationFrame(r))
        if (!w.sim.paused) throw Error('simulation is moving')
        for (const mode of modes) {
          const target = mode === 'drive' ? w.traffic.choices()[0].car.id : ''
          await e.enter(mode, target)
          await frame()
          while (w.tiles.loading.size) await frame()
          await frame()
          if (e.mode !== mode || c.active !== c.perspective || w.tiles.failed.size)
            throw Error('failed to enter ' + mode)
          e.exit()
          await frame()
          if (c.active !== c.ortho || e.mode !== 'diorama') throw Error('failed to return')
        }
        await frame()
      }, modes)
    const sample = async () => {
      await cdp.send('HeapProfiler.collectGarbage')
      const { jsEventListeners } = await cdp.send('Memory.getDOMCounters')
      const detail = await p.evaluate(() => {
        const { world: w, renderer: r } = ys
        let objects = 0
        w.scene.traverse(() => objects++)
        return {
          ...r.info.memory,
          programs: r.info.programs.length,
          objects,
          tiles: w.tiles.cells.size,
          requests: performance.getEntriesByType('resource').filter((v) => v.name.includes('/scene/'))
            .length,
        }
      })
      return { ...detail, jsEventListeners }
    }
    await cycle()
    const warm = await sample()
    const checkpoints = []
    for (let i = 1; i <= 4; i++) {
      await cycle()
      checkpoints.push({ roundTrips: i * modes.length, metrics: await sample() })
    }
    report.groups.push({ viewport, touch, warm, checkpoints })
    console.log(viewport, warm, checkpoints.at(-1))
    if (process.env.REPORT)
      await fs.writeFile(process.env.REPORT, JSON.stringify(report, null, 2) + '\n')
    for (const step of checkpoints) assert.deepEqual(step.metrics, warm)
    assert.deepEqual(errors, [])
    await p.close()
  }
} finally {
  await b.close()
}
