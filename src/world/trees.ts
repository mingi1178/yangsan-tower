import * as T from 'three'
import { Batch, random, TAU, ink, pick, surface, clamp } from './batch'
import type { Point } from '../model'

/** A seeded leaf cluster. The trunk and the placement of the sprays remain 3D. */
export function leaves() {
  const sheet = document.createElement('canvas')
  sheet.width = sheet.height = 256
  const ctx = sheet.getContext('2d')!,
    rand = random(193322)
  const dot = (x: number, y: number, rx: number, ry: number, t: number, c: number) => {
    const v = Math.min(255, Math.floor(c))
    ctx.fillStyle = `rgb(${v} ${v} ${Math.floor(v * 0.94)})`
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, t, 0, TAU)
    ctx.fill()
  }
  // Layers of shaded twigs, broken silhouette and sunlit tips.
  dot(128, 128, 65, 64, 0, 153)
  for (let k = 0; k < 148; k++) {
    const angle = rand() * TAU,
      r = Math.sqrt(rand()) * 94
    const x = 128 + r * Math.cos(angle),
      y = 128 + r * Math.sin(angle)
    const w = 11 + rand() * 14
    const lum = 172 + rand() * 60 - 0.17 * (y - 128)
    dot(x, y, w * 0.83, w * 0.71, angle, lum * 0.79)
    for (let i = 0; i < 19; i++) {
      const a = rand() * TAU,
        dy = w * Math.sin(a) * rand(),
        dx = w * Math.cos(a) * rand()
      dot(x + dx, y + dy, 2.5 + rand() * 6, 1.6 + rand() * 2.2, angle + rand(), lum + rand() * 41 - dy)
    }
  }
  const tex = new T.CanvasTexture(sheet)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}
function treeGeometry(fir: boolean, level: number) {
  const b = new Batch(),
    rand = random(192 + Number(fir) * 202)
  const sides = level === 0 ? 3 : level === 1 ? 5 : 7
  b.cylinder(0, 0, 0, 0.022, 0.66, 0x8f8061, sides, 0.009, false)
  if (level === 2) {
    for (let j = 0; j < 9; j++) {
      const a = j * 2.4,
        y = 0.27 + 0.024 * j,
        r = 0.18 + rand() * 0.1
      const p: Point = [r * Math.cos(a), y + 0.216, r * Math.sin(a)]
      b.beam([0, y, 0], p, 0.016, 0x846b48)
      b.beam(p, [p[0] * 1.12, y + 0.38, p[2] * 0.94], 0.008, 0x705d42)
    }
  }
  const mark = b.pos.length / 3
  for (let i = 0; i < b.uv.length; i++) b.uv[i] = 0.5
  function spray(
    x: number,
    y: number,
    z: number,
    u: number,
    v: number,
    angle: number,
    tilt: number,
    shade: number,
  ) {
    const a = Math.cos(angle),
      s = Math.sin(angle),
      f = Math.sin(tilt),
      g = Math.cos(tilt)
    const pt = (i: number, j: number): Point => [
      x + u * i * a - v * j * s * f,
      y + v * j * g,
      z + u * i * s + v * j * a * f,
    ]
    b.quad(pt(-1, -1), pt(-1, 1), pt(1, 1), pt(1, -1), 0xf9ffe8, 0.68 * shade, 1.5 * shade)
  }
  const w = fir ? 0.276 : 0.437
  if (level === 0) {
    for (let i = 0; i < 3; i++) spray(0, 0.633, 0, w, 0.433, (i * TAU) / 3, fir ? 0.26 : 0.12, 0.98)
    spray(0, 0.773, 0, w, w, 0, Math.PI / 2, 1.19)
  } else {
    const n = level === 2 ? 5 : 3
    for (let i = 0; i < 3; i++) spray(0, 0.625, 0, w * 0.81, 0.393, (i * TAU) / 3, 0.22, 0.83)
    for (let j = 0; j < n; j++) {
      const y = 0.43 + (j * 0.476) / (n - 1)
      const size = fir ? 0.222 * (1 - (0.74 * j) / n) : 0.229 * (1 - (0.28 * j) / n)
      const radius = (fir ? 0.155 : 0.242) * (1 - ((fir ? 0.87 : 0.64) * j) / n)
      const m = (level === 2 ? 7 : 4) - Math.floor(j / 2)
      for (let i = 0; i < m; i++) {
        const a = (i * TAU) / m + j * 2.4,
          scale = size * (0.84 + rand() * 0.32)
        const cx = radius * Math.cos(a),
          cz = radius * Math.sin(a),
          cy = y + rand() * 0.086 - 0.055
        const light = 0.87 + (0.47 * j) / n + rand() * 0.26
        spray(cx, cy, cz, scale, scale * 0.97, a + Math.PI / 2, rand() * 0.62 + 0.28, light)
        if (level === 2) {
          spray(cx, cy, cz, scale, scale * 0.77, a - 0.43, 1.31 + rand() * 0.61, light)
          if (i % 2 === 0) spray(cx, cy + 0.05, cz, scale * 0.83, scale * 0.95, a + 0.27, -0.26, light)
        }
      }
    }
    spray(0, 0.92, 0, w * 0.66, w * 0.69, 0, Math.PI / 2, 1.18)
  }
  const geo = b.geometry()
  const p = geo.getAttribute('position'),
    n = geo.getAttribute('normal')
  const normal = new T.Vector3()
  for (let i = mark; i < p.count; i++) {
    normal.set(p.getX(i), 0.136 + 0.56 * (p.getY(i) - 0.51), p.getZ(i)).normalize()
    n.setXYZ(i, normal.x, normal.y, normal.z)
  }
  return geo
}

