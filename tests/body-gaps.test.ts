import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Traffic, vehicles, type Lane } from '../src/sim/traffic'
import { bodyGap, poser } from '../src/sim/coverage'
import type { BusCall, Network } from '../src/model'

// Two movements of one signal that no conflict joins may be green together, so their bodies can be in the box
// at the same time. This measures the smallest gap between the oriented bodies of every such pair, from the data.
// The pose is the sim's own (Vehicle.at and Vehicle.direction, with the bus stop shift), not a copy of it, and the
// gap is the one the static coverage (src/sim/coverage.ts) uses: both come from there.
const net: Network = JSON.parse(readFileSync('public/scene/mobility.json', 'utf8'))
const GRID = 0.25
const MARGIN = 25
const NEED = 1.0
const BUS = vehicles.length - 1

// Known pairs under NEED (bus to bus, one group): gap measured today to 0.01 m (0.704, 0.698 and
// 0.794; without the bus stop shift the two yangju pairs would read 0.79 and 0.77). The station square
// pair (0.49 m before) left the list: the south lane of the 범어로 now starts 2 m nearer the node
// and the pair reads 1.36 m. The test fails if one moves by more than TOLERANCE: smaller is a regression,
// wider means the data or the measurement changed.
const KNOWN: Record<string, number> = {
  'yangju-school-yangju-w|yangju-school-yangju-e': 0.7,
  'yangju-station-yangju-w|yangju-station-yangju-e': 0.7,
  'yangju-sap-yangju-in|yangju-sap-yangju-e': 0.79,
}
const TOLERANCE = 0.02

interface Body {
  x: number
  z: number
  ux: number
  uz: number
}
interface Chain {
  lanes: Lane[]
  starts: number[]
  total: number
  ids: string
}
interface Table {
  chain: Chain
  kind: number
  variant: number
  bodies: (Body | undefined)[]
}

export interface Options {
  /** Follow only the first exit of each movement (a measuring mistake the test must catch). */
  firstExitOnly?: boolean
  /** Treat every body as a disc (a measuring mistake the test must catch). */
  disc?: boolean
  /** Ignore the bus stop shift (a measuring mistake the test must catch). */
  noShift?: boolean
  /** Leave the bus out. */
  noBus?: boolean
  /** Measure only these zones. */
  zones?: string[]
  /** Edit the data before measuring. */
  edit?: (data: Network) => void
  /** Receives a line for every part of the data the measure had to skip or could not pose (empty: it covered all). */
  notes?: string[]
}

