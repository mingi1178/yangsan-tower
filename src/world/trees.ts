import * as T from 'three'
import { Batch, random, TAU, ink, pick, surface } from './batch'
import type { Point } from '../model'

// Low-poly crowns have soft upward normals, a dark core and a sunlit edge.
function treeGeometry(kind: number, variant: number) {
  const randomUnit = random(508 + variant * 97 + kind)
  const b = new Batch(),
    isFir = kind === 1
  b.cylinder(0, 0, 0, 0.023, 0.57, 0x77604b, 4, 0.012, false)
  const first = b.pos.length
  const crown = (
    cx: number,
    cy: number,
    cz: number,
    w: number,
    h: number,
    start: number,
    mid: number,
  ) => {
    const n = isFir ? 6 : 7
    const point = (i: number, r: number, v: number, twist = 0): Point => {
      const a = (TAU * i) / n + twist
      const f = r * (1 + (randomUnit() - 0.5) * 0.28)
      return [
        cx + w * Math.cos(a) * f,
        cy + h * (v + 0.12 * (randomUnit() - 0.5)),
        cz + w * Math.sin(a) * f,
      ]
    }
    const rings = [
      Array.from({ length: n }, (_, i) => point(i, 1, start)),
      Array.from({ length: n }, (_, i) => point(i, isFir ? 0.62 : 0.84, mid, 0.36)),
    ]
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n,
        lo = rings[0],
        hi = rings[1]
      b.tri(lo[i], [cx, cy, cz], lo[j], 0x747872)
      b.quad(lo[i], hi[i], hi[j], lo[j], pick([0xd7ddd6, 0xe5e7de, 0xc6d3c4], randomUnit()), 0.56, 1.09)
      b.tri(hi[i], [cx, cy + h, cz], hi[j], pick([0xfbfbe6, 0xe4efd9], randomUnit()))
    }
  }
  if (isFir) {
    crown(0, 0.18, 0, 0.26, 0.58, 0.14, 0.46)
    crown(0, 0.44, 0, 0.208, 0.58, 0.18, 0.53)
  } else {
    crown(0, 0.21, 0, 0.38, 0.72, 0.26, 0.73)
    crown(0.085, 0.49, -0.06, 0.255, 0.52, 0.16, 0.66)
  }
  const geo = b.geometry()
  const attr = geo.getAttribute('position'),
    normal = geo.getAttribute('normal')
  for (let i = first / 3; i < attr.count; i++) {
    const p = new T.Vector3().fromBufferAttribute(attr, i)
    p.y = (p.y - 0.41) * 0.85
    p.addScaledVector(new T.Vector3().fromBufferAttribute(normal, i), 0.07).normalize()
    normal.setXYZ(i, p.x, p.y, p.z)
  }
  return geo
}
export function forest(parent: T.Scene, source: Int16Array) {
  const rand = random(99)
  const instances: T.InstancedMesh[] = []
  const mat = surface({ side: T.FrontSide })
  const bins = Array.from({ length: 6 }, () => [] as number[])
  for (let i = 0; i < source.length; i += 5) bins[source[i + 4] * 2 + (i % 2)].push(i)
  for (const [n, bin] of bins.entries()) {
    const kind = Math.floor(n / 2)
    const mesh = new T.InstancedMesh(treeGeometry(kind, n % 2), mat, bin.length)
    const obj = new T.Object3D()
    for (const [k, i] of bin.entries()) {
      const h = source[i + 3] * 0.01,
        r = h * (0.78 + rand() * 0.48)
      obj.position.set(source[i] / 10, source[i + 1] / 100 - 0.16, source[i + 2] / 10)
      obj.rotation.y = rand() * TAU
      obj.scale.set(r, h, r)
      obj.updateMatrix()
      mesh.setMatrixAt(k, obj.matrix)
      const pal =
        kind === 1
          ? [0x367054, 0x2e624b, 0x346c4c]
          : kind === 2
            ? [0x65a047, 0x80a63f, 0x759c3c]
            : [0x50823c, 0x688c33, 0x488144, 0x7fa749, 0x518945, 0x477a35]
      mesh.setColorAt(
        k,
        ink(pick(pal, rand()))
          .clone()
          .multiplyScalar(0.78 + rand() * 0.52),
      )
    }
    mesh.name = 'canopy-' + n
    mesh.castShadow = true
    mesh.receiveShadow = true
    parent.add(mesh)
    instances.push(mesh)
  }
  return instances
}
