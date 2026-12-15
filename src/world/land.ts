import * as T from 'three'
import type { Data, Height, Point } from '../model'
import { grassFibres } from './meadow'
import { Batch, TAU, WATER, surface } from './batch'

export function setMapUV(g: T.BufferGeometry) {
  const p = g.getAttribute('position'),
    uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = 0.5 + p.getX(i) / 2000
    uv[i * 2 + 1] = 0.5 - p.getZ(i) / 2000
  }
  g.setAttribute('uv', new T.BufferAttribute(uv, 2))
}
function reliefEdges(parent: T.Group, height: Height) {
  const edge = new Batch()
  const layers = [
    [-55, -49, 0x14252d],
    [-49, -31, 0x263840],
    [-31, -27, 0x3d5157],
    [-27, -25, 0x493c36],
    [-25, -18, 0x775645],
    [-18, -13, 0x9a7256],
    [-13, -9, 0xb5926d],
    [-9, 0, 0xa98761],
  ]
  for (let side = 0; side < 4; side++) {
    const v = (i: number): [number, number] =>
      [
        [-1000 + i, -1000],
        [1000, -1000 + i],
        [1000 - i, 1000],
        [-1000, 1000 - i],
      ][side] as [number, number]
    for (let i = 0; i < 2000; i += 2.5) {
      const [x, z] = v(i),
        [x2, z2] = v(i + 2.5),
        h = height(x, z),
        h2 = height(x2, z2)
      for (const [lo, hi, c] of layers) {
        if (hi !== 0 && i !== 0) continue
        const a = hi === 0 ? h : hi,
          b = hi === 0 ? h2 : hi
        const [u, vv] = hi === 0 ? [x2, z2] : v(2000)
        edge.quad([x, lo, z], [x, a, z], [u, b, vv], [u, lo, vv], c, hi === 0 ? 0.84 : 0.93, 1)
      }
    }
  }
  edge.add(parent, surface(), 'cutaway', false, false)
  const skirt = new Batch()
  for (let i = 0; i < 4; i++) {
    const a = (i * TAU) / 4
    skirt.box(Math.sin(a) * 999, -47, Math.cos(a) * 999, 2004, 16, 5, 0x26383d, -a)
    skirt.box(Math.sin(a) * 1001, -38.6, Math.cos(a) * 1001, 2004, 0.8, 1, 0xbd986a, -a)
  }
  skirt.add(parent, surface(), 'frame', false, false)
  const mat = new T.ShaderMaterial({
    vertexShader: `
 varying vec2 vP;
 void main(){vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
 `,
    fragmentShader: `
 varying vec2 vP;
 void main(){
   vec2 v=abs(vP)-vec2(966.);
   float d=length(max(v,0.))+min(max(v.x,v.y),0.);
   float a=.28*exp(-max(0.,d)/62.)+.55*exp(-max(0.,d)/30.);
   gl_FragColor=vec4(.06,.12,.12,a);
 }`,
    transparent: true,
    depthWrite: false,
  })
  const shadow = new T.Mesh(new T.PlaneGeometry(3150, 3150), mat)
  shadow.rotation.x = -Math.PI / 2
  shadow.position.set(19, -55.3, -3)
  shadow.renderOrder = -1
  parent.add(shadow)
}
export function makeLand(parent: T.Scene, data: Data) {
  const base = new T.Group()
  base.name = 'diorama-base'
  parent.add(base)
  reliefEdges(base, data.height)
  data.soil.colorSpace = T.SRGBColorSpace
  data.soil.anisotropy = 8
  const seasonMix = { value: new T.Vector2() }
  const ground = new T.MeshLambertMaterial({ map: data.soil })
  const fibres = { value: grassFibres() }
  ground.onBeforeCompile = (shader) => {
    shader.uniforms.grassFibres = fibres
    shader.uniforms.seasonMix = seasonMix
    shader.uniforms.landMask = { value: data.land }
    shader.fragmentShader =
      'uniform sampler2D grassFibres;uniform sampler2D landMask;uniform vec2 seasonMix;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
     #include <map_fragment>
     float grain=fract(sin(dot(floor(vMapUv*23520.),vec2(41.3,137.1)))*1435.7);
     float fade=clamp(1.-length(fwidth(vMapUv))*3800.,0.,1.);
     diffuseColor.rgb*=1.+(grain-.5)*fade*.145;
     float vegetation=smoothstep(.08,.69,texture2D(landMask,vMapUv).r);
     float blade=texture2D(grassFibres,vMapUv*314.).r;
     float variation=texture2D(grassFibres,vMapUv*87.).r;
     vec3 soil=diffuseColor.rgb*(1.+vegetation*((blade-.585)*.72+(variation-.585)*.24));
     vec3 grass=soil*vec3(1.29,1.14,.78);
     float lum=dot(soil,vec3(.23,.68,.09));
     vec3 dry=lum*vec3(1.49,1.08,.66);
     diffuseColor.rgb=mix(mix(soil,grass,vegetation*seasonMix.y),dry,vegetation*seasonMix.x);
   `,
      )
  }
  data.terrain.traverse((m) => {
    if (m instanceof T.Mesh) {
      m.geometry.computeVertexNormals()
      setMapUV(m.geometry)
      m.material = ground
      m.receiveShadow = true
    }
  })
  parent.add(data.terrain)
  const water = new T.MeshPhongMaterial({ color: 0x549c9d, specular: 0x596767, shininess: 60 })
  const waves = { value: 0 }
  const mirror = {
    reflectMap: { value: null as T.Texture | null },
    reflectTransform: { value: new T.Matrix4() },
    reflectStrength: { value: 0 },
    reflectNight: { value: 0 },
  }
  water.onBeforeCompile = (sh) => {
    sh.uniforms.landMask = { value: data.land }
    sh.uniforms.waveTime = waves
    Object.assign(sh.uniforms, mirror)
    sh.vertexShader =
      'varying vec2 waterUv;varying float riverDepth;varying vec4 mirrorUV;uniform mat4 reflectTransform;\n' +
      `const float mirrorLevel=${WATER.toFixed(2)};\n` +
      sh.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n vec4 worldWater=modelMatrix*vec4(transformed,1.);waterUv=worldWater.xz*vec2(.0005,-.0005)+.5;riverDepth=uv.y<0.?uv.x:-1.;mirrorUV=reflectTransform*vec4(worldWater.x,mirrorLevel,worldWater.z,1.);',
      )
    sh.fragmentShader =
      `
      uniform sampler2D landMask;
      uniform float waveTime;
      varying vec4 mirrorUV;
      uniform sampler2D reflectMap;
      uniform float reflectStrength,reflectNight;
      varying vec2 waterUv;
      varying float riverDepth;
      float hash(vec2 p){
        vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);
      }
      float noise(vec2 p){
        vec2 f=fract(p),i=floor(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),
                   mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
      }
    ` +
      sh.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      float depth=riverDepth<0.?texture2D(landMask,waterUv).g:riverDepth;
      vec2 p=waterUv*2000.;
      float n=noise(p*vec2(.57,.18)+vec2(waveTime*.22,waveTime*.55));
      float n2=noise(p*vec2(2.2,.65)-waveTime*.48);
      float detail=clamp(1.-length(fwidth(p))*.38,0.,1.);
      diffuseColor.rgb=mix(vec3(.17,.391,.359),vec3(.024,.145,.18),depth*.92+.075*noise(p*.06));
      diffuseColor.rgb*=.92+.155*n+.05*n2;
      diffuseColor.rgb+=detail*vec3(.62)*pow(n*n2,4.);
    `,
        )
        .replace(
          '#include <normal_fragment_maps>',
          `
      #include <normal_fragment_maps>
      normal=normalize(normal+vec3((n-.5)*.07,(n2-.5)*.08,0.)*(.2+.8*detail));
    `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
          if (reflectStrength>.0&&mirrorUV.w>0.) {
            vec2 sampleAt=mirrorUV.xy*(.5/mirrorUV.w)+.5;
            float edge=max(abs(sampleAt.x-.5),abs(sampleAt.y-.5));
            float grazing=1.-abs(dot(normal,normalize(vViewPosition)));
            float distortion=(.42+.58*grazing)*(.56+.44*detail);
            vec2 wobble=vec2((n-.5)*.022,(n2-.5)*.053+(n-.5)*.02)*distortion;
            vec3 ref=texture2D(reflectMap,sampleAt+wobble).rgb;
            float amount=reflectStrength*(1.-smoothstep(.425,.492,edge))*(.115+.56*pow(grazing,2.)+.146*reflectNight);
            // Light scattered by the water surface has lower contrast
            // than the lamps themselves, especially near the horizon.
            ref /= 1.+ref*reflectNight*1.65;
            outgoingLight=mix(outgoingLight,ref*vec3(.86,.95,.95),amount);
            // Keep streetlamps legible without blowing the ripples out to white
            // when the view grazes the river from the low cycleway.
            vec3 gleam=max(ref-.148,vec3(.0));
            outgoingLight+=gleam/(1.+gleam*.9)*amount*reflectNight*.49;
          }
          #include <opaque_fragment>
       `,
        )
  }
  const plane = new T.Mesh(new T.PlaneGeometry(2000, 2000), water)
  plane.rotation.x = -Math.PI / 2
  plane.position.y = WATER
  plane.receiveShadow = true
  plane.name = 'rivers'
  parent.add(plane)
  // Dabangcheon falls towards the river, so it has a sloping strip of its own.
  const creek = data.city.creek,
    strip = new Batch()
  for (let k = 1; k < creek.length; k++) {
    const [a, b, c, d, y] = creek[k - 1],
      [e, f, g, h, next] = creek[k]
    strip.quad([a, y, b], [c, y, d], [g, next, h], [e, next, f], 0xffffff)
  }
  strip.add(parent, water, 'creek', false, true)
  const [, north, , south, inflow] = creek[creek.length - 1]
  const slice = new Batch()
  for (let i = -1000; i < 1000; i += 2.5)
    for (const side of [-1000, 1000]) {
      for (const axis of [false, true]) {
        const x = axis ? side : i,
          z = axis ? i : side,
          u = x + (axis ? 0 : 2.5),
          v = z + (axis ? 2.5 : 0)
        const level = x === 1000 && z >= north && v <= south ? inflow : WATER
        const low = Math.min(data.height(x, z), data.height(u, v))
        if (low >= level) continue
        const a: Point = [x, low - 0.07, z],
          b: Point = [u, low - 0.07, v]
        slice.quad(a, [x, level, z], [u, level, v], b, 0x388593, 0.38)
      }
    }
  slice.add(base, surface(), 'river-cutaway', false, false)
  return { base, waves, fibres, water, ground, seasonMix, mirror, plane }
}
