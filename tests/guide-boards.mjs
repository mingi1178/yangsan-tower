import { launch, open } from './browser.mjs'
import assert from 'node:assert/strict'
// The six direction boards (T03 방향 표지) must hang 5 m over what the roads are drawn as, and stand off them.
// The node test checks the scene data; this one casts rays at the meshes that are really drawn.
const b = await launch()
try {
  const { page: p, errors } = await open(b, 1200, 800)
  const r = await p.evaluate(() => {
    const { world: w, c } = ys
    const roads = ['streets', 'trunk-streets'].map((n) => w.scene.getObjectByName(n)).filter(Boolean)
    const named = roads.length
    const boards = w.furniture.boards
    const down = new c.ray.ray.direction.constructor(0, -1, 0)
    const from = new c.ray.ray.origin.constructor()
    const below = (x, y, z) => {
      c.ray.set(from.set(x, y, z), down)
      return c.ray.intersectObjects(roads, false)[0]
    }
    let least = Infinity,
      samples = 0,
      hits = 0,
      perBoard = {},
      closest = Infinity
    const bad = []
    for (const o of boards) {
      perBoard[o.key] = 0
      for (const f of o.faces) {
        for (let i = 0; i <= 4; i++) {
          const t = i / 4
          const x = f.a[0] + (f.s[0] - f.a[0]) * t,
            y = f.a[1],
            z = f.a[2] + (f.s[2] - f.a[2]) * t
          const hit = below(x, y - 0.002, z)
          samples++
          if (hit) (hits++, perBoard[o.key]++)
          if (hit) least = Math.min(least, y - hit.point.y)
          if (hit && y - hit.point.y < 4.99) bad.push(`${f.name} ${(y - hit.point.y).toFixed(2)}`)
        }
      }
      for (const s of o.overhead) {
        for (let i = 0; i <= 8; i++) {
          const t = i / 8
          const x = s.a[0] + (s.b[0] - s.a[0]) * t,
            y = s.a[1] + (s.b[1] - s.a[1]) * t,
            z = s.a[2] + (s.b[2] - s.a[2]) * t
          const hit = below(x, y - 0.002, z)
          samples++
          if (hit) (hits++, perBoard[o.key]++)
          if (hit) least = Math.min(least, y - hit.point.y)
          if (hit && y - hit.point.y < 4.99)
            bad.push(`${o.key} overhead ${(y - hit.point.y).toFixed(2)}`)
        }
      }
      for (const f of o.feet) {
        const hit = below(f.at[0], f.at[1] + 1, f.at[2])
        if (hit) closest = Math.min(closest, hit.distance)
        if (hit && hit.distance < 2) bad.push(`${o.key} foot on road ${hit.distance.toFixed(2)}`)
      }
    }
    let sheets = 0,
      more = 0
    w.scene.traverse((o) => {
      if (o.name === 'guide-boards') sheets++
      if (o.name === 'guide-boards-more') more++
    })
    return {
      boards: boards.map((o) => o.key),
      faces: boards.reduce((n, o) => n + o.faces.length, 0),
      samples,
      hits,
      perBoard,
      named,
      least,
      closest,
      bad,
      sheets,
      more,
    }
  })
  console.log(
    'guide boards',
    r.boards.join(' '),
    'faces',
    r.faces,
    'samples',
    r.samples,
    'road hits',
    r.hits,
    'least clearance',
    r.least.toFixed(2),
    'foot to road',
    r.closest,
  )
  assert.deepEqual(r.bad, [])
  // a test that measures nothing passes anything
  assert.equal(r.named, 2, 'the road meshes streets and trunk-streets are not both found')
  assert.ok(Number.isFinite(r.least), 'no ray hit a road under any board')
  for (const k of r.boards) assert.ok(r.perBoard[k] > 0, `no ray hit a road under ${k}`)
  assert.equal(r.sheets, 1)
  assert.equal(r.more, 0, 'the faces spilled onto a second sheet')
  assert.equal(r.faces, 12)
  assert.deepEqual(errors, [])
  console.log('guide boards ok')
} finally {
  await b.close()
}
