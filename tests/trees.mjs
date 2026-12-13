import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { gunzipSync } from 'node:zlib'
import { launch, open } from './browser.mjs'

const packed = gunzipSync(await readFile('public/scene/trees.bin.gz'))
const count = packed.byteLength / 10
const browser = await launch()
try {
  for (const mobile of [false, true]) {
    const { page: p, errors } = await open(browser, mobile ? 390 : 1440, mobile ? 844 : 900, mobile, {
      reducedMotion: 'reduce',
    })
    const results = await p.evaluate(() => {
      const { world: w, c } = ys
      c.cancel()
      const { trees } = w
      // Background hills have their own population. Check every local instance,
      // including the entrance court, against its transform in the wide shot.
      const parts = [...trees.instances.filter((t) => t.castShadow), ...trees.tiers]
      const lens = c.perspective
      const initial = lens.position.clone()
      const focus = c.state.center.clone()
      const poses = new Map()
      let first = true
      const sample = (name, x, y, z, season = 1, lite = false, span = 0) => {
        lens.position.set(x, y, z)
        trees.setSeason(season)
        trees.update(span ? c.active : lens, focus.set(x, y, z), span, lite)
        let treesDrawn = 0,
          triangles = 0,
          near = 0,
          mid = 0
        const seen = new Map()
        for (const mesh of parts) {
          if (!mesh.visible || mesh.count === 0) continue
          treesDrawn += mesh.count
          triangles += mesh.count * (mesh.geometry.index.count / 3)
          if (mesh.name.startsWith('canopy-near-')) near += mesh.count
          if (mesh.name.startsWith('canopy-mid-')) mid += mesh.count
          const a = mesh.instanceMatrix.array
          const colors = mesh.instanceColor.array
          for (let i = 0; i < mesh.count; i++) {
            const t = i * 16
            const key = a[t + 12] + ',' + a[t + 13] + ',' + a[t + 14] + ',' + a[t] + ',' + a[t + 5]
            if (seen.has(key)) throw Error(name + ' repeated ' + key)
            seen.set(key, true)
            if (first) poses.set(key, colors.slice(3 * i, 3 * i + 3))
            else if (!poses.has(key)) throw Error(name + ' moved ' + key)
            else if (season === 1 && poses.get(key).some((value, j) => value !== colors[3 * i + j]))
              throw Error(name + ' recoloured ' + key)
          }
        }
        first = false
        return { name, treesDrawn, triangles, near, mid }
      }
      const captures = [sample('map', 0, 0, 0, 1, false, 2560)]
      for (const s of [1, 2, 3, 0, 1]) captures.push(sample('court-' + s, 43, 1.64, -9, s))
      captures.push(
        sample('highway', 706, 16, -264),
        sample('deck', 18, 121, 7),
        sample('west', -798, 7, -368),
        sample('garden', -620, 15, -229, 1, false, 125),
        sample('light', -620, 15, -229, 1, true, 125),
        sample('home', 0, 0, 0, 1, false, 2560),
      )
      lens.position.copy(initial)
      trees.update(c.active, c.state.center, c.state.width, false)
      return captures
    })
    for (const t of results) assert.equal(t.treesDrawn, count, t.name)
    const at = (name) => results.find((r) => r.name === name)
    assert.equal(at('map').near + at('map').mid, 0)
    assert.equal(at('home').triangles, at('map').triangles)
    assert.equal(at('light').near, 0)
    assert.equal(at('court-1').near > 0, !mobile)
    assert.ok(at('court-1').mid > 0)
    assert.ok(at('west').mid > 0)
    console.log({
      mobile,
      count,
      peak: Math.max(...results.map((t) => t.triangles)),
      west: at('west'),
      court: at('court-1'),
    })
    assert.deepEqual(errors, [])
    await p.close()
  }
} finally {
  await browser.close()
}
