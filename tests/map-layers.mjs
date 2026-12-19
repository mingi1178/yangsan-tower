// Map layers: off by default and invisible, lazy, placed clear of the HUD, drawn over the model, restored exactly.
//   APP_URL=... node tests/map-layers.mjs
import assert from 'node:assert/strict'
import { launch, open } from './browser.mjs'
const b = await launch()
const HUD =
  'header,#skybar,#return-bar,#transport,#actions,#modes,#deck-windows,#tour-controls,#lift,#joystick,#keys,nav,#scale,.source'
const pass = (m) => console.log('ok', m)
// Decode a PNG screenshot in the page and return RGB at points.
const pixels = (page, buf, pts) =>
  page.evaluate(
    async ([b64, pts]) => {
      const img = new Image()
      img.src = 'data:image/png;base64,' + b64
      await img.decode()
      const c = document.createElement('canvas')
      c.width = img.width
      c.height = img.height
      const g = c.getContext('2d', { willReadFrequently: true })
      g.drawImage(img, 0, 0)
      return pts.map(([x, y]) => [
        ...g.getImageData(Math.round(x), Math.round(y), 1, 1).data.slice(0, 3),
      ])
    },
    [buf.toString('base64'), pts],
  )
const diffCount = (page, a, c) =>
  page.evaluate(
    async ([a, c]) => {
      const load = async (s) => {
        const img = new Image()
        img.src = 'data:image/png;base64,' + s
        await img.decode()
        const cv = document.createElement('canvas')
        cv.width = img.width
        cv.height = img.height
        const g = cv.getContext('2d', { willReadFrequently: true })
        g.drawImage(img, 0, 0)
        return g.getImageData(0, 0, img.width, img.height).data
      }
      const [x, y] = [await load(a), await load(c)]
      const w = innerWidth * (window.devicePixelRatio || 1)
      let n = 0
      const at = []
      for (let i = 0; i < x.length; i += 4)
        if (x[i] !== y[i] || x[i + 1] !== y[i + 1] || x[i + 2] !== y[i + 2]) {
          n++
          if (at.length < 8) at.push([(i / 4) % w, Math.floor(i / 4 / w)])
        }
      return { n, at }
    },
    [a.toString('base64'), c.toString('base64')],
  )
