import { Group, Texture } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { TextureLoader } from 'three'

export type Point = [number, number, number]
export type XZ = [number, number]
export interface Building {
  id: string
  use: string
  levels: number
  group?: number
  finish?: {
    style: string
    axis: number
    roof: string
    front?: number[]
    pilotis?: [number, number, number]
    accent?: number
    rise?: number
  }
  estate?: 'honors' | 'royal' | 'eg' | 'ubora'
  home?: { key: string; origin: XZ; axis: number }
  h: number
  base: number
  name: string
  rings: XZ[][]
  // A complete exterior for reviewed buildings cut by the detailed terrain edge.
  outer?: XZ[][]
  parts?: { h: number; rings: XZ[][] }[]
  source: string
  method: string
}
export interface BusPlatform {
  id: number
  name: string
  lines: string[]
  sM: number
  side: 1 | -1
  offset: number
  post: boolean
  bay: number
}
type Sides<A> = { left?: A; right?: A }
export type MedianKind = 'striped' | 'raised' | 'planted' | 'rail' | 'mesh' | 'posts' | 'fence'
/** Beside the carriageway: a strip of soil, a guard rail, or a pavement on the bridge. */
/** What lies beside the carriageway: a kerb with a strip of soil or paving, a
 * kerb alone, a coping with a guard rail, the footway of a bridge, or the
 * asphalt of the next road. */
export type SideKind = 'walk' | 'kerb' | 'rail' | 'deck' | 'open'
/** Paint, kerbs and furniture measured on the aerial picture. Every place is a
 * distance along the axis of the road and an offset to the right of it. */
