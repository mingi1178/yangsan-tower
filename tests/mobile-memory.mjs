import assert from 'node:assert/strict'
import { webkit, devices } from 'playwright'
import { launch, shot, url } from './browser.mjs'
import { mkdir } from 'node:fs/promises'

const safari = process.env.WEBKIT === '1'
const browser = safari ? await webkit.launch() : await launch()
const name = safari ? 'webkit' : 'chrome'
await mkdir('work/shots', { recursive: true })
try {
  for (const model of safari ? ['iPhone 13'] : ['iPhone 13', 'Pixel 7']) {
    const page = await browser.newPage({ ...devices[model], reducedMotion: 'reduce' })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text().slice(0, 160))
    })
    await page.addInitScript((iphone) => {
      Object.defineProperty(navigator, 'deviceMemory', { get: () => (iphone ? undefined : 8) })
      localStorage.setItem('yangsan.quality.mobile', '1')
    }, model.startsWith('i'))
    await page.goto(url)
    await page.waitForSelector('body[data-ready],body[data-failed]', { timeout: 45000 })
    assert.equal(
      await page.getAttribute('body', 'data-ready'),
      'true',
      errors.join(',') + (await page.innerText('#error')),
    )
    const metrics = await page.evaluate(async () => {
      const { world, c, data, renderer } = ys
      const tiles = world.tiles
      const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))
      const visit = async (x, z) => {
        c.fly({ ...c.state, center: c.state.center.clone().set(x, 0, z), width: 110 }, true)
        await frame()
        await frame()
        await Promise.all(tiles.loading.values())
        await frame()
        return tiles.cells.size
      }
      let disposed = 0,
        textureDisposals = 0,
        sharedDisposals = 0,
        maxRetained = 0,
        first
      const centers = [-750, -250, 250, 750]
      for (const x of centers)
        for (const z of centers) {
          const count = await visit(x, z)
          maxRetained = Math.max(maxRetained, count)
          const current = [...tiles.cells.values()].find((o) => o.visible)
          if (!current) throw Error('missing tile ' + x + ' ' + z)
          first ??= current
          for (const mesh of current.children) {
            if (mesh.isInstancedMesh || mesh.name === 'residential-walks') {
              mesh.material.addEventListener('dispose', () => sharedDisposals++)
            } else {
              mesh.geometry.addEventListener('dispose', () => disposed++)
              mesh.material.map?.addEventListener('dispose', () => textureDisposals++)
            }
          }
        }
      const seam = await visit(0, 0)
      await visit(-750, -750)
      const reloaded = tiles.cells.get(0)
      c.go('tower', true)
      await frame()
      await frame()
      return {
        scale: data.soil.image.width,
        packed: world.scene
          .getObjectsByProperty('name', 'housing-shells')
          .filter((o) => o.geometry.attributes.color.array instanceof Uint8Array).length,
        maxRetained,
        seam,
        disposed,
        textureDisposals,
        sharedDisposals,
        reloaded: !!reloaded && first !== reloaded && !first.parent && !first.children.length,
        lost: renderer.getContext().isContextLost(),
        failures: tiles.failed.size,
      }
    })
    console.log(name, model, metrics)
    assert.equal(metrics.scale, 625)
    assert(metrics.packed > 0 && metrics.reloaded && !metrics.lost)
    assert(metrics.disposed > 0 && metrics.textureDisposals > 0 && !metrics.sharedDisposals)
    assert.equal(metrics.failures, 0)
    assert.equal(metrics.maxRetained, 2)
    assert.equal(metrics.seam, 4)
    await shot(page, 'memory-' + name + '-' + model.replace(' ', '-'))
    assert.deepEqual(errors, [])
    await page.close()
  }
} finally {
  await browser.close()
}
