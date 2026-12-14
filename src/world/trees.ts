import * as T from 'three'
import { branches } from './branches'
import { entryFrame } from './towerSite'
import { treeDetail } from './treeDetail'
import { Batch, random, TAU, ink, pick, surface } from './batch'
import type { Height, Point } from '../model'

/** A seeded leaf cluster. The trunk and the placement of the sprays remain 3D. */
export function leaves() {
  const sheet = document.createElement('canvas')
  sheet.width = sheet.height = 512
  const ctx = sheet.getContext('2d')!,
    rand = random(193322)
  ctx.scale(2, 2)
  const dot = (x: number, y: number, rx: number, ry: number, t: number, c: number) => {
    const v = Math.min(255, Math.floor(c))
    ctx.fillStyle = `rgb(${v} ${v} ${Math.floor(v * 0.94)})`
    ctx.beginPath()
    ctx.ellipse(x, y, rx, ry, t, 0, TAU)
    ctx.fill()
  }
  // Layers of shaded twigs, broken silhouette and sunlit tips.
  dot(128, 128, 65, 64, 0, 153)
  for (let k = 0; k < 164; k++) {
    const angle = rand() * TAU,
      r = Math.sqrt(rand()) * 97
    const x = 128 + r * Math.cos(angle),
      y = 128 + r * Math.sin(angle)
    const w = 8.3 + rand() * 16.5
    const lum = 172 + rand() * 60 - 0.17 * (y - 128)
    dot(x, y, w * 0.7, w * 0.61, angle, lum * 0.79)
    for (let i = 0; i < 26; i++) {
      const a = rand() * TAU,
        dy = w * Math.sin(a) * rand(),
        dx = w * Math.cos(a) * rand()
      dot(x + dx, y + dy, 1.7 + rand() * 4.6, 1.1 + rand() * 2, angle + rand(), lum + rand() * 41 - dy)
    }
  }
  const tex = new T.CanvasTexture(sheet)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}
