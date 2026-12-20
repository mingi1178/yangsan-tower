import { launch, open, shot, dir } from './browser.mjs'
import { readFile } from 'node:fs/promises'
import { crc32 } from 'node:zlib'
import assert from 'node:assert/strict'
const b = await launch()
const evaluatePNG = (buf) => {
  assert.equal(buf.subarray(1, 4).toString(), 'PNG')
  let cursor = 8,
    credit = ''
  while (cursor < buf.length) {
    const len = buf.readUInt32BE(cursor),
      tag = buf.subarray(cursor + 4, cursor + 8).toString()
    assert.equal(
      buf.readUInt32BE(cursor + 8 + len),
      crc32(buf.subarray(cursor + 4, cursor + 8 + len)),
      tag,
    )
    if (tag === 'iTXt') credit = buf.subarray(cursor + 8, cursor + 8 + len).toString('utf8')
    cursor += 12 + len
  }
  for (const item of ['openstreetmap.org/copyright', 'Overture', 'Copernicus', 'CC BY', '양산시'])
    assert.ok(credit.includes(item), item)
  return [buf.readUInt32BE(16), buf.readUInt32BE(20)]
}
async function journey(touch) {
  const { page: p, errors } = await open(b, touch ? 360 : 1440, touch ? 740 : 900, touch, {
    reducedMotion: 'reduce',
  })
  const hit = (s) => (touch ? p.tap(s) : p.click(s))
  const prefix = touch ? 'mc-' : 'c-'
  const save = async (name) => {
    const download = p.waitForEvent('download')
    await hit(name === 'evening' ? '#photo' : '#save')
    const file = await download
    const path = dir + '/' + prefix + name + '-png.png'
    await file.saveAs(path)
    const dims = evaluatePNG(await readFile(path))
    assert.deepEqual(
      dims,
      await p.evaluate(() => [ys.renderer.domElement.width, ys.renderer.domElement.height]),
    )
    console.log(file.suggestedFilename(), dims)
  }
  const now = () =>
    p.evaluate(() => [ys.day.season, Math.floor(ys.day.minute), ys.day.running, ys.world.sim.elapsed])
  const immutable = () =>
    p.evaluate(() =>
      ys.world.trees.instances.map((t) =>
        Array.from(t.instanceMatrix.array).reduce((a, b) => a + b, 0),
      ),
    )
  const wait = (t) => p.waitForTimeout(t)
  try {
    assert.deepEqual(await now(), [1, 900, false, 0])
    const before = await immutable()
    await hit('#climate')
    await shot(p, 'settings', prefix)
    await hit('[data-season="3"]')
    await hit('[data-hour="8"]')
    await wait(196)
    assert.deepEqual(await now(), [3, 480, false, 0])
    assert.deepEqual(await immutable(), before)
    await hit('[data-hour=evening]')
    await p.waitForFunction(() => ys.day.sun.altitude < 1.56 && ys.day.sun.altitude > 1)
    await p.keyboard.press('Escape')
    assert.ok(await p.evaluate(() => document.activeElement.id === 'climate'))
    await save('evening')
    await hit('#modes')
    await hit('[data-go=drone]')
    await p.waitForFunction(() => ys.explorer.mode === 'drone')
    await hit('#climate')
    await hit('[data-season="2"]')
    await hit('[data-hour="21"]')
    await wait(212)
    await shot(p, 'night-panel', prefix)
    await save('night')
    await p.focus('#quality')
    await p.keyboard.press('Home')
    await p.keyboard.press('ArrowRight')
    await wait(185)
    assert.deepEqual(
      await p.evaluate(() => [
        ys.renderer.getPixelRatio() <= 1,
        ys.world.sun.shadow.map?.width ?? 0,
        ys.world.terrain.mirror.reflectStrength.value,
      ]),
      [true, touch ? 0 : 1024, 0],
    )
    await p.locator('#quality').press('End')
    await wait(160)
    assert.equal(await p.evaluate(() => ys.world.sun.shadow.map.width), touch ? 2048 : 4096)
    await hit('#cycle')
    await wait(750)
    const during = await now()
    assert.equal(during[3], 0)
    assert.ok(during[1] > 1261 && during[2], during.join(','))
    await hit('#cycle')
    await p.focus('#hours')
    await p.keyboard.press('Home')
    assert.deepEqual(await now(), [2, 0, false, 0])
    await p.keyboard.press('ArrowRight')
    assert.equal((await now())[1], 1)
    await p.keyboard.press('End')
    assert.equal((await now())[1], 1439)
    await hit('[data-hour="21"]')
    if (touch) {
      await p.setViewportSize({ width: 844, height: 390 })
      await shot(p, 'settings-wide', prefix)
    }
    await p.keyboard.press('Escape')
    assert.equal(await p.evaluate(() => ys.explorer.mode), 'drone')
    await shot(p, 'night', prefix)
    await hit('#back')
    assert.deepEqual(await now(), [2, 1260, false, 0])
    assert.deepEqual(errors, [])
    console.log('season, hour, export, independent playback and low-power', prefix)
  } finally {
    await p.close()
  }
}
try {
  await journey(false)
  await journey(true)
} finally {
  await b.close()
}
