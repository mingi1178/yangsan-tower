import * as T from 'three'
import green from '../../data/overrides/levee-green.json'
import type { Data, Point, XZ } from '../model'
import { Batch, clamp, ink, lerp, pick, random, TAU, WATER } from './batch'
import { setMapUV, type makeLand } from './land'
import { GRASS, plantSheet, REED, SHEETS, WEEDS } from './reedSheet'
import { clearOfTrail } from './shore'

type Land = Pick<ReturnType<typeof makeLand>, 'seasonMix' | 'waves' | 'ground'>

const colours = [
  [0x678541, 0x587839, 0x768f49, 0x4e6f36],
  [0x40622d, 0x4b6c32, 0x385928],
  [0x67823f, 0x587539, 0x768848],
]

// Upright cards through one point. Their normals fan out from the sky, which
// lights a stand like a soft mound rather than a set of separate planes.
function tuft(cards: number) {
  const b = new Batch()
  for (let i = 0; i < cards; i++) {
    const a = (i * Math.PI) / cards + 0.2,
      c = Math.cos(a) / 2,
      s = Math.sin(a) / 2,
      lean = i % 2 ? 0.13 : -0.13
    b.quad(
      [-c, 0, -s],
      [-c - s * lean, 1, -s + c * lean],
      [c - s * lean, 1, s + c * lean],
      [c, 0, s],
      0xffffff,
      0.42,
      1.08,
    )
  }
  const geo = b.geometry(),
    p = geo.getAttribute('position'),
    up = geo.getAttribute('normal'),
    n = new T.Vector3()
  for (let i = 0; i < p.count; i++) {
    n.set(p.getX(i) * 0.9, 1, p.getZ(i) * 0.9).normalize()
    up.setXYZ(i, n.x, n.y, n.z)
  }
  return geo
}