export function measure(options: Options = {}) {
  const data: Network = structuredClone(net)
  options.edit?.(data)
  const sim = new Traffic(data, 0)
  const kinds = vehicles.map((_, i) => i).filter((i) => !(options.noBus && i === BUS))
  const lengthOf = (id: string) => sim.lanes.get(id)!.length
  const notes = options.notes ?? []
  const fed = new Set([...sim.lanes.values()].flatMap((l) => l.next.map((n) => n.id)))

  const chainOf = (lanes: Lane[]): Chain => {
    const starts: number[] = []
    let total = 0
    for (const l of lanes) {
      starts.push(total)
      total += l.length
    }
    return { lanes, starts, total, ids: lanes.map((l) => l.id).join('>') }
  }
  // Every way a car on the enter lane can go on, from the lane's own next lanes, until the window is covered.
  // One cap for both uses below: the cut and its note. A cap raised in only one of them would hide a cut.
  const LANE_CAP = 6
  const chainsOf = (g: { enter: string; sM: number; clearM: number; exit: string[] }) => {
    const first = sim.lanes.get(g.enter)!
    const need = g.sM + g.clearM + MARGIN
    const out: Lane[][] = []
    const walk = (path: Lane[], length: number) => {
      const last = path[path.length - 1]
      // A dead end is the map edge. Stopping at the lane cap before the window is covered would skip part of it.
      const capped = path.length > LANE_CAP && length < need && last.next.length > 0
      if (capped)
        notes.push(
          `${path.map((l) => l.id).join('>')} cut by the lane cap at ${length.toFixed(1)} m of ${need.toFixed(1)}`,
        )
      if (length >= need || !last.next.length || path.length > LANE_CAP) {
        out.push(path)
        return
      }
      for (const n of last.next) walk([...path, n], length + n.length)
    }
    walk([first], first.length)
    if (options.firstExitOnly) {
      const keep = sim.lanes.get(g.exit[0])
      return out.filter((p) => p.length < 2 || p[1] === keep).map(chainOf)
    }
    return out.map(chainOf)
  }
  // The bus stop calls (with their sideways shift) of every service that rides on this chain, moved onto it.
  const busCalls = (chain: Chain, from: number, to: number): BusCall[][] => {
    const variants = new Map<string, BusCall[]>()
    for (const svc of data.buses ?? []) {
      const at: number[] = []
      let sum = 0
      for (const id of svc.path) {
        at.push(sum)
        sum += lengthOf(id)
      }
      const calls: BusCall[] = []
      for (const call of svc.calls) {
        let i = at.length - 1
        while (i > 0 && at[i] > call.sM) i--
        const j = chain.lanes.findIndex((l) => l.id === svc.path[i])
        const sM = j >= 0 ? chain.starts[j] + call.sM - at[i] : NaN
        // A stop more than 70 m from the window does not move a bus inside it.
        if (sM > from - 70 && sM < to + 70) calls.push({ ...call, sM })
      }
      if (calls.length) variants.set(JSON.stringify(calls), calls)
    }
    return options.noShift ? [[]] : [[], ...variants.values()]
  }
  // The sim's own pose: a Vehicle with the chain as its itinerary. Nothing outside a lane is posed.
  const bodiesOf = (chain: Chain, kind: number, calls: BusCall[], from: number, to: number) => {
    const v = poser(chain.lanes, kind, calls)
    const out: (Body | undefined)[] = []
    for (let d = from; d <= to + 1e-9; d += GRID) {
      if (d < 0 || d > chain.total) {
        out.push(undefined)
        continue
      }
      const [x, , z] = v.at(d)
      const [ux, , uz] = v.direction(d)
      if (![x, z, ux, uz].every(Number.isFinite) || Math.hypot(ux, uz) < 0.5)
        notes.push(`${chain.ids} ${vehicles[kind].type} at ${d}: pose ${x} ${z} direction ${ux} ${uz}`)
      out.push({ x, z, ux, uz })
    }
    return out
  }

  const gap = (a: Body, ma: (typeof vehicles)[number], b: Body, mb: (typeof vehicles)[number]) => {
    if (options.disc) {
      const r = (m: (typeof vehicles)[number]) => Math.hypot(m.length / 2, m.width / 2)
      return Math.hypot(a.x - b.x, a.z - b.z) - r(ma) - r(mb)
    }
    return bodyGap(a, ma, b, mb)
  }

  const tables = (g: { enter: string; sM: number; clearM: number; exit: string[] }) => {
    const out: Table[] = []
    const from = g.sM - MARGIN,
      to = g.sM + g.clearM + MARGIN
    // Positions before d = 0 are not posed. That loses nothing only where no lane leads into the enter lane.
    if (from < 0 && fed.has(g.enter))
      notes.push(`${g.enter}: window starts at ${from} m but a lane leads into it`)
    for (const chain of chainsOf(g)) {
      for (const kind of kinds) {
        if (kind !== BUS)
          out.push({ chain, kind, variant: 0, bodies: bodiesOf(chain, kind, [], from, to) })
        else
          busCalls(chain, from, to).forEach((calls, variant) =>
            out.push({ chain, kind, variant, bodies: bodiesOf(chain, kind, calls, from, to) }),
          )
      }
    }
    return out
  }

  const CELL = 12
  const result: {
    zone: string
    a: string
    b: string
    min: number
    where: string
    /** Smallest gap per vehicle types, `kind of a|kind of b`. */
    types: Record<string, number>
  }[] = []
  for (const zone of data.junctions) {
    if (zone.kind !== 'signal' || (options.zones && !options.zones.includes(zone.id))) continue
    const moves = zone.movements
    const built = new Map(moves.map((m) => [m.id, tables(m)]))
    for (let i = 0; i < moves.length; i++)
      for (let k = i + 1; k < moves.length; k++) {
        const a = moves[i],
          b = moves[k]
        if (a.conflicts.includes(b.id) || b.conflicts.includes(a.id)) continue
        // Index every body of b by place, so a body of a looks only at its neighbours.
        const tb = built.get(b.id)!
        const grids = tb.map((t) => {
          const m = new Map<string, number[]>()
          t.bodies.forEach((p, n) => {
            if (!p) return
            const key = Math.floor(p.x / CELL) + ',' + Math.floor(p.z / CELL)
            m.set(key, [...(m.get(key) ?? []), n])
          })
          return m
        })
        let min = Infinity,
          where = ''
        const types: Record<string, number> = {}
        // A pair read as Infinity must mean the closest centres are out of reach, so something must be posed on each side.
        const posed = (ts: Table[]) => ts.reduce((n, t) => n + t.bodies.filter(Boolean).length, 0)
        if (!posed(built.get(a.id)!) || !posed(tb))
          notes.push(`${zone.id} ${a.id} / ${b.id}: no body posed on ${posed(tb) ? a.id : b.id}`)
        for (const ta of built.get(a.id)!)
          tb.forEach((t, n) => {
            const reach =
              Math.hypot(vehicles[ta.kind].length / 2, vehicles[ta.kind].width / 2) +
              Math.hypot(vehicles[t.kind].length / 2, vehicles[t.kind].width / 2)
            const ma = vehicles[ta.kind],
              mb = vehicles[t.kind]
            ta.bodies.forEach((p, ua) => {
              if (!p) return
              const cx = Math.floor(p.x / CELL),
                cz = Math.floor(p.z / CELL)
              for (let dx = -1; dx <= 1; dx++)
                for (let dz = -1; dz <= 1; dz++)
                  for (const ub of grids[n].get(cx + dx + ',' + (cz + dz)) ?? []) {
                    const q = t.bodies[ub]!
                    // Bodies further apart than their circles plus 1 m cannot be under 1 m apart.
                    if (Math.hypot(p.x - q.x, p.z - q.z) > reach + 1) continue
                    const s = gap(p, ma, q, mb)
                    const key = ta.kind + '|' + t.kind
                    if (s < (types[key] ?? Infinity)) types[key] = s
                    if (s < min) {
                      min = s
                      where = `${ta.chain.ids} ${ma.type} at ${(a.sM - MARGIN + ua * GRID).toFixed(2)} / ${t.chain.ids} ${mb.type} at ${(b.sM - MARGIN + ub * GRID).toFixed(2)}`
                    }
                  }
            })
          })
        result.push({ zone: zone.id, a: a.id, b: b.id, min, where, types })
      }
  }
  return result
}