export function forest(parent: T.Scene, source: Int16Array, low: boolean) {
  const map = leaves(),
    mat = surface({ map, alphaTest: 0.33, side: T.DoubleSide })
  mat.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <normal_fragment_begin>',
        `
       #include <normal_fragment_begin>
       normal*=faceDirection;
    `,
      )
      .replace(
        '#include <color_fragment>',
        `
       #include <color_fragment>
       if(all(equal(vMapUv,vec2(.5))))diffuseColor.rgb=vec3(.131,.089,.051);
    `,
      )
  }
  const shapes = [false, true].map((f) => [0, 1, 2].map((l) => treeGeometry(f, l)))
  const buckets = Array.from({ length: 32 }, () => [] as number[])
  for (let i = 0; i < source.length; i += 5) {
    const col = Math.floor((source[i] * 0.1 + 1000) / 500),
      row = Math.floor((source[i + 2] * 0.1 + 1000) / 500)
    buckets[2 * (row * 4 + col) + Number(source[i + 4] === 1)].push(i)
  }
  const rand = random(152)
  const instances: T.InstancedMesh[] = []
  const cell: T.Vector3[] = []
  const types: number[] = []
  const obj = new T.Object3D()
  for (const [n, bin] of buckets.entries()) {
    if (!bin.length) continue
    const kind = n % 2
    const mesh = new T.InstancedMesh(shapes[kind][0], mat, bin.length)
    for (const [k, i] of bin.entries()) {
      const h = source[i + 3] * 0.01,
        r = h * (0.87 + rand() * 0.42)
      obj.position.set(source[i] / 10, source[i + 1] / 100 - 0.21, source[i + 2] / 10)
      obj.rotation.y = rand() * TAU
      obj.scale.set(r, h, r)
      obj.updateMatrix()
      mesh.setMatrixAt(k, obj.matrix)
      const pal = kind
        ? [0x327357, 0x29654a, 0x386d46]
        : source[i + 4] === 2
          ? [0x629d45, 0x79ab3e, 0x72a137]
          : [0x4f853c, 0x6b933b, 0x478543, 0x8ca745, 0x4c8946, 0x3d7737]
      mesh.setColorAt(
        k,
        ink(pick(pal, rand()))
          .clone()
          .multiplyScalar(0.91 + rand() * 0.59),
      )
    }
    mesh.name = 'canopy-' + n
    mesh.castShadow = true
    mesh.receiveShadow = true
    mesh.computeBoundingSphere()
    mesh.boundingSphere!.radius += 11
    parent.add(mesh)
    instances.push(mesh)
    types.push(kind)
    cell.push(new T.Vector3((Math.floor(n / 2) % 4) * 500 - 750, 0, Math.floor(n / 8) * 500 - 750))
  }
  function update(camera: T.Camera, focus: T.Vector3, span: number) {
    const field = camera instanceof T.PerspectiveCamera
    const origin = field ? camera.position : focus
    for (let i = 0; i < cell.length; i++) {
      const x = Math.max(Math.abs(cell[i].x - origin.x) - 250, 0),
        z = Math.max(Math.abs(cell[i].z - origin.z) - 250, 0)
      const dist = Math.hypot(x, z)
      const close = field ? dist < 77 : span < 395 && dist < 175
      const medium = field ? dist < 550 : span < 1100 && dist < 550
      const detail = clamp(close && !low ? 2 : medium ? 1 : 0, 0, 2)
      instances[i].geometry = shapes[types[i]][detail]
    }
  }
  return { instances, types, shapes, update, mat }
}
