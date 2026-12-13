import * as T from 'three'
import type { Data, Point } from '../model'
import { Batch, random, TAU, surface } from './batch'

// A small wrapping field of mown blades. The ground material uses it up to
// the resolution at which hardware mipmaps naturally average out each blade.
export function grassFibres() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 384
  const g = canvas.getContext('2d')!,
    rng = random(39832)
  g.fillStyle = '#999999'
  g.fillRect(0, 0, 384, 384)
  for (let k = 0; k < 21000; k++) {
    const x = rng() * 384,
      y = rng() * 384
    const a = Math.sin((x * TAU) / 192) + Math.cos((y * TAU) / 128) + rng() * 3.7
    const n = 35 + rng() * 216
    const len = 1 + rng() * 5
    g.strokeStyle = 'rgb(' + n + ' ' + n + ' ' + n + ')'
    g.lineWidth = 0.6 + rng() * 1.5
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len)
    g.stroke()
  }
  const map = new T.CanvasTexture(canvas)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.anisotropy = 4
  return map
}

function tuft() {
  const b = new Batch(),
    rng = random(91483)
  // Individual bent blades. Each pair of lower vertices is sunk slightly
  // below the interpolated surface to cover the terrain mesh tolerance.
  for (let i = 0; i < 8; i++) {
    const phi = TAU * rng(),
      s = Math.sin(phi),
      c = Math.cos(phi)
    const h = 0.049 + 0.095 * rng(),
      tip = 0.021 + rng() * 0.079,
      r = 0.022 + rng() * 0.082,
      w = 0.005 + rng() * 0.01
    const pt = (a: number, y: number, offset: number): Point => [
      c * (r + offset) - s * a,
      y,
      s * (r + offset) + c * a,
    ]
    const l = pt(-w, 0.43 * h, 0.35 * tip),
      right = pt(w, 0.43 * h, 0.35 * tip)
    b.quad(pt(-w, -0.052, 0), l, right, pt(w, -0.052, 0), 0xe4e5b0, 0.47, 1.09)
    b.tri(l, pt(0, h, tip), right, 0xe5ecb5)
  }
  const geo = b.geometry(false)
  const p = geo.getAttribute('position'),
    normals = geo.getAttribute('normal')
  for (let i = 0; i < p.count; i++) {
    const n = new T.Vector3(p.getX(i), 0.159, p.getZ(i)).normalize()
    normals.setXYZ(i, n.x, n.y, n.z)
  }
  return geo
}

// Cell identities and offsets are fixed in metres. Moving the window uploads
// a bounded set of instance transforms, without allocating another mesh.
export function meadow(scene: T.Scene, data: Data, season: { value: T.Vector2 }, low: boolean) {
  const gap = low ? 0.39 : 0.278,
    half = low ? 33 : 62
  let oldX = Infinity,
    oldZ = Infinity
  let mesh: T.InstancedMesh | undefined, mask: ImageData | undefined
  function init() {
    const canvas = document.createElement('canvas')
    const atlas = data.land.image as HTMLImageElement
    canvas.width = atlas.width
    canvas.height = atlas.height
    const g = canvas.getContext('2d')!
    g.drawImage(atlas, 0, 0)
    mask = g.getImageData(0, 0, atlas.width, atlas.height)
    const mat = surface()
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.tint = season
      sh.vertexShader = sh.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vec3 foot=instanceMatrix[3].xyz;
        float f=1.-smoothstep(${low ? '6.,10.' : '8.,14.'},length(cameraPosition.xz-foot.xz));
        transformed.y = mix(-.08,position.y,f);
      `,
      )
      sh.fragmentShader =
        'uniform vec2 tint;\n' +
        sh.fragmentShader
          .replace(
            '#include <color_fragment>',
            `
         #include <color_fragment>
         vec3 living=diffuseColor.rgb*mix(vec3(1.),vec3(1.33,1.11,.88),tint.y);
         diffuseColor.rgb=mix(living,vec3(1.57,1.075,.68)*dot(living,vec3(.28,.6,.12)),tint.x);
      `,
          )
          .replace(
            '#include <normal_fragment_begin>',
            `
        #include <normal_fragment_begin>
        normal*=faceDirection;
      `,
          )
    }
    const detail = new T.InstancedMesh(tuft(), mat, 4 * half * half)
    detail.name = 'meadow'
    detail.frustumCulled = false
    detail.instanceMatrix.setUsage(T.DynamicDrawUsage)
    detail.receiveShadow = true
    scene.add(detail)
    return detail
  }
  const obj = new T.Object3D(),
    color = new T.Color()
  return (camera: T.Camera, lite: boolean) => {
    const { x, y, z } = camera.position
    if (lite || !(camera instanceof T.PerspectiveCamera) || y - data.height(x, z) > 6.9) {
      if (mesh) mesh.visible = false
      return
    }
    const detail = mesh ?? (mesh = init())
    detail.visible = true
    const ix = Math.round(x / gap / 6) * 6,
      iz = Math.round(z / gap / 6) * 6
    if (ix === oldX && iz === oldZ) return
    oldX = ix
    oldZ = iz
    let count = 0
    const map = mask!
    for (let u = ix - half; u < ix + half; u++)
      for (let v = iz - half; v < iz + half; v++) {
        const hash = Math.imul(u, 374761393) ^ Math.imul(v, 668265263)
        const rng = random(hash ^ 0x2f1c02)
        const a = (u + rng()) * gap,
          b = (v + rng()) * gap
        if ((a - x) ** 2 + (b - z) ** 2 > (half * gap) ** 2) continue
        const p = (Math.floor((a + 1000) * 0.5) + map.width * Math.floor((b + 1000) * 0.5)) * 4
        if (!map.data[p + 2]) continue
        const growth = map.data[p] / 255
        if (rng() > 0.35 + 0.65 * growth) continue
        const rate = 0.63 + rng() * 0.86
        const mass = Math.sin(0.78 * a + 0.23 * b) * Math.sin(0.64 * b - 0.2 * a)
        const s = rate * (0.79 + 0.23 * mass)
        obj.position.set(a, data.height(a, b), b)
        obj.rotation.y = rng() * TAU
        obj.scale.set(rate, s, rate)
        obj.updateMatrix()
        detail.setMatrixAt(count, obj.matrix)
        color
          .setHex(rng() > 0.76 ? 0xa3b969 : 0x7a9d55)
          .multiplyScalar(0.79 + 0.39 * rng() + mass * 0.13)
        detail.setColorAt(count++, color)
      }
    detail.count = count
    detail.instanceMatrix.needsUpdate = true
    if (detail.instanceColor) detail.instanceColor.needsUpdate = true
  }
}
