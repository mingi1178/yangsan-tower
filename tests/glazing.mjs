import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { launch, open } from './browser.mjs'

const b = await launch()
try {
  const { page, errors } = await open(b, 1440, 900, false, { reducedMotion: 'reduce' })
  const checks = await page.evaluate(async () => {
    const { c, world: w, explorer: e } = ys
    await e.enter('deck')
    w.scene.updateMatrixWorld(true)
    const assembly = w.plant.utilities
    const window = assembly.getObjectByName('square-flue-glass')
    const panes = window.geometry
    panes.computeBoundingBox()
    const { min, max } = panes.boundingBox
    const r = c.ray
    const pt = (x, y, z) => min.clone().set(x, y, z)
    const cast = (eye, target, items) => {
      r.set(eye, target.clone().sub(eye).normalize())
      return r.intersectObjects(items, true)
    }
    const { x: x0, z: north } = min
    const { x: x1, z: returnZ } = max
    const x = (x0 + x1) / 2,
      full = x1 - x0
    let symmetry = 0,
      seen = 0,
      south = 0,
      profile = 0,
      wrong = 0
    let faceErrors = 0
    const opaque = assembly.getObjectByName('cooling-and-heating')
    for (let j = 0; j <= 126; j++) {
      const y = 21.123 + j * 0.5
      const southEye = pt(x + 0.32, y, north + 120)
      const northEye = pt(x + 0.32, y, north - 120)
      const back = cast(southEye, northEye, [opaque, window])
      if (back[0]?.object === opaque) south++
      for (const u of [-0.497, -0.28, -0.092, 0.134, 0.325, 0.497]) {
        const a = pt(x + u * full, y, north - 8)
        const hit = cast(a, pt(a.x, a.y, north + 1), [window])[0]
        if (!!hit !== (y > 27 && y < 78) || (hit && Math.abs(hit.point.z - north) > 0.0002))
          faceErrors++
      }
      for (let i = 0; i < 29; i++) {
        const z = north + ((i + 0.392) * full) / 29
        const a = pt(x - 45, y, z),
          b = pt(x + 45, y, z)
        const sideMatch = (a, b, x) => Math.abs(cast(a, b, [window])[0]?.point.x - x) < 0.0001
        const west = sideMatch(a, b, x0),
          east = sideMatch(b, a, x1)
        const f = (z - north) / (0.47 * full)
        if (west !== east) symmetry++
        if (west !== (f <= 1 && y > 27 + 9 * f && y < 78 - 10 * f)) wrong++
        if (west) seen++
        profile++
      }
    }
    const from = pt(-10.40637, 121.6, 6.15431).add(w.landmark.group.position)
    const water = w.terrain.plane
    let exits = 0,
      river = 0,
      farLights = 0
    const samples = []
    const blockers = {}
    const beams = w.scene.getObjectByName('led-ribbons')
    for (let i = 0; i < 21; i++)
      for (let j = 0; j < 37; j++) {
        const ray = pt(x0, 54.17 + 0.42 * j, north + 0.15 + 0.213 * i)
        const hits = cast(from, ray, [window, opaque, water, c.data.terrain])
        if (hits[0]?.object === window && hits[1]?.object === window) {
          exits++
          if (hits[2]?.object === water) {
            river++
            samples.push(ray)
          }
        }
      }
    for (let j = 0; j < 15; j++) {
      const aim = pt(x0 - 0.126, 36 + (32 * j) / 15, returnZ)
      const line = cast(from, aim, [window, opaque, beams])
      if (line[0]?.object === window && line[1]?.object === window && line[2]?.object === beams)
        farLights++
      else {
        const blocked = line.find((v) => v.object !== window)?.object.name || 'none'
        blockers[blocked] = (blockers[blocked] || 0) + 1
      }
    }
    // A pixel test on the complete rendered scene, including trees, proves
    // the green area is actual background transmission rather than a decal.
    const lens = c.perspective.clone()
    lens.position.copy(from)
    lens.lookAt(pt(x, 60, north))
    lens.fov = 7.6
    lens.updateProjectionMatrix()
    lens.updateMatrixWorld()
    const renderer = ys.renderer,
      gl = renderer.getContext()
    const capture = () => {
      renderer.render(w.scene, lens)
      const width = gl.drawingBufferWidth,
        height = gl.drawingBufferHeight
      const bytes = new Uint8Array(width * height * 4)
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
      return samples.map((x) => {
        const q = x.clone().project(lens)
        const i =
          (Math.floor(width * (1 + q.x) * 0.5) + width * Math.floor(height * (1 + q.y) * 0.5)) * 4
        return bytes.slice(i, i + 3)
      })
    }
    const wet = capture()
    water.visible = false
    const dry = capture()
    water.visible = true
    const responses = wet.map((c, i) => Math.max(...Array.from(c, (v, j) => Math.abs(v - dry[i][j]))))
    const waterChanges = responses.filter((d) => d > 4).length
    return {
      faceErrors,
      blockers,
      waterChanges,
      floor: min.y,
      head: max.y,
      depthFraction: (returnZ - north) / full,
      profile,
      wrong,
      symmetry,
      south,
      seen,
      exits,
      river,
      farLights,
    }
  })
  console.log(checks)
  if (process.env.REPORT) await writeFile(process.env.REPORT, JSON.stringify(checks, null, 2) + '\n')
  assert.deepEqual(errors, [])
  assert.equal(checks.floor, 27)
  assert.equal(checks.head, 78)
  assert.ok(Math.abs(checks.depthFraction - 0.47) < 0.00001)
  assert.equal(checks.wrong + checks.symmetry + checks.faceErrors, 0)
  assert.ok(checks.waterChanges > 100)
  assert.equal(checks.south, 127)
  assert.ok(checks.seen > 1000)
  assert.ok(checks.river > 130)
  assert.ok(checks.farLights > 5)
} finally {
  await b.close()
}
