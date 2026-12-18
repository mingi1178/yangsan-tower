import * as T from 'three'
import type { Point } from '../model'
import { clamp } from './batch'

export interface Lamp {
  bulb: Point
  height: number
}

/**
 * A compact horizontal light field. R is irradiance, G is the road elevation
 * beneath the dominant luminaire. Stacked decks reject light from other levels.
 * The field is generated once from the very same poles used for geometry.
 */
function atlas(lamps: Lamp[], n: number, region: T.Vector3) {
  const scale = n / region.z
  const data = new Uint8Array(2 * n * n)
  for (const {
    bulb: [x, y, z],
    height: h,
  } of lamps) {
    const r = (h < 5 ? 8.2 : 18.7) * scale
    const cx = (x - region.x) * scale - 0.5,
      cz = (z - region.y) * scale - 0.5
    const ground = clamp(Math.round((y - h + 12) * 4), 0, 255)
    for (let v = Math.max(0, Math.ceil(cz - r)); v <= cz + r && v < n; v++) {
      for (let u = Math.max(0, Math.ceil(cx - r)); u <= cx + r && u < n; u++) {
        const d = ((v - cz) ** 2 + (u - cx) ** 2) / (r * r)
        if (d >= 1) continue
        const idx = 2 * (n * v + u),
          amount = ((h < 5 ? 171 : 241) * (1 - d) ** 2) / (1 + 4.8 * d)
        if (amount > data[idx]) {
          data[idx] = Math.round(amount)
          data[idx + 1] = ground
        }
      }
    }
  }
  const tex = new T.DataTexture(data, n, n, T.RGFormat)
  tex.magFilter = tex.minFilter = T.LinearFilter
  tex.needsUpdate = true
  return tex
}
export function lightPools(
  lamps: Lamp[],
  night: { value: number },
  region = new T.Vector3(-1000, -1000, 2000),
  size = 1024,
) {
  const field = { value: atlas(lamps, size, region) }
  return (mat: T.Material) => {
    const original = mat.onBeforeCompile
    const key = mat.customProgramCacheKey() + '-lamps'
    mat.customProgramCacheKey = () => key
    mat.onBeforeCompile = (s, renderer) => {
      original.call(mat, s, renderer)
      s.uniforms.roadNight = night
      s.uniforms.lampMap = field
      s.uniforms.lampRegion = { value: region }
      s.vertexShader =
        'varying vec3 lampCoord;\n' +
        s.vertexShader.replace(
          '#include <project_vertex>',
          `
        #include <project_vertex>
        lampCoord=(modelMatrix*vec4(transformed,1.)).xyz;
      `,
        )
      s.fragmentShader =
        'uniform float roadNight;uniform sampler2D lampMap; uniform vec3 lampRegion;varying vec3 lampCoord;\n' +
        s.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `
        #include <emissivemap_fragment>
        if(roadNight>.001){
          vec2 pool=texture2D(lampMap,(lampCoord.xz-lampRegion.xy)/lampRegion.z).rg;
          float level=1.-smoothstep(1.,3.5,abs(pool.y*63.75-12.-lampCoord.y));
          totalEmissiveRadiance+=(.55*diffuseColor.rgb+.034)*vec3(1.,.67,.34)*pool.x*level*roadNight;
        }
      `,
        )
    }
  }
}
export function lampField(parent: T.Scene, lamps: Lamp[], ground: T.Material) {
  const night = { value: 0 }
  const shade = lightPools(lamps, night)
  shade(ground)
  for (const name of [
    'streets',
    'trunk-streets',
    'toll-paving',
    'namyangsan-gate',
    'paths',
    'cycleways',
    'pavement',
    'portal-floor',
    'paint',
    'directions',
    'river-benches',
    'road-hardware',
    'sports-and-courtyards',
    'sports-centre',
    'yangju-court',
    'music-terrace',
    'park-paths',
    'splash-floor',
    'fountain-shells',
    'sports-park',
  ]) {
    const mesh = parent.getObjectByName(name)
    if (mesh instanceof T.Mesh) shade(mesh.material)
  }
  // One depth-tested point cloud keeps lamp glow visible even in the miniature.
  const geo = new T.BufferGeometry()
  geo.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      lamps.flatMap((l) => l.bulb),
      3,
    ),
  )
  const resolution = { value: 900 }
  const mat = new T.ShaderMaterial({
    uniforms: { night, resolution },
    depthWrite: false,
    blending: T.AdditiveBlending,
    transparent: true,
    vertexShader: `
      uniform float resolution;
      varying float strength;
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        float size=resolution*projectionMatrix[1][1]*2.65/gl_Position.w;
        gl_PointSize=clamp(size,5.,97.);
        strength=.48+.52*smoothstep(1.,14.,size);
        gl_Position.z-=.000007*gl_Position.w;
      }
    `,
    fragmentShader: `
      uniform float night;
      varying float strength;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        float intensity=1.78*exp(-r*r*78.)+.40*exp(-r*4.)+.072*(1.-smoothstep(.0,1.,r));
        gl_FragColor=vec4(1.,.79,.49,night*strength*intensity);
      }
    `,
  })
  const glow = new T.Points(geo, mat)
  glow.name = 'streetlight-glow'
  glow.renderOrder = 8
  glow.visible = false
  parent.add(glow)
  return { night, glow, resolution }
}
