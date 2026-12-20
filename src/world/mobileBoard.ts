import {
  Box3,
  Frustum,
  InstancedMesh,
  Matrix4,
  Mesh,
  Vector3,
  type Camera,
  type Scene,
  type WebGLRenderer,
} from 'three'

// These batches span the entire district. A sphere test on the original mesh
// still submits most of the city when the eye is right beside the tower.
const district = new Set([
  'land',
  'catenary',
  'river-benches',
  'parking-lines',
  'junction-signals',
  'bridges',
  'streets',
  'paths',
  'paint',
  'path-verges',
  'cycleways',
  'park-paths',
  'road-hardware',
  'barrier-trim',
  'pavement',
  'permanent-way',
  'paired-viaduct',
  'road-lights',
  'viaduct-structure',
  'cutaway-signs',
  'levee-works',
  'power-pylons',
  'cooling-and-heating',
  'station-trusses',
  'namyangsan-gate',
  'apartment-glazing',
])
const buildings = /^(housing|school|market|east)-(shells|windows|occupied|details|lights)$/
const cells = 16,
  stride = cells * cells
const cellIndex = (x: number) => Math.min(cells - 1, Math.max(0, Math.floor(x / 128) + cells / 2))
// Largest metres per CSS pixel worth drawing for each tier during input.
const cutoff = [Infinity, 2.5, 0.85, 0.28, 0.1]
function tierFor(a: Vector3, b: Vector3, c: Vector3) {
  const u = b.x - a.x,
    v = b.y - a.y,
    w = b.z - a.z,
    l = c.x - a.x,
    m = c.y - a.y,
    h = c.z - a.z
  const areaSquared = ((v * h - w * m) ** 2 + (w * l - u * h) ** 2 + (u * m - v * l) ** 2) / 4
  const edgeSquared = Math.max(u * u + v * v + w * w, l * l + m * m + h * h, b.distanceToSquared(c))
  if (areaSquared >= 1.28 ** 2 || edgeSquared >= 10 ** 2) return 0
  if (areaSquared >= 0.18 ** 2 || edgeSquared >= 4 ** 2) return 1
  if (areaSquared >= 0.025 ** 2 || edgeSquared >= 1.5 ** 2) return 2
  if (areaSquared >= 0.0025 ** 2 || edgeSquared >= 0.5 ** 2) return 3
  return 4
}
// Clip W is eye depth in perspective and 1 in plan view. Use the nearest
// corner so moving close to a cell keeps the entire cell detailed.
function nearDepth(m: Matrix4, box: Box3) {
  const e = m.elements,
    a = box.min,
    b = box.max
  return (
    e[15] +
    e[3] * (e[3] < 0 ? b.x : a.x) +
    e[7] * (e[7] < 0 ? b.y : a.y) +
    e[11] * (e[11] < 0 ? b.z : a.z)
  )
}

// Stable counting sort of triangle indices, once, before the picker indexes
// them. Positions, normals, UVs and the GPU index buffer are still shared.
// Bounds include all three vertices even where a face crosses several cells.
function partition(mesh: Mesh) {
  const g = mesh.geometry,
    idx = g.index!,
    src = idx.array,
    p = g.attributes.position.array
  const n = src.length
  const bins = new Uint16Array(n / 3),
    offsets = new Uint32Array(cutoff.length * stride)
  const bounds = new Array<Box3 | undefined>(offsets.length)
  const a = new Vector3(),
    b = new Vector3(),
    c = new Vector3()
  const sortable = mesh.name !== 'land'
  for (let i = 0; i < n; i += 3) {
    a.fromArray(p, 3 * src[i])
    b.fromArray(p, 3 * src[i + 1])
    c.fromArray(p, 3 * src[i + 2])
    const x = cellIndex(a.x)
    const z = cellIndex(a.z)
    // A long thin strip (kerb, cable, line) matters more than a chip of
    // the same area. Use the longer edges as a lower bound on its tier.
    const tier = sortable ? tierFor(a, b, c) : 0
    const key = tier * stride + z * cells + x
    bins[i / 3] = key
    offsets[key] += 3
    const box = (bounds[key] ??= new Box3())
    box.expandByPoint(a).expandByPoint(b).expandByPoint(c)
  }
  const ranges = []
  let start = 0
  for (let i = 0; i < offsets.length; i++) {
    const count = offsets[i]
    if (!count) continue
    ranges.push({ box: bounds[i]!, tier: Math.floor(i / stride), start, count })
    offsets[i] = start
    start += count
  }
  const sorted = new (src instanceof Uint16Array ? Uint16Array : Uint32Array)(n)
  for (let i = 0; i < n; i += 3) {
    const key = bins[i / 3],
      j = offsets[key]
    sorted[j] = src[i]
    sorted[j + 1] = src[i + 1]
    sorted[j + 2] = src[i + 2]
    offsets[key] += 3
  }
  src.set(sorted)
  idx.needsUpdate = true
  return ranges
}