const known = (r: { a: string; b: string }) => KNOWN[r.a + '|' + r.b] ?? KNOWN[r.b + '|' + r.a]
// A pair by its two movements, whichever order the data lists them in.
const pairOf = (pairs: ReturnType<typeof measure>, a: string, b: string) =>
  pairs.find((p) => (p.a === a && p.b === b) || (p.a === b && p.b === a))

test('no two movements that may be green together bring their bodies within 1 m', () => {
  const started = Date.now()
  const notes: string[] = []
  const pairs = measure({ notes })
  // The measure covered all of the data: no window cut short, no pose out of the lanes, nothing left unposed.
  assert.deepEqual(notes.slice(0, 5), [], 'the measure skipped or could not pose part of the data')
  assert.ok(pairs.length > 10, 'pairs ' + pairs.length)
  for (const r of pairs) {
    const limit = known(r)
    if (limit === undefined)
      assert.ok(r.min >= NEED, `${r.zone} ${r.a} / ${r.b} gap ${r.min.toFixed(3)} m: ${r.where}`)
    else
      assert.ok(
        Math.abs(r.min - limit) <= TOLERANCE,
        `${r.a} / ${r.b} gap ${r.min.toFixed(3)} m, known ${limit}: ${r.where}`,
      )
  }
  // Every named pair is in the data and really is under the limit (a pair that clears it must leave the list).
  for (const name of Object.keys(KNOWN)) {
    const [a, b] = name.split('|')
    const r = pairOf(pairs, a, b)
    assert.ok(r, 'known pair missing from the data: ' + name)
    assert.ok(r.min < NEED, `known pair now clears ${NEED} m, remove it: ${name} ${r.min.toFixed(3)}`)
    // Only the pairs that involve a bus are under the limit. Cars, SUVs and trucks keep the full 1 m among themselves.
    for (const [types, gap] of Object.entries(r.types))
      if (!types.split('|').includes(String(BUS)))
        assert.ok(gap >= NEED, `${name} types ${types} gap ${gap.toFixed(3)} m under ${NEED} m`)
    assert.ok(
      Object.keys(r.types).some((t) => !t.split('|').includes(String(BUS))),
      name + ': no non-bus type pair was measured',
    )
  }
  // Terminal sapa/sapb: 1.51 m with the bus stop shift, 2.00 m without it; a looser method reads it wider.
  const terminal = pairOf(pairs, 'terminal-sapa', 'terminal-sapb')
  assert.ok(terminal && Math.abs(terminal.min - 1.51) <= TOLERANCE, 'terminal ' + terminal?.min)
  // Every same-zone pair with no conflict in today's data (a new one must be looked at).
  assert.equal(pairs.length, 19, 'pairs measured')
  // Into-bank: rivera and geumo-n share a phase because their bodies stay at least 1.3 m apart.
  const bank = pairs.find((p) => p.zone === 'into-bank')
  assert.ok(bank, 'into-bank pair missing')
  assert.deepEqual([bank.a, bank.b].sort(), ['into-bank-geumo-n', 'into-bank-rivera'])
  assert.ok(bank.min > 1.3 && bank.min < 1.35, 'into-bank ' + bank.min)
  assert.ok(Date.now() - started < 10000, 'too slow: ' + (Date.now() - started) + ' ms')
})