export interface RoadMarks {
  dash?: [number, number]
  lines?: ['dash' | 'white' | 'yellow' | 'block', number[][]][]
  /** Yellow line at the kerb: from, to, its distance to the kerb at both ends, count. */
  edges?: Sides<number[][]>
  /** From, to, and the offsets of both ends of the crossing. */
  zebra?: (number | string)[][]
  stop?: number[][]
  /** From, to, and the offsets of both ends; an optional colour ('green', 'grey') instead of red. */
  red?: (number | string)[][]
  /** Shape, tip and direction of travel. */
  arrows?: [string, number, number, number][]
  speed?: number[][]
  hatch?: number[][][]
  /** Distance and both edges of the strip between the directions. */
  median?: [MedianKind, number[][]][]
  joints?: number[][]
  lamps?: Sides<number[]>
  sides?: Sides<[number, SideKind][]>
  /** Outer edge of the pavement on a bridge, and the openings in its railing. */
  deck?: Sides<number[][]>
  gaps?: Sides<number[][]>
}
export interface Street {
  platforms?: BusPlatform[]
  id: number
  kind: string
  width: number
  lanes: number
  one: boolean
  name: string
  points: Point[]
  raised: boolean
  tunnel: boolean
  drive?: boolean
  course?: boolean
  edge?: number[]
  /** A retaining wall holds one of its sides. */
  walled?: boolean
  /** Runs of one paving: first vertex, colour, sometimes the colour of a border
   * and a width of its own. */
  surface?: [number, number, (number | null)?, number?][]
  /** The paving lies over the path in whose side it ends. */
  over?: boolean
  /** Surveyed distance between the kerbs at every point. */
  widths?: number[]
  marks?: RoadMarks
  /** This footway lies on the deck of a surveyed bridge, which draws it. */
  carried?: boolean
}
export interface Lot {
  xz: XZ
  w: number
  d: number
  angle: number
  kind: string
}
/** The gate in the frame of its roof: `u` along the lanes, `v` across them. */
export interface TollGate extends Lot {
  level: number
  // Offset across the lanes, then both ends.
  islands: [number, number, number][]
  closed: number
  from: number
  step: number
  // Offset of the middle of each lane at every station.
  lanes: number[][]
}
export interface TollSite extends TollGate {
  concrete: [number, number]
  // Station, kerbs, edge lines and median, then offset and level of both links.
  rows: number[][]
  dashes: [number, number, number, number][]
  guides: ['blue' | 'red' | 'both', XZ[]][]
  arrows: [number, number, number, number][]
  limits: [number, number, number][]
  words: [number, number, string][]
  passage: [number, number, number, number]
  // Station, first lane and number of lanes below each sign portal.
  gantries: [number, number, number][]
  screen: XZ[]
}
export interface City {
  buildings: Building[]
  roads: Street[]
  bays: Point[]
  parkPaving: [
    'path' | 'rubber' | 'clay' | 'square' | 'honeycomb' | 'stone' | 'concrete' | 'brick' | 'asphalt',
    XZ[],
    number[],
    number,
    number?,
  ][]
  courts: ['play' | 'pergola' | 'art' | 'swing' | 'climb' | 'round', number, number, number][]
  yard: [number, number, number, 0 | 1 | 2, 0 | 1][]
  parking: Lot[]
  sports: Lot[]
  overhead: Point[]
  yangsanLine: {
    way: number
    points: Point[]
    supports: [number, number, number, number][]
    northern: Point[]
    inside: [number, number]
    station: Point
    siding: Point[]
    origin: number
  }
  // Surface of Dabangcheon: both ends of each section and its level.
  creek: [number, number, number, number, number][]
  toll: TollSite
  inlineLoop: XZ[]
}
export interface Route {
  plaza?: TollGate
  id: string
  mode: 'rail' | 'walk' | 'car' | 'cycle'
  points: Point[]
  stops: { sM: number; dwellS: number }[]
  name: string
  speedMps: number
  next: string[]
  /** Share of vehicles that take each successor; required with two or more. */
  split?: number[]
  sM: number[]
  width?: number
  sourceWayIds: number[]
}
export interface Movement {
  id: string
  enter: string
  exit: string[]
  sM: number
  clearM: number
  /** Distance from the lane to the kerb at a stop line that the survey paints. */
  kerbM?: number
  /** Half width of the road at that stop line: the crossing spans it, centred on the axis. */
  halfM?: number
  group: string
  conflicts: string[]
  /** Merge zones only: which approach has the right of way; without it the faster approach is major (src/sim/merges.ts). */
  priority?: 'major' | 'minor'
}
export interface BusCall {
  id: number
  name: string
  sM: number
  shift: number
  bay: number
}
export interface BusService {
  line: string
  path: string[]
  calls: BusCall[]
}
export interface Network {
  buses?: BusService[]
  paths: Route[]
  junctions: { id: string; kind: 'merge' | 'signal'; movements: Movement[] }[]
  signals: {
    id: string
    phases: { seconds: number; kind: 'veh' | 'clear' | 'side' | 'walk'; allow: string[] }[]
  }[]
  entries: { id: string; interval: number }[]
}
export interface Preset {
  id: string
  label: string
  pivot: Point
  bearing: number
  elevation: number
  width: number
}
export interface Views {
  presets: Preset[]
  anchors: { walk: Point; deck: Point }
}
export interface Tile {
  id: number
  url: string
  boundsXZ: [number, number, number, number]
  byteLength: number
  sha256: string
}
export interface Manifest {
  tiles: Tile[]
  schemaVersion: number
  projectedCrs: string
  boundsXZ: number[]
  city?: string
  overview: string
  landmark: string
  mobility: string
  views: string
  credits: string
  stats: Record<string, number>
}
export interface Data {
  terrain: Group
  tower: Group
  soil: Texture
  land: Texture
  city: City
  trees: Int16Array
  height: Height
  alignment: Pick<Route, 'mode' | 'width' | 'points'>[]
  mobility: Network
  views: Views
  credits: [string, string][]
  manifest: Manifest
}
export type Height = (x: number, z: number) => number
export function gridHeight(grid: Int16Array): Height {
  if (grid.length !== 801 * 801) throw new Error('지형 크기 불일치')
  return (x, z) => {
    const a = Math.max(0, Math.min(800, (x + 1000) * 0.4)),
      b = Math.max(0, Math.min(800, (z + 1000) * 0.4))
    const i = Math.min(799, Math.floor(a)),
      j = Math.min(799, Math.floor(b)),
      dx = a - i,
      dz = b - j
    const k = i + j * 801
    return (
      ((grid[k] * (1 - dx) + grid[k + 1] * dx) * (1 - dz) +
        (grid[k + 801] * (1 - dx) + grid[k + 802] * dx) * dz) /
      100
    )
  }
}
const root = (import.meta.env?.BASE_URL ?? '/') + 'scene/'
export async function read(name: string) {
  const r = await fetch(root + name)
  if (!r.ok) throw new Error(name + ' ' + r.status)
  return r
}
export async function unpack(name: string) {
  const r = await read(name)
  const buf = await r.arrayBuffer()
  if (new Uint8Array(buf, 0, 1)[0] !== 31) return buf
  return new Response(
    new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip')),
  ).arrayBuffer()
}
export async function loadData(progress: (s: string) => void): Promise<Data> {
  const manifest: Manifest = await (await read('manifest.json')).json()
  if (
    manifest.schemaVersion !== 2 ||
    manifest.projectedCrs !== 'EPSG:5187' ||
    manifest.boundsXZ.join(',') !== '-1000,-1000,1000,1000' ||
    manifest.tiles.length !== 16
  )
    throw new Error('지원하지 않는 장면 형식')
  const files = [
    manifest.overview,
    manifest.landmark,
    manifest.views,
    manifest.credits,
    manifest.mobility,
    ...manifest.tiles.map((t) => t.url),
  ]
  if (files.some((name) => !/^([\w-]+\/)?[\w.-]+$/.test(name) || name.includes('..')))
    throw new Error('올바르지 않은 장면 경로')
  const loader = new GLTFLoader(),
    textures = new TextureLoader()
  progress('두 물길과 도시를 불러오는 중')
  const [landscape, tower, city, trees, height, soil, land, views, credits, mobility] =
    await Promise.all([
      loader.loadAsync(root + manifest.overview),
      loader.loadAsync(root + manifest.landmark),
      unpack('city.json.gz'),
      unpack('trees.bin.gz'),
      unpack('height.bin.gz'),
      textures.loadAsync(root + 'ground.webp'),
      textures.loadAsync(root + 'land.png'),
      read(manifest.views).then((r) => r.json()),
      read(manifest.credits).then((r) => r.json()),
      read(manifest.mobility)
        .then((r) => r.json())
        .then((m: Network & { schemaVersion: number }) => {
          if (
            m.schemaVersion !== 2 ||
            m.paths.filter((t) => t.mode === 'rail').length !== 2 ||
            !m.signals ||
            !m.entries ||
            !m.junctions
          )
            throw new Error('잘못된 교통 자료')
          return m
        })
        .catch((e) => {
          // The scene still loads without traffic, but the reason must not vanish.
          console.error('교통 자료를 불러오지 못함', e)
          return null
        }),
    ])
  const alignment =
    mobility?.paths ??
    (await unpack('alignment.json.gz')
      .then((b) => JSON.parse(new TextDecoder().decode(b)))
      .catch((e) => {
        console.error('경로 대체 자료를 불러오지 못함', e)
        return []
      }))
  return {
    terrain: landscape.scene,
    alignment,
    tower: tower.scene,
    soil,
    land,
    manifest,
    credits,
    views,
    mobility: mobility ?? { paths: [], junctions: [], signals: [], entries: [] },
    trees: new Int16Array(trees),
    height: gridHeight(new Int16Array(height)),
    city: JSON.parse(new TextDecoder().decode(city)),
  }
}
