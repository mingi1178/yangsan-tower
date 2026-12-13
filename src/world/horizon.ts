import * as T from 'three'
import { unpack, type Height, type Point } from '../model'
import { Batch, TAU, clamp, lerp, pick, random, surface } from './batch'

function skyDome() {
  const u = {
    skyTop: { value: new T.Color(0x639ece) },
    haze: { value: new T.Color(0xdae7ef) },
    sunColor: { value: new T.Color(0xfff5dc) },
    sunDirection: { value: new T.Vector3(-0.78, 0.62, 0.1) },
    darkness: { value: 0 },
  }
  const material = new T.ShaderMaterial({
    uniforms: u,
    side: T.BackSide,
    depthWrite: false,
    depthTest: false,
    fog: false,
    vertexShader: `varying vec3 direction;
   void main(){direction=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform vec3 skyTop,haze,sunColor,sunDirection;
   uniform float darkness;
   varying vec3 direction;
   float hash(vec2 p){
     vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);
   }
   float noise(vec2 p){
     vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
     return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
   }
   void main(){
      vec3 d=normalize(direction);
      float elev=max(0.,d.y);
      float mu=clamp(dot(d,sunDirection),.0,1.);
      vec3 sky=mix(haze,skyTop,1.-exp(-elev*3.5));
      sky+=sunColor*(pow(mu,12.)*.18+.52*pow(mu,350.)+2.5*smoothstep(.9997,.99993,mu))*(1.-darkness);
      vec2 p=d.xz*2.5/(elev+.04);
      float n=noise(p)*.53+noise(p*2.4)*.254+noise(p*4.95)*.121+noise(p*11.)*.06+noise(p*22.)*.031;
      float cloud=smoothstep(.51,.77,n)*smoothstep(.024,.19,elev);
      sky=mix(sky,sunColor*(.92+.18*mu),cloud*(.58-.54*darkness));
      vec2 stars=d.xz*450./(.7+elev);
      float star=step(.9966,hash(floor(stars)))*(1.-smoothstep(.015,.33,length(fract(stars)-.5)));
      sky+=darkness*smoothstep(.04,.45,elev)*star*.74;
      gl_FragColor=vec4(sky,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
   }`,
  })
  const dome = new T.Mesh(new T.SphereGeometry(9000, 40, 23), material)
  dome.frustumCulled = false
  dome.renderOrder = -999
  return { dome, u }
}
function slopes(data: Int16Array, inner: Height) {
  const sample = (x: number, z: number) => {
    const ix = clamp(200 + x / 60, 0, 400),
      iz = clamp(200 + z / 60, 0, 400)
    const x0 = Math.min(399, Math.floor(ix)),
      z0 = Math.min(399, Math.floor(iz)),
      i = z0 * 401 + x0
    return (
      lerp(lerp(data[i], data[i + 1], ix - x0), lerp(data[i + 401], data[i + 402], ix - x0), iz - z0) *
      0.1
    )
  }
  return (x: number, z: number) => {
    const d = Math.max(Math.abs(x), Math.abs(z))
    const h = sample(x, z),
      f = clamp((d - 1000) / 112, 0, 1)
    const city = lerp(Math.min(4, h), h, clamp((h - 17) / 46, 0, 1))
    return f >= 1 ? city : lerp(inner((x * 1000) / d, (z * 1000) / d), city, f)
  }
}
function backdrop(
  height: Height,
  ctx: T.Texture,
  skyline: Int16Array,
  low: boolean,
  night: { value: number },
  season: { value: number },
) {
  const mesh = new T.Group()
  const rnd = random(901)
  const land = new Batch(),
    buildings = new Batch()
  const n = low ? 98 : 148
  for (let side = 0; side < 4; side++) {
    const pt = (i: number, r: number): Point => {
      const a = side * TAU * 0.25,
        v = ((i * 2) / n - 1) * r
      const x = v * Math.cos(a) + r * Math.sin(a),
        z = v * Math.sin(a) - r * Math.cos(a)
      return [x, height(x, z), z]
    }
    const distances = [1000, 1011, 1032, 1068, 1120]
    for (let d = 1180; d < 11960; d += low ? 155 : 93) distances.push(d)
    let row = Array.from({ length: n + 1 }, (_, i) => pt(i, 1000))
    for (let i = 0; i < n; i++) {
      const a = row[i],
        b = row[i + 1]
      land.quad([a[0], -12, a[2]], a, b, [b[0], -12, b[2]], 0x666b63)
    }
    for (const r of distances.slice(1)) {
      const next = Array.from({ length: n + 1 }, (_, i) => pt(i, r))
      for (let i = 0; i < n; i++) {
        const h = next[i][1]
        const c = r < 6040 ? 0xffffff : h > 32 ? pick([0x557868, 0x597d68, 0x4c7664], rnd()) : 0x8d9b8e
        land.quad(row[i], next[i], next[i + 1], row[i + 1], c)
      }
      row = next
    }
  }
  const geo = land.geometry()
  const pos = geo.getAttribute('position'),
    uv = geo.getAttribute('uv')
  for (let i = 0; i < pos.count; i++) uv.setXY(i, 0.5 + pos.getX(i) / 12000, 0.5 - pos.getZ(i) / 12000)
  ctx.colorSpace = T.SRGBColorSpace
  ctx.anisotropy = 4
  const mat = surface({ map: ctx })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.dry = season
    shader.uniforms.afterDark = night
    shader.fragmentShader =
      'uniform float dry;uniform float afterDark;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      float edge=max(abs(vMapUv.x-.5),abs(vMapUv.y-.5));
      vec4 t=texture2D(map,vMapUv);
      diffuseColor.rgb*=mix(t.rgb,mix(vec3(.14,.27,.19),vec3(1.),smoothstep(.496,.504,edge)),smoothstep(.46,.49,edge));
      float green=smoothstep(.006,.09,diffuseColor.g-diffuseColor.r);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.g*vec3(1.04,.86,.57),green*dry);
      float streets=smoothstep(.22,.42,t.r)*(1.-green);
      totalEmissiveRadiance+=vec3(1.,.65,.32)*afterDark*.057*streets;
    `,
      )
  }
  const floor = new T.Mesh(geo, mat)
  floor.name = 'GLO-30 · outer valley'
  mesh.add(floor)
  for (let i = 0; i < skyline.length; i += 7) {
    const x = skyline[i] * 0.25,
      z = skyline[i + 1] * 0.25,
      w = skyline[i + 2] * 0.1,
      d = skyline[i + 3] * 0.1,
      h = skyline[i + 4] * 0.1,
      a = skyline[i + 5] * 0.001
    if (low && h < 15 && x * x + z * z > 6e6) continue
    const y = height(x, z),
      tall = h > 31
    const color = pick(
      tall
        ? [0xc9cac1, 0xbebeb7, 0xd5d4cb, 0xbcc2bf]
        : [0x87999e, 0xbabdb8, 0xacaeaa, 0x98a4a0, 0xb6babc],
      rnd(),
    )
    buildings.box(x, y + (h - 7) * 0.5, z, w, h + 7, d, color, a, 0.45, false)
    if (tall) buildings.box(x, y + h + 0.82, z, w * 0.72, 2.04, d * 0.46, 0xb4bcbf, a, 0.71, false)
  }
  const mats = surface()
  mats.onBeforeCompile = (s) => {
    s.uniforms.afterDark = night
    s.vertexShader =
      'varying vec3 pDistrict;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n pDistrict=position;')
    s.fragmentShader =
      'uniform float afterDark;varying vec3 pDistrict;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
    #include <color_fragment>
    float windows=smoothstep(.27,.43,fract(pDistrict.y*.323));
    float pattern=step(.25,fract((pDistrict.x+pDistrict.z)*.283));
    diffuseColor.rgb*=.91-.285*windows*pattern;
    vec2 cells=vec2((pDistrict.x+pDistrict.z)*.283,pDistrict.y*.323);
    vec3 h=fract(vec3(floor(cells),floor(pDistrict.y*.323))*.1031);
    h+=dot(h,h.yzx+33.33);
    float n=fract((h.x+h.y)*h.z);
    float resolved=1.-smoothstep(.37,1.6,max(fwidth(cells).x,fwidth(cells).y));
    float light=step(.68,n)*windows*pattern;
    totalEmissiveRadiance+=mix(vec3(.36,.62,.97),vec3(1.,.625,.3),smoothstep(.68,.79,n))*afterDark*mix(.047,light*.34,resolved);
   `,
      )
  }
  buildings.add(mesh, mats, 'regional-silhouettes', false, false)
  return mesh
}

export function horizon(scene: T.Scene, height: Height, low: boolean) {
  const fog = new T.FogExp2(0xc6dadd, 0)
  scene.fog = fog
  const group = new T.Group()
  group.visible = false
  const sky = skyDome()
  const dry = { value: 0 },
    night = { value: 0 }
  group.add(sky.dome)
  scene.add(group)
  let pending: Promise<void> | undefined
  function prepare() {
    if (!pending) {
      pending = Promise.all([
        unpack('ridge.bin.gz'),
        unpack('skyline.bin.gz'),
        new T.TextureLoader().loadAsync(import.meta.env.BASE_URL + 'scene/region.webp'),
      ])
        .then(([raw, blocks, tex]) => {
          if (raw.byteLength !== 401 * 401 * 2 || blocks.byteLength % 14)
            throw new Error('잘못된 원경 자료')
          group.add(
            backdrop(slopes(new Int16Array(raw), height), tex, new Int16Array(blocks), low, night, dry),
          )
        })
        .catch((err) => {
          pending = undefined
          throw err
        })
    }
    return pending
  }
  function toggle(active: boolean) {
    group.visible = active
    fog.density = active ? 0.000212 : 0
  }
  return { prepare, toggle, sky, fog, group, night, dry }
}
