import { test } from 'node:test'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { innerFaces, sinkHosts, sunk } from '../src/world/transport'
import { surveyed, type SurveyedRoad } from '../src/world/surveyedRoad'
import type { City } from '../src/model'

const { roads }: City = JSON.parse(gunzipSync(readFileSync('public/scene/city.json.gz')).toString())
const hosts = sinkHosts(roads),
  carriers = new Set<number>()
const lowered = new Map(
  roads.map((r) => {
    const q = sunk(r, r.points, hosts, carriers)
    return [r.id, q.flatMap((p, i) => (p[1] !== r.points[i][1] ? [i] : []))] as const
  }),
)
const road = (id: number) => roads.find((r) => r.id === id) as SurveyedRoad
const decks = roads.filter(
  (r): r is SurveyedRoad => surveyed(r) && !!r.raised && !r.tunnel && !r.carried,
)

test('only 1177509853 carries a ramp lying on it', () => {
  assert.deepEqual([...carriers], [1177509853])
})

test('c043 is lowered 3 cm from its vertex 37 (about s 144) to its end on the motorway', () => {
  const sunkAt = lowered.get(1177509839)!
  assert.deepEqual(
    sunkAt,
    Array.from({ length: 57 - 37 + 1 }, (_, i) => 37 + i),
  )
})

test('1177509853 hides its right faces from segment 26 and has no left one', () => {
  const faces = [...innerFaces(road(1177509853), decks)]
  assert.ok(faces.every((f) => f.endsWith(':1')))
  const segments = faces.map((f) => Number(f.split(':')[0])).sort((a, b) => a - b)
  assert.deepEqual(
    segments,
    Array.from({ length: 43 - 26 + 1 }, (_, i) => 26 + i),
  )
})
