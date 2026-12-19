// Every number of the map layers lives here: colours, widths, label sizes (docs/layers visual spec).
export type RGB = [number, number, number]
export const rgb = (hex: number): RGB => [
  (hex >> 16) / 255,
  ((hex >> 8) & 255) / 255,
  (hex & 255) / 255,
]

/** #rrggbb from an RGB triple. */
export const css = (c: RGB) =>
  '#' +
  c
    .map((v) =>
      Math.round(v * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')
/** One stroke style. Widths are CSS pixels; dash is [on, off] in CSS pixels along the line. */
export interface LineStyle {
  w: number
  core: RGB
  coreNight: RGB
  /** Half width added on each side for the casing; 0 draws no casing. */
  cw: number
  casing: RGB
  casingNight: RGB
  dash?: [number, number]
}
const NIGHT_CASING = rgb(0x0b1624)
const line = (w: number, core: number, night: number, cw: number, casing: number): LineStyle => ({
  w,
  core: rgb(core),
  coreNight: rgb(night),
  cw,
  casing: rgb(casing),
  casingNight: NIGHT_CASING,
})

export type RoadClass =
  | 'motorway'
  | 'motorwayLink'
  | 'main'
  | 'mainLink'
  | 'sub'
  | 'subLink'
  | 'alley'
  | 'service'
  | 'foot'
  | 'cycle'

export const ROAD: Record<RoadClass, LineStyle> = {
  motorway: line(5, 0xef6a4c, 0xff8a6b, 1.3, 0x7a2314),
  motorwayLink: line(3.2, 0xef6a4c, 0xff8a6b, 1.3, 0x7a2314),
  main: line(4, 0xf4b43c, 0xffc95a, 1.2, 0x7a5410),
  mainLink: line(2.6, 0xf4b43c, 0xffc95a, 1.2, 0x7a5410),
  sub: line(3, 0xfbe27a, 0xfbe27a, 1, 0x7d6a1c),
  subLink: line(2, 0xfbe27a, 0xfbe27a, 1, 0x7d6a1c),
  alley: line(2.2, 0xffffff, 0xd9e2e0, 0.8, 0x4a5c60),
  service: line(1.5, 0xf4f7f6, 0xc4cfcd, 0.7, 0x5d6e72),
  foot: { ...line(1.6, 0x1f6b43, 0x8fe0b0, 0.9, 0xffffff), dash: [1.8, 2.6] },
  cycle: { ...line(1.6, 0x1f6b43, 0x8fe0b0, 0.9, 0xffffff), dash: [5, 2.5] },
}
/** Draw order inside the road layer: the casings of all classes first, then the cores from low to high. */
export const ROAD_ORDER: RoadClass[] = [
  'cycle',
  'foot',
  'service',
  'alley',
  'subLink',
  'sub',
  'mainLink',
  'main',
  'motorwayLink',
  'motorway',
]
/** Tunnels lie on the surface as dashes without a casing, mixed toward the wash colour. */
export const TUNNEL_DASH: [number, number] = [6, 4]
export const TUNNEL_MIX = 0.45
export const WASH_DAY = rgb(0xf2f6f4)

export const ADMIN = {
  thick: {
    w: 3.4,
    halo: 1.3,
    ink: rgb(0x10282c),
    inkNight: rgb(0xf3f6f2),
    halo1: rgb(0xffffff),
    haloNight: NIGHT_CASING,
  },
  thin: {
    w: 1.2,
    halo: 1,
    dash: [6, 4] as [number, number],
    ink: rgb(0x10282c),
    inkNight: rgb(0xf3f6f2),
  },
  phone: { dash: [5, 3.4] as [number, number] },
}
/** Soft tint of each unit, by name; any other unit takes FALLBACK. */
export const TINT: Record<string, number> = {
  동면: 0x8a6fc2,
  물금읍: 0xd0708a,
  양주동: 0x3a9d96,
  중앙동: 0xc9a24a,
}
export const TINT_FALLBACK = 0x7f8f8a
export const TINT_ALPHA = { day: 0.14, dayRoads: 0.11, night: 0.2, nightRoads: 0.16 }

export const TRANSIT = {
  bus: { core: rgb(0x1f5fd1), coreNight: rgb(0x7fb0ff), cw: 1.1, w0: 2, per: 0.3, max: 6 },
  line2: { w: 4.2, cw: 1.3, core: rgb(0x17803f), coreNight: rgb(0x5fd08a) },
  yangsan: { w: 4.2, cw: 1.3, core: rgb(0xc01e63), coreNight: rgb(0xff7fb2) },
  ladder: { w: 1.5, dash: [3, 3] as [number, number] },
  stop: { r: 3.6, ring: 1.6, fill: rgb(0x1f5fd1), fillNight: rgb(0x7fb0ff) },
  station: { r: 6, ring: 3 },
  white: rgb(0xffffff),
  night: NIGHT_CASING,
}

export const LABEL = {
  admin: { px: 17, phone: 15, weight: 800, halo: 4 },
  legal: { px: 12.5, phone: 11.5, weight: 650, halo: 3 },
  stop: { px: 11.5, weight: 600, halo: 2.6 },
  station: { px: 12.5, phone: 11.5, weight: 750 },
  /** Show stop names from this screen scale (px per metre). */
  stopScale: 0.5,
  /** A legal unit shows its name when its width is this many times the text width. */
  legalRatio: 2.2,
  margin: 4,
  merge: 150,
}
export const BOARD = 1000
export const PHONE_MAX = 700
export const isPhone = () => innerWidth <= PHONE_MAX
export const FADE_MS = { on: 160, off: 180, ghost: 240 }
