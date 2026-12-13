import { towerSite } from './towerSite'
import * as T from 'three'
import { arcPaint, landscapePanel } from './facilityArt'
import { canvasMap } from './architecture'
import { Batch } from './batch'
import type { Point } from '../model'
import type { Obstacles } from './collision'

// In the plant's local coordinates the entry faces -X. Its projecting
// roof continues past the tower. The curved wall starts one bay further
// back, leaving an open, shaded recess beside the white cylinder.
const eaves = new T.CatmullRomCurve3(towerSite.eaves.map(([x, z]) => new T.Vector3(x, 0, z)))
export const verge = (x: number) => {
  let a = 0,
    b = 1
  for (let i = 0; i < 18; i++) {
    const k = (a + b) * 0.5
    if (eaves.getPoint(k).x < x) a = k
    else b = k
  }
  return eaves.getPoint((a + b) * 0.5).z
}
export function plantRoof() {
  const outer: [number, number][] = [
    [-11.52, 9.86],
    [-8.12, 13.65],
    [14.82, 13.65],
    [17, 20.28],
    [95.18, 20.28],
  ]
  for (let i = 32; i >= 0; i--) {
    const p = eaves.getPoint(i / 32)
    outer.push([p.x, p.z])
  }
  return outer
}
export function curvedScreen(group: T.Group, metal: Batch, obstacles: Obstacles) {
  const skin = new Batch()
  landscapePanel(group)
  const straights = 32,
    ret = 12,
    count = straights + ret,
    rows = 16
  const line = new T.CatmullRomCurve3(
    Array.from({ length: 17 }, (_, i) => {
      const x = 9.97 + (i * (65.87 - 9.97)) / 16
      return new T.Vector3(x, 0, verge(x))
    }),
  )
  // The perforated metal wraps around the end of the hall. Use the
  // same curved section around the corner, with the north end of the
  // screen set behind the free-standing frame of the entrance.
  const corner = line.getPoint(0),
    tangent = line.getTangent(0)
  const turn = new T.CubicBezierCurve3(
    new T.Vector3(7.96, 0, -7.94),
    new T.Vector3(7.96, 0, -19.37),
    corner.clone().addScaledVector(tangent, -2.24),
    corner,
  )
  const frames = Array.from({ length: count + 1 }, (_, i) => {
    const path = i < ret ? turn : line,
      t = i < ret ? i / ret : (i - ret) / straights
    return { p: path.getPointAt(t), n: path.getTangentAt(t) }
  })
  const point = (i: number, t: number, d = 0): Point => {
    const { p, n } = frames[i]
    const u = (t - 0.5) * 2.04
    const r = 0.14 + (Math.cos(u) - Math.cos(1.02)) * 9.82 + d
    return [p.x + n.z * r, 14.52 + 12.91 * Math.sin(u), p.z - n.x * r]
  }
  const at = (i: number, y: number, d: number): Point => {
    const { p, n } = frames[i]
    return [p.x + d * n.z, y, p.z - d * n.x]
  }
  // The dark strip under the eaves is a separate, set-back wall.
  for (let i = 0; i < count; i++) {
    const j = i + 1
    metal.quad(
      at(i, -0.74, -2.64),
      at(i, 32.31, -2.64),
      at(j, 32.31, -2.64),
      at(j, -0.74, -2.64),
      0x424d57,
      0.59,
      0.43,
    )
    metal.quad(at(i, 0, -0.38), at(i, 4.26, -0.38), at(j, 4.26, -0.38), at(j, 0, -0.38), 0x758492)
    metal.beam(at(i, 0.12, -0.24), at(i, 3.7, -0.24), 0.086, 0xb2b9bc)
    if (i % 4 === 0) metal.beam(at(i, 24.8, -1.21), at(i, 32.3, -2.67), 0.265, 0x566373, 0.36)
    metal.beam(at(i, 25.51, 0.22), at(j, 25.51, 0.22), 0.19, 0xb9c3c8, 0.235)
  }
  for (const i of [0, count]) {
    metal.quad(
      at(i, -0.27, -2.66),
      at(i, 32.28, -2.66),
      at(i, 32.28, -7.24),
      at(i, -0.27, -7.24),
      0x57636b,
    )
    metal.quad(at(i, 0, -0.36), at(i, 3.52, -0.36), at(i, 3.52, -2.65), at(i, 0, -2.65), 0x8b9698)
  }
  const world = (p: Point) =>
    new T.Vector3(...p).applyEuler(group.rotation).add(group.position).toArray() as Point
  for (let i = 0; i <= count; i++) {
    for (let j = 0; j < rows; j++) {
      const t = j / rows,
        u = (j + 1) / rows
      const a = point(i, t),
        b = point(i, u)
      metal.beam(
        point(i, t, 0.102),
        point(i, u, 0.102),
        i % 4 === 0 ? 0.135 : 0.073,
        i % 4 === 0 ? 0xe1e4e0 : 0xaebfc2,
        0.172,
      )
      if (i === count || i === 0) {
        metal.quad(a, b, at(i, b[1], -2.65), at(i, a[1], -2.65), 0x667882)
        metal.beam(a, b, 0.275, 0xe2e5e1)
      }
      if (i === count) continue
      const c = point(i + 1, u),
        d = point(i + 1, t)
      const tone = i % 4 === 0 ? 0x929b9b : 0xadb6b8
      skin.quad(a, b, c, d, tone, 0.78 + 0.19 * t, 0.78 + 0.19 * u, 1, 1, i - ret, j)
      metal.beam(a, d, 0.07, j % 3 ? 0x8a989f : 0xc2cbce, j % 3 ? 0.04 : 0.103)
      if (!j) metal.quad(a, d, point(i + 1, 0, -2.82), point(i, 0, -2.82), 0x394d56)
      if (j === rows - 1) metal.quad(b, c, point(i + 1, 1, -2.82), point(i, 1, -2.82), 0xd8dfdc)
    }
    if (i === count) continue
    for (const [t, low, high] of [
      [0.13, 3.4, 9.5],
      [0.5, 9.5, 19.5],
      [0.87, 19.5, 25.7],
    ]) {
      const a = world(point(i, t)),
        b = world(point(i + 1, t))
      a[1] = b[1] = 0
      obstacles.add('bowed-wall', a, b, t === 0.5 ? 2.25 : 3.16, low, high)
    }
  }
  const decal = arcPaint()
  const skinMaterial = new T.MeshPhongMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    shininess: 58,
    specular: 0x798990,
  })
  // Sub-pixel louvres fade at distance instead of producing moiré.
  skinMaterial.onBeforeCompile = (s) => {
    s.uniforms.decal = { value: decal }
    s.vertexShader =
      'varying vec2 screenGrid;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n screenGrid=uv;')
    s.fragmentShader =
      'varying vec2 screenGrid; uniform sampler2D decal;\n' +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      vec2 f=screenGrid*vec2(3.,12.);
      vec2 edge=abs(fract(f+.5)-.5);
      vec2 px=max(fwidth(f),vec2(.001));
      vec2 seam=(1.-smoothstep(vec2(0.),.1+px,edge))*(1.-smoothstep(vec2(.14),vec2(.7),px));
      vec4 paint=texture2D(decal,vec2((30.-screenGrid.x)/26.,(screenGrid.y-6.6)/6.1));
      diffuseColor.rgb=mix(diffuseColor.rgb,paint.rgb,paint.a*.94);
      diffuseColor.rgb*=1.-dot(vec2(.21,.36),seam);
      diffuseColor.rgb*=.78+.22*smoothstep(0.,2.,screenGrid.y);
      diffuseColor.rgb*=1.-.46*smoothstep(13.5,16.2,screenGrid.y);
    `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
      #include <normal_fragment_maps>
      vec3 reflected = normalize((vec4(reflect(-normalize(vViewPosition),normal),0.)*viewMatrix).xyz);
      diffuseColor.rgb*=mix(vec3(.83,.78,.73),vec3(.7,.86,1.1),smoothstep(.04,.4,reflected.y));
    `,
        )
  }
  skin.add(group, skinMaterial, 'bowed-metal-screen')
  // Return around the projecting corner above the creek-side doors.
  const pointAt = (angle: number, x: number): Point => [
    x,
    23.1 + 8.1 * Math.sin(angle),
    5.88 + 4.45 * Math.cos(angle),
  ]
  for (let j = 0; j < 21; j++) {
    const lo = (j / 21 - 0.5) * 2.91,
      hi = ((j + 1) / 21 - 0.5) * 2.91
    const x0 = 10.26,
      x1 = 23.31
    metal.quad(pointAt(lo, x0), pointAt(hi, x0), pointAt(hi, x1), pointAt(lo, x1), 0xc4cdd2)
    metal.beam(pointAt(lo, x0), pointAt(lo, x1), 0.092, 0x8c9ba2)
    for (const x of [x0, x1]) metal.tri(pointAt(lo, x), pointAt(hi, x), [x, 23.1, 5.71], 0x9eacb2)
  }
  const start = world([10.26, 0, 8]),
    end = world([23.31, 0, 8])
  obstacles.add('bowed-wall', start, end, 4.81, 14.9, 31.25)
}

