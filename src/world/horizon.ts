import * as T from 'three'
import { unpack, type City, type Height, type Point } from '../model'
import type { makeLand } from './land'
import type { OuterStreets } from './valleyStreets'
import type { riverbeds } from './riverbeds'
import { orient, rings, seam, sealed, slopes } from './valleyGrid'
import { pick, random, type Batch } from './batch'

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
      vec3 cloudLight=mix(sunColor*(.92+.18*mu),vec3(.075,.075,.113),darkness*darkness);
      sky=mix(sky,cloudLight,cloud*(.58-.386*darkness));
      vec2 stars=d.xz*450./(.7+elev);
      float star=step(.9966,hash(floor(stars)))*(1.-smoothstep(.015,.33,length(fract(stars)-.5)));
      sky+=darkness*smoothstep(.04,.45,elev)*star*.32*(1.-cloud);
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
/** The grey wall of a sealed stretch of the edge: from the inner ground `c`, `d` up to the seal `a`, `b`. It faces
 * west, into the trench (the backdrop material is front-sided, so the other winding would cull it from there). */
export function sealWall(land: Batch, a: Point, b: Point, c: Point, d: Point) {
  land.quad(d, b, a, c, 0x666b63)
}
function backdrop(
  height: Height,
  rivers: ReturnType<typeof riverbeds>,
  fibres: { value: T.Texture },
  soil: T.Texture,
  ctx: T.Texture,
  roads: T.DataTexture,
  streets: OuterStreets,
  contact: T.DataTexture,
  excavation: string,
  low: boolean,
  night: { value: number },
  season: { value: number },
  inner: Height,
) {
  const mesh = new T.Group()
  const rnd = random(901)
  const land = rivers.land
  const { count: n, distances } = rings(low)
  const [edge, ring, ...outer] = distances
  const border = seam(height, low)
  const pt = (side: number, r: number, u: number, y?: number): Point => {
    const [x, z] = orient(side, r, u * r)
    return [x, y ?? height(x, z), z]
  }
  // Faces of the cut below the border of the inner ground, seen from outside.
  const cut = land.pos.length / 3
  for (const [side, lines] of border.entries())
    for (let i = 1; i < lines.length; i++) {
      const [a, b] = [lines[i - 1], lines[i]].map(({ u, near }) => pt(side, edge, u, near))
      land.quad([a[0], -12, a[2]], a, b, [b[0], -12, b[2]], 0x666b63)
      // A sealed stretch of the edge (a trench ends there) stands as a grey wall from the real ground up to the seal,
      // seen from the trench side.
      const [c, d] = [a, b].map((p): Point => [p[0], inner(p[0], p[2]), p[2]])
      if (side === 1 && (a[1] - c[1] > 0.01 || b[1] - d[1] > 0.01)) sealWall(land, a, b, c, d)
    }
  const apron = land.pos.length / 3
  for (const [side, lines] of border.entries()) {
    for (let i = 1; i < lines.length; i++) {
      const p = lines[i - 1],
        q = lines[i]
      const a = pt(side, edge, p.u, p.near),
        b = pt(side, edge, q.u, q.near)
      // A narrow hem closes the hair's breadth that the simplified inner
      // ground may lie below its own nodes.
      land.quad([b[0], b[1] - 0.4, b[2]], b, a, [a[0], a[1] - 0.4, a[2]], 0xffffff)
      if (rivers.cut(side, Math.floor((p.u + q.u + 2) * n * 0.25), ring)) continue
      land.quad(a, b, pt(side, ring, q.u, q.far), pt(side, ring, p.u, p.far), 0xffffff)
    }
    let row = Array.from({ length: n + 1 }, (_, i) => pt(side, ring, (i * 2) / n - 1))
    for (const r of outer) {
      const next = Array.from({ length: n + 1 }, (_, i) => pt(side, r, (i * 2) / n - 1))
      for (let i = 0; i < n; i++) {
        if (rivers.cut(side, i, r)) continue
        const h = next[i][1]
        const c = r < 6040 ? 0xffffff : h > 32 ? pick([0x557868, 0x597d68, 0x4c7664], rnd()) : 0x8d9b8e
        land.quad(row[i], row[i + 1], next[i + 1], next[i], c)
      }
      row = next
    }
  }
  const geo = land.geometry()
  const pos = geo.getAttribute('position'),
    normal = geo.getAttribute('normal'),
    uv = geo.getAttribute('uv')
  // Shared finite-difference normals remove the large triangular facets of
  // the outer ridge even though the rings have different sample intervals.
  const nrm = new T.Vector3()
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i)
    uv.setXY(i, 0.5 + x / 12000, 0.5 - z / 12000)
    if (i >= cut && i < apron) continue
    // On the border take the slope between the nodes of the inner ground.
    const h = Math.max(Math.abs(x), Math.abs(z)) < 1001 ? 2.5 : 33
    nrm.set(height(x - h, z) - height(x + h, z), 2 * h, height(x, z - h) - height(x, z + h)).normalize()
    normal.setXYZ(i, nrm.x, nrm.y, nrm.z)
  }
  ctx.colorSpace = T.SRGBColorSpace
  ctx.anisotropy = 4
  const mat = new T.MeshPhongMaterial({
    map: ctx,
    vertexColors: true,
    // The reflection camera sits under the bed. Cull its underside or it
    // hides the actual bridges and illuminated structures in the mirror.
    side: T.FrontSide,
    specular: 0x596767,
    shininess: 60,
  })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.grassFibres = fibres
    shader.uniforms.nearSoil = { value: soil }
    shader.uniforms.valleyLinks = { value: roads }
    shader.uniforms.streetRegions = { value: streets.regions.map((rect) => new T.Vector4(...rect)) }
    shader.uniforms.contactShade = { value: contact }
    shader.uniforms.dry = season
    shader.uniforms.afterDark = night
    shader.fragmentShader =
      `uniform vec4 streetRegions[${streets.regions.length}];` +
      'uniform sampler2D nearSoil, grassFibres,valleyLinks, contactShade;uniform float dry;uniform float afterDark;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
      ${excavation}
      float edge=max(abs(vMapUv.x-.5),abs(vMapUv.y-.5));
      vec4 t=texture2D(map,vMapUv);
      // Preserve the material at the seam while fading to the regional
      // imagery. Increase mip bias away from the edge to avoid streaks.
      float apron=max(0.,edge*12000.-1000.);
      vec2 coreUV=(vMapUv-.5)*6.+.5;
      vec2 overshoot=coreUV-clamp(coreUV,vec2(0.),vec2(1.));
      vec3 continuation=texture2D(nearSoil,coreUV-overshoot*1.76,min(6.,log2(1.+apron*.52))).rgb;
      t.rgb=mix(continuation,t.rgb,smoothstep(0.,48.,apron));
      diffuseColor.rgb*=mix(t.rgb,mix(vec3(.14,.27,.19),vec3(1.),smoothstep(.496,.504,edge)),smoothstep(.46,.49,edge));
      float channel=smoothstep(.08,.39,1.-t.a)*(1.-smoothstep(.46,.49,edge));
      channel*=smoothstep(2780.,3035.,edge*12000.);
      float waterDepth=clamp((.5-t.a)*2.5,.04,.96);
      vec3 waterColor=mix(vec3(.17,.391,.359),vec3(.024,.145,.18),waterDepth);
      diffuseColor.rgb=mix(diffuseColor.rgb,waterColor,channel);
      float green=smoothstep(.006,.09,diffuseColor.g-diffuseColor.r)*(1.-channel);
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.g*vec3(1.04,.86,.57),green*dry);
      float reach=1.-smoothstep(.15,.242,edge);
      vec2 metres=vMapUv*12000.;
      float fibres=texture2D(grassFibres,metres/6.369).r;
      float variation=texture2D(grassFibres,metres/28.74).r;
      float tufts=texture2D(grassFibres,metres/104.61).r;
      float lush=reach*smoothstep(-.023,.043,diffuseColor.g-diffuseColor.r+.083*dry)*(1.-channel);
      float detail=1.-smoothstep(.025,.31,max(fwidth(metres.x),fwidth(metres.y)));
      diffuseColor.rgb*=1.+reach*detail*(fibres-.54)*.39;
      diffuseColor.rgb*=1.+lush*((fibres-.57)*.82+(variation-.57)*.69+(tufts-.57)*.42);
      float streets=smoothstep(.22,.42,t.r)*(1.-green)*(1.-channel);
      vec2 district=(vMapUv-.5)*vec2(1.,-1.)*1.5625+.5;
      float shade=texture2D(contactShade,2.*district-.5).r*(1.-smoothstep(.145,.16,edge));
      diffuseColor.rgb*=1.-.749*shade*(1.-channel);
      float link=texture2D(valleyLinks,district).r;
      float coverage=smoothstep(.04,.385,link)*(1.-smoothstep(.232,.316,edge));
      // Only retain the coarse paving outside the detailed road corridors.
      // Keep its original mask in the tree generator.
      vec2 plan=(district-.5)*7680.;
      float inside=-1.e4;
      for(int i=0;i<${streets.regions.length};++i){
        vec4 rect=streetRegions[i];
        vec2 d=min(plan-rect.xy,rect.zw-plan);
        inside=max(inside,min(d.x,d.y));
      }
      coverage*=1.-smoothstep(-8.,4.,inside);
      float lane=smoothstep(.56,.88,link);
      vec3 paving=mix(vec3(.149,.155,.16),vec3(.423,.409,.36),lane);
      diffuseColor.rgb=mix(diffuseColor.rgb,paving,coverage);
      channel*=1.-coverage;
      float light=mix(.015*streets, .043+.026*lane,coverage);
      totalEmissiveRadiance+=vec3(1.,.68,.36)*afterDark*light;
    `,
        )
        .replace(
          '#include <lights_phong_fragment>',
          `
        #include <lights_phong_fragment>
        material.specularStrength*=channel;
        normal=normalize(mix(normal,viewMatrix[1].xyz,channel));
      `,
        )
  }
  const floor = new T.Mesh(geo, mat)
  floor.name = 'GLO-30 · outer valley'
  mesh.add(floor)
  return { mesh, material: mat }
}

export function horizon(
  scene: T.Scene,
  height: Height,
  terrain: Pick<ReturnType<typeof makeLand>, 'water' | 'waves' | 'fibres' | 'ground'>,
  low: boolean,
  guide: City['yangsanLine'],
  extend: (host: T.Group, points: Int16Array, level: Height) => void,
  outerHomes: (host: T.Group, level: Height) => void,
) {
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
  let show: ((season: number, minute: number) => void) | undefined
  let currentSeason = 1,
    currentMinute = 720
  function setTime(season: number, minute: number) {
    currentSeason = season
    currentMinute = minute
    show?.(season, minute)
  }
  function prepare() {
    if (!pending) {
      pending = Promise.all([
        import('./district'),
        unpack('outlines.json.gz'),
        unpack('ridge.bin.gz'),
        unpack('riverbeds.json.gz'),
        unpack('skyline.bin.gz'),
        unpack('edgeways.json.gz'),
        unpack('regional-rail.json.gz'),
        unpack('outer-streets.json.gz'),
        unpack(low ? 'valley-low.bin.gz' : 'valley.bin.gz'),
        new T.TextureLoader().loadAsync(import.meta.env.BASE_URL + 'scene/region.webp'),
      ])
        .then(
          ([
            { district, edgeways, regionalRail, riverbeds, riverside, municipalApproach, passage },
            footprints,
            raw,
            beds,
            blocks,
            links,
            rail,
            network,
            surrounding,
            tex,
          ]) => {
            const size = low ? 1536 : 3072,
              bytes = size * size,
              offset = bytes + bytes / 4
            if (
              raw.byteLength !== 401 * 401 * 2 ||
              blocks.byteLength % 14 ||
              surrounding.byteLength < offset ||
              (surrounding.byteLength - offset) % 4
            )
              throw new Error('잘못된 원경 자료')
            const roads = new T.DataTexture(
              new Uint8Array(surrounding, 0, bytes),
              size,
              size,
              T.RedFormat,
            )
            roads.magFilter = T.LinearFilter
            roads.minFilter = T.LinearMipmapLinearFilter
            roads.generateMipmaps = true
            roads.anisotropy = 2
            roads.needsUpdate = true
            const contact = new T.DataTexture(
              new Uint8Array(surrounding, bytes, bytes / 4),
              size / 2,
              size / 2,
              T.RedFormat,
            )
            contact.magFilter = T.LinearFilter
            contact.minFilter = T.LinearMipmapLinearFilter
            contact.generateMipmaps = true
            contact.needsUpdate = true
            const level = slopes(new Int16Array(raw), sealed(height))
            const rivers = riverbeds(beds, level, low)
            const streets: OuterStreets = JSON.parse(new TextDecoder().decode(network))
            const { mesh: valley, material } = backdrop(
              level,
              rivers,
              terrain.fibres,
              terrain.ground.map!,
              tex,
              roads,
              streets,
              contact,
              passage,
              low,
              night,
              dry,
              height,
            )
            rivers.add(valley, terrain.water)
            show = riverside(valley, low, terrain.waves, night, dry)
            show(currentSeason, currentMinute)
            const { ground } = rivers
            municipalApproach(valley, ground, guide, night)
            district(valley, ground, new Int16Array(blocks), footprints, low, night)
            edgeways(valley, ground, links, night)
            const shade = regionalRail(valley, ground, rail, low, night, streets, material)
            shade(material)
            extend(valley, new Int16Array(surrounding, offset), ground)
            outerHomes(valley, ground)
            group.add(valley)
          },
        )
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
  return { prepare, setTime, toggle, sky, fog, group, night, dry }
}
