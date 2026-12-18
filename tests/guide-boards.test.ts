import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { gridHeight, type City, type Network } from '../src/model'
import { Traffic } from '../src/sim/traffic'
import { BOARDS, type Cell, type Face } from '../src/world/guideBoardData'
import { crossesBox, placeBoards } from '../src/world/guideBoards'
import { Path } from '../src/sim/path'
import { move } from '../src/world/transport'
import { OUTER_SCREEN, outerScreenLine } from '../src/world/screens'
import { roadFrame, type SurveyedRoad } from '../src/world/surveyedRoad'

const grid = Uint8Array.from(gunzipSync(readFileSync('public/scene/height.bin.gz')))
const height = gridHeight(new Int16Array(grid.buffer))
const city: City = JSON.parse(gunzipSync(readFileSync('public/scene/city.json.gz')).toString())
const net: Network = JSON.parse(readFileSync('public/scene/mobility.json', 'utf8'))

/** What each board says, copied from the street-view readings (docs/street-review.md, T03 방향 표지). */
const SAID: Record<string, string[]> = {
  ne1: ['35', '남양산', 'S.Yangsan', '150m', '3', '남양산'],
  sw1: [
    '서(W)',
    '551',
    '(서)부산 대구',
    'W.Busan Daegu',
    '물금',
    'Mulgeum',
    '남양산',
    'S.Yangsan',
    '35',
    '500m',
    '3',
    '남양산',
  ],
  south1: ['부산', 'Busan', '호포역', 'Hopo Stn', '35', '551', '남양산IC', 'S.Yangsan IC', '300m'],
  north1: ['551', '남양산IC', 'S.Yangsan IC', '35', '경주', 'Gyeongju', '양산시청'],
  'west-in': [
    '물금',
    '양산역',
    '양산역로',
    'Yangsanyeok-ro',
    '양산타워',
    '미래디자인융합센터',
    '양산경찰서',
  ],
  sapa: ['양산역', '시청', '삽량초등학교', '양산역로', 'Yangsanyeok-ro', '양산타워'],
}
const faces = (b: (typeof BOARDS)[number]): Face[] => [...b.panels, ...b.plates]
const said = (c: Cell) =>
  c.kind === 'text'
    ? [c.text]
    : c.kind === 'national' || c.kind === 'expressway'
      ? [c.number]
      : c.kind === 'exit'
        ? [c.number, c.name]
        : []
/** The box a cell occupies on its face (m), or undefined when it paints nothing. */
function box(c: Cell): [number, number, number, number] | undefined {
  switch (c.kind) {
    case 'text':
    case 'chevron':
    case 'rail':
      return [c.x[0], c.y[0], c.x[1], c.y[1]]
    case 'arrow': {
      // the tip, the two corners of the head and the shaft's corners
      const [tx, ty] = c.path[c.path.length - 1],
        [px, py] = c.path[c.path.length - 2]
      const len = Math.hypot(tx - px, ty - py)
      const dx = (tx - px) / len,
        dy = (ty - py) / len
      const bx = tx - dx * c.length,
        by = ty - dy * c.length
      const pts = [
        [tx, ty],
        [bx - dy * (c.head / 2), by + dx * (c.head / 2)],
        [bx + dy * (c.head / 2), by - dx * (c.head / 2)],
        ...c.path.slice(0, -1).flatMap(([x, y], i) => {
          // butt ends: the stroke widens across its segment only
          const [nx, ny] = c.path[i + 1]
          const l = Math.hypot(nx - x, ny - y)
          const ox = (-(ny - y) / l) * (c.width / 2),
            oy = ((nx - x) / l) * (c.width / 2)
          return [
            [x - ox, y - oy],
            [x + ox, y + oy],
          ]
        }),
      ]
      return [
        Math.min(...pts.map((p) => p[0])),
        Math.min(...pts.map((p) => p[1])),
        Math.max(...pts.map((p) => p[0])),
        Math.max(...pts.map((p) => p[1])),
      ]
    }
    case 'ring':
      return [c.at[0] - c.r, c.at[1] - c.r, c.at[0] + c.r, c.at[1] + c.r]
    case 'national':
    case 'expressway':
      return [c.at[0] - c.w / 2, c.at[1] - c.h / 2, c.at[0] + c.w / 2, c.at[1] + c.h / 2]
    default:
      return undefined
  }
}