// Lettering for the version of the mural visible from across the river.
export function riverMural(parent: T.Group, position: Point, angle: number) {
  const sheet = document.createElement('canvas')
  sheet.width = 1024
  sheet.height = 384
  const p = sheet.getContext('2d')!
  p.textBaseline = 'middle'
  p.fillStyle = '#43669b'
  p.font = 'italic bold 75px cursive'
  p.fillText('Yangsan', 38, 96, 333)
  p.font = 'italic bold 38px cursive'
  p.fillStyle = '#608889'
  p.fillText('Active', 210, 48)
  p.fillStyle = '#a44264'
  p.font = '800 151px "Apple SD Gothic Neo",sans-serif'
  p.fillText('꿈', 182, 243)
  p.font = '700 89px "Apple SD Gothic Neo",sans-serif'
  p.fillStyle = '#324551'
  p.fillText('이 이루어 지는 곳', 328, 251, 673)
  for (const [x, y, r, c] of [
    [49, 32, 22, '#c9a143'],
    [160, 305, 32, '#719ea5'],
    [212, 170, 12, '#c49443'],
  ] as const) {
    p.fillStyle = c
    p.beginPath()
    for (let j = 0; j < 10; j++) {
      const a = (Math.PI * j) / 5 - 1.91,
        d = j % 2 ? r * 0.36 : r
      p.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d)
    }
    p.fill()
  }
  const m = new T.Mesh(
    new T.PlaneGeometry(27.24, 10.22),
    new T.MeshLambertMaterial({
      map: canvasMap(sheet, false),
      alphaTest: 0.29,
    }),
  )
  m.name = '꿈이 이루어 지는 곳'
  m.receiveShadow = true
  m.position.fromArray(position)
  m.rotation.y = -angle
  parent.add(m)
}
