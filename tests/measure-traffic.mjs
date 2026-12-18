// Headless traffic measurement. One child process per seed.
//   npm run measure:traffic -- --hours H --seeds 42,3,7 --label L --out FILE
//     [--sat] [--compare FILE] [--intervals sap-in=9.7,beomeo-se=15.5] [--allow-contact 'lane-a|lane-b#bus|bus' (a known contact, none today)]
// Safety audits above 0 exit 1. Realism values outside their band only warn.
import { spawn, execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync, openSync, closeSync } from 'node:fs'
import { Traffic } from '../src/sim/traffic.ts'
import { STEP } from '../src/sim/path.ts'
import { Realism, SAFETY } from './realism.ts'

const args = process.argv.slice(2)
const known = new Set([
  'hours',
  'seeds',
  'label',
  'out',
  'compare',
  'intervals',
  'allow-contact',
  'seed',
  'sat',
  'child',
])
const valued = new Set([
  'hours',
  'seeds',
  'label',
  'out',
  'compare',
  'intervals',
  'allow-contact',
  'seed',
])
const fail = (msg) => {
  console.error('measure-traffic: ' + msg)
  process.exit(1)
}
const values = new Map()
for (let i = 0; i < args.length; i++) {
  const a = args[i]
  if (!a.startsWith('--') || !known.has(a.slice(2))) fail('unknown argument ' + a)
  const k = a.slice(2)
  if (valued.has(k)) {
    const v = args[++i]
    if (v === undefined || v.startsWith('--')) fail(a + ' needs a value')
    if (!values.has(k)) values.set(k, [])
    else if (k !== 'allow-contact') fail('repeated ' + a)
    values.get(k).push(v)
  } else {
    if (values.has(k)) fail('repeated ' + a)
    values.set(k, [])
  }
}
if (!values.has('child') && values.has('seed')) fail('--seed is internal; use --seeds')
const opt = (name, fallback) => (values.has(name) ? values.get(name)[0] : fallback)
const flag = (name) => values.has(name)
const hours = Number(opt('hours', 1))
if (!Number.isFinite(hours) || hours <= 0) fail('--hours must be a finite number above 0')
const seeds = opt('seeds', '42')
  .split(',')
  .map((x) => (/^\d+$/.test(x) ? Number(x) : NaN))
if (seeds.some((s) => !Number.isInteger(s) || s >= 2 ** 32))
  fail('--seeds must be integers in 0..2^32-1')
if (new Set(seeds).size !== seeds.length) fail('--seeds has a duplicate')
const sat = flag('sat')
const intervalNet = JSON.parse(readFileSync('public/scene/mobility.json', 'utf8'))
const entryIds = new Set(intervalNet.entries.map((e) => e.id))
const intervals = {}
for (const p of (opt('intervals', '') || '').split(',').filter(Boolean)) {
  const [id, val, extra] = p.split('=')
  const x = Number(val)
  if (extra !== undefined || !entryIds.has(id)) fail('--intervals: unknown entry ' + p)
  if (val === '' || !Number.isFinite(x) || x <= 0) fail('--intervals: value must be above 0 in ' + p)
  intervals[id] = x
}
const allow = values.get('allow-contact') ?? []
let before = null
if (!values.has('child') && opt('compare', '')) {
  let c
  try {
    c = JSON.parse(readFileSync(opt('compare', ''), 'utf8'))
  } catch (e) {
    fail('--compare is not readable JSON: ' + e.message)
  }
  if (!c || !Array.isArray(c.runs) || c.runs.some((r) => !r || typeof r !== 'object' || !('seed' in r)))
    fail('--compare file must be a measure-traffic JSON with a runs array')
  before = c
}

function child(seed) {
  const net = JSON.parse(readFileSync('public/scene/mobility.json', 'utf8'))
  for (const e of net.entries) if (intervals[e.id]) e.interval = intervals[e.id]
  const cpu0 = process.cpuUsage()
  const t = new Traffic(net, 160, seed)
  const kit = new Realism(t, { sat })
  const n = Math.round((hours * 3600) / STEP)
  let tickMs = 0,
    ticks = 0
  for (; ticks < n; ticks++) tickMs += kit.step(STEP)
  if (!n || ticks !== n) throw new Error('simulated ' + ticks + ' of ' + n + ' ticks')
  const cpu = process.cpuUsage(cpu0)
  const out = kit.report(hours)
  const run = {
    seed,
    hours,
    cpuS: +((cpu.user + cpu.system) / 1e6).toFixed(1),
    tickS: +(tickMs / 1000).toFixed(1),
    sat,
    intervals,
    ticks,
    simTime: t.time,
    ...out,
  }
  process.stdout.write('RUN ' + JSON.stringify(run) + '\n')
}

