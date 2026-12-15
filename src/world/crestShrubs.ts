import * as T from 'three'
import green from '../../data/overrides/levee-green.json'
import { Path } from '../sim/path'
import type { Data, Point } from '../model'
import { Batch, ink, lerp, pick, random, TAU } from './batch'
import type { Lamp } from './night'
import { onWorks } from './leveePaving'
import { perInstance } from './reeds'
import { clearOfTrail } from './shore'
import { leaves } from './trees'
import { move, signedYaw } from './transport'

// About one shrub in four keeps dark red leaves through the summer.
const summer = [0x86ad4c, 0x749a44, 0x93b556, 0x7fa647, 0x6f9441, 0x8bb04f, 0x8f463c, 0x9c5645]
const autumn = [0xa65c38, 0x944a34, 0xb46e44, 0x8b5a37, 0xa84c37, 0x967f45, 0x9c533d]
const evergreen = [0x4d7040, 0x587b43, 0x446539]

type Plant = { pose: T.Matrix4; colour: T.Color; turned: number[] }

// Leaf clusters shrink to their hubs as they fall. A few dry ones stay on.
function shape(
  centre: number,
  draw: (b: Batch, cluster: (p: Point, out: number, tilt: number, size: Point) => void) => void,
) {
  const b = new Batch(),
    hubs: number[] = []
  const tag = (rank: number, hub?: Point) => {
    for (let i = hubs.length / 4; i < b.pos.length / 3; i++)
      hubs.push(...(hub ?? b.pos.slice(3 * i, 3 * i + 3)), rank)
  }
  let rank = 0
  draw(b, (hub, out, tilt, [u, v, bulge]) => {
    tag(-1)
    const c = Math.cos(out),
      s = Math.sin(out),
      up = Math.cos(tilt),
      back = Math.sin(tilt)
    const at = (i: number, j: number, k = 0): Point => [
      hub[0] - s * u * i + c * (k * up - v * j * back),
      hub[1] + v * j * up + k * back,
      hub[2] + c * u * i + s * (k * up - v * j * back),
    ]
    b.quad(at(-1, -1), at(-1, 1), at(1, 1), at(1, -1), 0xffffff, 0.68, 1.22)
    // Four faces around a raised centre stay round from the side.
    const n = b.pos.length / 3
    b.pos.push(...at(0, 0, bulge))
    b.uv.push(0.5, 0.5)
    b.col.push(1.05, 1.05, 1.05)
    b.idx.length -= 6
    for (let i = 0; i < 4; i++) b.idx.push(n - 4 + i, n - 4 + ((i + 1) % 4), n)
    tag(hub[1] > 0.6 ? (rank * 0.618) % 1 : 1, hub)
    rank++
  })
  tag(-1)
  const geo = b.geometry(),
    p = geo.getAttribute('position'),
    uv = geo.getAttribute('uv'),
    normal = geo.getAttribute('normal'),
    n = new T.Vector3()
  for (let i = 0; i < p.count; i++) {
    if (hubs[4 * i + 3] < 0) uv.setXY(i, 0.5, 0.5)
    else {
      n.set(p.getX(i), 0.7 * (p.getY(i) - centre), p.getZ(i)).normalize()
      normal.setXYZ(i, n.x, n.y, n.z)
    }
  }
  geo.setAttribute('hub', new T.Float32BufferAttribute(hubs, 4))
  return geo
}