export function mobileBoard(scene: Scene) {
  const batches: ReturnType<typeof batch>[] = []
  // Groups belong to the geometry, so leave any shared buffers alone.
  const seen = new Set(),
    shared = new Set()
  scene.traverse((o) => {
    if (!(o instanceof Mesh)) return
    if (seen.has(o.geometry)) shared.add(o.geometry)
    seen.add(o.geometry)
  })
  function batch(mesh: Mesh) {
    const mat = mesh.material
    if (Array.isArray(mat)) throw Error('Expected a static batch')
    return { mesh, mat, multi: [mat], ranges: partition(mesh) }
  }
  scene.traverse((o) => {
    if (
      !(o instanceof Mesh) ||
      o instanceof InstancedMesh ||
      (!district.has(o.name) && !buildings.test(o.name))
    )
      return
    const g = o.geometry
    if (
      shared.has(g) ||
      !g.index ||
      g.index.count < 30000 ||
      g.groups.length ||
      g.attributes.position.itemSize !== 3 ||
      g.attributes.position.normalized ||
      !('isBufferAttribute' in g.attributes.position) ||
      Array.isArray(o.material) ||
      o.material.transparent
    )
      return
    batches.push(batch(o))
  })
  const frustum = new Frustum(),
    vp = new Matrix4(),
    m = new Matrix4()
  return function draw(
    renderer: WebGLRenderer,
    camera: Camera,
    width: number,
    drag: boolean,
    lite = false,
  ) {
    const shadows = renderer.shadowMap
    // A shadow refresh needs even objects behind the eye. During a gesture
    // retain the last complete atlas. The next settled frame services it.
    const pending = shadows.needsUpdate
    if (pending && !drag) return renderer.render(scene, camera)
    const pixel = (lite ? 5 : 2) / (width * camera.projectionMatrix.elements[0])
    vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    try {
      if (pending) shadows.needsUpdate = false
      for (const { mesh, multi, ranges, mat } of batches) {
        if (!mesh.visible || mesh.material !== mat) continue
        const g = mesh.geometry
        frustum.setFromProjectionMatrix(m.multiplyMatrices(vp, mesh.matrixWorld))
        let start = -1,
          end = 0
        for (const range of ranges) {
          if ((drag || lite) && range.tier && nearDepth(m, range.box) * pixel > cutoff[range.tier])
            continue
          if (!frustum.intersectsBox(range.box)) continue
          // A few extra triangles cost less than many tiny draw calls.
          if (start >= 0 && range.start - end > (lite ? 3000 : 9000)) {
            g.addGroup(start, end - start, 0)
            start = -1
          }
          if (start < 0) start = range.start
          end = range.start + range.count
        }
        if (start >= 0) g.addGroup(start, end - start, 0)
        mesh.material = multi
      }
      renderer.render(scene, camera)
    } finally {
      for (const { mesh, mat, multi } of batches) {
        if (mesh.material !== multi) continue
        mesh.material = mat
        mesh.geometry.clearGroups()
      }
      if (pending) shadows.needsUpdate = true
    }
  }
}
