import * as T from 'three'
import { canvasMap } from './architecture'
import { random } from './batch'
import type { Point } from '../model'

// The generator cuts the two strips at the same terrain edges, so a paving
// slab never bridges a hollow. Millimetre-scale joints are texture detail.
export type Paving = [Point[], number[], number]

function pavers() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')!
  const rnd = random(469351056)
  ctx.fillStyle = '#85766c'
  ctx.fillRect(0, 0, 512, 512)
  for (let row = 0; row < 24; row++) {
    const pitch = 512 / 24,
      y = row * pitch
    for (let col = -1; col < 12; col++) {
      const x = (col * 2 + (row % 2)) * pitch
      const l = rnd() * 0.86 + rnd() * 0.14
      const tone = 165 + Math.round(l * 43)
      ctx.fillStyle = `rgb(${tone + 6},${tone - 4},${tone - 18})`
      ctx.fillRect(x + 0.54, y + 0.49, 2 * pitch - 1.08, pitch - 1.02)
      ctx.fillStyle = 'rgba(255,252,243,.34)'
      ctx.fillRect(x + 0.52, y + 0.46, 2 * pitch - 1.01, 0.89)
    }
  }
  const pixels = ctx.getImageData(0, 0, 512, 512)
  const a = pixels.data
  for (let i = 0; i < a.length; i += 4) {
    const noise = (rnd() - 0.5) * 32
    a[i] += noise
    a[i + 1] += noise
    a[i + 2] += noise
  }
  ctx.putImageData(pixels, 0, 0)
  return new T.MeshLambertMaterial({
    map: canvasMap(canvas),
    vertexColors: true,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  })
}

export function courtPaving() {
  let mat: T.MeshLambertMaterial | undefined
  const field = new T.Color(0xfffbf4),
    kerb = new T.Color(0xc3c3c0)
  return (parent: T.Group, tile: number, [points, idx, inner]: Paving) => {
    const g = new T.BufferGeometry()
    const pos: number[] = [],
      tint: number[] = [],
      uv: number[] = [],
      faces: number[] = []
    const dx = (tile % 4) * 500 - 1000,
      dz = Math.floor(tile / 4) * 500 - 1000
    const ids = new Map<number, number>()
    for (let i = 0; i < idx.length; i++) {
      const j = idx[i],
        border = i >= inner
      const key = border ? j + points.length : j
      let n = ids.get(key)
      if (n === undefined) {
        n = ids.size
        ids.set(key, n)
        const [u, h, v] = points[j],
          x = dx + u * 0.01,
          z = dz + v * 0.01
        pos.push(x, h * 0.01 + 0.045, z)
        const c = border ? kerb : field
        tint.push(c.r, c.g, c.b)
        uv.push((x + z) * 0.19642, (z - x) * 0.19642)
      }
      faces.push(n)
    }
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('color', new T.Float32BufferAttribute(tint, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(faces)
    g.computeVertexNormals()
    mat ??= pavers()
    const mesh = new T.Mesh(g, mat)
    mesh.name = 'residential-walks'
    mesh.receiveShadow = true
    parent.add(mesh)
  }
}
