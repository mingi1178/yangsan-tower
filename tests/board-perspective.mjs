import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import { launch, open } from './browser.mjs'

const b = await launch()
const report = []
try {
  for (const touch of [false, true]) {
    const [width, height] = touch ? [390, 844] : [1440, 900]
    const { page: p, errors } = await open(b, width, height, touch, { reducedMotion: 'reduce' })
    const result = await p.evaluate(async () => {
      const { c, world: w, explorer: e } = ys
      const idle = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      const project = (point) => {
        const s = point.clone().project(c.active)
        return [(s.x + 1) * c.w * 0.5, (1 - s.y) * c.h * 0.5]
      }
      const check = (test, msg) => {
        if (!test) throw Error(msg)
      }
      const capture = () => [...c.active.matrixWorld.elements, ...c.active.projectionMatrix.elements]
      const initial = c.active === c.board && c.preset === 'all'
      let zoomError = 0,
        anchors = 0,
        maxReturn = 0
      const rows = []
      for (const { id } of c.views.presets) {
        c.go(id, true)
        await idle()
        const plan = id === 'plan'
        check(c.active === (plan ? c.ortho : c.board), 'projection ' + id)
        const centre = c.state.center,
          lens = c.active
        // Compare two equal horizontal rulers separated by a quarter of
        // the camera distance, independently of Three's camera class.
        const size = (depth) =>
          [0, 0.061]
            .map((dx) => {
              const pos = centre
                .clone()
                .set(dx * c.state.width, 0, depth * lens.position.distanceTo(centre))
                .applyQuaternion(lens.quaternion)
                .add(centre)
              return project(pos)[0]
            })
            .reduce((a, b) => b - a)
        const ratio = size(0.25) / size(0)
        check(Math.abs(ratio - (plan ? 1 : 4 / 3)) < 1e-7, 'depth scale ' + id)
        const times = []
        for (let i = 1; i <= 5; i++)
          for (let j = 1; j <= 3; j++) {
            c.go(id, true)
            const x = (c.w * i) / 6,
              y = (c.h * j) / 4,
              t = performance.now()
            const hit = c.findPivot(x, y)?.clone()
            times.push(performance.now() - t)
            if (!hit) continue
            anchors++
            for (const scale of [0.79, 0.21]) {
              c.zoom(scale, x, y)
              const [u, v] = project(hit)
              zoomError = Math.max(zoomError, Math.hypot(u - x, v - y))
            }
          }
        c.go(id, true)
        const before = capture()
        const vehicle = w.traffic.choices()[0].car
        await e.enter('drive', vehicle.id)
        e.tick(0.02)
        check(c.active === c.perspective && e.tracking === vehicle.id, 'vehicle ' + id)
        e.exit()
        c.tick(0.12)
        check(c.active === lens && w.terrain.base.visible && c.preset === id, 'return ' + id)
        maxReturn = Math.max(maxReturn, ...capture().map((v, i) => Math.abs(v - before[i])))
        rows.push({
          id,
          ratio: +ratio.toFixed(4),
          averagePickMs: +(times.reduce((a, b) => a + b) / times.length).toFixed(2),
        })
      }
      let samples = 0,
        collisions = 0,
        centreError = 0
      const sites = [
        [18.2, 116, 6.95],
        [34.8, 1.3, -5.56],
        [-152.1, 58, 174.6],
        [-133.5, 19, 117.43],
        [-440, 10.92, 120],
        [-231, 0, -48],
        [166, 3, 24],
        [-134, -2, -436],
      ]
      c.go('tower', true)
      for (const site of sites) {
        c.state.center.fromArray(site)
        for (const width of [24, 46, 112, 244])
          for (const alt of [7, 15, 24, 37, 65])
            for (let yaw = 0; yaw < 360; yaw += 5) {
              c.state.width = width
              c.state.pitch = (alt * Math.PI) / 180
              c.state.yaw = (yaw * Math.PI) / 180
              c.apply()
              const eye = c.active.position
              samples++
              if (w.obstacles.sweep(eye, eye, 0.37, true) < 1) collisions++
              const [x, y] = project(c.state.center)
              centreError = Math.max(centreError, Math.hypot(x - c.w / 2, y - c.h / 2))
            }
      }
      return {
        width: c.w,
        height: c.h,
        initial,
        rows,
        anchors,
        zoomError,
        maxReturn,
        samples,
        collisions,
        centreError,
      }
    })
    console.log(JSON.stringify(result))
    report.push(result)
    assert.equal(result.initial, true)
    assert.ok(result.anchors > 39)
    assert.equal(result.collisions, 0)
    assert.ok(result.zoomError < 0.01)
    assert.ok(result.maxReturn < 1e-7 && result.centreError < 0.001)
    assert.deepEqual(errors, [])
    await p.close()
  }
  if (process.env.REPORT) await fs.writeFile(process.env.REPORT, JSON.stringify(report, null, 2) + '\n')
} finally {
  await b.close()
}
