import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { pavedStreets } from '../src/world/roadDeck'
import { surveyed } from '../src/world/surveyedRoad'
import type { Street } from '../src/model'

const city = JSON.parse(gunzipSync(readFileSync('public/scene/city.json.gz')).toString())
// The fourlane group (범어로, 양산역2길, 금오15길, 남양산길 in two ways): each had paved pavement before the survey.
const FOURLANE = [672601505, 229418546, 255562453, 469363025, 469363027]

test('every surveyed street of the fourlane group with a walk row and a drive key is in pavedStreets', () => {
  const roads = new Map((city.roads as Street[]).map((r) => [r.id, r]))
  for (const id of FOURLANE) {
    const r = roads.get(id)!
    assert.ok(r && surveyed(r), String(id))
    const walk = ['left', 'right'].some((k) =>
      ((r.marks!.sides as Record<string, [number, string][]> | undefined)?.[k] ?? []).some(
        ([, kind]) => kind === 'walk',
      ),
    )
    // A street without a drive key is paved by `kerbside` anyway; a street with one needs the entry.
    if (walk && r.drive)
      assert.ok(pavedStreets.has(id), `way ${id} has walk rows and a drive key: add it to pavedStreets`)
  }
  for (const id of pavedStreets)
    assert.ok(
      roads.has(id) && surveyed(roads.get(id)!),
      `pavedStreets holds ${id}, which is not a surveyed street`,
    )
})
