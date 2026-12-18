import { launch, open } from './browser.mjs'
import assert from 'node:assert/strict'
// A generic street lamp stands on a kerb. The 범구로 (229543651) south kerb is opened by the mouth of 범구6길 (916892472, c083);
// the pole beside that mouth (0.5 to 4 m outside the carriageway) keeps its place, as in dev: streetkit.ts `besideMouth`, which
// lists only this pair. Bulb (-619.11, 183.04), arm height 7.81 m, held to 0.3 m.
// 양산역로 (130211214) beside 471714701 had no lamp at bulb (387.14, -519.98) in dev and gets none: no lamp may be added.
const stay = [[-619.11, 183.04, 7.81]]
const absent = [[387.14, -519.98]]
const b = await launch()
try {
  const { page: p, errors } = await open(b, 1440, 900)
  const lamps = await p.evaluate(() =>
    ys.world.furniture.lamps.map((l) => [l.bulb[0], l.bulb[2], l.height]),
  )
  for (const [x, z, h] of stay) {
    const near = lamps.filter((l) => Math.hypot(l[0] - x, l[1] - z) < 0.3 && Math.abs(l[2] - h) < 0.01)
    assert.equal(
      near.length,
      1,
      `the lamp at (${x}, ${z}) beside a surveyed mouth is missing (${near.length} found)`,
    )
  }
  for (const [x, z] of absent) {
    const near = lamps.filter((l) => Math.hypot(l[0] - x, l[1] - z) < 0.3)
    assert.equal(near.length, 0, `a lamp the old model did not have stands at (${x}, ${z})`)
  }
  assert.deepEqual(errors, [])
  console.log('mouth lamps ok')
} finally {
  await b.close()
}
