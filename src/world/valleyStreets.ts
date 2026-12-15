import * as T from 'three'
import type { Point, XZ, Height } from '../model'
import { Batch, clamp, ink, lerp, surface } from './batch'
import { cycleSurface } from './cycleway'
import type { Lamp } from './night'
import { move, sections, strip, verges } from './roadSurface'

type Road = {
  id: string
  // Residential, arterial, motorway, path, riverside paths on the west and the east bank.
  k: 0 | 1 | 2 | 3 | 4 | 5
  w: number
  n: number // negative for a separated carriageway
  l?: number // lanes left of the path's direction, only where they differ from the right
  p: XZ[]
  start?: [number, number]
  end?: [number, number]
  seam?: number
  rise?: [number, number, number, number, number]
  piers?: number[]
  gaps?: XZ[]
  crossings?: number[]
  c?: XZ[] // pavings of a riverside path: start of each and its colour
}
export type OuterStreets = { regions: [number, number, number, number][]; paths: Road[] }
type Works = { civil: Batch; trim: Batch; lit: Batch; lamps: Lamp[] }
const ramp = (v: number) => {
  const t = clamp(v, 0, 1)
  return t * t * (3 - 2 * t)
}

function pavement() {
  const mat = surface({ polygonOffset: true, polygonOffsetUnits: -1, polygonOffsetFactor: -0.75 })
  mat.onBeforeCompile = (s) => {
    s.vertexShader =
      'attribute vec4 margins; varying vec4 road; varying vec2 metre;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nroad=margins;metre=uv;',
      )
    s.fragmentShader =
      `
      varying vec2 metre;
      varying vec4 road;
      float enamel(float d,float width,float px) {
        float aa=max(.009,px*.55);
        return (1.-smoothstep(width-aa,width+aa,abs(d)))*min(1.,width*2.1/aa);
      }
      ` +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>
        vec2 stepSize=fwidth(metre)+.0001;
        float edge=road.x-abs(metre.y);
        // The fraction of the lane count holds the lanes on the left, in sixteenths. Zero is an even split.
        float lanes=floor(abs(road.y)+.25);
        float left=(abs(road.y)-lanes)*16.;
        float worn=sin(.48*metre.x+.3*metre.y)*.026+sin(.15*metre.x)*.049;
        diffuseColor.rgb*=.945+worn+.055*smoothstep(0.,.48,edge);
        if(lanes>.5){
          float width=road.x*2./max(1.,lanes);
          float y=metre.y;
          // The centre line lies between the two groups of lanes, in the middle when the split is even.
          float split=left>.5?left*width-road.x:0.;
          float centre=enamel(y-split,.083,stepSize.y);
          float limit=enamel(edge-min(.379,width*.095),.083,stepSize.y);
          float stripe=mod(edge+width*.5,width)-width*.5;
          float dividers=enamel(stripe,.071,stepSize.y)*step(1.2,edge)*(left>.5&&road.y>1.5?1.-step(abs(y-split),.2):1.);
          float mark=1.-smoothstep(.34,2.7,stepSize.y);
          float cycle=lanes>2.5?12.:8.;
          float dash=1.-smoothstep(cycle*.194-stepSize.x*.5,cycle*.194+stepSize.x*.5,abs(mod(metre.x,cycle)-cycle*.5));
          float lit=mark*smoothstep(-.09,.19,road.z);
          float white=max(limit,dividers*dash);
          float yellow=road.y>1.5?centre:0.;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.851,.85,.798),white*lit);
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.925,.532,.054),yellow*lit);
          float zebra=enamel(mod(y+.51,1.02)-.51,.231,stepSize.y);
          float stopBar=enamel(road.w-3.86,.204,stepSize.x)*smoothstep(-.44,.03,road.z);
          float crossing=enamel(road.w,1.97,stepSize.x)*zebra;
          float paint=max(crossing,stopBar)*step(.28,edge)*mark;
          diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.834,.832,.79),paint);
        }
      `,
      )
  }
  return mat
}

// A cut in the elevation model can fall inside a wide triangle. Split only
// where ground breaks through the pavement. A shared edge gets the same
// midpoint on both faces, including UVs, gaps in paint and material tint.
function conform(batch: Batch, level: Height, attributes: number[]) {
  const { pos, idx, col, uv } = batch
  const split = new Map<number, number>()
  const vertex = (x: number, y: number, z: number, a: number, b: number) => {
    const id = pos.length / 3
    pos.push(x, y, z)
    for (const values of [col, uv, attributes]) {
      if (!values.length) continue
      const n = values === uv ? 2 : values === attributes ? 4 : 3
      for (let k = 0; k < n; k++) {
        const sum = values[a * n + k] + values[b * n + k]
        values.push(sum * 0.5)
      }
    }
    return id
  }
  const edge = (a: number, b: number) => {
    const key = Math.min(a, b) * 1048576 + Math.max(a, b)
    const old = split.get(key)
    if (old !== undefined) return old
    const i = a * 3,
      j = b * 3,
      x = (pos[i] + pos[j]) * 0.5,
      z = (pos[i + 2] + pos[j + 2]) * 0.5
    const ground = level(x, z),
      mid = (pos[i + 1] + pos[j + 1]) * 0.5
    if (ground + 0.045 < mid) {
      if (mid - ground > 2.15) return -1
      const clear = (k: number) =>
        level((pos[k] + x) * 0.5, (pos[k + 2] + z) * 0.5) + 0.03 < (pos[k + 1] + mid) * 0.5
      if (clear(i) && clear(j)) return -1
    }
    const id = vertex(x, Math.max(mid, ground + 0.137), z, a, b)
    split.set(key, id)
    return id
  }
  const emit = (a: number, b: number, c: number, depth: number) => {
    if (depth < 13) {
      const ab = edge(a, b),
        bc = edge(b, c),
        ca = edge(c, a)
      if (ab >= 0 || bc >= 0 || ca >= 0) {
        if (ab >= 0 && bc >= 0 && ca >= 0) {
          emit(a, ab, ca, depth + 1)
          emit(b, bc, ab, depth + 1)
          emit(c, ca, bc, depth + 1)
          emit(ab, bc, ca, depth + 1)
          return
        }
        const length = (u: number, v: number, m: number) =>
          m < 0 ? -1 : (pos[u * 3] - pos[v * 3]) ** 2 + (pos[u * 3 + 2] - pos[v * 3 + 2]) ** 2
        const p = length(a, b, ab),
          q = length(b, c, bc),
          r = length(c, a, ca)
        const splitAt = (i: number, j: number, k: number, mid: number) => {
          emit(i, mid, k, depth + 1)
          emit(mid, j, k, depth + 1)
        }
        if (p >= q && p >= r) splitAt(a, b, c, ab)
        else if (q >= r) splitAt(b, c, a, bc)
        else splitAt(c, a, b, ca)
        return
      }
      const x = (pos[a * 3] + pos[b * 3] + pos[c * 3]) / 3,
        z = (pos[a * 3 + 2] + pos[b * 3 + 2] + pos[c * 3 + 2]) / 3
      const h = level(x, z)
      if (h + 0.043 > (pos[a * 3 + 1] + pos[b * 3 + 1] + pos[c * 3 + 1]) / 3) {
        // A ridge can pass through the interior without touching an edge
        // sample. Shrink the entire footprint instead of cutting thin fans.
        const mid = (i: number, j: number) =>
          vertex(
            (pos[i * 3] + pos[j * 3]) * 0.5,
            (pos[i * 3 + 1] + pos[j * 3 + 1]) * 0.5,
            (pos[i * 3 + 2] + pos[j * 3 + 2]) * 0.5,
            i,
            j,
          )
        const p = mid(a, b),
          q = mid(b, c),
          r = mid(c, a)
        emit(a, p, r, depth + 1)
        emit(b, q, p, depth + 1)
        emit(c, r, q, depth + 1)
        emit(p, q, r, depth + 1)
        return
      }
    }
    batch.idx.push(a, b, c)
  }
  batch.idx = []
  for (let j = 0; j < idx.length; j += 3) emit(idx[j], idx[j + 1], idx[j + 2], 0)
}

function spacing(road: Road, distance: number) {
  let space = 72
  if (road.gaps) for (const [q, w] of road.gaps) space = Math.min(space, Math.abs(distance - q) - w)
  return space
}

/** The cloverleaf passes back under itself. Use chainage for elevation,
 * markings, lights and supports rather than the nearest point in plan. */
function sample(road: Road, level: Height, low: boolean) {
  const { p, k, start, end, rise } = road
  const interval = (k >= 4 ? 3.35 : rise ? 6.5 : k === 0 ? 9.1 : 7.15) * (low ? 1.47 : 1)
  const points: Point[] = [],
    distances: number[] = [],
    lift: number[] = [],
    bearings: XZ[] = []
  const joints = sections(p.map(([x, z]) => [x, 0, z])).map(([a, q]) => [
    -Math.sin(a) * q,
    Math.cos(a) * q,
  ])
  const breaks = [...(road.piers ?? []), ...(rise?.slice(0, 4) ?? [])]
  for (const [s, w] of road.gaps ?? []) breaks.push(s, s - w - 0.97, s + w + 0.97)
  breaks.push(...(road.crossings ?? []), ...(road.c ?? []).map(([s]) => s))
  breaks.sort((a, b) => a - b)
  let total = 0
  const add = (x: number, z: number, s: number) => {
    const y = level(x, z)
    const h = rise
      ? rise[4] *
        ramp(Math.min((s - rise[0]) / (rise[1] - rise[0]), (rise[3] - s) / (rise[3] - rise[2])))
      : 0
    distances.push(s)
    lift.push(h)
    const clearance = k >= 4 ? 0.149 : k === 3 ? 0.095 : k === 2 ? 0.213 : k === 1 ? 0.17 : 0.119
    points.push([x, y + h + clearance, z])
  }
  add(p[0][0], p[0][1], 0)
  bearings.push([joints[0][0], joints[0][1]])
  for (let j = 1; j < p.length; j++) {
    const [x, z] = p[j - 1],
      [u, v] = p[j]
    const n = Math.hypot(u - x, v - z)
    if (n < 0.001) continue
    let last = 0
    function until(stop: number) {
      const count = Math.ceil((stop - last) / interval)
      for (let i = 1; i <= count; i++) {
        const d = lerp(last, stop, i / count)
        add(lerp(x, u, d / n), lerp(z, v, d / n), total + d)
        // Use the same mitres when adding extra subdivisions at junctions.
        const start = joints[j - 1],
          end = joints[j]
        bearings.push([lerp(start[0], end[0], d / n), lerp(start[1], end[1], d / n)])
      }
      last = stop
    }
    for (const s of breaks) {
      const t = s - total
      if (t > last + 0.04 && t < n - 0.04) until(t)
    }
    until(n)
    total += n
  }
  for (const [i, pt] of points.entries()) {
    const s = distances[i]
    if (road.seam && s < 12) pt[1] += 0.1 * ramp(1 - s / 12)
    if (start && s < 12) pt[1] = lerp(pt[1], start[1], ramp(1 - s / 12))
    if (end && total - s < 12) pt[1] = lerp(pt[1], end[1], ramp(1 - (total - s) / 12))
  }
  return { points, distances, lift, bearings }
}

export function valleyStreets(
  host: T.Group,
  data: OuterStreets,
  level: Height,
  low: boolean,
  works: Works,
  soil: T.Material,
) {
  const { paving, cycle, verge, margins } = streetMeshes(data, level, low, works)
  const mat = pavement()
  const mesh = paving.add(host, mat, '원경 · 도로와 보행로', false)
  mesh.geometry.setAttribute('margins', new T.Float32BufferAttribute(margins, 4))
  const bike = cycleSurface().mat
  cycle.add(host, bike, '원경 · 양산천 자전거길', false)
  // The slopes beside the paths continue the picture of the outer ground.
  verge.uv = verge.uv.map(
    (_, i) => 0.5 + (i % 2 ? -verge.pos[i * 1.5 + 0.5] : verge.pos[i * 1.5]) / 12000,
  )
  verge.add(host, soil, '원경 · 양산천 둑 비탈', false, false)
  return { asphalt: mat, bike }
}

export function streetMeshes(data: OuterStreets, level: Height, low: boolean, works: Works) {
  const { civil, trim, lit, lamps } = works
  const paving = new Batch(),
    cycle = new Batch(),
    verge = new Batch(),
    margins: number[] = []
  for (const r of data.paths) {
    const { k, w, n } = r
    const { points, distances, lift, bearings } = sample(r, level, low)
    if (k >= 4) {
      // Follow the higher shoulder of the embankment with a level strip.
      // Blend the approaches on either side of a local crest along the path.
      const cross = sections(points)
      const first = r.start ? 1 : 0
      for (const [j, pt] of points.entries()) {
        const [a, q] = cross[j]
        // The first section keeps the height of the path inside the square.
        const clearance = j < first ? 0.02 : 0.114
        for (const side of [-1, 1]) {
          const [x, , z] = move(pt, a, 0, 0, side * w * q * 0.5)
          pt[1] = Math.max(pt[1], level(x, z) + clearance)
        }
      }
      for (const dir of [1, -1]) {
        for (let j = dir > 0 ? 1 : points.length - 2; j >= first && j < points.length; j += dir) {
          const cap = points[j - dir][1] - 0.079 * Math.abs(distances[j] - distances[j - dir])
          points[j][1] = Math.max(points[j][1], cap)
        }
      }
      // Continue the low park luminaires along the uphill shoulder.
      // Keep the four bridge openings free of additional poles.
      let nextLamp = 17
      const side = r.id === 'fea1fe29' ? 1 : -1
      for (const [j, pt] of points.entries()) {
        if (distances[j] < nextLamp || distances.at(-1)! - distances[j] < 11) continue
        const [a] = cross[j]
        const pole = move(pt, a, 0, 0, side * (w * 0.5 + 0.81))
        const [x, , z] = pole
        if (
          [
            [498, -1931],
            [288, -2011],
            [660, -2169],
            [491, -2206],
            [-64, -1390],
            [-287, 1127],
          ].some(([u, v]) => Math.hypot(x - u, z - v) < 18)
        )
          continue
        const h = 4.04
        const floor = level(x, z)
        if (floor < -4.93) continue
        pole[1] = Math.max(floor, pt[1] - 0.22)
        const at = (t: number, v = 0) => move(pole, a, 0, t, v * -side)
        trim.beam([x, floor - 0.18, z], at(h - 0.14), 0.102, 0x444e50)
        trim.beam(at(h - 0.19), at(h, 0.53), 0.073, 0x384346)
        if (!low) trim.box(...at(h, 0.56), 0.229, 0.096, 0.655, 0x465253, a)
        const bulb = at(h - 0.071, 0.565)
        lit.box(...bulb, 0.176, 0.061, 0.519, 0xffefce, a)
        lamps.push({ bulb, height: h })
        nextLamp = distances[j] + (low ? 39 : 30)
      }
      const tone = (i: number) => r.c!.filter(([s]) => s < distances[i] + 0.1).at(-1)![1]
      strip(cycle, points, w, 0, 0, tone, level)
      verges(verge, points, w, level)
      continue
    }
    const half = w / 2
    const spans = Math.max(1, Math.ceil(w / (low ? 9 : 6.6)))
    const colour = ink(
      k === 3
        ? 0xbfb7a2
        : r.crossings
          ? 0x696e6f
          : k === 2
            ? 0x65696c
            : k === 1
              ? 0x737776
              : w < 5
                ? 0x969994
                : 0x818684,
    )
    const road = k === 1 || k === 2
    const lampsEvery = (k === 2 ? 47 : 39) * (low ? 1.32 : 1)
    let next = lampsEvery * 0.52,
      side = 1
    let last: Point[] = []
    for (const [j, [x, y, z]] of points.entries()) {
      const [u, vv] = bearings[j],
        a = Math.atan2(-u, vv),
        s = distances[j],
        h = lift[j]
      const at = (v: number): Point => [x + u * v, y, z + vv * v]
      const gap = spacing(r, s)
      let crossing = 120
      if (r.crossings) for (const mark of r.crossings) crossing = Math.min(crossing, Math.abs(s - mark))
      const edge: Point[] = []
      const along = paving.pos.length / 3
      for (let b = 0; b <= spans; b++) {
        const v = (w * b) / spans - half
        const p = at(v)
        // An oblique curb can be inside the detailed square while its
        // centreline is outside. Clear both triangulations at the seam.
        const d = Math.max(Math.abs(p[0]), Math.abs(p[2]))
        const base = level(p[0], p[2])
        const edgeHeight =
          d < 1000 ? Math.max(base, level((p[0] * 1000.001) / d, (p[2] * 1000.001) / d)) : base
        const street = edgeHeight + (k === 3 ? 0.095 : k === 2 ? 0.213 : k === 1 ? 0.17 : 0.119)
        p[1] = lerp(street, Math.max(y, street), ramp(h / 0.69))
        if ((j === 0 && (r.start || r.seam)) || (j === points.length - 1 && r.end))
          p[1] = r.seam ? y : Math.max(y, street)
        if (b === 0 || b === spans) edge.push(p)
        paving.pos.push(...p)
        paving.col.push(colour.r, colour.g, colour.b)
        paving.uv.push(s, v)
        margins.push(half, road ? n + (Math.sign(n) * (r.l ?? 0)) / 16 : 0, gap, crossing)
        if (!j || !b) continue
        const i = along + b - 1,
          t = i - spans - 1
        paving.idx.push(t, t + 1, i + 1, t, i + 1, i)
      }
      if (j && (h > 0.055 || lift[j - 1] > 0.055)) {
        const deck = h > 2.34 || lift[j - 1] > 2.34
        const depth = deck ? (w < 4 ? 0.61 : 1.41) : 3.12
        const lower = (p: Point, delta: number): Point => [p[0], p[1] - delta, p[2]]
        for (const i of [0, 1]) {
          const l = last[i],
            b = edge[i]
          civil.quad(lower(l, depth), l, b, lower(b, depth), deck ? 0x90a29e : 0xadafa6, 0.49, 0.88)
          if (k === 3) {
            trim.beam(lower(l, -0.92), lower(b, -0.92), 0.083, 0x929fa3)
            trim.beam(l, lower(l, -0.92), 0.071, 0x8e9693)
          } else civil.line(l, b, 0.235, 0.81, 0xb9b9b0)
        }
        if (deck)
          civil.quad(
            lower(last[0], depth),
            lower(edge[0], depth),
            lower(edge[1], depth),
            lower(last[1], depth),
            0x797f7c,
          )
      }
      last = edge
      if (r.piers && h > 2.32 && r.piers.some((d) => Math.abs(d - s) < 0.05)) {
        const floor = level(x, z) - 0.37
        const depth = w < 4 ? 0.61 : 1.41
        const top = y - depth
        civil.cylinder(x, floor, z, w < 4 ? 0.47 : 0.82, top - floor, 0xb6b7b1, 8)
        civil.box(x, top - 0.436, z, 1.72, 0.918, w * 0.8, 0xc0c3bd, a)
      }
      if (!road || s < next || gap < 3.77 || distances[points.length - 1] - s < 9) continue
      const sign = n < 0 ? 1 : side
      const post = sign * (half + (h > 0.1 ? 0 : 0.35))
      const start = at(post)
      start[1] = edge[sign > 0 ? 1 : 0][1]
      const height = k === 2 ? 10.2 : w >= 12 ? 9.1 : 7.21
      const elbow = move(start, a, 0, height - 0.49, 0)
      const bulb = move(start, a, 0, height, -sign * 1.8)
      const metal = 0x828b8a
      trim.beam(move(start, a, 0, -0.44, 0), elbow, 0.126, metal)
      trim.beam(elbow, bulb, 0.092, metal)
      lit.box(...bulb, 0.386, 0.142, 0.882, 0xffdfad, a)
      lamps.push({ bulb, height })
      side = -side
      next = s + lampsEvery
    }
  }
  conform(paving, level, margins)
  conform(cycle, level, [])
  return { paving, cycle, verge, margins }
}
