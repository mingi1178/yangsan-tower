import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { Traffic, Vehicle } from '../src/sim/traffic'
import { boarding, Queue, BusTrip } from '../src/sim/bus'
import { Path, STEP } from '../src/sim/path'
import type { Network, Street } from '../src/model'
const net: Network = JSON.parse(readFileSync('public/scene/mobility.json', 'utf8'))
const city = JSON.parse(gunzipSync(readFileSync('public/scene/city.json.gz')).toString())
const stops = new Map(
  (city.roads as Street[]).flatMap((rd) =>
    (rd.platforms ?? []).map((stop) => [stop.id, { rd, stop, road: new Path(rd.points) }] as const),
  ),
)
const served = new Set(net.buses!.flatMap((s) => s.calls.map((c) => c.id)))

test('service follows the right-hand platform and keeps both ends inside the kerb', () => {
  const sim = new Traffic(net, 0)
  assert.equal(served.size, 48)
  const bands = new Map(
    (city.roads as Street[]).map((r) => [r.id, { centre: new Path(r.points), width: r.width * 0.5 }]),
  )
  let samples = 0,
    minimum = Infinity
  for (const svc of net.buses!) {
    const v = new Vehicle(0, sim.lanes.get(svc.path[0])!, 3, 0, 1, () => 0, svc)
    assert.deepEqual(
      v.itinerary.map((l) => l.id),
      svc.path,
    )
    for (const call of svc.calls) {
      const { rd, stop, road } = stops.get(call.id)!
      const [px, , pz] = road.at(stop.sM)
      const [a, , b] = road.tangent(stop.sM, 1.25)
      const tx = a * stop.side,
        tz = b * stop.side
      assert.ok(stop.lines.includes(svc.line))
      const [x, , z] = v.at(call.sM),
        [u, , w] = v.direction(call.sM)
      assert.ok(tx * u + tz * w > 0.999)
      assert.ok(Math.abs((x - px) * tx + (z - pz) * tz) < 0.08)
      for (const door of [-0.571, 3.944]) {
        const gap =
          rd.width / 2 + call.bay + (x + door * u - px) * tz - (z + door * w - pz) * tx - 1.463
        assert.ok(gap >= -0.023 && gap < 0.156, call.id + ' ' + gap)
      }
      for (let d = call.sM - 50; d <= call.sM + 50; d += 0.5) {
        const [x, , z] = v.at(d),
          [u, , w] = v.direction(d)
        for (let dx = -5; dx <= 5; dx += 0.5) {
          const cx = x + u * dx - w * 1.28,
            cz = z + w * dx + u * 1.28
          const s = road.project(cx, cz)
          if (s < 0.01 || s > road.length - 0.01) continue
          const [rx, , rz] = road.at(s)
          const terminal = rd.id === 170472141
          const lip =
            call.bay * Math.max(0, Math.min(1, (18 - Math.abs(s - stop.sM)) / (terminal ? 7.75 : 9.88)))
          const width = terminal ? 5.15 + 5.05 * Math.min(1, s / 27.6) : rd.width * 0.5
          let gap = width + lip - Math.hypot(cx - rx, cz - rz)
          // At a junction the body may still be on the connecting road
          // (e.g. Beomeo-ro before the right turn to Namyangsan Station).
          // Check only the other roads belonging to this directed section.
          if (gap < 0 && Math.abs(d - call.sM) > 9) {
            for (const key of v.itinerary[v.segment(d)].source.sourceWayIds!) {
              if (key === rd.id) continue
              const { centre, width } = bands.get(key)!
              const [px, py, pz] = centre.at(centre.project(cx, cz))
              if (Math.abs(py - v.at(d)[1]) < 1.1)
                gap = Math.max(gap, width - Math.hypot(px - cx, pz - cz))
            }
          }
          samples++
          minimum = Math.min(minimum, gap)
          assert.ok(gap >= 0, call.id + ' ' + [gap, dx, d - call.sM])
        }
      }
    }
  }
  console.log({ served: served.size, samples, minimum })
})

test('scheduled buses visit only their own stops, brake before opening, and close before moving', () => {
  const sim = new Traffic(net)
  const visits = new Map<number, Set<number>>()
  let n = 0
  for (let step = 0; step < 12000; step++) {
    sim.tick(STEP)
    for (const v of sim.active) {
      if (!v.bus) {
        assert.notEqual(v.kind, 3)
        continue
      }
      assert.equal(v.kind, 3)
      const trip = v.bus
      if (trip.door === 0 && trip.previous === 0) continue
      assert.equal(v.d, v.previous)
      assert.equal(v.speed, 0)
      assert.ok(v.brake)
      assert.ok(Math.abs(v.d - trip.next.sM) < 0.00011)
      assert.ok(trip.door >= 0 && trip.door <= 1)
      assert.ok(Math.abs(trip.door - trip.previous) < 0.1)
      if (trip.door !== 1 || trip.previous === 1) continue
      if (!visits.has(trip.next.id)) visits.set(trip.next.id, new Set())
      const runs = visits.get(trip.next.id)!
      assert.ok(!runs.has(v.serial))
      runs.add(v.serial)
      n++
    }
  }
  console.log({ visits: n, stops: visits.size })
  assert.deepEqual(new Set(visits.keys()), served)
})

test('passengers cross the threshold only while the corresponding leaves are clear', () => {
  const service = net.buses![0]
  for (let serial = 0; serial < 14; serial++) {
    const bus = new BusTrip(service, serial)
    const call = bus.next,
      queue = new Queue(call.id)
    queue.passenger = serial
    const crossed = new Set()
    for (let i = 0; i < 220; i++) {
      bus.tick(call.sM, 0, STEP)
      queue.visit(bus)
      const positions = []
      boarding(queue, STEP / 2, (seed, u, v) => {
        if (v < 0.38) {
          assert.ok(bus.door > 0.99)
          assert.ok(Math.abs(u - (seed === serial ? 3.944 : -0.571)) < 0.001)
          crossed.add(seed)
        }
        for (const [s, t] of positions) assert.ok(Math.hypot(s - u, t - v) > 0.61)
        positions.push([u, v])
      })
      if (bus.index > 0) break
    }
    assert.equal(bus.index, 1)
    assert.equal(queue.arrival, undefined)
    assert.ok(crossed.has(serial))
    assert.equal(crossed.size, queue.passenger < 0 ? 1 : 2)
  }
})
