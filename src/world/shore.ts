import * as T from 'three'
import type { Data, Point } from '../model'
import { Batch, random, local, TAU, pick, ink, surface } from './batch'

// Query only the few path sections that can intersect a reed clump. Keep
// both the base and overhanging leaves out of the travelled surface.
function clearOfTrail(data: Data) {
  type Section = { x: number; z: number; dx: number; dz: number; l2: number; r: number }
  const index = new Map<number, Section[]>()
  const cell = (x: number, z: number) => Math.floor(x / 16) + Math.floor(z / 16) * 256
  for (const road of data.city.roads) {
    if (road.raised || road.tunnel || road.lanes !== 0) continue
    for (let k = 1; k < road.points.length; k++) {
      const [x, , z] = road.points[k - 1],
        [a, , b] = road.points[k]
      const dx = a - x,
        dz = b - z,
        r = road.width / 2
      const section = { x, z, dx, dz, l2: dx * dx + dz * dz || 1, r }
      const lo = cell(Math.min(x, a) - r - 1, 0),
        hi = cell(Math.max(x, a) + r + 1, 0)
      for (let j = cell(0, Math.min(z, b) - r - 1); j <= cell(0, Math.max(z, b) + r + 1); j += 256)
        for (let i = lo; i <= hi; i++) {
          const id = i + j
          const list = index.get(id)
          if (list) list.push(section)
          else index.set(id, [section])
        }
    }
  }
  return (x: number, z: number, size: number) => {
    const near = index.get(cell(x, z))
    if (!near) return true
    for (const e of near) {
      const u = x - e.x,
        v = z - e.z,
        t = Math.max(0, Math.min(1, (u * e.dx + v * e.dz) / e.l2))
      if ((u - t * e.dx) ** 2 + (v - t * e.dz) ** 2 < (e.r + size) ** 2) return false
    }
    return true
  }
}

// A cluster of flexible reed leaves, seed heads and the dark litter beneath.
// Each sample stands on its own mapped bank; there is no strip in the water.
function reeds() {
  const sheet = document.createElement('canvas')
  sheet.width = sheet.height = 384
  const g = sheet.getContext('2d')!,
    rnd = random(51359)
  for (let i = 0; i < 127; i++) {
    const root = 94 + 196 * rnd()
    const h = 78 + rnd() * 221
    const bend = (rnd() - 0.5) * 131 + (root - 192) * 0.47
    const x = root + bend,
      y = 384 - h + Math.abs(bend) * 0.46
    const shade = 133 + rnd() * 114
    const fill = g.createLinearGradient(0, 384, 0, y)
    fill.addColorStop(0, '#453722')
    fill.addColorStop(0.52, 'rgb(' + shade * 0.71 + ' ' + shade * 0.82 + ' ' + shade * 0.69 + ')')
    fill.addColorStop(1, 'rgb(' + shade + ' ' + shade + ' ' + shade * 0.86 + ')')
    g.fillStyle = fill
    const thick = 2 + rnd() * 4.5
    g.beginPath()
    g.moveTo(root - thick, 384)
    g.quadraticCurveTo(root - thick, y - 8, x, y)
    g.quadraticCurveTo(root + thick, y + 11, root + thick, 384)
    g.fill()
    if (i % 12 === 0) {
      g.strokeStyle = '#d7cbb2'
      g.lineWidth = 2.2
      g.beginPath()
      g.moveTo(root, 375)
      g.quadraticCurveTo(root, y - 5, x, y - 39)
      g.stroke()
      const a = Math.atan(bend / 40)
      g.fillStyle = '#ffe4bf'
      g.beginPath()
      g.ellipse(x, y - 39, 4.5, 20, a, 0, TAU)
      g.fill()
    }
  }
  const texture = new T.CanvasTexture(sheet)
  texture.colorSpace = T.SRGBColorSpace
  return texture
}