test('The six boards are exactly the six that survive the street-view check', () => {
  assert.deepEqual(BOARDS.map((b) => b.key).sort(), [
    'ne1',
    'north1',
    'sapa',
    'south1',
    'sw1',
    'west-in',
  ])
})

test('Every word and number on a board is one that was read, and nothing invented stays', () => {
  for (const b of BOARDS) {
    const got = faces(b).flatMap((f) => f.cells.flatMap(said))
    assert.deepEqual([...got].sort(), [...SAID[b.key]].sort(), b.key)
    for (const text of got) {
      assert.ok(!/[↗↶↑←→]/.test(text), `${b.key}: '${text}' has an arrow character`)
      for (const bad of [
        'Nam-Yangsan',
        'Yangsan Station',
        'Yangsan City Hall',
        '100m',
        '160m',
        '300 m',
      ])
        assert.notEqual(text, bad, `${b.key}: '${bad}' was never read`)
    }
  }
})

test('Cells lie inside their face, and every blank says why', () => {
  for (const b of BOARDS)
    for (const f of faces(b))
      for (const c of f.cells) {
        if (c.kind === 'blank') {
          assert.ok(c.why.length > 3, `${b.key}: a blank without a reason`)
          continue
        }
        const q = box(c)
        if (!q) continue
        assert.ok(
          q[0] >= 0.04 - 1e-9 &&
            q[1] >= 0.04 - 1e-9 &&
            q[2] <= f.w - 0.04 + 1e-9 &&
            q[3] <= f.h - 0.04 + 1e-9,
          `${b.key}: ${c.kind} ${JSON.stringify(q)} leaves the ${f.w} x ${f.h} m face`,
        )
      }
})

test('Text cells on one face never touch each other', () => {
  for (const b of BOARDS)
    for (const f of faces(b)) {
      const texts = f.cells.filter((c) => c.kind === 'text')
      for (let i = 0; i < texts.length; i++)
        for (let j = i + 1; j < texts.length; j++) {
          const p = box(texts[i])!,
            q = box(texts[j])!
          const apart = p[2] + 0.05 <= q[0] || q[2] + 0.05 <= p[0] || p[3] <= q[1] || q[3] <= p[1]
          assert.ok(apart, `${b.key}: '${said(texts[i])}' and '${said(texts[j])}' touch or overlap`)
        }
    }
})

test('Every board is built from the scene: 5 m over the roads, off the carriageway, sw1 spans both roads', () => {
  const { placed, skipped } = placeBoards(city, new Traffic(net, 0).lanes, height)
  assert.deepEqual(skipped, [], 'a board could not be placed in the scene')
  assert.equal(placed.length, 6)
  for (const p of placed) {
    assert.ok(Number.isFinite(p.clearance), `${p.key}: nothing was measured under the board`)
    assert.ok(p.clearance >= 5 - 0.01, `${p.key}: ${p.clearance} m over the road`)
    assert.ok(p.offRoad >= 0.05, `${p.key}: a foot ${p.offRoad} m from the road`)
    // ne1 hangs on a wall and has no foot: nothing is measured, so offRoad stays Infinity there
    if (p.key !== 'ne1')
      assert.ok(Number.isFinite(p.offRoad), `${p.key}: no foot was measured against the road`)
  }
  const sw1 = placed.find((p) => p.key === 'sw1')!
  assert.equal(sw1.faces.length, 3)
  assert.equal(sw1.feet.length, 2)
  const [b, a] = sw1.feet.map((f) => f.at)
  assert.ok(Math.hypot(a[0] - b[0], a[2] - b[2]) > 17, 'the leg stands beyond both roads')
  // the outer leg stands on the bracket that hangs off the deck edge, whole footprint over it
  const dir = move([0, 0, 0], sw1.ang, 0, 0, 1)
  const across = move([0, 0, 0], sw1.ang, 1, 0, 0)
  const brackets = sw1.draw.prims.filter((q) => q.t === 'box' && q.color === 0xa9aaa3 && q.w === 0.5)
  assert.equal(brackets.length, 1)
  const br = brackets[0] as Extract<(typeof brackets)[number], { t: 'box' }>
  const dx = a[0] - br.p[0],
    dz = a[2] - br.p[2]
  const leg = sw1.feet[1].r
  assert.ok(
    Math.abs(dx * dir[0] + dz * dir[2]) + leg <= br.d / 2 + 1e-6,
    'leg A runs off the bracket (along)',
  )
  assert.ok(
    Math.abs(dx * across[0] + dz * across[2]) + leg <= br.w / 2 + 1e-6,
    'leg A runs off the bracket (across)',
  )
  assert.ok(Math.abs(a[1] - (br.p[1] + br.h / 2)) < 1e-6, 'leg A does not stand on the bracket top')
  const ne1 = placed.find((p) => p.key === 'ne1')!
  const wall = BOARDS.find((b) => b.key === 'ne1')!
  const r = city.roads.find((q) => q.id === wall.way)!
  const j = roadFrame(r as SurveyedRoad).segment(new Path(r.points).project(wall.at[0], wall.at[1]))
  const [P, Q] = outerScreenLine(r, j)
  // the right edge of the panel, seen from the road, is the one nearer the screen
  const edge = ne1.faces[0].s
  const side = (Q[2] - P[2]) * (edge[0] - P[0]) - (Q[0] - P[0]) * (edge[2] - P[2])
  const len = Math.hypot(Q[0] - P[0], Q[2] - P[2])
  // the road side of the screen is where the surveyed point of the board stands: the face must be on that side
  const roadSide = (Q[2] - P[2]) * (wall.at[0] - P[0]) - (Q[0] - P[0]) * (wall.at[1] - P[2])
  assert.ok(roadSide !== 0 && side !== 0, 'ne1: a point lies on the screen line')
  const dist = (Math.sign(roadSide) * side) / len
  assert.ok(dist >= 0.15 - 1e-6, `ne1: the face stands ${dist} m on the road side of the screen line`)
  assert.ok(OUTER_SCREEN.ways.includes(wall.way))
})

