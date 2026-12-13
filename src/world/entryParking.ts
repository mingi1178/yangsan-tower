import * as T from 'three'
import { Batch, surface } from './batch'
import { canvasMap } from './architecture'
import { towerSite } from './towerSite'
import type { Point } from '../model'

const white = 0xf5f1e5,
  stone = 0xbfbeb6,
  floor = 0.169
const { aisle, northwest, southeast } = towerSite
const longEnd = northwest.start + aisle.pitch * northwest.count
const shortEnd = southeast.start + southeast.accessibleWidth + aisle.pitch * (southeast.count - 1)
const right = aisle.center + aisle.width / 2,
  left = right - aisle.width

function asphalt() {
  const mat = surface()
  mat.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec2 lotUV;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlotUV=position.xz;')
    s.fragmentShader =
      'varying vec2 lotUV;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 tile=floor(lotUV*92.);
      vec3 q=fract(vec3(tile.xyx)*vec3(.1031,.103,.0973));
      q+=dot(q,q.yzx+33.33);
      float grit=fract((q.x+q.y)*q.z)-.5;
      float weight=1.-smoothstep(.006,.047,length(fwidth(lotUV)));
      float wear=sin(lotUV.y*.73+sin(lotUV.x*1.48))*.013+sin(lotUV.x*17.+lotUV.y*5.2)*.009;
      diffuseColor.rgb*=.997+wear+grit*.326*weight;
    `,
      )
  }
  return mat
}

function accessible(b: Batch) {
  const u = left - aisle.depth / 2,
    v = southeast.start + southeast.accessibleWidth / 2
  b.box(u, floor + 0.008, v, aisle.depth - 0.1, 0.01, southeast.accessibleWidth - 0.1, 0x3779ae)
  const pt = (x: number, z: number): Point => [u + z, floor + 0.017, v - x]
  wheelchair(b, pt)
}

export function wheelchair(b: Batch, pt: (x: number, z: number) => Point) {
  const stroke = (x: number, z: number, endX: number, endZ: number, width = 0.11) =>
    b.line(pt(x, z), pt(endX, endZ), width, 0, white)
  for (let i = 0; i < 26; i++) {
    const arc = (j: number): Point =>
      pt(-0.15 + 0.55 * Math.cos(2.85 + j * 0.178), -0.27 + 0.55 * Math.sin(2.85 + j * 0.178))
    b.line(arc(i), arc(i + 1), 0.098, 0, white)
  }
  b.cylinder(...pt(-0.22, 0.88), 0.169, 0.004, white, 18)
  stroke(-0.23, 0.66, -0.114, -0.054, 0.126)
  stroke(-0.16, 0.34, 0.34, 0.34)
  stroke(-0.18, -0.047, 0.413, -0.047, 0.13)
  stroke(0.35, -0.03, 0.64, -0.63)
  stroke(0.57, -0.64, 0.845, -0.55)
  for (let j = 0; j < 7; j++) stroke(-1.7, -2.46 + j * 0.68, -1.17, -1.96 + j * 0.68, 0.082)
  stroke(-1.14, -2.56, -1.14, 2.54, 0.085)
}

export function towerParking(entry: T.Group) {
  const asphaltBatch = new Batch(),
    b = new Batch()
  const mid = (northwest.start + longEnd) * 0.5
  const pavement = (u: number, v: number, w: number, d: number) =>
    asphaltBatch.box(u, floor - 0.128, v, w, 0.256, d, 0x737980)
  pavement(aisle.center + 0.001, mid, aisle.width + 0.002, longEnd - northwest.start + 0.68)
  pavement(right + aisle.depth / 2, mid, aisle.depth + 0.1, longEnd - northwest.start + 0.68)
  pavement(
    left - aisle.depth / 2,
    (southeast.start + shortEnd) * 0.5,
    aisle.depth + 0.062,
    shortEnd - southeast.start + 0.42,
  )
  asphaltBatch.add(entry, asphalt(), 'parking-asphalt', false)
  const kerb = (x: number, z: number, a: number, c: number, h = 0.126) =>
    b.line([x, 0.012, z], [a, 0.012, c], 0.236, floor + h, stone)
  const paint = (x: number, z: number, a: number, c: number) =>
    b.line([x, floor + 0.014, z], [a, floor + 0.014, c], 0.099, 0, white)
  for (const north of [true, false]) {
    const row = north ? northwest : southeast
    const s = north ? 1 : -1,
      start = north ? right : left,
      end = start + s * aisle.depth
    let v = row.start
    for (let i = 0; i <= row.count; i++) {
      paint(start, v, end, v)
      if (i === row.count) break
      const span = north || i ? aisle.pitch : southeast.accessibleWidth
      if (north || i)
        for (const sign of [-1, 1]) {
          const u = end - 0.83 * s,
            center = v + span / 2 + sign * 0.77
          b.box(u, 0.224, center, 0.164, 0.122, 0.48, 0x3f4140)
          for (const f of [-0.11, 0.11]) b.box(u, 0.288, center + f, 0.159, 0.007, 0.082, 0xeec765)
        }
      v += span
    }
    paint(start, row.start, start, v)
    kerb(end + s * 0.09, row.start - 0.17, end + s * 0.09, v + 0.076)
    kerb(end + s * 0.09, v + 0.144, start + 0.63 * s, v + 0.144)
    for (let j = 0; j < 6; j++) {
      const pt = (k: number): Point => [
        start + s * (0.63 - 0.76 * Math.sin((k * Math.PI) / 12)),
        0.01,
        v + 0.904 - 0.76 * Math.cos((k * Math.PI) / 12),
      ]
      b.line(pt(j), pt(j + 1), 0.238, 0.299, stone)
    }
  }
  accessible(b)
  kerb(left - 0.02, 16.28, right + aisle.depth + 0.13, 16.28)
  // The western side opens onto a level landing, with a flush transition
  // between the painted bay, brick plaza and ramp.
  kerb(left - 0.07, 16.36, left - 0.07, 22.88, 0.056)
  b.box(11.73, 0.175, 27.05, 1.11, 0.037, 8.17, 0xc5beb1)
  for (let i = 0; i < 8; i++) b.box(11.76, 0.195, 23.46 + i, 1.08, 0.007, 0.015, 0x8b887e)
  for (const x of [left - 0.195, right + 0.124]) {
    b.box(x, 0.175, 53.61, 0.28, 0.026, 0.597, 0x343d40)
    for (let i = 0; i < 9; i++) b.box(x, 0.189, 53.35 + i * 0.064, 0.26, 0.013, 0.027, 0x999d9a)
  }
  for (const v of [44.43, 45.71]) {
    const x = 5.96
    b.box(x, 0.1, v, 0.363, 0.079, 0.363, 0xa9471c)
    b.cylinder(x, 0.14, v, 0.155, 0.635, 0xe85e24, 12, 0.035)
    for (let i = 0; i < 2; i++)
      b.cylinder(x, 0.339 + i * 0.206, v, 0.122 - i * 0.039, 0.076, white, 12, 0.107 - i * 0.039)
  }
  b.add(entry, surface(), 'parking-kerbs-and-lines')
}

export function wayfinder(scene: T.Scene) {
  const sign = new T.Group()
  sign.name = '양산시 홍보관 · 북카페'
  sign.position.set(51.36, 0.016, -26.36)
  sign.rotation.y = Math.PI - 0.272
  const b = new Batch(),
    ink = 0x283240,
    pale = 0xe7ecf1
  const face = new T.Shape()
  face.moveTo(-0.341, 0)
  face.lineTo(-0.501, 2.92)
  face.quadraticCurveTo(-0.515, 3.061, -0.401, 3.061)
  face.lineTo(0, 3.061)
  face.lineTo(0, 2.558)
  face.lineTo(0.426, 2.558)
  face.quadraticCurveTo(0.584, 2.558, 0.562, 2.421)
  face.lineTo(0.343, 0)
  face.closePath()
  const panel = new T.Mesh(
    new T.ExtrudeGeometry(face, {
      depth: 0.117,
      bevelSegments: 2,
      bevelSize: 0.009,
      bevelThickness: 0.007,
    }),
    new T.MeshPhongMaterial({ color: pale, shininess: 31 }),
  )
  panel.castShadow = panel.receiveShadow = true
  sign.add(panel)
  b.box(0, 1.994, 0.12, 0.368, 2.238, 0.271, ink)
  b.cylinder(0, 3, 0.107, 0.188, 0.293, ink, 18)
  for (let i = 0; i < 4; i++) {
    b.cylinder(0, 3.273 + i * 0.068, 0.108, 0.342, 0.043, pale, 24)
    b.cylinder(0, 3.319 + i * 0.068, 0.108, 0.313, 0.025, 0x526073, 24)
  }
  b.cylinder(0, 3.544, 0.108, 0.195, 0.211, pale, 24, 0.13)
  b.cylinder(0, 3.732, 0.108, 0.101, 0.21, pale, 20, 0.065)
  b.cylinder(0, 3.92, 0.108, 0.026, 0.278, ink, 10, 0.016)
  b.box(0, 0.034, 0.086, 0.824, 0.064, 0.416, 0x9a9d99)
  // Raised circular arrow and an opaque blue enamel legend on each wing.
  for (const [z, r, c] of [
    [0.162, 0.223, ink],
    [0.207, 0.183, 0xfafaf9],
  ]) {
    const disc = new T.Mesh(
      new T.CylinderGeometry(r, r, 0.062, 36),
      new T.MeshLambertMaterial({ color: c }),
    )
    disc.rotation.x = Math.PI / 2
    disc.position.set(0, 0.638, z)
    disc.castShadow = true
    sign.add(disc)
  }
  for (const [u, v] of [
    [-0.115, 0],
    [0.014, 0.092],
    [0.014, -0.092],
  ]) {
    b.beam([u, 0.638 + v, 0.249], [0.109, 0.638, 0.249], 0.04, 0xda3427, 0.044, true)
  }
  const sheet = document.createElement('canvas')
  sheet.width = 512
  sheet.height = 1536
  const ctx = sheet.getContext('2d')!
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = '800 80px "Apple SD Gothic Neo",sans-serif'
  for (const [i, caption] of ['양산시홍보관', '북카페'].entries()) {
    for (const [n, glyph] of Array.from(caption).entries()) {
      const x = i ? 420 - n * 4 : 110 + n * 2,
        y = i ? 553 + 157 * n : 246 + 111 * n + (n >= 3 ? 34 : 0)
      ctx.fillStyle = '#234c69'
      ctx.fillText(glyph, x + 4, y + 6)
      ctx.fillStyle = '#2588ce'
      ctx.fillText(glyph, x, y)
    }
  }
  const letters = new T.Mesh(
    new T.PlaneGeometry(1.139, 3.32),
    new T.MeshLambertMaterial({ map: canvasMap(sheet, false), alphaTest: 0.18 }),
  )
  letters.position.set(0, 1.68, 0.133)
  letters.receiveShadow = true
  sign.add(letters)
  for (const [j, hue] of [0xe4535b, 0x4498ca, 0xffdf87, 0x2e9a7f, 0x615594].entries()) {
    const a = 2.98 - j * 0.385,
      x = j % 2 ? 0.051 : -0.053
    for (let i = 0; i < 7; i++) {
      const at = (k: number): Point => [
        x + 0.052 * Math.cos(k * 0.67 + j),
        a + 0.083 * Math.sin(k * 0.67 + j),
        0.264,
      ]
      b.beam(at(i), at(i + 1), 0.024, hue, 0.016)
    }
  }
  b.add(sign, surface(), 'directory')
  scene.add(sign)
}
