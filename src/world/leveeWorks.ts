import * as T from 'three'
import type { City, Data, Point, XZ } from '../model'
import works from '../../data/overrides/levee-works.json'
import { Batch, lerp, pick, random, surface } from './batch'
import type { Obstacles } from './collision'
import { setMapUV } from './land'
import { outfall, platform, pool } from './leveeGates'
import { pavements, tones } from './leveePaving'
import { shelter, toilet } from './leveeShelters'
import { beside, dense, fence, type Site, stair, wall } from './leveeStairs'
import { strip } from './roadSurface'

const spot = (k: Site, x: number, z: number, lift = 0): Point => [x, k.height(x, z) + lift, z]

/** Courses of blocks in metres along and up the wall, from the UVs. */
function blockwork(block: XZ, gap: number, joint: number) {
  const mat = surface({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })
  const uniforms = {
    blockSize: { value: new T.Vector3(...block, gap) },
    jointTone: { value: new T.Color(joint) },
  }
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms)
    s.vertexShader =
      'varying vec2 course;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ncourse=uv;')
    s.fragmentShader =
      'varying vec2 course;uniform vec3 blockSize,jointTone;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 cell=course/blockSize.xy;
      cell.x+=.5*mod(floor(cell.y),2.);
      vec2 aa=max(fwidth(cell),vec2(.002));
      float near=1.-smoothstep(.16,.9,max(aa.x,aa.y));
      vec2 inner=.5-blockSize.z/blockSize.xy;
      vec2 edge=smoothstep(inner-aa*.6,inner+aa*.6,abs(fract(cell)-.5));
      float tint=fract(sin(dot(floor(cell),vec2(12.99,78.23)))*4375.85);
      float grit=fract(sin(dot(floor(course*31.),vec2(8.13,4.94)))*4131.);
      diffuseColor.rgb*=1.+near*((tint-.5)*.34+(grit-.5)*.08);
      diffuseColor.rgb=mix(diffuseColor.rgb,jointTone*(.8+.4*grit),max(edge.x,edge.y)*near*.8);
    `,
      )
  }
  return mat
}

/** Dry grass that hangs over the ledge of a course. */
function tufts(k: Site, ledge: XZ[], y: number, r: () => number) {
  for (const [x, z] of dense(ledge as number[][], 0.7).slice(2, -2)) {
    if (r() > 0.55 || k.height(x, z) > y) continue
    const tone = pick([0x66703f, 0x84834e, 0x9c8f5f, 0x566335], r())
    for (let i = 0; i < 6; i++) {
      const [u, v, lean] = [x + r() - 0.5, z + r() - 0.5, (r() - 0.5) * 0.4]
      const tip: Point = [u + lean, y + 0.08 + 0.26 * r(), v + lean]
      k.solid.tri([u - 0.07, y - 0.02, v], tip, [u + 0.07, y - 0.02, v + 0.04], tone)
    }
  }
}

/** Set-back courses with plants on their ledges. A lid closes the strip
 * between the face and the bank, since the height grid falls short of it. */
function blockWall(k: Site, blocks: Batch, turf: Batch) {
  const COURSE = 0.49,
    r = random(752)
  for (const { path, w, top } of works.blockWall) {
    const line = dense(path, 5),
      cap = top - 7
    for (let i = 0; i < 5; i++) {
      const face = beside(line, -0.09 * i),
        high = cap - i * COURSE
      wall(blocks, face, w, high, high - COURSE - 0.06, 0xaea593, 0x8f8873)
      if (i) tufts(k, beside(line, -w / 2 - 0.09 * i + 0.06), high, r)
    }
    fence(k, 'levee-wall', line, w + 0.3, cap, cap - 3)
    lid(k, turf, line, cap - 0.04, 4.2, 1)
  }
}

/** Ground carried behind a vertical wall, up to the undisturbed bank. */
function lid(k: Site, turf: Batch, path: XZ[], top: number, reach: number, side: 1 | -1) {
  const line = dense(path, 1.2)
  const rows = [0, 0.25, 0.5, 0.75, 1].map((t) => beside(line, side * t * reach))
  const at = (i: number, j: number): Point => {
    const end = rows[4][j],
      [x, z] = rows[i][j],
      bank = k.height(...end),
      ground = k.height(x, z)
    return [x, i < 4 ? Math.max(lerp(top, bank, i / 4), ground + 0.03) : bank - 0.06, z]
  }
  // The ground material only shows its upper side.
  for (let j = 1; j < line.length; j++) {
    const [m, n] = side > 0 ? [j - 1, j] : [j, j - 1]
    for (let i = 1; i < 5; i++) turf.quad(at(i - 1, m), at(i, m), at(i, n), at(i - 1, n), 0xffffff)
  }
}

function revetment(k: Site, b: Batch) {
  const across = 8,
    step = 10.5 / across,
    tone = 0x9c9e97
  // The ground bulges at the edge of the crest, more than its samples show.
  const lift = (j: number) => 0.08 + 0.1 * Math.min(1, Math.max(0, 1.4 - j / 2.5))
  for (const { upper, lower } of works.revetment) {
    for (const [line, up] of [
      [upper, lift(0)],
      [lower, lift(across)],
      [[upper[0], lower[0]], lift(0)],
      [[upper.at(-1)!, lower.at(-1)!], lift(0)],
    ] as [number[][], number][])
      wall(
        k.solid,
        dense(line, 1.8),
        0.12,
        (x, z) => k.height(x, z) + up,
        (x, z) => k.height(x, z) - 0.15,
        tone,
      )
    let s = 0
    for (let i = 1; i < upper.length; i++) {
      const edges = [upper, lower].map((line) => [line[i - 1], line[i]])
      const length = Math.hypot(...[0, 1].map((c) => upper[i][c] - upper[i - 1][c]))
      const n = Math.ceil(length / 1.8),
        run = length / n
      // Fine enough to follow the ground in both directions.
      const p = (m: number, j: number) => {
        const [x, z] = [0, 1].map((c) => {
          const [a, d] = edges.map(([from, to]) => lerp(from[c], to[c], m / n))
          return lerp(a, d, j / across)
        })
        return spot(k, x, z, lift(j))
      }
      for (let m = 0; m < n; m++, s += run)
        for (let j = 0; j < across; j++) {
          const [from, to] = [p(m, j), p(m + 1, j + 1)]
          b.quad(from, p(m, j + 1), to, p(m + 1, j), tone, 1, 1, run, step, s, j * step)
        }
    }
  }
}

/** Surface of the creek at the nearest of its sections. */
function surfaceOf(creek: City['creek'], x: number, z: number) {
  const away = creek.map((row) => Math.hypot((row[0] + row[2]) / 2 - x, (row[1] + row[3]) / 2 - z))
  return creek[away.indexOf(Math.min(...away))][4]
}

function stones(k: Site, creek: City['creek']) {
  const r = random(96)
  for (const { rows, aside } of works.stones)
    for (const [i, [x, z]] of [...rows, ...aside].entries()) {
      // The blocks aside of a row, where walkers can pass, take its direction.
      const own = i < rows.length
      const [a, b] = [rows[own ? Math.max(0, i - 1) : 0], rows[Math.min(rows.length - 1, i + 1)]]
      const top = surfaceOf(creek, x, z) + 0.33 + 0.05 * r()
      const foot = Math.min(k.height(x, z), top - 0.5) - 0.1
      const angle = Math.atan2(b[1] - a[1], b[0] - a[0]) + (r() - 0.5) * 0.16
      k.solid.box(
        x,
        (top + foot) / 2,
        z,
        0.74 + 0.1 * r(),
        top - foot,
        1.08 + 0.12 * r(),
        pick([0xc9c6bb, 0xbfbcb1, 0xd2cfc5], r()),
        angle,
      )
    }
}

/** Stairs, walls, pavings, shelters and gate works on the levees. Places
 * come from the aerial picture, details from street views. */
export function leveeWorks(parent: T.Object3D, data: Data, obstacles: Obstacles, ground: T.Material) {
  const group = new T.Group()
  group.name = 'levee-works'
  parent.add(group)
  const { roads, creek } = data.city
  const k: Site = { height: data.height, obstacles, solid: new Batch(), detail: new Batch() }
  const turf = new Batch(),
    blocks = new Batch(),
    slope = new Batch()
  for (const [i, s] of works.stairs.entries()) {
    const foot = stair(k, s, 40 + i)
    if (!s.on || !s.onWidth) continue
    const gap =
      Math.hypot(s.on[0] - s.top[0], s.on[1] - s.top[1]) -
      Math.hypot(foot[0] - s.top[0], foot[1] - s.top[1])
    const path = dense([foot, s.on], 2).map(([x, z]) => spot(k, x, z))
    // The path goes on from the last tread, unless the flight covers it.
    if (gap > 0.5) strip(k.detail, path, s.onWidth, 0.01, 0, tones[s.onLook!], data.height)
  }
  blockWall(k, blocks, turf)
  revetment(k, slope)
  const floor = pavements(group, k, roads)
  for (const s of works.shelters) shelter({ ...k, height: floor }, s)
  for (const s of works.toilets) toilet(k, s)
  for (const s of works.platforms) platform(k, s, roads)
  for (const s of works.pools)
    pool(k, s, roads, (path, top, side) => lid(k, turf, path, top, 4.6, side))
  outfall(k, roads)
  stones(k, creek)
  for (const { x, z, w, d, deg, wet } of works.slabs) {
    const a = (deg * Math.PI) / 180,
      top = surfaceOf(creek, x, z) + wet
    k.solid.box(x, top - 0.6, z, w, 0.6, d, tones.pale, a)
    k.detail.box(x, top - 0.16, z, w, 0.32, d, tones.pale, a)
  }
  for (const [x, z] of works.bollards.flatMap((b) => b.rows)) {
    const y = data.height(x, z)
    k.solid.cylinder(x, y, z, 0.09, 0.95, 0x2d3133, 8)
    k.solid.cylinder(x, y + 0.72, z, 0.095, 0.09, 0xe4e5e0, 8)
    obstacles.add('post', [x - 0.08, y, z], [x + 0.08, y, z], 0.18, 0, 0.95)
  }
  k.solid.add(group, surface(), 'levee-works')
  k.detail.add(
    group,
    surface({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
    'levee-trim',
    false,
  )
  blocks.add(group, blockwork([1.25, 0.49], 0.015, 0x5f574a), 'block-wall')
  slope.add(group, blockwork([0.5, 0.5], 0.045, 0x747b64), 'revetment', false)
  const cover = turf.geometry()
  setMapUV(cover)
  const mesh = new T.Mesh(cover, ground)
  mesh.receiveShadow = true
  mesh.name = 'levee-turf'
  group.add(mesh)
  return group
}