export function riverbank(data: Data, low: boolean, season: { value: T.Vector2 }) {
  const clear = clearOfTrail(data)
  const stone = new T.IcosahedronGeometry(1, 0)
  stone.computeVertexNormals()
  const rock = new T.MeshLambertMaterial()
  let plants: T.MeshLambertMaterial | undefined
  function material() {
    const mat = surface({ map: reeds(), alphaTest: 0.35, side: T.DoubleSide })
    mat.onBeforeCompile = (s) => {
      s.uniforms.dryGrass = season
      s.fragmentShader =
        'uniform vec2 dryGrass;\n' +
        s.fragmentShader
          .replace(
            '#include <color_fragment>',
            `
        #include <color_fragment>
        vec3 dry=vec3(1.46,1.09,.71)*dot(diffuseColor.rgb,vec3(.25,.64,.11));
        diffuseColor.rgb=mix(diffuseColor.rgb,dry,dryGrass.x);
        `,
          )
          .replace(
            '#include <normal_fragment_begin>',
            `
        #include <normal_fragment_begin>
        normal=normalize(viewMatrix[1].xyz*.84+normal*.33);
      `,
          )
    }
    return mat
  }
  return (id: number, shore: Point[], parent: T.Group) => {
    if (!shore.length) return
    const bank = new Batch()
    const rng = random(4511 + id)
    const stones = new T.InstancedMesh(stone, rock, shore.length * (low ? 2 : 4))
    const dummy = new T.Object3D()
    let count = 0
    for (const [x, z, angle] of shore) {
      const pt = (dx: number, dz: number): Point => {
        const [u, , v] = local(x, 0, z, angle, dx, dz)
        return [u, data.height(u, v), v]
      }
      const side = pt(0, 3)[1] > pt(0, -3)[1] ? 1 : -1
      const dense = rng() < 0.57
      for (let j = 0; j < (low ? 2 : 4); j++) {
        const [a, h, b] = pt((rng() - 0.5) * 2.85, side * (0.16 + 1.42 * rng()))
        const size = 0.08 + rng() * 0.38
        if (h < -5.81) continue
        dummy.scale.set(size, size * (0.48 + rng() * 0.31), size * (0.6 + rng() * 0.36))
        dummy.position.set(a, h - 0.05, b)
        dummy.rotation.set(rng() * 0.73, angle + rng(), rng() * 0.61 - 0.32)
        dummy.updateMatrix()
        const colour = ink(pick([0xa59d89, 0x959388, 0x8b877e, 0x808178, 0xaea894], rng()))
        if (!clear(a, b, size)) continue
        stones.setMatrixAt(count, dummy.matrix)
        stones.setColorAt(count++, colour)
      }
      if (!dense) continue
      for (let j = 0; j < (low ? 3 : 6); j++) {
        const [a, y, b] = pt((rng() - 0.5) * 3.1, side * (0.47 + rng() * 2.56))
        if (y < -5.55) continue
        const h = 0.43 + rng() * 0.86
        const col = pick([0xaabd67, 0x8aa45a, 0xb5b567, 0x7e9f4c], rng())
        const t = angle + rng() * 1.53
        const w = h * (0.48 + 0.23 * rng())
        if (!clear(a, b, w + 0.082)) continue
        for (let k = 0; k < 2; k++) {
          const dx = Math.cos(t + k * 1.52) * w,
            dz = Math.sin(t + k * 1.52) * w
          bank.quad(
            [a - dx, y - 0.11, b - dz],
            [a - dx + 0.08, y + h, b - dz],
            [a + dx + 0.08, y + h, b + dz],
            [a + dx, y - 0.11, b + dz],
            col,
            0.77,
            1.27,
          )
        }
      }
    }
    stones.count = count
    stones.name = 'river-gravel'
    stones.receiveShadow = true
    if (count) parent.add(stones)
    if (bank.idx.length) bank.add(parent, plants ?? (plants = material()), 'reed-beds', false)
  }
}
