import credits from '../../data/credits.json'
import { read, type Height, type Point } from '../model'
import { ADMIN, isPhone } from './style'
import { densify, drapeBoundary } from './geometry'
import type { Region } from './ground'
import type { Stroke } from './lines'

export interface Unit {
  code: string
  name: string
  area?: number
  rings: number[][][]
  labels: number[][]
}
export interface Boundaries {
  source: {
    version: string
    attribution: string
    links: string[][]
  }
  admin: Unit[]
  lines: { between: string[]; points: number[][] }[]
  legal: Unit[]
  legalLines: { between: string[]; points: number[][] }[]
}
const bad = (what: string) => Object.assign(new Error('경계 자료 형식: ' + what), { name: 'DataError' })
const lines = (v: unknown) =>
  Array.isArray(v) && v.every((l) => Array.isArray(l?.points) && Array.isArray(l?.between))
const units = (v: unknown) =>
  Array.isArray(v) &&
  v.every((u) => typeof u?.name === 'string' && Array.isArray(u.rings) && Array.isArray(u.labels))
export async function loadBoundaries(): Promise<Boundaries> {
  const b: Boundaries = await (await read('boundaries.json')).json()
  if (!units(b?.admin) || !b.admin.length) throw bad('admin')
  if (!lines(b.lines) || !b.lines.length) throw bad('lines')
  if (!units(b.legal)) throw bad('legal')
  if (!lines(b.legalLines)) throw bad('legalLines')
  if (!b.source?.version) throw bad('source')
  return b
}
export const regions = (b: Boundaries): Region[] =>
  b.admin.map((u) => ({ name: u.name, rings: u.rings }))
const lift = (points: number[][], height: Height) =>
  drapeBoundary(height)(
    densify(
      points.map(([x, z]) => [x, 0, z] as Point),
      2.5,
    ),
  )
/** Halo and ink of the thick 행정동 lines, and the thin dotted 법정동·리 lines beneath them. */
export function adminStrokes(b: Boundaries, height: Height): Stroke[] {
  // The phone scale (uPhone, once, at draw time) already narrows this.
  const thick = ADMIN.thick.w
  const thinDash = isPhone() ? ADMIN.phone.dash : ADMIN.thin.dash
  const out: Stroke[] = []
  const thin = b.legalLines.map((l) => lift(l.points, height))
  if (thin.length) {
    out.push({
      runs: thin,
      w: ADMIN.thin.w + 2 * ADMIN.thin.halo,
      core: ADMIN.thick.halo1,
      coreNight: ADMIN.thick.haloNight,
      dash: thinDash,
      alpha: 0.9,
    })
    out.push({
      runs: thin,
      w: ADMIN.thin.w,
      core: ADMIN.thin.ink,
      coreNight: ADMIN.thin.inkNight,
      dash: thinDash,
    })
  }
  const runs = b.lines.map((l) => lift(l.points, height))
  out.push({
    runs,
    w: thick + 2 * ADMIN.thick.halo,
    core: ADMIN.thick.halo1,
    coreNight: ADMIN.thick.haloNight,
  })
  out.push({ runs, w: thick, core: ADMIN.thick.ink, coreNight: ADMIN.thick.inkNight })
  return out
}
/** The two credit lines that belong to the boundary data, shown only while 행정구역 is on. */
export const boundaryCredits = (): [string, string][] =>
  credits.filter((r) => r[2] === 'map-layers').map(([title, url]) => [title, url])