/** Several thin stems with an open round crown, in units of height and width. */
const shrub = (low: boolean) =>
  shape(0.4, (b, cluster) => {
    const rnd = random(5521)
    for (let i = 0; i < 5; i++) {
      const a = (i * TAU) / 5 + 0.7 * rnd(),
        r = 0.13 + 0.12 * rnd(),
        fork: Point = [r * Math.cos(a), 0.42 + 0.16 * rnd(), r * Math.sin(a)]
      b.beam([fork[0] * 0.18, -0.06, fork[2] * 0.18], fork, 0.012, 0x9c8a78)
      for (let k = 0; k < (low ? 2 : 4); k++) {
        const t = a + (k - 1.5) * 0.8 + 0.5 * rnd(),
          w = 0.07 + 0.17 * rnd(),
          x = fork[0] + w * Math.cos(t),
          z = fork[2] + w * Math.sin(t),
          y = 0.72 + 0.24 * rnd() - 0.5 * w,
          d = 0.004
        b.quad(
          [fork[0] - d, fork[1], fork[2] + d],
          [x - d / 2, y, z + d / 2],
          [x + d / 2, y, z - d / 2],
          [fork[0] + d, fork[1], fork[2] - d],
          0x84766a,
        )
      }
    }
    const n = low ? 9 : 20
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n,
        a = 2.4 * i + 0.8 * rnd(),
        y = lerp(0.4, 0.89, t) + 0.07 * (rnd() - 0.5),
        r = 0.36 * Math.sin(Math.PI * (0.16 + 0.72 * t)) * (0.7 + 0.36 * rnd()),
        grow = (low ? 1.42 : 1) * (0.8 + 0.42 * rnd())
      cluster([r * Math.cos(a), y, r * Math.sin(a)], a + 0.6 * (rnd() - 0.5), 0.1 + 0.8 * t, [
        0.165 * grow,
        0.122 * grow,
        0.07,
      ])
    }
    // Closes the crown when seen from above.
    cluster([0.03, 0.8, -0.02], 0.7, 1.4, [0.19, 0.19, 0.13])
  })
/** Narrow crown, leafy down to the ground. */
const cone = () =>
  shape(0.3, (b, cluster) => {
    const rnd = random(877)
    b.beam([0, -0.06, 0], [0, 0.6, 0], 0.04, 0x7a6a58)
    for (let i = 0; i < 12; i++) {
      const t = (i + 0.5) / 12,
        a = 2.4 * i + 0.4 * rnd(),
        r = 0.19 * (1 - t) + 0.02
      cluster([r * Math.cos(a), lerp(0.14, 0.88, t), r * Math.sin(a)], a, 0.28, [
        lerp(0.31, 0.15, t),
        lerp(0.19, 0.14, t),
        0.1,
      ])
    }
  })
/** The small clipped plants between the shrubs. */
const cushion = () =>
  shape(-0.1, (_, cluster) => {
    for (let i = 0; i < 3; i++) {
      const a = (i * TAU) / 3 + 0.3
      cluster([0.12 * Math.cos(a), 0.34, 0.12 * Math.sin(a)], a, 0.36, [0.5, 0.64, 0.2])
    }
    cluster([0, 0.58, 0], 0, 1.4, [0.36, 0.36, 0.34])
  })

