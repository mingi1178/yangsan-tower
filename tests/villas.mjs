import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { villaSite } from '../src/world/villaSite.ts'
import { launch, open } from './browser.mjs'

const city = JSON.parse(gunzipSync(readFileSync('public/scene/city.json.gz')))
const cases = []
for (const b of city.buildings) {
  if (!b.finish?.pilotis) continue
  const { at, soffit, stalls, n, w, pitch } = villaSite(b)
  const test = (u, end, expected, offset = 1.61) => {
    const y = soffit - offset
    cases.push([b.name, at(u, y, 0.848), at(u, y, end), expected])
  }
  for (const s of stalls) test(s.mid, -4.45, s.occupied ? 'parked' : 'pass')
  for (let i = 1; i <= n; i++) test(i * pitch, -1.46, 'pier')
  test(w - 0.825, -4.86, 'pass')
  test(w - 0.825, -6.29, 'wall')
  // At the soffit the solid floor and the upper wall share one edge.
  test(w - 0.825, -3.67, 'upper', -0.34)
}
assert.equal(cases.length, 2 * 112 + 3 * 59)
const browser = await launch()
try {
  for (const mobile of [false, true]) {
    const { page, errors } = await open(browser, mobile ? 390 : 1360, mobile ? 845 : 844, mobile, {
      reducedMotion: 'reduce',
    })
    const mismatches = await page.evaluate((cases) => {
      const obs = ys.world.obstacles
      const p = (point) => ys.explorer.walker.feet.clone().set(...point)
      return cases.flatMap(([name, a, b, expected]) => {
        const result = obs.sweep(p(a), p(b), 0.29) === 1 ? 'pass' : obs.last
        if (expected === 'upper' && (result === 'wall' || result === 'roof')) return []
        return result === expected ? [] : [{ name, a, b, result, expected }]
      })
    }, cases)
    console.log({
      mobile,
      sweeps: cases.length,
      failures: mismatches.length,
      examples: mismatches.slice(0, 4),
    })
    assert.deepEqual(errors, [])
    assert.equal(mismatches.length, 0)
    await page.close()
  }
} finally {
  await browser.close()
}
