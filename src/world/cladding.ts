import * as T from 'three'
import { canvasMap } from './architecture'
import { Batch } from './batch'
import type { Point } from '../model'
import type { Obstacles } from './collision'

// The bowed metal screen follows the long south-east arc in plan and an
// elliptical section in elevation. It terminates short of both end walls.
export function curvedScreen(group: T.Group, metal: Batch, obstacles: Obstacles) {
  const skin = new Batch()
  const curve = new T.CatmullRomCurve3(
    [
      [-9.81, -21.25],
      [-7.8, -26.9],
      [-3.22, -32.77],
      [11.39, -38.61],
      [29.14, -46.53],
      [46, -48.01],
      [66.2, -49.21],
    ].map(([x, z]) => new T.Vector3(x, 0, z)),
  )
  const count = 36,
    rows = 18
  const point = (i: number, t: number, d = 0): Point => {
    const p = curve.getPointAt(i / count),
      n = curve.getTangentAt(i / count)
    const u = (t - 0.5) * 2.15
    const taper = Math.pow(Math.max(0, Math.sin((Math.PI * i) / count)), 0.36)
    const r = 0.68 + (Math.cos(u) - 0.476) * 9.54 * taper + d
    return [p.x + n.z * r, 17.96 + 15.9 * Math.sin(u), p.z - n.x * r]
  }
  const world = (p: Point) => new T.Vector3(...p).applyEuler(group.rotation).toArray() as Point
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
      if (i === count || i === 0) metal.quad(a, b, point(i, u, -1.17), point(i, t, -1.17), 0x84949d)
      if (i === count) continue
      const c = point(i + 1, u),
        d = point(i + 1, t)
      const tone = i % 4 === 0 ? 0x748588 : 0x819095
      skin.quad(a, b, c, d, tone, 0.69 + 0.3 * t, 0.69 + 0.3 * u, 1, 1, i, j)
      metal.beam(a, d, 0.07, j % 3 ? 0x8a989f : 0xc2cbce, j % 3 ? 0.04 : 0.103)
      if (!j) metal.quad(a, d, point(i + 1, 0, -1.63), point(i, 0, -1.63), 0x394d56)
      if (j === rows - 1) metal.quad(b, c, point(i + 1, 1, -1.48), point(i, 1, -1.48), 0xd8dfdc)
    }
    if (i === count) continue
    for (const [t, low, high] of [
      [0.18, 4, 12],
      [0.5, 12, 24],
      [0.82, 24, 32],
    ]) {
      const a = world(point(i, t)),
        b = world(point(i + 1, t))
      a[1] = b[1] = 0
      obstacles.add('bowed-wall', a, b, t === 0.5 ? 2.25 : 3.16, low, high)
    }
  }
  const skinMaterial = new T.MeshPhongMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    shininess: 29,
    specular: 0x9ba8ac,
  })
  // Sub-pixel louvres fade at distance instead of producing moiré.
  skinMaterial.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec2 screenGrid;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n screenGrid=uv;')
    s.fragmentShader =
      'varying vec2 screenGrid;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 f=screenGrid*vec2(3.,12.);
      vec2 edge=abs(fract(f+.5)-.5);
      vec2 px=max(fwidth(f),vec2(.001));
      vec2 seam=(1.-smoothstep(vec2(0.),.1+px,edge))*(1.-smoothstep(vec2(.14),vec2(.7),px));
      diffuseColor.rgb*=1.-dot(vec2(.16,.38),seam);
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