// Realism bands. A value outside warns only.
const bands = [
  ['hsat', 1.7, 3.0],
  ['hsatCar', 1.6, 2.8],
  ['first50', 1.0, 2.5],
  ['startLost', -0.5, 2.5],
  ['wastedMean', -Infinity, 0.55],
  ['tripRatio', 1.05, 1.6],
  ['tripStops', 0.3, 2.0],
  ['jerkP99', -Infinity, 5, 'T2'],
  ['latP99', -Infinity, 2.5, 'T2c'],
  ['mergeWaitMax', -Infinity, 30, 'T3'],
  ['pinchWaitMax', -Infinity, 15, 'T3a'],
  ['entriesMin', 0.95, Infinity, 'T1b'],
  ['entriesMax', -Infinity, 1.05, 'T1b'],
]
const flat = (r) => ({ ...r.realism, ...r.safety, cpuS: r.cpuS, tickS: r.tickS })
// Row labels that differ from the field name.
const labels = { boxCommits: 'boxCommits (turns, once per car per junction, report only)' }
const rows = [
  'peak',
  'completed',
  'ped600',
  'maxDec',
  'dec465',
  'jerkP99',
  'jerkP999',
  'hsat',
  'hsatCar',
  'first50',
  'first90',
  'startLost',
  'wastedMean',
  'wastedMax',
  'tripRatio',
  'tripStops',
  'mergeStops',
  'mergeStopSec',
  'mergeWaitMax',
  'boxStop',
  'stopped',
  'latP99',
  'latP999',
  'latLanesOver3',
  'maxWait',
  'dropped',
  'boxCommits',
  'amberStrand',
  'lateBar',
  'boxBreaks',
  'latePinch',
  'pinchForced',
  'mergeViolations',
  'mergeGapMin',
  'mergeRevokes',
  'mergeInversions',
  'pinchRefusals',
  'pinchWaitMax',
  'amberRevoke',
  'holdMax',
  'floorLeader',
  'floorBar',
  'floorNext',
  'floorBus',
  'floorBend',
  'cpuS',
  'tickS',
]
if (flag('child')) {
  const seed = Number(opt('seed', 42))
  child(seed)
} else {
  const label = opt('label', 'run')
  const out = opt('out', '')
  if (out) {
    try {
      closeSync(openSync(out, 'a'))
    } catch (e) {
      fail('--out is not writable: ' + e.message)
    }
  }
  const head = execFileSync('git', ['describe', '--always', '--dirty']).toString().trim()
  const settled = await Promise.all(
    seeds.map(
      (seed) =>
        new Promise((resolve) => {
          // The child reads the same options; --seed is rejected up front, so only this one is passed.
          const argv = ['--import', 'tsx', process.argv[1], '--child', '--seed', String(seed), ...args]
          const p = spawn(process.execPath, argv, { stdio: ['ignore', 'pipe', 'inherit'] })
          let buf = ''
          p.stdout.setEncoding('utf8')
          p.stdout.on('data', (d) => (buf += d))
          p.on('close', (code, signal) => {
            const line = buf.split('\n').find((l) => l.startsWith('RUN '))
            if (code !== 0 || !line)
              resolve({ seed, error: 'exited ' + (signal ? 'by ' + signal : code) })
            else resolve({ seed, run: JSON.parse(line.slice(4)) })
          })
        }),
    ),
  )
  let failed = false
  for (const x of settled)
    if (x.error) {
      failed = true
      console.log(`FAIL seed ${x.seed}: ${x.error}`)
    }
  const results = settled.filter((x) => x.run).map((x) => x.run)
  const report = { label, head, hours, sat, intervals, runs: results }
  if (out) writeFileSync(out, JSON.stringify(report, null, 1) + '\n')
  if (!results.length) process.exit(1)
  console.log(`${label} @ ${head}: ${hours} h, sat=${sat}, intervals=${JSON.stringify(intervals)}`)
  console.log(['metric'.padEnd(14), ...results.map((r) => ('seed ' + r.seed).padStart(11))].join(' '))
  const cell = (v, w) => {
    if (typeof v !== 'number' || typeof w !== 'number') return String(v ?? 'n/a').padStart(11)
    const d = v - w
    return `${v} (${d >= 0 ? '+' : ''}${+d.toFixed(2)})`.padStart(11)
  }
  const old = (r) => before?.runs.find((x) => x.seed === r.seed)
  for (const k of rows)
    console.log(
      [
        (labels[k] ?? k).padEnd(14),
        ...results.map((r) => cell(flat(r)[k], old(r) && flat(old(r))[k])),
      ].join(' '),
    )
  // Stopped car-s/h next to each signal zone's stop line (report only), the busiest zones first. With a compare
  // file the table also holds the old run's busiest zones and every zone whose value changed, so that a zone
  // that improved does not drop out of it.
  const zoneStop = (r) => r.detail?.stoppedZone ?? {}
  const oldZone = (r) => (old(r) ? old(r).detail?.stoppedZone : undefined)
  const zones = [...new Set(results.flatMap((r) => Object.keys(zoneStop(r))))]
  const avg = (z) => results.reduce((s, r) => s + (zoneStop(r)[z] ?? 0), 0) / results.length
  zones.sort((a, b) => avg(b) - avg(a))
  let shown = zones.slice(0, 8)
  if (before) {
    const olds = results.filter((r) => oldZone(r))
    const avgOld = (z) => olds.reduce((s, r) => s + (oldZone(r)[z] ?? 0), 0) / (olds.length || 1)
    const changed = (z) => olds.some((r) => (zoneStop(r)[z] ?? 0) !== (oldZone(r)[z] ?? 0))
    const all = [...new Set([...zones, ...olds.flatMap((r) => Object.keys(oldZone(r)))])]
    const oldTop = [...all].sort((a, b) => avgOld(b) - avgOld(a)).slice(0, 8)
    shown = [...new Set([...shown, ...oldTop, ...all.filter(changed)])].sort(
      (a, b) => Math.max(avg(b), avgOld(b)) - Math.max(avg(a), avgOld(a)),
    )
  }
  if (zones.length || shown.length)
    console.log(
      'stopped car-s/h within 150 m of the next signal gate (report only), ' +
        (before ? 'the old top 8, the new top 8 and every changed zone' : 'top 8 zones'),
    )
  for (const z of shown)
    console.log(
      [
        z.padEnd(14),
        ...results.map((r) =>
          cell(
            zoneStop(r)[z] ?? (oldZone(r) ? 0 : undefined),
            oldZone(r) ? (oldZone(r)[z] ?? 0) : undefined,
          ),
        ),
      ].join(' '),
    )
  if (before) {
    const skipped = []
    const bseeds = before.runs.map((x) => x.seed)
    const miss = seeds.filter((s) => !bseeds.includes(s))
    if (miss.length) skipped.push('seeds only in this run: ' + miss.join(','))
    const gone = bseeds.filter((s) => !results.some((r) => r.seed === s))
    if (gone.length) skipped.push('seeds only in the compare file: ' + gone.join(','))
    const absent = rows.filter((k) =>
      results.some(
        (r) => old(r) && typeof flat(r)[k] === 'number' && typeof flat(old(r))[k] !== 'number',
      ),
    )
    if (absent.length) skipped.push('fields missing in the compare file: ' + absent.join(','))
    if (before.hours !== hours) skipped.push(`hours ${before.hours} vs ${hours}`)
    if (!!before.sat !== sat) skipped.push(`sat ${before.sat} vs ${sat}`)
    if (JSON.stringify(before.intervals ?? {}) !== JSON.stringify(intervals))
      skipped.push('intervals differ')
    if (results.some((r) => old(r) && !old(r).detail?.stoppedZone))
      skipped.push('per-zone stops and per-phase wasted green (detail) missing in the compare file')
    console.log('not compared: ' + (skipped.length ? skipped.join('; ') : 'nothing'))
  }
  for (const r of results) {
    if (!r.ticks || r.safety.completed === 0) {
      failed = true
      console.log(`FAIL seed ${r.seed}: ticks ${r.ticks}, completed ${r.safety.completed}`)
    }
    for (const k of SAFETY) {
      if (!(k in r.safety)) {
        failed = true
        console.log(`FAIL seed ${r.seed}: safety field ${k} missing`)
      } else if (r.safety[k] > 0) {
        failed = true
        const lost =
          k === 'dropped'
            ? ' (' +
              Object.entries(r.detail?.entries ?? {})
                .filter(([, e]) => e.dropped > 0)
                .map(([id, e]) => id + ' ' + e.dropped)
                .join(', ') +
              ')'
            : ''
        console.log(`FAIL seed ${r.seed}: ${k} = ${r.safety[k]}${lost}`)
      }
    }
    for (const [key, c] of Object.entries(r.safety.contacts)) {
      const ok = allow.includes(key)
      if (!ok) failed = true
      const list = c.events.map((e) => `${e.time} ${e.a} / ${e.b}`).join('; ')
      console.log(
        `${ok ? 'allowed' : 'FAIL'} contact seed ${r.seed} ${key} x${c.n} events ${c.events.length}: ${list}`,
      )
    }
    const f = flat(r)
    for (const [k, lo, hi, from] of bands) {
      const tag = from ? ' (from ' + from + ')' : ''
      if (f[k] === null || f[k] === undefined || Number.isNaN(f[k]))
        console.log(`warn seed ${r.seed}: ${k} has no data${tag}`)
      else if (f[k] < lo || f[k] > hi)
        console.log(`warn seed ${r.seed}: ${k} ${f[k]} outside ${lo}..${hi}${tag}`)
    }
  }
  process.exit(failed ? 1 : 0)
}