test('every pair of movements in a merge zone conflicts, so the measure of signal zones leaves nothing out', () => {
  const merges = net.junctions.filter((j) => j.kind === 'merge')
  assert.ok(merges.length >= 8, 'merge zones ' + merges.length)
  for (const z of merges)
    for (const [i, a] of z.movements.entries())
      for (const b of z.movements.slice(i + 1))
        assert.ok(
          a.conflicts.includes(b.id) || b.conflicts.includes(a.id),
          `${z.id}: ${a.id} and ${b.id} do not conflict, so the body gap test must measure merge zones too`,
        )
})

test('the measure sees a real overlap: geumo-school geumo-s and seoksan-n (conflicting) are under 1 m', () => {
  // The two conflict in the data and so never share a phase. Measured as if free, they come to about 0.235 m
  // via exit seoksan-s. A looser method (first exit only, discs, no bus) would read that gap as wide.
  const free = (data: Network) => {
    const z = data.junctions.find((j) => j.id === 'geumo-school')!
    const pair = ['geumo-school-geumo-s', 'geumo-school-seoksan-n']
    for (const m of z.movements)
      if (pair.includes(m.id)) m.conflicts = m.conflicts.filter((c) => !pair.includes(c))
  }
  const r = pairOf(
    measure({ edit: free, zones: ['geumo-school'] }),
    'geumo-school-geumo-s',
    'geumo-school-seoksan-n',
  )
  assert.ok(r, 'canary pair missing')
  assert.ok(r.min < NEED, 'canary ' + r.min)
  assert.ok(r.min > 0.2 && r.min < 0.27, 'canary ' + r.min + ' ' + r.where)
  const data = net.junctions.find((j) => j.id === 'geumo-school')!.movements
  const s = data.find((m) => m.id === 'geumo-school-geumo-s')!
  assert.ok(s.conflicts.includes('geumo-school-seoksan-n'), 'geumo-s and seoksan-n must still conflict')
})
