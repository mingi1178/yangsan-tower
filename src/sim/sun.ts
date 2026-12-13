/** Representative dates in a non-leap year. Minutes count from midnight in KST. */
export const seasons = [
  { name: '봄', date: '3월 20일', day: 79 },
  { name: '여름', date: '6월 21일', day: 172 },
  { name: '가을', date: '10월 15일', day: 288 },
  { name: '겨울', date: '12월 21일', day: 355 },
] as const
const rad = Math.PI / 180
const lat = 35.3264811892 * rad,
  lon = 129.0242004556

/**
 * NOAA fractional-year approximation, geometric solar centre without refraction.
 * Unit direction in the survey frame, +X east, +Y zenith, +Z south.
 * https://gml.noaa.gov/grad/solcalc/solareqns.PDF
 */
export function solar(season: number, minute: number) {
  const g = ((2 * Math.PI) / 365) * (seasons[season].day - 1 + (minute / 60 - 12) / 24)
  const cos = Math.cos,
    sin = Math.sin
  const eq =
    229.18 *
    (0.000075 + 0.001868 * cos(g) - 0.032077 * sin(g) - 0.014615 * cos(2 * g) - 0.040849 * sin(2 * g))
  const d =
    0.006918 -
    0.399912 * cos(g) +
    0.070257 * sin(g) -
    0.006758 * cos(2 * g) +
    0.000907 * sin(2 * g) -
    0.002697 * cos(3 * g) +
    0.00148 * sin(3 * g)
  const h = ((minute + eq + 4 * lon - 60 * 9) / 4 - 180) * rad
  const x = -cos(d) * sin(h)
  const y = sin(lat) * sin(d) + cos(lat) * cos(d) * cos(h)
  const z = sin(lat) * cos(d) * cos(h) - cos(lat) * sin(d)
  return { x, y, z, altitude: Math.asin(y) / rad, bearing: (Math.atan2(x, -z) / rad + 360) % 360 }
}

export function clockText(minute: number) {
  const pad = (n: number) => Math.floor(n).toString().padStart(2, '0')
  return pad(minute / 60) + ':' + pad(minute % 60)
}

export class Day {
  minute = 15 * 60
  season = 1
  running = false
  readonly duration = 180
  tick(dt: number) {
    if (this.running) this.minute = (this.minute + (dt * 1440) / this.duration) % 1440
  }
}