const near = (p, q, tol) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) <= tol
const settle = (page) => page.waitForTimeout(500)
try {
  for (const touch of [false, true]) {
    const tag = touch ? 'phone' : 'desktop'
    const requests = []
    const { page: p, errors } = await open(b, touch ? 390 : 1440, touch ? 844 : 900, touch, {
      reducedMotion: 'reduce',
    })
    p.on('request', (r) => requests.push(r.url()))
    // 1. Nothing of the layers is loaded or built at start.
    assert.equal(await p.locator('#map-layers-panel').count(), 0, tag + ' panel absent')
    assert.equal(await p.evaluate(() => !!ys.mapLayers.runtime), false)
    assert.ok(
      !(await p.evaluate(() => performance.getEntriesByType('resource').map((r) => r.name))).some((u) =>
        /\/src\/layers\/|boundaries\.json/.test(u),
      ),
    )
    pass(tag + ' start loads nothing of the layers')
    // 2. The button is visible, uncovered, in the viewport and clear of every HUD box.
    const geo = await p.evaluate((HUD) => {
      const b = document.querySelector('#map-layers')
      const r = b.getBoundingClientRect()
      const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
      const clear = [
        ...document.querySelectorAll(HUD + ',.tools > button:not(#map-layers),.tools > div'),
      ].every((e) => {
        const q = e.getBoundingClientRect()
        if (!q.width || !q.height || e.closest('[hidden]')) return true
        return r.right <= q.left || r.left >= q.right || r.bottom <= q.top || r.top >= q.bottom
      })
      return {
        r,
        covered: top !== b && !b.contains(top),
        clear,
        inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight,
        label: b.getAttribute('aria-label'),
      }
    }, HUD)
    assert.ok(
      !geo.covered && geo.clear && geo.inside,
      tag + ' button placement ' + JSON.stringify(geo.r),
    )
    assert.equal(geo.label, '지도 레이어')
    pass(tag + ' button placed clear of the HUD')
    // Style hiding the button, then take the reference picture.
    const HIDE = '#map-layers{visibility:hidden!important}'
    const hide = await p.addStyleTag({ content: HIDE })
    await settle(p)
    const before = await p.screenshot()
    await p.evaluate(() => (ys.renderer.shadowMap.needsUpdate = true))
    await settle(p)
    const control = await diffCount(p, before, await p.screenshot())
    console.log(tag, 'noise floor (same view, repainted):', control.n)
    // 3. Open the panel.
    await hide.evaluate((e) => e.remove())
    await p.click('#map-layers')
    await p.waitForSelector('#map-layers-panel', { state: 'visible' })
    const panel = await p.evaluate(() => {
      const e = document.querySelector('#map-layers-panel')
      const r = e.getBoundingClientRect()
      return {
        w: r.width,
        fits: e.scrollWidth <= innerWidth && r.left >= 0 && r.right <= innerWidth + 0.5,
        sheet: e.hasAttribute('data-sheet'),
        focus: document.activeElement?.dataset.layer,
        bottom: r.bottom,
        expanded: document.querySelector('#map-layers').getAttribute('aria-expanded'),
      }
    })
    assert.ok(
      panel.fits && panel.focus === 'roads' && panel.expanded === 'true',
      tag + ' panel ' + JSON.stringify(panel),
    )
    assert.equal(panel.sheet, touch)
    pass(tag + ' panel fits')
    // 4. Each layer on.
    for (const id of ['roads', 'admin', 'transit']) {
      await p.click(`[data-layer="${id}"]`)
      await p.waitForFunction((id) => ys.mapLayers.runtime.state()[id] === 'on', id, { timeout: 15000 })
      assert.equal(await p.getAttribute(`[data-layer="${id}"]`, 'aria-checked'), 'true')
    }
    assert.equal(await p.getAttribute('#map-layers-panel', 'role'), 'group')
    assert.ok((await p.textContent('.ml-credit')).includes('통계청 SGIS'))
    const guide = () =>
      p.evaluate(() =>
        [...document.querySelectorAll('#credits a')].map((a) => [
          a.textContent,
          a.hasAttribute('data-layer-credit'),
        ]),
      )
    let credits = await guide()
    assert.equal(credits.filter((c) => c[1]).length, 2)
    assert.ok(credits.some((c) => c[0].includes('admdongkor')) && credits.length === 19)
    pass(tag + ' layers on, credit shown')
    if (!touch) {
      await p.click('.ml-close')
      await p.evaluate(() => ys.select('plan'))
      await p.waitForFunction(() => ys.c.preset === 'plan')
      await settle(p)
      const find = await p.evaluate(() => {
        const V = ys.world.sun.position.constructor
        const proj = (x, y, z) => {
          const v = new V(x, y, z).project(ys.c.active)
          return [(v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight]
        }
        const rt = ys.mapLayers.runtime
        const road = ys.data.city.roads.find(
          (r) => r.kind === 'motorway' && !r.tunnel && !r.raised && r.points.length > 20,
        )
        const m = road.points[Math.floor(road.points.length / 2)]
        const admin = rt.boundaries.lines
          .flatMap((l) => l.points.filter((_, i) => i % 3 === 0))
          .map((q) => proj(q[0], 6, q[1]))
        return { motorway: proj(m[0], m[1] + 0.2, m[2]), admin }
      })
      await p.evaluate(() => (ys.renderer.shadowMap.needsUpdate = true))
      await settle(p)
      const shot = await p.screenshot()
      const [mw, ...ads] = await pixels(p, shot, [find.motorway, ...find.admin])
      // Motorway core (#ef6a4c) or its neighbour lines of equal rank; the admin line is ink over its halo.
      assert.ok(near(mw, [239, 106, 76], 70), 'motorway pixel ' + mw)
      assert.ok(
        ads.some((a) => near(a, [16, 40, 44], 60)),
        'admin ink pixels ' + ads.slice(0, 5).join(' | '),
      )
      const label = await p.evaluate(() =>
        [...document.querySelectorAll('#map-labels .ml.on')].map((e) => e.textContent),
      )
      assert.ok(
        label.includes('동면') || label.includes('양주동') || label.includes('물금읍'),
        'unit names ' + label,
      )
      pass('desktop pixels of roads and boundaries, names shown')
      // Transit: a bus stop (blue dot in a white ring) and the 남양산역 ring in its line colour, white inside.
      const tr = await p.evaluate(async () => {
        const T = await import('/src/layers/transit.ts')
        const S = await import('/src/layers/style.ts')
        const V = ys.world.sun.position.constructor
        const proj = (x, y, z) => {
          const v = new V(x, y, z).project(ys.c.active)
          return [(v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight]
        }
        const at = (x, z) => proj(x, ys.data.height(x, z) + 0.3, z)
        const rail = T.rail(ys.data.mobility, ys.data.city)
        const st = rail.stations.find((s) => s.name.includes('남양산'))
        const stops = T.busStops(ys.data.city.roads).map((q) => at(q.x, q.z))
        const centres = [...stops, ...rail.stations.map((s) => at(s.x, s.z))]
        const lone = stops.find(
          (q) =>
            q[0] > 60 &&
            q[0] < innerWidth - 60 &&
            q[1] > 100 &&
            q[1] < innerHeight - 100 &&
            centres.every((o) => o === q || Math.hypot(o[0] - q[0], o[1] - q[1]) > 40),
        )
        const rgb = (c) => c.map((v) => Math.round(v * 255))
        const line = st.color === 'line2' ? S.TRANSIT.line2 : S.TRANSIT.yangsan
        return {
          stop: lone,
          station: at(st.x, st.z),
          fill: rgb(S.TRANSIT.stop.fill),
          ring: rgb(line.core),
          name: st.name,
        }
      })
      assert.ok(tr.stop, 'a bus stop clear of the others in the top view')
      const ringAt = (c, r) =>
        [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [
          c[0] + r * Math.cos((i * Math.PI) / 4),
          c[1] + r * Math.sin((i * Math.PI) / 4),
        ])
      const got = await pixels(p, shot, [
        tr.stop,
        ...ringAt(tr.stop, 4.4),
        tr.station,
        ...ringAt(tr.station, 8),
      ])
      assert.ok(near(got[0], tr.fill, 60), 'bus stop fill ' + got[0] + ' want ' + tr.fill)
      assert.ok(
        got.slice(1, 9).some((c) => near(c, [255, 255, 255], 45)),
        'bus stop ring: ' + got.slice(1, 9).join(' | '),
      )
      assert.ok(near(got[9], [255, 255, 255], 45), tr.name + ' centre ' + got[9])
      assert.ok(
        got.slice(10).filter((c) => near(c, tr.ring, 60)).length >= 2,
        tr.name + ' ring ' + got.slice(10).join(' | ') + ' want ' + tr.ring,
      )
      pass('desktop pixels of a bus stop and the ' + tr.name + ' ring')
    }
    // 5. Everything off restores the model exactly.
    await p.evaluate(() => ys.select('all'))
    await settle(p)
    if (!(await p.locator('#map-layers-panel').isVisible())) await p.click('#map-layers')
    await p.waitForSelector('#map-layers-panel', { state: 'visible' })
    await p.click('.ml-off')
    await p.waitForFunction(() => Object.values(ys.mapLayers.runtime.state()).every((s) => s === 'off'))
    assert.equal(
      await p.evaluate(() => document.querySelectorAll('#credits [data-layer-credit]').length),
      0,
    )
    await p.keyboard.press('Escape')
    await p.evaluate(() => {
      document.activeElement?.blur()
      ys.renderer.shadowMap.needsUpdate = true
    })
    await settle(p)
    const hide2 = await p.addStyleTag({ content: HIDE })
    await settle(p)
    const after = await p.screenshot()
    const { n: diff, at } = await diffCount(p, before, after)
    if (diff) console.log('diff at', JSON.stringify(at))
    assert.equal(diff, 0, tag + ' all off is pixel-identical to the start: ' + diff)
    pass(tag + ' all off restores the picture exactly')
    await hide2.evaluate((e) => e.remove())
    await p.click('#map-layers')
    await p.waitForSelector('#map-layers-panel', { state: 'visible' })
    for (const id of ['roads', 'admin', 'transit']) {
      await p.click(`[data-layer="${id}"]`)
      await p.waitForFunction((id) => ys.mapLayers.runtime.state()[id] === 'on', id)
    }
    await p.keyboard.press('Escape')
    // 5. Night colours.
    const swatch = () =>
      p.evaluate(() => {
        // A mix of two colours is computed as color(srgb r g b): read it as rgb().
        const css = (q) =>
          getComputedStyle(document.querySelector(q)).backgroundColor.replace(
            /^color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)\)$/,
            (_, r, g, b) => 'rgb(' + [r, g, b].map((v) => Math.round(v * 255)).join(', ') + ')',
          )
        return [
          css('[data-layer="admin"] .ml-chip i'),
          css('[data-layer="roads"] .ml-chip i'),
          css('[data-layer="transit"] .ml-chip i'),
        ]
      })
    assert.deepEqual(await swatch(), ['rgb(16, 40, 44)', 'rgb(239, 106, 76)', 'rgb(31, 95, 209)'])
    // Dusk: the lines blend gradually with the lamps, and the swatches follow that blend, not a switch.
    await p.evaluate(() => {
      ys.day.minute = 19 * 60 + 30
      ys.day.update(0)
    })
    await settle(p)
    const dusk = await p.evaluate(() => ys.world.lamps.night.value)
    assert.ok(dusk > 0.05 && dusk < 0.95, 'dusk is between day and night: ' + dusk)
    const [dr, dg, db] = (await swatch())[1].match(/\d+/g).map(Number)
    assert.ok(
      dr > 239 && dr < 255 && dg > 106 && dg < 138 && db > 76 && db < 107,
      'a blended swatch: ' + [dr, dg, db],
    )
    await p.evaluate(() => {
      ys.day.minute = 21 * 60
      ys.day.update(0)
      ys.renderer.shadowMap.needsUpdate = true
    })
    await settle(p)
    const nightColor = await p.evaluate(
      () => getComputedStyle(document.querySelector('#map-labels .ml[data-k="admin"]')).color,
    )
    assert.equal(nightColor, 'rgb(243, 246, 242)')
    pass(tag + ' night label colour')
    assert.deepEqual(await swatch(), ['rgb(243, 246, 242)', 'rgb(255, 138, 107)', 'rgb(127, 176, 255)'])
    pass(tag + ' legend swatches follow the night line colours')
    await p.evaluate(() => {
      ys.day.minute = 15 * 60
      ys.day.update(0)
    })
    if (!touch) await p.evaluate(() => ys.select('all'))
    // 6. Keyboard: Escape closes the panel and keeps the explore mode.
    if (!(await p.locator('#map-layers-panel').isVisible())) await p.click('#map-layers')
    await p.keyboard.press('Escape')
    assert.equal(await p.locator('#map-layers-panel').isVisible(), false)
    assert.equal(await p.evaluate(() => document.activeElement?.id), 'map-layers')
    // 7. Deck mode with layers on: no errors, the button stays reachable, Escape in the panel keeps the mode.
    await p.click('#modes')
    await p.click('[data-go="deck"]')
    await p.waitForSelector('[data-window="west"][aria-pressed="true"]')
    await settle(p)
    const reach = await p.evaluate(() => {
      const b = document.querySelector('#map-layers')
      const r = b.getBoundingClientRect()
      const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)
      return { ok: top === b || b.contains(top), r }
    })
    assert.ok(reach.ok, tag + ' button reachable in the deck ' + JSON.stringify(reach.r))
    await p.click('#map-layers')
    await p.waitForSelector('#map-layers-panel', { state: 'visible' })
    await p.keyboard.press('Escape')
    assert.equal(
      await p.evaluate(() => ys.explorer.inside),
      true,
      tag + ' Esc in the panel keeps the deck',
    )
    assert.deepEqual(await p.evaluate(() => Object.values(ys.mapLayers.runtime.state())), [
      'on',
      'on',
      'on',
    ])
    pass(tag + ' deck mode keeps layers and mode')
    await p.keyboard.press('Escape')
    await p.waitForFunction(() => !ys.explorer.inside)
    const log = await p.evaluate(() => ys.renderer.info.render)
    console.log(tag, 'last frame', JSON.stringify(log))
    assert.deepEqual(errors, [])
    await p.close()
  }
  // 9. PNG export: the boundary credit travels in the iTXt block only while 행정구역 is on.
  {
    const { page: p, errors } = await open(b, 1440, 900, false, { reducedMotion: 'reduce' })
    const save = async () => {
      const download = p.waitForEvent('download')
      await p.click('#photo')
      const path = await (await download).path()
      return (await import('node:fs/promises')).readFile(path)
    }
    const plain = await save()
    assert.ok(!plain.includes('admdongkor') && !plain.includes('sgis.kostat.go.kr'))
    assert.ok(plain.includes('openstreetmap.org'))
    await p.click('#map-layers')
    await p.waitForSelector('#map-layers-panel', { state: 'visible' })
    await p.click('[data-layer="admin"]')
    await p.waitForFunction(() => ys.mapLayers.runtime.state().admin === 'on')
    await p.keyboard.press('Escape')
    const withLayer = await save()
    assert.ok(withLayer.includes('sgis.kostat.go.kr') && withLayer.includes('admdongkor'))
    assert.ok(withLayer.includes('openstreetmap.org'))
    pass('png credit appears only with 행정구역 on')
    assert.deepEqual(errors, [])
    await p.close()
  }
  // 10. Quiet when idle: after switching off, and with nothing else in .tools, the placement never runs by itself.
  {
    const { page: p, errors } = await open(b, 1440, 900, false, { reducedMotion: 'reduce' })
    await p.addInitScript(() => {
      window.__tools = 0
      const get = Element.prototype.getBoundingClientRect
      Element.prototype.getBoundingClientRect = function () {
        if (this.classList?.contains('tools')) window.__tools++
        return get.call(this)
      }
    })
    await p.reload()
    await p.waitForSelector('body[data-ready="true"]')
    await settle(p)
    await p.click('#map-layers')
    await p.waitForSelector('#map-layers-panel', { state: 'visible' })
    await p.click('[data-layer="roads"]')
    await p.waitForFunction(() => ys.mapLayers.runtime.state().roads === 'on')
    await p.click('.ml-off')
    await p.keyboard.press('Escape')
    await p.waitForTimeout(600)
    const idle = async () => {
      await p.evaluate(() => (window.__tools = 0))
      await p.waitForTimeout(1000)
      return p.evaluate(() => window.__tools)
    }
    assert.ok((await idle()) <= 1, 'placement runs by itself after "모두 끄기"')
    pass('placement does not feed itself')
    assert.deepEqual(errors, [])
    await p.close()
  }
  // 10b. A phone browser without the fullscreen API leaves no visible tool in the tour: the button hides
  // itself once and the placement then reads nothing by itself (the size reads of the other tools stay 0).
  {
    const { page: p, errors } = await open(b, 390, 844, true, { reducedMotion: 'reduce' })
    await p.addInitScript(() => {
      Object.defineProperty(Document.prototype, 'fullscreenEnabled', { get: () => false })
      window.__kids = 0
      const get = Element.prototype.getBoundingClientRect
      Element.prototype.getBoundingClientRect = function () {
        if (this.parentElement?.classList?.contains('tools') && this.id !== 'map-layers')
          window.__kids++
        return get.call(this)
      }
    })
    await p.reload()
    await p.waitForSelector('body[data-ready="true"]')
    await settle(p)
    await p.evaluate(() => ys.explorer.enter('tour'))
    await p.waitForTimeout(1500)
    await p.evaluate(() => (window.__kids = 0))
    await p.waitForTimeout(1000)
    const reads = await p.evaluate(() => window.__kids)
    assert.equal(reads, 0, 'placement reads the tools ' + reads + ' times a second in the tour')
    assert.equal(await p.evaluate(() => document.querySelector('#map-layers').hidden), true)
    pass('placement is idle in a tour without any visible tool')
    assert.deepEqual(errors, [])
    await p.close()
  }
  // 11. With the traffic paused the building fade still ends on a painted frame.
  {
    const { page: p, errors } = await open(b, 1440, 900, false)
    await p.evaluate(() => {
      ys.world.sim.paused = true
    })
    await p.click('#map-layers')
    await p.waitForSelector('#map-layers-panel', { state: 'visible' })
    await p.click('[data-layer="roads"]')
    await p.waitForFunction(() => ys.mapLayers.runtime.state().roads === 'on')
    await p.keyboard.press('Escape')
    await p.waitForTimeout(1500)
    const hide = await p.addStyleTag({ content: '#map-layers{visibility:hidden!important}' })
    await p.waitForTimeout(300)
    const shown = await p.screenshot()
    await p.evaluate(() => (ys.mapLayers.runtime.dirty = true))
    await p.waitForTimeout(500)
    const again = await p.screenshot()
    const d = await diffCount(p, shown, again)
    assert.ok(d.n < 50, 'the screen stopped before the fade ended: ' + d.n + ' pixels moved')
    await hide.evaluate((e) => e.remove())
    pass('building fade ends on a painted frame with the traffic paused')
    assert.deepEqual(errors, [])
    await p.close()
  }
  // 12. A slow first boundary file and a quick on-off-on leave one set of lines and one request.
  {
    const { page: p, errors } = await open(b, 1440, 900, false, { reducedMotion: 'reduce' })
    let asked = 0
    await p.route('**/scene/boundaries.json*', async (route) => {
      asked++
      await new Promise((r) => setTimeout(r, 500))
      await route.continue()
    })
    await p.click('#map-layers')
    await p.waitForSelector('#map-layers-panel', { state: 'visible' })
    await p.evaluate(() => {
      const rt = ys.mapLayers.runtime
      rt.set('admin', true).catch(() => {})
      rt.set('admin', false)
      rt.set('admin', true).catch(() => {})
    })
    await p.waitForFunction(() => ys.mapLayers.runtime.state().admin === 'on', null, { timeout: 15000 })
    assert.equal(await p.evaluate(() => ys.mapLayers.runtime.lines.children.length), 1)
    assert.equal(asked, 1, 'boundary file fetched ' + asked + ' times')
    await p.waitForTimeout(600)
    pass('overlapping builds leave one ribbon and one request')
    assert.deepEqual(errors, [])
    await p.close()
  }
  // 13. One exception in the frame: every layer goes off, the buildings come back, and switching a layer on
  // again does not take them away (nothing draws, so nothing could bring them back).
  {
    const { page: p, errors } = await open(b, 1440, 900, false, { reducedMotion: 'reduce' })
    const HIDE = '#map-layers{visibility:hidden!important}'
    const inMain = () =>
      p.evaluate(() => {
        let n = 0
        ys.world.buildings.traverse((o) => o.isMesh && o.layers.mask & 1 && n++)
        return n
      })
    const save = async () => {
      const download = p.waitForEvent('download')
      await p.click('#photo')
      const path = await (await download).path()
      return (await import('node:fs/promises')).readFile(path)
    }
    let hide = await p.addStyleTag({ content: HIDE })
    await settle(p)
    const start = await p.screenshot()
    const savedStart = await save()
    const meshes = await inMain()
    assert.ok(meshes > 0)
    await hide.evaluate((e) => e.remove())
    await p.click('#map-layers')
    await p.waitForSelector('#map-layers-panel', { state: 'visible' })
    // 행정구역 first: its names are the part of the export that has to go with the layer.
    await p.click('[data-layer="admin"]')
    await p.waitForFunction(() => ys.mapLayers.runtime.state().admin === 'on')
    await p.waitForFunction(() => document.querySelectorAll('#map-labels .ml.on').length > 0)
    assert.equal(await inMain(), 0, 'the buildings leave the main pass while a layer is on')
    await p.evaluate(() => {
      const rt = ys.mapLayers.runtime
      const sync = rt.sync.bind(rt)
      let once = true
      rt.sync = () => {
        if (once) {
          once = false
          throw new Error('test: frame exception')
        }
        return sync()
      }
    })
    await p.waitForFunction(() => Object.values(ys.mapLayers.runtime.state()).every((s) => s === 'off'))
    assert.equal(await inMain(), meshes, 'the buildings are back after the exception')
    // A saved picture after the exception equals the one saved at the start: no names, no lines.
    const afterAbort = await save()
    const exp = await diffCount(p, savedStart, afterAbort)
    assert.equal(exp.n, 0, 'the PNG saved after the exception equals the first PNG: ' + exp.n)
    for (const turn of ['first retry', 'second retry']) {
      if (!(await p.locator('#map-layers-panel').isVisible())) await p.click('#map-layers')
      await p.waitForSelector('#map-layers-panel', { state: 'visible' })
      await p.click('[data-layer="roads"]')
      await p.waitForTimeout(500)
      assert.equal(await inMain(), meshes, 'switching on again (' + turn + '): buildings stay')
      assert.equal(await p.evaluate(() => ys.mapLayers.runtime.state().roads), 'error')
    }
    assert.ok((await p.textContent('[data-layer="roads"] small')).includes('새로 고쳐'))
    await p.keyboard.press('Escape')
    await p.waitForTimeout(4500)
    await p.evaluate(() => {
      document.activeElement?.blur()
      ys.renderer.shadowMap.needsUpdate = true
    })
    hide = await p.addStyleTag({ content: HIDE })
    await settle(p)
    const end = await p.screenshot()
    const d = await diffCount(p, start, end)
    assert.equal(d.n, 0, 'the picture after the exception and a new try equals the start: ' + d.n)
    pass(
      'an exception in the frame leaves the buildings and the start picture, a new try does not hide them',
    )
    assert.deepEqual(
      errors.filter((e) => !/test: frame exception|지도 레이어/.test(e)),
      [],
    )
    await p.close()
  }
  // 14. Two layers switched on at the same moment: the page's shader handler is still the page's own
  // afterwards (the compile used to swap it across awaits and lose it), and once a layer shader failed
  // every later press stays in error without a new report.
  {
    const { page: p, errors } = await open(b, 1440, 900, false, { reducedMotion: 'reduce' })
    await p.evaluate(() => (window.__handler = ys.renderer.debug.onShaderError))
    await p.click('#map-layers')
    await p.waitForSelector('#map-layers-panel', { state: 'visible' })
    await p.evaluate(() => {
      const rt = ys.mapLayers.runtime
      // No await between the two calls: both compiles are in flight together.
      window.__both = Promise.all([rt.set('roads', true), rt.set('transit', true)])
    })
    await p.evaluate(() => window.__both)
    assert.deepEqual(await p.evaluate(() => ys.mapLayers.runtime.state()), {
      roads: 'on',
      admin: 'off',
      transit: 'on',
    })
    assert.ok(
      await p.evaluate(() => ys.renderer.debug.onShaderError === window.__handler),
      'the shader handler of the page is kept after two overlapping compiles',
    )
    pass('two layers switched on together keep the global shader handler')
    await p.close()
    const f = await open(b, 1440, 900, false, { reducedMotion: 'reduce' })
    await f.page.evaluate(() => (window.__handler = ys.renderer.debug.onShaderError))
    await f.page.click('#map-layers')
    await f.page.waitForSelector('#map-layers-panel', { state: 'visible' })
    // Break the ground shader before its first draw: the layer fails at its compile check.
    const failures = await f.page.evaluate(async () => {
      const rt = ys.mapLayers.runtime
      rt.ground.material.fragmentShader = 'void main() { broken'
      const out = []
      for (const id of ['roads', 'transit', 'roads']) {
        try {
          await rt.set(id, true)
          out.push([id, 'on'])
        } catch (e) {
          out.push([id, rt.state()[id], String(e.message).slice(0, 30)])
        }
      }
      return out
    })
    assert.deepEqual(
      failures.map((r) => r.slice(0, 2)),
      [
        ['roads', 'error'],
        ['transit', 'error'],
        ['roads', 'error'],
      ],
      'a failed layer shader keeps every layer in error: ' + JSON.stringify(failures),
    )
    assert.ok(
      await f.page.evaluate(() => ys.renderer.debug.onShaderError === window.__handler),
      'the shader handler of the page is kept after a failed compile',
    )
    pass('a failed layer shader stays failed until reload, the page handler is kept')
    await f.page.close()
  }
  // 15. What hides a line: every solid mesh of the main pass, except vegetation, the ground cover the lines lie on
  // and the faded buildings.
  {
    const { page: p, errors } = await open(b, 1440, 900, false, { reducedMotion: 'reduce' })
    await p.click('#map-layers')
    await p.waitForSelector('#map-layers-panel', { state: 'visible' })
    await p.click('[data-layer="roads"]')
    await p.waitForFunction(() => ys.mapLayers.runtime.state().roads === 'on')
    await p.waitForTimeout(500)
    const r = await p.evaluate(() => {
      const bit = (o) => o.layers.isEnabled(6)
      const by = {}
      const faded = { n: 0, hide: 0 }
      ys.world.scene.traverse((o) => {
        if (!o.isMesh) return
        ;(by[o.name] ||= []).push(bit(o))
      })
      ys.world.buildings.traverse((o) => {
        if (!o.isMesh) return
        faded.n++
        if (bit(o)) faded.hide++
      })
      const all = (n) => (by[n] || []).length > 0 && by[n].every(Boolean)
      const none = (n) => (by[n] || []).length > 0 && by[n].every((x) => !x)
      return {
        hides: [
          'bridges',
          'sports-centre',
          'cooling-and-heating',
          'parked-sedan',
          'road-hardware',
          'viaduct-structure',
        ].filter((n) => !all(n)),
        passes: [
          'canopy-0',
          'streets',
          'trunk-streets',
          'pavement',
          'paint',
          'acoustic-screens',
          'rivers',
        ].filter((n) => !none(n)),
        faded,
      }
    })
    assert.deepEqual(r.hides, [], 'meshes that must hide lines: ' + r.hides)
    assert.deepEqual(r.passes, [], 'meshes that must not hide lines: ' + r.passes)
    assert.ok(
      r.faded.n > 0 && r.faded.hide === 0,
      'faded buildings do not hide lines ' + JSON.stringify(r.faded),
    )
    pass('solid meshes hide lines; vegetation, ground cover, glass and faded buildings do not')
    assert.deepEqual(errors, [])
    await p.close()
  }
  // 15b. A way's own furniture never hides that way's line. Every static solid the depth pass or the lift sees
  // (rt.occluders.statics(): also the ones hidden at a distance, like barrier-trim at the overview) is laid over
  // every line of every layer sampled every 0.25 m or closer along each piece: no face may lie 0..0.5 m above a
  // point, and no lift of 0.5 m or more may be 3 m long or shorter (a jump up and down over a post), except
  // where a way's or boundary's own entry below says what stands there. Entries are keyed by layer, the id of
  // the way (a boundary: its two units), a centre and a tight radius.
  {
    // [layer, way or boundary id, x, z, radius (m), what stands there (checked on the model at that place)]
    const HIDDEN = [
      // The toll plaza (namyangsan-gate): kerbed islands with booths, bollard domes and a stair; a lift is
      // dropped where the solid goes on upward from the lifted level, so the line passes under a booth.
      [
        'roads',
        37377941,
        316.4,
        318.9,
        1.5,
        'toll booth on its island: 0.41 m over the line, the solid goes on up',
      ],
      [
        'roads',
        37377941,
        322,
        323.3,
        1.5,
        'island kerb 2 cm and a bollard dome 0.12 m on it (stepped solid)',
      ],
      [
        'roads',
        37377941,
        325.8,
        326.4,
        1.5,
        'island kerb and a bollard dome 0.15 m on it (stepped solid)',
      ],
      [
        'roads',
        37377941,
        324.75,
        325.55,
        1.2,
        'island kerb edge 2 cm over the line, a dome above it (stepped solid)',
      ],
      [
        'roads',
        37377941,
        328.5,
        328.5,
        1.2,
        'island kerb edge 2 cm over the line, a dome above it (stepped solid)',
      ],
      [
        'roads',
        468186413,
        341.6,
        339.2,
        2,
        'toll booth building with its stair stands on the line (0.46 m)',
      ],
      // Bridges.
      [
        'admin',
        '4833025300|4833031000',
        -360.7,
        183.8,
        2.5,
        'the boundary runs down a river bank under the abutment of the bridge',
      ],
      [
        'admin',
        '4833051000|4833051500',
        945.4,
        -292.3,
        2,
        'the boundary climbs a steep slope and goes under the deck of link 661090806',
      ],
      [
        'roads',
        659444614,
        -612.3,
        -169.9,
        1.5,
        'a bridge parapet foot 0.13 m over a yellow hatch line at the bridge end',
      ],
      // Others.
      [
        'roads',
        488839677,
        258.8,
        -595.2,
        2,
        'the low plinth (0.23 m) of a pavement railing stands on a footway line',
      ],
      [
        'roads',
        494956665,
        928.8,
        -666.1,
        2,
        'a steel guard rail at the road edge, 0.49 m over a line along the kerb',
      ],
      ['roads', 892182617, -105.5, -904.5, 1.5, 'a park bench seat 3 cm over a footpath line'],
    ]
    const SHORT = [
      // A line that crosses a median or a rail at an angle is lifted over it for its width (3 m or less);
      // a line that crosses the slope of a bridge approach climbs with it.
      [
        'roads',
        490344080,
        927.6,
        -231.5,
        2.5,
        'crosses the narrow fence median 1500221270 (6 m long), 0.88 m',
      ],
      [
        'roads',
        1446179077,
        930.2,
        -237.2,
        2.5,
        'crosses the end of the same median, 1.17 m (over a boundary line)',
      ],
      [
        'roads',
        494956665,
        940.9,
        -764.6,
        2.5,
        'a steel guard rail at the road edge: a line along the kerb crosses a post',
      ],
      ['roads', 659474504, 899.8, -145.1, 2.5, 'crosses a steel guard rail through a pavement island'],
      ['roads', 659818714, -190.8, 122.1, 2.5, 'a footbridge deck railing post stands on the line'],
      ['roads', 659909180, -326, -929.2, 2.5, 'crosses the slope of a bridge approach (0.5 m)'],
      ['roads', 666613402, -332.4, -897.2, 2.5, 'crosses the slope of a bridge approach (0.66 m)'],
      ['roads', 666613404, -332.5, -894.5, 2.5, 'crosses the slope of a bridge approach (0.59 m)'],
      ['roads', 5, -238.6, -649.6, 2.5, 'a footway line crosses a plank: a wooden board 0.7 m'],
      ['roads', 469363025, 901.6, -192.2, 2.5, 'crosses the slope of a bridge approach (0.51 m)'],
      ['roads', 659444611, -458.6, -429.3, 2.5, 'end of the median band of way 668874502'],
      ['roads', 659444614, -611.1, -170.2, 2.5, 'crosses the slope of a bridge approach (0.75 m)'],
      ['roads', 661090811, 955.2, -336.8, 2.5, 'crosses the slope of a bridge approach (0.73 m)'],
      ['roads', 275739727, 927.1, -361.2, 2.5, 'crosses the slope of a bridge approach (0.73 m)'],
      ['roads', 37377941, 317.7, 319.9, 2.5, 'toll island: the line climbs over a booth base (0.69 m)'],
      ['roads', 37377941, 323.1, 324.2, 2.5, 'toll island: the line weaves over a bollard dome'],
      ['roads', 37377941, 327, 327.3, 2.5, 'toll island: the line weaves over a bollard dome'],
      ['roads', 37377942, 576.8, 345.1, 2.5, 'crosses the slope of a bridge approach (0.53 m)'],
      ['roads', 37377942, 370.6, 335.9, 2.5, 'toll island: the line climbs over a guard rail (0.71 m)'],
      ['roads', 661085835, 239.9, 235.2, 2.5, 'crosses a steel guard rail at a road end (0.67 m)'],
      [
        'admin',
        '4833025300|4833031000',
        -360.8,
        183.6,
        2.5,
        'the boundary climbs the river bank under the bridge abutment',
      ],
      [
        'admin',
        '4833051000|4833051500',
        945.4,
        -293.3,
        2.5,
        'the boundary climbs a steep slope to the deck of link 661090806',
      ],
    ]
    const { page: p, errors } = await open(b, 1440, 900, false, { reducedMotion: 'reduce' })
    await p.click('#map-layers')
    await p.waitForSelector('#map-layers-panel', { state: 'visible' })
    for (const id of ['roads', 'admin', 'transit']) {
      await p.click(`[data-layer="${id}"]`)
      await p.waitForFunction((id) => ys.mapLayers.runtime.state()[id] === 'on', id, { timeout: 20000 })
    }
    await p.waitForFunction(
      () => {
        const rt = ys.mapLayers.runtime
        rt.occluders.mark(performance.now(), true)
        return ['roads', 'admin', 'transit'].every((id) => rt.clear(rt.slot[id], 400))
      },
      null,
      { timeout: 60000, polling: 200 },
    )
    await p.waitForTimeout(500)
    const r = await p.evaluate(() => {
      const rt = ys.mapLayers.runtime
      const statics = rt.occluders.statics()
      const names = ['roads', 'admin', 'transit']
      // Line points every 0.25 m or closer along every drawn piece.
      const xs = [],
        ys_ = [],
        zs = [],
        layer = []
      const seen = new Set()
      for (const id of names) {
        const g = rt.slot[id].ribbon.mesh.geometry
        const A = g.attributes.aA,
          B = g.attributes.aB
        const add = (x, y, z) => {
          const k = id + Math.round(x * 8) + ',' + Math.round(z * 8) + ',' + Math.round(y * 20)
          if (seen.has(k)) return
          seen.add(k)
          xs.push(x)
          ys_.push(y)
          zs.push(z)
          layer.push(id)
        }
        for (let i = 0; i < A.count; i++) {
          const ax = A.getX(i),
            ay = A.getY(i),
            az = A.getZ(i),
            bx = B.getX(i),
            by = B.getY(i),
            bz = B.getZ(i)
          const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 0.25))
          for (let k = 0; k <= n; k++) {
            const t = k / n
            add(ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t)
          }
        }
      }
      const CELL = 2
      const cells = new Map()
      xs.forEach((x, i) => {
        const key = Math.floor(x / CELL) * 100000 + Math.floor(zs[i] / CELL)
        const l = cells.get(key)
        if (l) l.push(i)
        else cells.set(key, [i])
      })
      const named = (o) => {
        let q = o
        while (q && !q.name) q = q.parent
        return q ? q.name : '?'
      }
      ys.world.scene.updateMatrixWorld(true)
      const hits = []
      let triangles = 0,
        hidden = 0
      const e = new Float64Array(16)
      for (const o of statics) {
        const pos = o.geometry.attributes.position,
          idx = o.geometry.index
        if (!pos) continue
        let vis = true
        for (let q = o; q; q = q.parent) if (!q.visible) vis = false
        if (!vis) hidden++
        const n = idx ? idx.count : pos.count
        const copies = o.isInstancedMesh ? o.count : 1
        const M = o.matrixWorld.clone()
        const name = named(o)
        for (let c = 0; c < copies; c++) {
          if (o.isInstancedMesh) {
            const m = M.clone().multiply(new M.constructor().fromArray(o.instanceMatrix.array, c * 16))
            e.set(m.elements)
          } else e.set(M.elements)
          const P = (i, out) => {
            const x = pos.getX(i),
              y = pos.getY(i),
              z = pos.getZ(i)
            out[0] = e[0] * x + e[4] * y + e[8] * z + e[12]
            out[1] = e[1] * x + e[5] * y + e[9] * z + e[13]
            out[2] = e[2] * x + e[6] * y + e[10] * z + e[14]
          }
          const a = [0, 0, 0],
            b2 = [0, 0, 0],
            c2 = [0, 0, 0]
          for (let t = 0; t + 2 < n; t += 3) {
            P(idx ? idx.getX(t) : t, a)
            P(idx ? idx.getX(t + 1) : t + 1, b2)
            P(idx ? idx.getX(t + 2) : t + 2, c2)
            triangles++
            const d = (b2[2] - c2[2]) * (a[0] - c2[0]) + (c2[0] - b2[0]) * (a[2] - c2[2])
            if (Math.abs(d) < 1e-9) continue
            const x0 = Math.floor(Math.min(a[0], b2[0], c2[0]) / CELL),
              x1 = Math.floor(Math.max(a[0], b2[0], c2[0]) / CELL)
            const z0 = Math.floor(Math.min(a[2], b2[2], c2[2]) / CELL),
              z1 = Math.floor(Math.max(a[2], b2[2], c2[2]) / CELL)
            if ((x1 - x0 + 1) * (z1 - z0 + 1) > 40000) continue
            for (let i = x0; i <= x1; i++)
              for (let j = z0; j <= z1; j++) {
                const l = cells.get(i * 100000 + j)
                if (!l) continue
                for (const k of l) {
                  const l1 = ((b2[2] - c2[2]) * (xs[k] - c2[0]) + (c2[0] - b2[0]) * (zs[k] - c2[2])) / d
                  const l2 = ((c2[2] - a[2]) * (xs[k] - c2[0]) + (a[0] - c2[0]) * (zs[k] - c2[2])) / d
                  if (l1 < -1e-6 || l2 < -1e-6 || 1 - l1 - l2 < -1e-6) continue
                  const dy = l1 * a[1] + l2 * b2[1] + (1 - l1 - l2) * c2[1] - ys_[k]
                  if (dy > 1e-4 && dy < 0.5) hits.push([layer[k], name, xs[k], zs[k], dy, ys_[k]])
                }
              }
          }
        }
      }
      // Lifts of 0.5 m or more that are 3 m long or shorter, in the lifted fields.
      const shorts = []
      for (const id of names) {
        const f = rt.slot[id].field
        for (let k = 0; k + 1 < f.first.length; k++) {
          let i = f.first[k]
          const end = f.first[k + 1]
          while (i < end) {
            if (f.level(i) < 0.5) {
              i++
              continue
            }
            let j = i,
              len = 0
            while (j < end && f.level(j) >= 0.5) {
              if (j > i) len += Math.hypot(f.x[j] - f.x[j - 1], f.z[j] - f.z[j - 1])
              j++
            }
            if (len <= 3) shorts.push([id, '', f.x[i], f.z[i], len, f.level(i), f.y[i]])
            i = j
          }
        }
      }
      // The way or boundary a point belongs to: the nearest road axis at about its level, a boundary by its
      // two units, else the layer's own object.
      const nearest = (layerId, x, z, y) => {
        if (layerId === 'admin') {
          let best = 'admin',
            bd = 40
          for (const l of rt.boundaries.lines) {
            for (let i = 1; i < l.points.length; i++) {
              const [px, pz] = l.points[i - 1],
                [qx, qz] = l.points[i]
              const dx = qx - px,
                dz = qz - pz
              const t = Math.max(
                0,
                Math.min(1, ((x - px) * dx + (z - pz) * dz) / (dx * dx + dz * dz || 1)),
              )
              const dd = Math.hypot(px + dx * t - x, pz + dz * t - z)
              if (dd < bd) {
                bd = dd
                best = l.between.join('|')
              }
            }
          }
          return best
        }
        let best = layerId === 'transit' ? 'rail' : '?',
          bd = 25
        for (const r of ys.data.city.roads) {
          const q = r.points
          for (let i = 1; i < q.length; i++) {
            const dx = q[i][0] - q[i - 1][0],
              dz = q[i][2] - q[i - 1][2]
            const t = Math.max(
              0,
              Math.min(1, ((x - q[i - 1][0]) * dx + (z - q[i - 1][2]) * dz) / (dx * dx + dz * dz || 1)),
            )
            const dd = Math.hypot(q[i - 1][0] + dx * t - x, q[i - 1][2] + dz * t - z)
            const lv = q[i - 1][1] + (q[i][1] - q[i - 1][1]) * t
            if (dd < bd && Math.abs(lv - y) < 3) {
              bd = dd
              best = r.id
            }
          }
        }
        return best
      }
      // Clusters of 3 m cells, with the way of their first point.
      const cluster = (list, key) => {
        const m = new Map()
        for (const h of list) {
          const [l, , x, z] = key(h)
          const k = l + Math.round(x / 3) + ',' + Math.round(z / 3)
          const c = m.get(k)
          if (c) c.n++
          else m.set(k, { l, x, z, n: 1, h })
        }
        return [...m.values()].map((c) => ({ ...c, way: nearest(c.l, c.x, c.z, c.h[c.h.length - 1]) }))
      }
      return {
        points: xs.length,
        triangles,
        meshes: statics.length,
        hiddenMeshes: hidden,
        hits: hits.length,
        hitClusters: cluster(hits, (h) => h).map(({ l, x, z, n, way, h }) => [
          l,
          way,
          x,
          z,
          h[1],
          h[4],
          n,
        ]),
        shorts: shorts.length,
        shortClusters: cluster(shorts, (h) => h).map(({ l, x, z, n, way, h }) => [
          l,
          way,
          x,
          z,
          h[4],
          h[5],
          n,
        ]),
      }
    })
    const within = (list, [l, way, x, z]) =>
      list.some(([al, aw, ax, az, rad]) => al === l && aw === way && Math.hypot(ax - x, az - z) <= rad)
    const badHits = r.hitClusters.filter((c) => !within(HIDDEN, c))
    const badShorts = r.shortClusters.filter((c) => !within(SHORT, c))
    console.log(
      '   points',
      r.points,
      'triangles',
      r.triangles,
      'meshes',
      r.meshes,
      '(hidden at this view:',
      r.hiddenMeshes + ')',
      'faces 0..0.5 m over a point:',
      r.hits,
      'in',
      r.hitClusters.length,
      'places; short lifts:',
      r.shorts,
      'in',
      r.shortClusters.length,
      'places',
    )
    assert.ok(
      r.points > 100000 && r.triangles > 1000000 && r.meshes > 30,
      JSON.stringify(r).slice(0, 300),
    )
    assert.ok(r.hiddenMeshes > 0, 'the check includes meshes hidden at this distance')
    const show = (list) =>
      list.map(([l, way, x, z, what, v, n]) => [
        l,
        way,
        +x.toFixed(1),
        +z.toFixed(1),
        what,
        +v.toFixed(2),
        n,
      ])
    assert.deepEqual(show(badHits), [], 'line points under a static solid less than 0.5 m above them')
    assert.deepEqual(
      show(badShorts),
      [],
      'lifts of 0.5 m or more and 3 m or shorter (a jump over a post)',
    )
    const unused = [...HIDDEN, ...SHORT].filter(
      ([l, way, x, z, rad]) =>
        !r.hitClusters
          .concat(r.shortClusters)
          .some((c) => c[0] === l && c[1] === way && Math.hypot(c[2] - x, c[3] - z) <= rad),
    )
    assert.deepEqual(
      unused.map((u) => u.slice(0, 4)),
      [],
      'allow entries that no longer match anything',
    )
    pass(
      'no static solid lies 0..0.5 m above a line point and no short lift stands over a post, except the listed places',
    )
    assert.deepEqual(errors, [])
    await p.close()
  }
  // 15d. A failure while the lines are lifted (the mark of the occluders, the buildings' fade) belongs to the
  // layer: the row turns to error with its text and never stays loading, and the next press works.
  {
    const { page: p, errors } = await open(b, 1440, 900, false, { reducedMotion: 'reduce' })
    await p.click('#map-layers')
    await p.waitForSelector('#map-layers-panel', { state: 'visible' })
    await p.waitForFunction(() => !!ys.mapLayers.runtime)
    const row = '[data-layer="roads"]'
    const state = () => p.evaluate(() => ys.mapLayers.runtime.state().roads)
    for (const [what, patch] of [
      ['the occluder mark', (rt, f) => (rt.occluders.mark = f)],
      ['the ghost engage', (rt, f) => (rt.ghost.engage = f)],
    ]) {
      const kept = await p.evaluate((what) => {
        const rt = ys.mapLayers.runtime
        window.__kept = [rt.occluders.mark, rt.ghost.engage]
        const boom = () => {
          throw new Error('injected: ' + what)
        }
        if (what === 'the occluder mark') rt.occluders.mark = boom
        else rt.ghost.engage = boom
        return true
      }, what)
      assert.ok(kept)
      await p.click(row)
      await p.waitForFunction(() => ys.mapLayers.runtime.state().roads !== 'loading', null, {
        timeout: 15000,
      })
      assert.equal(await state(), 'error', what + ': the row turns to error')
      assert.equal(await p.getAttribute(row, 'aria-checked'), 'false')
      assert.equal(await p.getAttribute(row, 'aria-busy'), null, 'not busy')
      const note = await p.textContent(`${row} small`)
      assert.ok(/불러오지 못했습니다/.test(note), 'the failure text shows: ' + note)
      assert.equal(await p.evaluate(() => ys.mapLayers.runtime.slot.roads.target), 0)
      // Mended: the next press turns it on, and a third one turns it off.
      await p.evaluate(() => {
        const rt = ys.mapLayers.runtime
        ;[rt.occluders.mark, rt.ghost.engage] = window.__kept
      })
      await p.click(row)
      await p.waitForFunction(() => ys.mapLayers.runtime.state().roads === 'on', null, {
        timeout: 15000,
      })
      await p.click(row)
      await p.waitForFunction(() => ys.mapLayers.runtime.state().roads === 'off', null, {
        timeout: 5000,
      })
    }
    pass('a failure while the lines are lifted turns the row to error, never leaves it loading')
    assert.deepEqual(
      errors.filter((e) => !/injected/.test(e)),
      [],
    )
    await p.close()
  }
  // 15e. Reduced motion, a still view, the sim paused: a solid that arrives late (a distant scenery mesh) is
  // marked within two seconds, the lines are lifted over it, and the lifted lines are painted without input.
  {
    const { page: p, errors } = await open(b, 1440, 900, false, { reducedMotion: 'reduce' })
    await p.click('#map-layers')
    await p.waitForSelector('#map-layers-panel', { state: 'visible' })
    await p.click('[data-layer="roads"]')
    await p.waitForFunction(() => ys.mapLayers.runtime.state().roads === 'on', null, { timeout: 20000 })
    await p.keyboard.press('Escape')
    await p.evaluate(() => (ys.world.sim.paused = true))
    await p.waitForTimeout(3500)
    const before = await p.evaluate(async () => {
      const rt = ys.mapLayers.runtime
      const f = rt.slot.roads.field
      // A road sample on its own level with nothing over it, far from other solids.
      let at = -1
      for (let i = 1000; i < f.x.length - 1 && at < 0; i += 997)
        if (f.level(i) === 0 && !f.last[i] && !f.last[i + 1] && Math.abs(f.y[i]) < 40) at = i
      const url = performance
        .getEntriesByType('resource')
        .map((e) => e.name)
        .find((n) => /\/deps\/three\.js/.test(n))
      const T = await import(url)
      window.__slab = { x: f.x[at], y: f.y[at], z: f.z[at], T }
      const geometry = new T.BoxGeometry(1.6, 0.3, 1.6)
      const m = new T.Mesh(geometry, new T.MeshLambertMaterial())
      m.name = 'late-slab'
      // Its top lies 0.3 m over the line, its centre on the sample.
      m.position.set(f.x[at], f.y[at] + 0.15, f.z[at])
      m.updateMatrixWorld(true)
      window.__draws = 0
      const draw = rt.draw.bind(rt)
      rt.draw = (...a) => {
        window.__draws++
        return draw(...a)
      }
      window.__t0 = performance.now()
      window.__before = {
        statics: rt.occluders.statics().length,
        draws: window.__draws,
        level: f.level(at),
      }
      ys.world.scene.add(m)
      window.__at = at
      return window.__before
    })
    // No input from here on.
    await p.waitForFunction(() => ys.mapLayers.runtime.slot.roads.field.level(window.__at) > 0, null, {
      timeout: 6000,
      polling: 50,
    })
    const took = await p.evaluate(() => performance.now() - window.__t0)
    await p.waitForTimeout(400)
    const after = await p.evaluate(() => {
      const rt = ys.mapLayers.runtime
      const { x, y, z } = window.__slab
      const g = rt.slot.roads.ribbon.mesh.geometry
      const A = g.attributes.aA,
        B = g.attributes.aB
      // The painted pieces under the slab's centre: the highest point of any piece within 0.4 m of it.
      let top = -Infinity
      for (let i = 0; i < A.count; i++) {
        const ax = A.getX(i),
          az = A.getZ(i),
          dx = B.getX(i) - ax,
          dz = B.getZ(i) - az
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
        if (Math.hypot(ax + dx * t - x, az + dz * t - z) < 0.4)
          top = Math.max(top, A.getY(i) + (B.getY(i) - A.getY(i)) * t)
      }
      return { top, y, draws: window.__draws, statics: rt.occluders.statics().length }
    })
    assert.ok(
      took < 2800,
      'the late solid is lifted over within about two seconds: ' + Math.round(took) + ' ms',
    )
    assert.equal(after.statics, before.statics + 1, 'the late solid is in the static list')
    assert.ok(
      after.top >= after.y + 0.3 + 0.05,
      'the painted lines are the lifted ones: ' + JSON.stringify(after),
    )
    assert.ok(after.draws > before.draws, 'a still view is painted again after the swap')
    // Settled: not painted again every two seconds.
    const d0 = await p.evaluate(() => window.__draws)
    await p.waitForTimeout(5000)
    const d1 = await p.evaluate(() => window.__draws)
    assert.ok(d1 - d0 <= 1, 'a settled view is not painted every two seconds: ' + (d1 - d0))
    pass(
      'a late solid lifts the lines within two seconds and a still view paints it; a settled view stays quiet',
    )
    assert.deepEqual(errors, [])
    await p.close()
  }
  // 15c. A solid clipped by a plane (a subway car at a tunnel portal) hides a line only where it is not clipped.
  {
    const { page: p, errors } = await open(b, 1440, 900, false, { reducedMotion: 'reduce' })
    const r = await p.evaluate(async () => {
      const url = performance
        .getEntriesByType('resource')
        .map((e) => e.name)
        .find((n) => /\/deps\/three\.js/.test(n))
      const T = await import(url)
      const { Occluders } = await import('/src/layers/occluders.ts')
      const renderer = ys.renderer
      const scene = new T.Scene()
      const box = new T.Mesh(
        new T.BoxGeometry(10, 2, 10),
        new T.MeshBasicMaterial({
          color: 0xffffff,
          clippingPlanes: [new T.Plane(new T.Vector3(1, 0, 0), 0)],
        }),
      )
      scene.add(box)
      const cam = new T.OrthographicCamera(-10, 10, 10, -10, 0.1, 50)
      cam.position.set(0, 20, 0)
      cam.lookAt(0, 0, 0)
      cam.updateMatrixWorld(true)
      scene.updateMatrixWorld(true)
      // A red quad on the ground under the box stands for a line.
      const quad = new T.Scene()
      const q = new T.Mesh(new T.PlaneGeometry(20, 20), new T.MeshBasicMaterial({ color: 0xff0000 }))
      q.rotation.x = -Math.PI / 2
      q.position.y = -0.5
      quad.add(q)
      const target = new T.WebGLRenderTarget(64, 64)
      const prev = {
        t: renderer.getRenderTarget(),
        a: renderer.autoClear,
        l: renderer.localClippingEnabled,
      }
      renderer.localClippingEnabled = true
      renderer.setRenderTarget(target)
      renderer.autoClear = true
      renderer.clear()
      renderer.autoClear = false
      const occ = new Occluders(scene, () => false)
      occ.mark(0, true)
      occ.draw(renderer, scene, cam, 0)
      renderer.render(quad, cam)
      const px = new Uint8Array(4)
      // The box covers x -5..5; the plane x >= 0 keeps the half at x < 0 clipped away (normal +x, constant 0
      // keeps what is at x >= -0 ... read both halves).
      const read = (sx) => {
        renderer.readRenderTargetPixels(target, sx, 32, 1, 1, px)
        return px[0]
      }
      const out = {
        left: read(24),
        right: read(40),
        bit: [box.layers.isEnabled(5), box.layers.isEnabled(6)],
      }
      renderer.setRenderTarget(prev.t)
      renderer.autoClear = prev.a
      renderer.localClippingEnabled = prev.l
      occ.dispose()
      target.dispose()
      return out
    })
    // The plane keeps x >= 0 (a point is clipped when its signed distance is negative): the right half of the
    // image is where the box exists and hides the red quad, the left half is clipped and shows it.
    assert.ok(r.left > 200, 'the clipped half hides nothing: ' + JSON.stringify(r))
    assert.ok(r.right < 50, 'the unclipped half hides the line: ' + JSON.stringify(r))
    assert.deepEqual(
      r.bit,
      [true, false],
      'the clipped solid has its own depth bit only: ' + JSON.stringify(r),
    )
    pass('a clipped solid hides a line only where it is not clipped')
    assert.deepEqual(errors, [])
    await p.close()
  }
  // 16. Walking: no name sits on a person close to the camera (a district name used to stand on the head).
  {
    const { page: p, errors } = await open(b, 390, 844, true, { reducedMotion: 'reduce' })
    await p.click('#map-layers')
    await p.waitForSelector('#map-layers-panel', { state: 'visible' })
    for (const id of ['roads', 'admin', 'transit']) {
      await p.click(`[data-layer="${id}"]`)
      await p.waitForFunction((id) => ys.mapLayers.runtime.state()[id] === 'on', id, { timeout: 15000 })
    }
    await p.keyboard.press('Escape')
    await p.click('text=탐색')
    await p.waitForTimeout(800)
    await p.click('text=강변 산책')
    await p.waitForTimeout(3500)
    const r = await p.evaluate(() => {
      const cam = ys.c.active
      const boxes = []
      for (const v of ys.world.crowd.visible) {
        if (!v.shown || v.position.distanceTo(cam.position) > 14) continue
        const proj = (y) => {
          const q = v.position.clone()
          q.y += y
          q.project(cam)
          return [(q.x * 0.5 + 0.5) * innerWidth, (-q.y * 0.5 + 0.5) * innerHeight, q.z]
        }
        const head = proj(1.9 * v.walker.scale),
          foot = proj(0)
        if (head[2] > 1 || foot[2] > 1) continue
        const half = Math.abs(foot[1] - head[1]) * 0.3
        boxes.push([head[0] - half, head[1], head[0] + half, foot[1]])
      }
      const names = [...document.querySelectorAll('#map-labels .ml.on')].map((e) => {
        const q = e.getBoundingClientRect()
        return [e.textContent, q.left, q.top, q.right, q.bottom]
      })
      const hit = names.filter(([, l, t, r, b]) =>
        boxes.some((x) => l < x[2] && r > x[0] && t < x[3] && b > x[1]),
      )
      return { people: boxes.length, names: names.length, hit: hit.map((h) => h[0]) }
    })
    assert.ok(r.people > 0, 'a person is close to the camera ' + JSON.stringify(r))
    assert.deepEqual(r.hit, [], 'names on a figure: ' + JSON.stringify(r))
    pass('no name stands on a person close to the camera while walking')
    assert.deepEqual(errors, [])
    await p.close()
  }
} finally {
  await b.close()
}