test('A long road of two points that passes under a board is still one of the roads near it', () => {
  assert.ok(
    crossesBox([-500, 0, 0], [500, 0, 0], 0, 0, 60),
    'a segment through the box with both ends outside',
  )
  assert.ok(!crossesBox([-500, 0, 100], [500, 0, 100], 0, 0, 60), 'a segment beside the box')
  assert.ok(!crossesBox([100, 0, 100], [200, 0, 200], 0, 0, 60), 'a segment away from the box')
  const lanes = new Traffic(net, 0).lanes
  const face = placeBoards(city, lanes, height).placed.find((p) => p.key === 'ne1')!.faces[0]
  const [x, y, z] = face.a
  const own = city.roads.find((q) => q.id === BOARDS.find((b) => b.key === 'ne1')!.way)!
  // a straight road 800 m long, both ends far outside the 60 m box, 4 m under the panel's lower corner
  const across = {
    ...own,
    id: -1,
    tunnel: false,
    points: [
      [x - 400, y - 4, z],
      [x + 400, y - 4, z],
    ],
  }
  const r = placeBoards({ ...city, roads: [...city.roads, across] } as City, lanes, height)
  const ne1 = r.skipped.find((k) => k.key === 'ne1')
  assert.ok(ne1 && /over way -1/.test(ne1.reason), 'ne1 is left out for the road under it')
  assert.ok(!r.placed.some((p) => p.key === 'ne1'))
})

test('A board with a wrong lane is skipped and the others are still placed', () => {
  const lanes = new Traffic(net, 0).lanes
  const bad = BOARDS[0]
  const real = lanes.get(bad.lane)!
  const wrong = new Map(lanes)
  wrong.set(
    bad.lane,
    [...lanes.values()].find((l) => l !== real && !l.source.sourceWayIds.includes(bad.way))!,
  )
  const r = placeBoards(city, wrong, height)
  assert.deepEqual(
    r.skipped.map((k) => k.key),
    [bad.key],
  )
  assert.match(r.skipped[0].reason, /does not run on way/)
  assert.equal(r.placed.length, BOARDS.length - 1)
  const none = new Map(lanes)
  none.delete(BOARDS[1].lane)
  const q = placeBoards(city, none, height)
  assert.deepEqual(
    q.skipped.map((k) => k.key),
    [BOARDS[1].key],
  )
  assert.match(q.skipped[0].reason, /no lane/)
  assert.deepEqual(placeBoards(city, new Map(), height), { placed: [], skipped: [] })
})
