import site from '../../data/overrides/fountain.json'
import type { Point } from '../model'
import { local } from './batch'

export const court = site
export const axis = (site.degrees * Math.PI) / 180
export const at = (u: number, y: number, v: number): Point =>
  local(site.x, site.ground + y, site.z, axis, u, v)
export const lip = (x: number) => -3.213 - Math.sqrt(Math.max(0, 13.116 ** 2 - x * x)) * 0.776
export const back = (x: number) => -29.43 + x * x * 0.00873
export const level = (r: number) =>
  r < site.stageRadius ? 0.181 : r < 10.45 ? 0.114 : r < 11.15 ? 0.057 : 0
// Photo of the park hours. A visit previews the choreography even between slots.
export const playing = (season: number, minute: number, visit: boolean) =>
  (season === 1 || season === 2) &&
  (visit || ([13, 14, 19, 20].includes(Math.floor(minute / 60)) && minute % 60 < 20))