// The same movement for the leaves in the picture and in the shadow map.
function shed(s: T.WebGLProgramParametersWithUniforms, season: { value: T.Vector2 }) {
  s.uniforms.season = season
  s.vertexShader =
    'attribute vec4 hub,turned;uniform vec2 season;\n' +
    s.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      float fall=turned.a*max(smoothstep(.6,.95,season.x),smoothstep(.2,.8,season.y));
      float dry=.62*step(.4,fract(.37*instanceMatrix[3].x));
      transformed=mix(transformed,hub.xyz,fall*(hub.w<dry?.7:1.));
    `,
    )
}
function foliage(season: { value: T.Vector2 }) {
  const map = leaves(),
    mat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, map, alphaTest: 0.33 }),
    shade = new T.MeshDepthMaterial()
  shade.onBeforeCompile = (s) => shed(s, season)
  mat.onBeforeCompile = (s) => {
    shed(s, season)
    s.vertexShader = s.vertexShader.replace(
      '#include <color_vertex>',
      `
      #include <color_vertex>
      vec3 leaf=mix(instanceColor.rgb,turned.rgb,turned.a*min(1.,season.x*1.7));
      leaf=mix(leaf,vec3(.085,.06,.034),turned.a*smoothstep(.6,.95,season.x));
      leaf*=mix(vec3(1.),vec3(.7,.58,.62),season.x*season.x*(1.-turned.a));
      vColor.rgb=color.rgb*(hub.w<0.?vec3(1.):leaf);
    `,
    )
    s.fragmentShader = s.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      `
      #include <normal_fragment_begin>
      normal=normalize(vNormal);
    `,
    )
  }
  return { mat, shade }
}

/** Planted rows along the edges of the paths on top of the levees. Stations
 * and sides were read along each path in the aerial photograph. */
export function crestShrubs(
  parent: T.Scene,
  data: Data,
  season: { value: T.Vector2 },
  furniture: { lamps: Lamp[]; benches: Point[] },
  low: boolean,
) {
  const group = new T.Group()
  group.name = 'crest-shrubs'
  parent.add(group)
  const clear = clearOfTrail(data),
    { mat, shade } = foliage(season),
    shapes = { shrub: shrub(low), cone: cone(), cushion: cushion() },
    up = new T.Vector3(0, 1, 0)
  // Both sides of 160 m share one mesh for each kind of plant.
  const beds = new Map<string, Plant[]>()
  for (const [n, row] of green.shrubs.entries()) {
    const road = data.city.roads.find((r) => r.id === row.way)
    if (!road) continue
    const path = new Path(road.points),
      rnd = random(7717 + n * 401),
      dark = row.kind === 'evergreen',
      edge = road.width / 2
    const posts = [...furniture.lamps.map((l) => l.bulb), ...furniture.benches].filter(([x, , z]) => {
      const [a, , b] = path.at(path.project(x, z))
      return Math.hypot(x - a, z - b) < edge + 4
    })
    const plant = (kind: keyof typeof shapes, d: number, off: number, h: number, w: number) => {
      const a = path.at(d),
        [x, , z] = move(a, signedYaw(path.at(d - 0.6), path.at(d + 0.6)), 0, 0, row.side * (edge + off))
      if (!clear(x, z, kind === 'cushion' ? 0.1 : 0.3) || onWorks(x, z)) return false
      const room = kind === 'cushion' ? 0.75 : 1.5
      if (posts.some((p) => Math.hypot(p[0] - x, p[2] - z) < room)) return false
      const key = `${kind}-${row.way}-${Math.floor(d / 160)}`,
        turned = ink(pick(autumn, rnd())),
        shadeOf = 0.86 + 0.3 * rnd(),
        hardy = kind === 'cushion' || dark
      const list = beds.get(key) ?? []
      beds.set(key, list)
      list.push({
        pose: new T.Matrix4().compose(
          new T.Vector3(x, data.height(x, z), z),
          new T.Quaternion().setFromAxisAngle(up, TAU * rnd()),
          new T.Vector3(w * (0.88 + 0.24 * rnd()), h, w * (0.88 + 0.24 * rnd())),
        ),
        colour: ink(pick(hardy ? evergreen : summer, rnd()))
          .clone()
          .multiplyScalar(shadeOf),
        turned: [...turned.toArray().map((c) => c * shadeOf), hardy ? 0 : 1],
      })
      return true
    }
    for (const [from, to] of row.spans) {
      for (let d = from + 0.5 * row.step * rnd(); d < to; d += row.step * (0.86 + 0.28 * rnd())) {
        const h = lerp(row.height[0], row.height[1], rnd()),
          w = h * (dark ? 0.66 : 0.78 + 0.16 * rnd()),
          off = 0.72 + 0.14 * w + 0.15 * rnd()
        // A lamp or a bench takes the place of a shrub, which moves aside.
        for (const aside of [0, 1.5, -1.5, 2.8])
          if (plant(dark ? 'cone' : 'shrub', d + aside, off, h, w)) break
      }
      if (!row.low) continue
      const step = row.low * (low ? 2 : 1)
      for (let d = from; d < to; d += step * (0.9 + 0.2 * rnd())) {
        const h = 0.38 + 0.16 * rnd()
        plant('cushion', d, 0.42 + 0.1 * rnd(), h, 0.5 + 0.16 * rnd())
      }
    }
  }
  for (const [name, plants] of beds) {
    const kind = name.split('-')[0] as keyof typeof shapes,
      geo = perInstance(
        shapes[kind],
        'turned',
        plants.flatMap((p) => p.turned),
        4,
      ),
      mesh = new T.InstancedMesh(geo, mat, plants.length)
    for (const [i, { pose, colour }] of plants.entries()) {
      mesh.setMatrixAt(i, pose)
      mesh.setColorAt(i, colour)
    }
    mesh.name = name
    mesh.castShadow = kind !== 'cushion'
    mesh.receiveShadow = true
    mesh.customDepthMaterial = shade
    mesh.computeBoundingSphere()
    group.add(mesh)
  }
}