function foliage(map: T.Texture, { seasonMix, waves }: Land) {
  const mat = new T.MeshLambertMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    map,
    alphaTest: 0.34,
    alphaToCoverage: true,
  })
  mat.onBeforeCompile = (s) => {
    s.uniforms.season = seasonMix
    s.uniforms.waves = waves
    s.vertexShader =
      'attribute float plant;uniform float waves;uniform vec2 season;varying float reed;\n' +
      s.vertexShader
        .replace(
          '#include <uv_vertex>',
          `
        #include <uv_vertex>
        vMapUv.x=(vMapUv.x+plant)*${(1 / SHEETS).toFixed(3)};
        reed=step(${REED - 0.5},plant);
      `,
        )
        .replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        vec2 spot=instanceMatrix[3].xz;
        float gust=sin(waves*1.1+dot(spot,vec2(.21,.13)))+.5*sin(waves*2.3+dot(spot,vec2(.47,-.39)));
        transformed.xz+=position.y*position.y*gust*vec2(.034,.02);
        // Grass lies down over the winter, reeds stay upright.
        transformed.y*=1.-(1.-reed)*(.42*season.x*season.x+.36*season.y);
      `,
        )
    s.fragmentShader =
      'uniform vec2 season;varying float reed;\n' +
      s.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
        vec4 drawn=texture2D(map,vMapUv);
        // Thin leaves fade from the smaller versions of the sheet. Raise
        // their cover with distance, or the far bank turns bald.
        vec2 sheet=vec2(textureSize(map,0));
        vec2 du=dFdx(vMapUv)*sheet,dv=dFdy(vMapUv)*sheet;
        float level=max(0.,.5*log2(max(dot(du,du),dot(dv,dv))));
        diffuseColor.a=drawn.a*(1.+.27*level);
      `,
        )
        .replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        diffuseColor.rgb*=.3+.98*drawn.r;
        // Last year's straw still stands in March, and much green lasts into autumn.
        float wither=min(1.,season.x*season.x*(1.1+.4*reed)+season.y*.78);
        float light=dot(diffuseColor.rgb,vec3(.28,.6,.12));
        vec3 straw=light*mix(vec3(1.6,1.09,.6),vec3(2.02,1.22,.61),reed);
        diffuseColor.rgb=mix(diffuseColor.rgb,straw,wither);
        vec3 head=drawn.r*mix(vec3(.17,.16,.08),vec3(.37,.25,.155),wither);
        diffuseColor.rgb=mix(diffuseColor.rgb,head,drawn.g*(.4+.4*wither));
      `,
        )
        .replace(
          '#include <normal_fragment_begin>',
          `
        #include <normal_fragment_begin>
        normal=normalize(vNormal);
      `,
        )
  }
  return mat
}

/** The same shape with a further value for every instance. */
export function perInstance(shape: T.BufferGeometry, name: string, values: number[], size = 1) {
  const geo = new T.BufferGeometry()
  geo.setIndex(shape.index)
  for (const [key, data] of Object.entries(shape.attributes)) geo.setAttribute(key, data)
  geo.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(values), size))
  return geo
}

/** Level of the river, or of Dabangcheon on its way down to it. */
function waterLevel(creek: Data['city']['creek']) {
  return (x: number, z: number) => {
    let nearest = 50 ** 2,
      level = WATER
    for (const [a, b, c, d, y] of creek) {
      const r = ((a + c) / 2 - x) ** 2 + ((b + d) / 2 - z) ** 2
      if (r >= nearest) continue
      nearest = r
      level = y
    }
    return level
  }
}

function contains(ring: XZ[], x: number, z: number) {
  let odd = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[i],
      [c, d] = ring[j]
    if (b > z !== d > z && x < a + ((z - b) / (d - b)) * (c - a)) odd = !odd
  }
  return odd
}
function edgeDistance(ring: XZ[], x: number, z: number) {
  let nearest = Infinity
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [a, b] = ring[i],
      u = ring[j][0] - a,
      v = ring[j][1] - b,
      t = clamp(((x - a) * u + (z - b) * v) / (u * u + v * v), 0, 1)
    nearest = Math.min(nearest, (a + u * t - x) ** 2 + (b + v * t - z) ** 2)
  }
  return Math.sqrt(nearest)
}
// Uneven growth, between -1 and 1, over some ten metres.
const growth = (x: number, z: number) =>
  (Math.sin(0.43 * x + 0.19 * z) +
    Math.sin(0.27 * z - 0.39 * x + 1.3 * Math.sin(0.09 * z)) +
    Math.sin(0.61 * z + 0.13 * x)) /
  3

/** Tall grass along both waterways and the reeds on the islands, from edges
 * read along the banks of the aerial photograph. */
export function waterside(parent: T.Scene, data: Data, land: Land, low: boolean) {
  const group = new T.Group()
  group.name = 'waterside-green'
  parent.add(group)
  const clear = clearOfTrail(data),
    level = waterLevel(data.city.creek),
    bare = green.bare.map((r) => r.outline as XZ[])
  const base = tuft(low ? 2 : 3),
    mat = foliage(plantSheet(low ? 256 : 512), land),
    gap = low ? 1.42 : 1
  const silt = new Batch()
  const stands: { mesh: T.InstancedMesh; plants: number }[] = []
  const pose = new T.Matrix4(),
    turn = new T.Quaternion(),
    up = new T.Vector3(0, 1, 0),
    at = new T.Vector3(),
    size = new T.Vector3(),
    tint = new T.Color()

  // One mesh per stretch, short enough to drop out of view with its bank.
  function stretch(name: string, rnd: () => number) {
    let matrices: number[] = [],
      tints: number[] = [],
      kinds: number[] = []
    const add = (x: number, y: number, z: number, h: number, kind: number) => {
      const w = (0.8 + 0.5 * Math.min(1, h) + 0.4 * rnd()) * gap,
        sink = 0.1 + 0.12 * w
      if (!clear(x, z, w * 0.5 + 0.06)) return
      pose.compose(
        at.set(x, y - sink, z),
        turn.setFromAxisAngle(up, TAU * rnd()),
        size.set(w, h + sink, w),
      )
      matrices.push(...pose.elements)
      tint
        .copy(ink(pick(colours[Math.min(kind, REED)], rnd())))
        .multiplyScalar(0.94 + 0.2 * rnd() + 0.14 * growth(x, z))
      tints.push(tint.r, tint.g, tint.b)
      kinds.push(kind)
    }
    const finish = () => {
      const n = kinds.length
      if (!n) return
      // Mixed order, so that the start of the list is a thinner stand.
      const order = kinds.map((_, i) => i)
      for (let i = n - 1; i > 0; i--) {
        const j = Math.floor(rnd() * (i + 1))
        ;[order[i], order[j]] = [order[j], order[i]]
      }
      const geo = perInstance(
        base,
        'plant',
        order.map((i) => kinds[i]),
      )
      const mesh = new T.InstancedMesh(geo, mat, n)
      mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(3 * n), 3)
      for (const [k, i] of order.entries()) {
        mesh.instanceMatrix.array.set(matrices.slice(16 * i, 16 * i + 16), 16 * k)
        mesh.instanceColor.array.set(tints.slice(3 * i, 3 * i + 3), 3 * k)
      }
      mesh.name = name
      mesh.receiveShadow = true
      mesh.computeBoundingSphere()
      group.add(mesh)
      stands.push({ mesh, plants: n })
      matrices = []
      tints = []
      kinds = []
    }
    return { add, finish, size: () => kinds.length }
  }

  for (const [n, belt] of green.belts.entries()) {
    const rnd = random(90127 + n * 331),
      cover = belt.cover ?? 1,
      [short, tall] = belt.height
    const rows = belt.rows.map(([a, b, c, d]) => {
      const y = level(a, b),
        l = Math.hypot(a - c, b - d),
        u = (a - c) / l,
        v = (b - d) / l
      // The modelled bank lies up to some metres beside the real one. Let the
      // plants follow it down to the water or close up to it.
      let out = 0,
        back = 0
      while (out < 9 && data.height(a + u * out, b + v * out) > y + 0.05) out += 0.5
      while (back < 9 && data.height(c - u * back, d - v * back) < y + 0.25) back += 0.5
      if (back === 9) back = 0
      return {
        out: [a + u * out, b + v * out],
        back: [c - u * back, d - v * back],
        y,
        depth: l + out + back,
      }
    })
    const place = (p: (typeof rows)[0], q: (typeof rows)[0], s: number, w: number) =>
      [0, 1].map((k) => lerp(lerp(p.out[k], q.out[k], s), lerp(p.back[k], q.back[k], s), w))
    const { add, finish, size } = stretch(belt.name, rnd)
    let run = 0
    for (let k = 1; k < rows.length; k++) {
      const p = rows[k - 1],
        q = rows[k],
        depth = (p.depth + q.depth) / 2,
        along = Math.hypot(...[0, 1].map((i) => (q.out[i] + q.back[i] - p.out[i] - p.back[i]) / 2)),
        steps = Math.max(1, Math.round(along / gap)),
        across = Math.max(1, Math.round(depth / gap))
      // Silt carries the plants that stand out in the mapped channel.
      const wet = [p, q].some((r) => data.height(...(place(r, r, 0, 0.4) as XZ)) < r.y)
      const bed = (r: typeof p, w: number, h: number): Point => {
        const [x, z] = place(r, r, 0, w)
        return [x, r.y + h, z]
      }
      if (wet)
        for (const [a, b, c, d] of [
          [-0.8 / depth, 0.7 / depth, -0.4, 0.1],
          [0.7 / depth, 1, 0.1, 0.16],
        ])
          silt.quad(bed(p, a, c), bed(p, b, d), bed(q, b, d), bed(q, a, c), 0xffffff)
      for (let i = 0; i < steps; i++) {
        for (let j = 0; j < across; j++) {
          const s = (i + rnd()) / steps,
            w = (j + rnd()) / across,
            from = w * depth,
            [x, z] = place(p, q, s, w),
            y = lerp(p.y, q.y, s)
          if (rnd() > (bare.some((r) => contains(r, x, z)) ? 0.13 : cover)) continue
          const near = 1 - clamp(from / 4.5, 0, 1)
          let h = lerp(short, tall, near) * (0.7 + 0.5 * rnd() + 0.25 * growth(x, z))
          // The last metre is mown now and then together with the lawn.
          if (depth - from < 0.9) h *= 0.7
          const reed = tall > 1.75 && near > 0.35 && rnd() < 0.5,
            kind = reed ? REED + Number(rnd() < 0.5) : rnd() < 0.12 + 0.5 * near ? WEEDS : GRASS
          add(x, Math.max(data.height(x, z), y + (wet ? 0.1 : -0.3)), z, h, kind)
        }
        run += along / steps
        if (run < 75 || (size() < 600 && run < 220)) continue
        finish()
        run = 0
      }
    }
    finish()
  }

  for (const [n, isle] of [green.island, ...green.islets].entries()) {
    const rnd = random(4057 + n * 97),
      ring = isle.outline as XZ[],
      [short, tall] = isle.height,
      step = gap * 0.93
    const [west, east] = [Math.min, Math.max].map((f) => f(...ring.map((p) => p[0]))),
      [north, south] = [Math.min, Math.max].map((f) => f(...ring.map((p) => p[1])))
    const { add, finish } = stretch(isle.name, rnd)
    let start = north
    for (let v = north; v < south; v += step) {
      if (v - start > 72) {
        finish()
        start = v
      }
      for (let u = west; u < east; u += step) {
        const x = u + (rnd() - 0.5) * step,
          z = v + (rnd() - 0.5) * step
        if (!contains(ring, x, z)) continue
        const rim = edgeDistance(ring, x, z),
          y = Math.max(data.height(x, z), WATER + Math.min(0.3, 0.3 * rim - 0.2))
        // Low green growth follows the rim, the reeds close up behind it.
        if (rim < 2.6 && rnd() < 0.8 - 0.22 * rim) {
          add(x, y, z, 0.8 + 0.7 * rnd(), rnd() < 0.6 ? WEEDS : GRASS)
          continue
        }
        const h = lerp(short, tall, 0.5 + 0.62 * growth(x, z)) * (0.82 + 0.36 * rnd())
        add(x, y, z, h * Math.min(1, 0.62 + 0.12 * rim), REED + Number(rnd() < 0.5))
      }
    }
    finish()
    if (!n) continue
    // Only the long island is part of the terrain.
    const cx = (west + east) / 2,
      cz = (north + south) / 2
    const rise = (grow: number, h: number) => (p: T.Vector2) => {
      const l = Math.hypot(p.x - cx, p.y - cz)
      return [p.x + ((p.x - cx) / l) * grow, WATER + h, p.y + ((p.y - cz) / l) * grow] as Point
    }
    const shape = ring.map((p) => new T.Vector2(...p))
    if (!T.ShapeUtils.isClockWise(shape)) shape.reverse()
    const top = shape.map(rise(-0.8, 0.26)),
      foot = shape.map(rise(1, -0.4))
    // The triangulation turns every outline one way, which faces down once the
    // plan's second axis becomes z, so both the top and the skirt are flipped.
    for (const [a, b, c] of T.ShapeUtils.triangulateShape(shape, []))
      silt.tri(top[a], top[c], top[b], 0xffffff)
    for (const [i, p] of top.entries()) {
      const j = (i + 1) % top.length
      silt.quad(foot[j], top[j], p, foot[i], 0xffffff)
    }
  }
  const geo = silt.geometry()
  setMapUV(geo)
  const bed = new T.Mesh(geo, land.ground)
  bed.name = 'reed-silt'
  bed.receiveShadow = true
  group.add(bed)

  const eye = new T.Vector3()
  /** Thin out the stands that are far away. */
  return (camera: T.Camera, lite: boolean) => {
    eye.setFromMatrixPosition(camera.matrixWorld)
    const onBoard = !(camera instanceof T.PerspectiveCamera)
    for (const { mesh, plants } of stands) {
      const far = onBoard ? 600 : mesh.boundingSphere!.distanceToPoint(eye)
      mesh.count = Math.ceil(plants * clamp(1.2 - far / 900, 0.6, 1) * (lite ? 0.6 : 1))
    }
  }
}