/** Open crowns retain the forked structure of deciduous trees after leaf fall. */
function bareCrown() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')!,
    rnd = random(972)
  ctx.lineCap = 'round'
  const grow = (x: number, y: number, theta: number, len: number, width: number, depth: number) => {
    const a = theta + 0.24 * (rnd() - 0.5),
      dx = Math.sin(a) * len,
      dy = -Math.cos(a) * len
    ctx.strokeStyle = pick(['#99918a', '#c2bbb4', '#b1aaa4', '#a69f95'], rnd())
    ctx.lineWidth = Math.max(0.89, width)
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(x + dx * 0.42 + dy * (rnd() - 0.5) * 0.18, y + dy * 0.46, x + dx, y + dy)
    ctx.stroke()
    if (depth <= 0) return
    for (const sign of [-1, 1]) {
      const turn = a * 0.8 + sign * (0.18 + 0.52 * rnd())
      const fraction = 0.78 + rnd() * 0.22
      grow(
        x + dx * fraction,
        y + dy * fraction,
        turn,
        len * (0.51 + rnd() * 0.23),
        width * 0.62,
        depth - 1,
      )
    }
  }
  for (let i = -4; i <= 4; i++) grow(256, 434, i * 0.32, 124 - rnd() * 43, 4.8, 6)
  // A solid centre texel also keeps the unmapped trunk opaque.
  ctx.fillStyle = '#aaa49d'
  ctx.fillRect(253, 253, 6, 6)
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}
function treeGeometry(fir: boolean, level: number, bare = false) {
  const b = new Batch(),
    rand = random(192 + Number(fir) * 202)
  const sides = level === 0 ? 3 : level === 1 ? 5 : 7
  b.cylinder(0, 0, 0, 0.022, 0.66, 0x8f8061, sides, 0.009, false)
  if (level === 2) {
    for (let j = 0; j < 9; j++) {
      const a = j * 2.4,
        y = 0.27 + 0.024 * j,
        r = (fir ? 0.1 : 0.153) + rand() * 0.053 - j * 0.005
      const p: Point = [r * Math.cos(a), y + 0.216, r * Math.sin(a)]
      b.beam([0, y, 0], p, 0.016, 0x846b48)
      const end: Point = [p[0] * 1.13, y + 0.253, p[2] * 1.15]
      b.beam(p, end, 0.0065, 0x705d42)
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
    b.quad(pt(-1, -1), pt(-1, 1), pt(1, 1), pt(1, -1), 0xf9ffe8, 0.62 * shade, 1.32 * shade)
    if (level === 0 || bare) return
    // Bow the foliage outward. In profile a planar clump turns into a straight
    // line; four sloped faces retain irregular shaded volume as the eye orbits.
    const n = b.pos.length / 3,
      bulge = Math.min(u, v) * 0.49
    b.pos.push(x + s * g * bulge, y + f * bulge, z - a * g * bulge)
    b.uv.push(0.5, 0.5)
    b.col.push(0.968 * shade, 1.03 * shade, 0.8 * shade)
    b.idx.length -= 6
    for (let i = 0; i < 4; i++) b.idx.push(n - 4 + i, n - 4 + ((i + 1) % 4), n)
  }
  const w = fir ? 0.276 : 0.437
  if (bare) {
    for (let i = 0; i < 3; i++) spray(0, 0.609, 0, 0.462, 0.467, (i * Math.PI) / 3, 0.09, 1.01)
    if (level > 0)
      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6
        spray(
          0.109 * Math.cos(a),
          0.66,
          0.109 * Math.sin(a),
          0.215,
          0.301,
          a + Math.PI / 2,
          -0.46,
          1.14,
        )
      }
  } else if (level === 0) {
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
        const light = 0.84 + (0.37 * j) / n + rand() * 0.22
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
  let winter: T.MeshLambertMaterial | undefined
  const bare: T.BufferGeometry[] = []
  const shapes = [false, true].map((f) => [0, 1, 2].map((l) => treeGeometry(f, l)))
  const court: number[] = []
  let woody: T.BufferGeometry | undefined
  const bark = surface()
  const buckets = Array.from({ length: 32 }, () => [] as number[])
  for (let i = 0; i < source.length; i += 5) {
    const [u, v] = entryFrame(source[i] * 0.1, source[i + 2] * 0.1)
    if (source[i + 4] !== 1 && v > 6 && v < 71 && u > -29 && u < 35) {
      court.push(i)
      continue
    }
    const col = Math.floor((source[i] * 0.1 + 1000) / 500),
      row = Math.floor((source[i + 2] * 0.1 + 1000) / 500)
    buckets[2 * (row * 4 + col) + Number(source[i + 4] === 1)].push(i)
  }
  const rand = random(152)
  const instances: T.InstancedMesh<T.BufferGeometry, T.Material>[] = []
  const types: number[] = []
  const summer: Float32Array[] = []
  const positions: number[][] = []
  const usesDetail: boolean[] = []
  const obj = new T.Object3D()
  function populate(host: T.Object3D, n: number, bin: number[], ground?: Height) {
    if (!bin.length) return
    const kind = n % 2
    const mesh = new T.InstancedMesh(shapes[kind][0], mat, bin.length)
    for (const [k, i] of bin.entries()) {
      const x = source[i] / 10,
        z = source[i + 2] / 10
      // Keep the smaller, maintained crowns at the station forecourt
      // within the planting beds, away from the entrance and the viaduct.
      const atPlaza = ground && x > 1000 && x < 1101 && z > -1060 && z < -818
      const h = ground ? (atPlaza ? 4.47 + rand() * 2.32 : 5 + rand() * 9.4) : source[i + 3] * 0.01,
        r = h * (0.87 + rand() * 0.42)
      obj.position.set(x, ground ? ground(x, z) - 0.72 : source[i + 1] / 100 - 0.21, z)
      obj.rotation.y = rand() * TAU
      if (source[i + 4] >= 3) {
        // Pruned street trees share seasonal LODs with the forest. The
        // straight lower trunk belongs to the street furniture batch.
        obj.position.y += 1.965
        obj.scale.set(0.63 * r, h - 1.965, 0.63 * r)
      } else obj.scale.set(r, h, r)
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
    mesh.castShadow = !ground
    mesh.receiveShadow = true
    mesh.computeBoundingSphere()
    mesh.boundingSphere!.radius += 11
    host.add(mesh)
    usesDetail.push(!ground)
    summer.push(new Float32Array(mesh.instanceColor!.array))
    positions.push(bin)
    instances.push(mesh)
    types.push(kind)
  }
  for (const [n, bin] of buckets.entries()) populate(parent, n, bin)
  const borderIndex = instances.length
  const detail = treeDetail(parent, instances, types, low)
  populate(parent, 40, court)
  function extend(host: T.Group, coords: Int16Array, height: Height) {
    const offset = source.length
    const more = new Int16Array(offset + (coords.length / 2) * 5)
    more.set(source)
    source = more
    // The same leaf atlas and low-detail crowns continue beyond the boundary.
    const quadrants = Array.from({ length: 8 }, () => [] as number[])
    for (let i = 0; i < coords.length; i += 2) {
      const x = coords[i],
        z = coords[i + 1],
        mark = offset + i * 2.5
      const fir = Number(rand() < 0.28)
      source[mark] = x
      source[mark + 2] = z
      source[mark + 4] = fir
      quadrants[(x < 0 ? 0 : 4) + (z < 0 ? 0 : 2) + fir].push(mark)
    }
    const start = instances.length
    for (const [q, bin] of quadrants.entries()) populate(host, q + 32, bin, height)
    setSeason(active, start)
  }
  let active = 1
  const spring = [
    0x98bf54, 0x93b756, 0x88b15a, 0x7aab51, 0xc7ce72, 0x91ad45, 0x8eb548, 0xf4cbd0, 0xfbdddd,
  ]
  const autumn = [
    0xb85b32, 0xc28a39, 0xe7bf3c, 0x909338, 0xbd4826, 0xe2842e, 0x9b7836, 0xcbad3d, 0xec9f47, 0x79802b,
  ]
  const leafless = [0xb7a088, 0xab9a80, 0x877762, 0xa3917d]
  function setSeason(s: number, from = 0) {
    if (s === active && !from) return
    active = s
    if (s === 3 && !winter) {
      winter = surface({ map: bareCrown(), side: T.DoubleSide, alphaTest: 0.16 })
      winter.onBeforeCompile = mat.onBeforeCompile
      woody = branches()
      for (let i = 0; i < 3; i++) bare.push(treeGeometry(false, i, true))
    }
    for (const [i, mesh] of instances.entries()) {
      if (i < from) continue
      const fir = !!types[i]
      mesh.material = s === 3 && !fir ? winter! : mat
      if (!usesDetail[i]) mesh.geometry = (s === 3 && !fir ? bare : shapes[types[i]])[0]
      const colors = mesh.instanceColor!
      if (s === 1) colors.array.set(summer[i])
      else {
        const tmp = new T.Color()
        for (const [k, offset] of positions[i].entries()) {
          const rng = random(Math.imul(offset + 71, 374761393))
          const hedge = source[offset + 4] === 2
          if (fir)
            tmp.fromArray(summer[i], 3 * k).multiplyScalar(s === 3 ? 0.74 : s === 0 ? 1.18 : 0.96)
          else {
            const hues = s === 0 ? spring : s === 2 ? autumn : leafless
            const color =
              hedge && s === 2 ? pick([0xedc137, 0xedb13f, 0xe8ce4a], rng()) : pick(hues, rng())
            tmp.copy(ink(color)).multiplyScalar(0.82 + rng() * 0.42)
          }
          mesh.setColorAt(k, tmp)
        }
      }
      colors.needsUpdate = true
      detail.recolor(i)
    }
  }
  function update(camera: T.Camera, focus: T.Vector3, span: number, lite = false) {
    const field = camera instanceof T.PerspectiveCamera
    const origin = field ? camera.position : focus
    const shape = (t: number) => (active === 3 && !t ? bare : shapes[t])
    detail.update(camera, focus, span, lite, shape)
    const court = instances[borderIndex]
    if (!court || !usesDetail[borderIndex]) return
    const dist = Math.hypot(origin.x - 35, origin.z + 20)
    const close = field ? Math.hypot(dist, origin.y) < 106 : span < 295 && dist < 260
    if (active === 3 && woody) {
      court.material = close ? bark : winter!
      court.geometry = close ? woody : bare[0]
    } else {
      const medium = field ? dist < 444 : span < 1100 && dist < 550
      court.geometry = shapes[0][close && !low && !lite ? 2 : medium ? 1 : 0]
    }
  }
  return { instances, tiers: detail.draws, types, shapes, update, mat, setSeason, extend }
}
