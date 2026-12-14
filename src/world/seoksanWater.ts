import * as T from 'three'
import parks from '../../data/overrides/public-parks.json'
import type { Height, Point } from '../model'
import { Batch, random } from './batch'
import { parkFrame } from './parkCourt'
import { fogPoles, outlets } from './seoksanStructures'

// The season dial has no weekday or month. Summer previews an August Saturday.
export function splashHours(season: number, minute: number) {
  const hour = Math.floor(minute / 60)
  return {
    jets: season === 1 && ((hour >= 14 && hour <= 18) || hour === 20) && minute % 60 < 30,
    mist: (season === 1 || season === 2) && hour >= 10 && hour < 17,
  }
}

const palette = `
uniform float seconds, dusk;
vec3 bulbs(vec2 q){
  float a=.216*q.x+.391*q.y+seconds*.56+1.24*cos(q.y*.41-seconds*.43);
  vec3 c=.5+.5*cos(vec3(a)+vec3(.0,4.189,2.094));
  return .074+pow(c,vec3(2.4));
}`
const flow = `
float altitude(vec2 p,float age,float pressure){
  // Sample the valve at release. After that neither the height nor the
  // return time of the droplet depends on subsequent pressure changes.
  float t=seconds-age;
  float wave=sin(t*2.28+.289*p.x+.49*p.y);
  float arc=cos(t*.92-.18*p.x)*cos(.63*p.y);
  float h=1.96+1.09*wave+.704*arc;
  return age*(sqrt(19.6133*h)*pressure-4.903325*age);
}`
interface Shared {
  [key: string]: T.IUniform<number>
  seconds: T.IUniform<number>
  dusk: T.IUniform<number>
  running: T.IUniform<number>
}

function tileFloor(parent: T.Scene, p: ReturnType<typeof parkFrame>['p'], shared: Shared) {
  const bed = new Batch()
  bed.grid(34, 20, 0xd0cdc7, (x, z) => [p((x - 0.5) * 22.12, (z - 0.5) * 12.32, 0.086), 1])
  const mat = new T.MeshPhongMaterial({ vertexColors: true, shininess: 49, specular: 0x666361 })
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared)
    s.vertexShader =
      'varying vec2 floorXZ;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      floorXZ=(uv-.5)*vec2(22.12,12.32);
    `,
      )
    s.fragmentShader =
      'varying vec2 floorXZ; uniform float running;\n' +
      palette +
      '\n' +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      vec2 q=floorXZ;
      float pixel=max(.0001,length(fwidth(q)));
      float fine=1.-smoothstep(.04,.29,pixel);
      vec2 stone=abs(fract(q*2.)-.5);
      float gap=smoothstep(.489-min(.125,pixel*.5),.5,max(stone.x,stone.y));
      float pattern=mod(floor(q.x*.5)+floor(q.y*.5+.5),2.);
      bool edge=abs(q.x)>10. || abs(q.y)>5.;
      float dry=edge?.69:mix(.53,1.,pattern);
      vec2 port=q-vec2(.37,2.)*clamp(floor(q/vec2(.37,2.)+.5),vec2(-24.,-2.),vec2(24.,2.));
      float r=length(port);
      float gutter=min(abs(abs(q.x)-10.31),abs(abs(q.y)-5.31));
      float grate=(1.-smoothstep(.041,.06,gutter))*fine;
      float ring=(1.-smoothstep(.072,.09,r))*fine;
      float hole=(1.-smoothstep(.015,.024,r))*fine;
      float plate=dry*(1.-.32*gap*fine);
      plate=mix(plate,.447+.244*cos(198.*(q.x+q.y)),grate);
      plate=mix(plate,.295+smoothstep(.036,.071,r)*.62,ring);
      diffuseColor.rgb*=plate*(1.-.9*hole)*mix(1.,edge?.879:.589,running);
      float fleck=sin(31.4*q.x+cos(q.y*37.)+seconds*7.)*cos(59.2*q.y-19.21*q.x-seconds*3.);
      float ripple=sin(r*34.-seconds*13.+.729*q.x+fleck*2.)*cos(q.y*26.+seconds*5.+fleck*1.45);
      diffuseColor.rgb+=vec3(.118,.143,.15)*running*fine*pow(max(0.,ripple),6.);
    `,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `
      #include <emissivemap_fragment>
      float bounce=.96/(1.+27.*r*r);
      vec2 wet=max(abs(q)-vec2(8.88,4.),0.);
      float shortSide=length(max(abs(q)-vec2(0.,4.),0.)-vec2(8.88,0.));
      float endPort=1.-smoothstep(.056,.086,length(vec2(shortSide,fract(q.y*2.5+.5)*.4-.2)));
      vec3 led=bulbs(q-port)*(3.75*ring+bounce);
      float rim=.53/(1.+19.*shortSide*shortSide);
      float haze=.151/(1.+1.78*dot(wet,wet));
      led+=bulbs(q)*(rim+haze+2.46*endPort);
      totalEmissiveRadiance+=running*dusk*led*(1.+fine*(.603*ripple+.259*fleck));
    `,
        )
        .replace(
          '#include <specularmap_fragment>',
          `
      #include <specularmap_fragment>
      specularStrength*=mix(.18,1.,running);
    `,
        )
  }
  return bed.add(parent, mat, 'splash-floor', false)
}

interface Port {
  at: Point
  key: number[]
}
function streams(ports: Port[], shared: Shared) {
  const g = new T.InstancedBufferGeometry()
  const strip: number[] = [],
    ix: number[] = []
  for (let j = 0; j <= 14; j++) {
    const b = j * 2
    strip.push(-1, j / 14, 0, 1, j / 14, 0)
    if (j < 14) ix.push(b, b + 1, b + 3, b + 3, b + 2, b)
  }
  g.setIndex(ix)
  g.setAttribute('position', new T.Float32BufferAttribute(strip, 3))
  g.setAttribute(
    'outlet',
    new T.InstancedBufferAttribute(new Float32Array(ports.flatMap((o) => o.at)), 3),
  )
  g.setAttribute(
    'site',
    new T.InstancedBufferAttribute(new Float32Array(ports.flatMap((o) => o.key)), 2),
  )
  g.instanceCount = ports.length
  g.boundingSphere = new T.Sphere(new T.Vector3(...ports[(ports.length - 1) / 2].at), 12)
  const core = new T.Mesh(
    g,
    new T.ShaderMaterial({
      uniforms: shared,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      vertexShader: `
      attribute vec3 outlet;
      attribute vec2 site;
      varying vec4 tint;
      varying vec2 amount;
      ${palette}
      ${flow}
      void main(){
        float age=position.y*.683;
        float h=altitude(site,age,1.);
        vec4 p=modelViewMatrix*vec4(outlet+vec3(0.,h,0.),1.);
        float width=.017+.029*position.y;
        p.x+=width*position.x*clamp(-p.z*.018,1.,3.);
        gl_Position=projectionMatrix*p;
        vec3 led=bulbs(site)*mix(3.06,1.14,smoothstep(.0,1.74,h));
        float density=(1.-smoothstep(.17,.68,age))*(.767+.189*sin(89.*age+site.x-18.*seconds));
        tint=vec4(mix(vec3(.718,.875,.995),led+.218,dusk),density);
        amount=vec2(position.x,h);
      }`,
      fragmentShader: `
      varying vec4 tint;
      varying vec2 amount;
      void main(){
        if(amount.y<0.)discard;
        gl_FragColor=vec4(tint.rgb,tint.a*(1.-amount.x*amount.x));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
  )
  core.renderOrder = 1
  core.name = 'splash-streams'
  return core
}

/** Every layer includes all outlets. Lowering drawRange thins the spray
 * uniformly even when the side of a row is close to the camera. */
function droplets(ports: Port[], shared: Shared, n: number, fog: boolean) {
  const g = new T.BufferGeometry(),
    rand = random(54331)
  const xyz: number[] = [],
    site: number[] = [],
    seed: number[] = []
  for (let i = 0; i < n; i++)
    for (const port of ports) {
      xyz.push(...port.at)
      site.push(...port.key)
      seed.push((i * 0.618033989 + rand() * 0.069) % 1, rand(), rand(), rand())
    }
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  g.setAttribute('seed', new T.Float32BufferAttribute(seed, 4))
  g.setAttribute('site', new T.Float32BufferAttribute(site, 2))
  g.computeBoundingSphere()
  g.boundingSphere!.radius += 4
  const viewHeight = { value: 800 }
  const dots = new T.Points(
    g,
    new T.ShaderMaterial({
      uniforms: { ...shared, viewHeight },
      transparent: true,
      depthWrite: false,
      defines: { COOLING: fog ? 1 : 0 },
      vertexShader: `
      attribute vec2 site;
      attribute vec4 seed;
      varying vec4 colorDrop;
      uniform float viewHeight;
      ${palette}
      ${flow}
      void main(){
        vec3 q=position;
        float radius;
        #if COOLING
          float t=fract(seed.x+seconds*.56);
          float gust=.15*sin(seconds*2.+site.x);
          q.y-=t*(1.29+seed.w*.858);
          q.xz+=site*t*(.54+seed.w*1.03)+t*vec2(seed.y-.47+gust,seed.z-.49)*1.34;
          radius=.042+t*.584;
          colorDrop=vec4(.865,.928,1.,(.021+.068*seed.w)*(1.-smoothstep(.17,1.,t)));
        #else
          float t=fract(seed.x+seconds/1.84)*1.84;
          float h=altitude(site,t,mix(.89,1.035,seed.w));
          q.y+=h;
          q.xz+=vec2(seed.y-.435,seed.z-.5)*(.052+t*.614);
          radius=.021+.024*seed.z+.018*t;
          vec3 col=mix(vec3(.873,.941,.995),bulbs(site)*1.46+.173,dusk);
          colorDrop=vec4(col,step(.0,h)*(.37+.396*seed.w));
        #endif
        vec4 p=modelViewMatrix*vec4(q,1.);
        gl_Position=projectionMatrix*p;
        float size=radius*viewHeight*projectionMatrix[1][1]/max(.1,gl_Position.w);
        gl_PointSize=clamp(size,1.19,156.);
        colorDrop.a*=min(1.,size);
      }`,
      fragmentShader: `
      varying vec4 colorDrop;
      void main(){
        vec2 q=2.*gl_PointCoord-1.;
        float rr=dot(q,q);
        if(rr>1.)discard;
        gl_FragColor=vec4(colorDrop.rgb,colorDrop.a*(1.-rr)*(1.-rr));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
  )
  const viewport = new T.Vector4()
  dots.onBeforeRender = (r) => {
    viewHeight.value = r.getCurrentViewport(viewport).w
  }
  dots.name = fog ? 'cooling-fog' : 'splash-droplets'
  dots.renderOrder = 2
  return dots
}

export function seoksanWater(parent: T.Scene, height: Height, low: boolean) {
  const park = parks.find((a) => a.id === '48330-00077')!
  function place(kind: string) {
    const [, x, z, deg] = park.furniture.find((a) => a[0] === kind)! as [string, number, number, number]
    return parkFrame({ height }, x, z, deg)
  }
  const shared: Shared = { seconds: { value: 0 }, dusk: { value: 0 }, running: { value: 0 } }
  const court = place('jet'),
    lane = place('mist')
  const floor = tileFloor(parent, court.p, shared)
  const jets: Port[] = [],
    specks: Port[] = []
  for (let j = -2; j <= 2; j++)
    for (let i = -24; i <= 24; i++) {
      const u = i * 0.37,
        v = j * 2
      jets.push({ at: court.p(u, v, 0.089), key: [u, v] })
    }
  for (const s of [-1, 1])
    for (const i of fogPoles)
      for (const pt of outlets(lane.p, i, s))
        specks.push({ at: pt, key: [Math.sin(lane.a) * s, -Math.cos(lane.a) * s] })
  const layers = low ? 36 : 68
  const core = streams(jets, shared)
  const spray = droplets(jets, shared, layers, false)
  const fog = droplets(specks, shared, low ? 62 : 108, true)
  parent.add(core, spray, fog)
  const fountain = new T.Vector3(...court.p(0, 0, 1))
  const grove = new T.Vector3(...lane.p(0, 0, 2))
  return {
    core,
    spray,
    fog,
    floor,
    clock: shared.seconds,
    update(
      camera: T.Camera,
      center: T.Vector3,
      width: number,
      lite: boolean,
      time: number,
      night: number,
      season: number,
      minute: number,
    ) {
      const ortho = (camera as T.OrthographicCamera).isOrthographicCamera
      const distance = (pt: T.Vector3) =>
        ortho ? Math.max(width, pt.distanceTo(center) * 0.68) : pt.distanceTo(camera.position)
      const span = distance(fountain)
      const active = splashHours(season, minute)
      shared.seconds.value = time
      shared.dusk.value = night
      shared.running.value = Number(active.jets)
      core.visible = active.jets && span < 510
      spray.visible = active.jets && span < (lite ? 183 : 327)
      spray.geometry.setDrawRange(0, jets.length * (span > 115 ? 14 : lite ? 28 : layers))
      fog.visible = active.mist && distance(grove) < (lite ? 86 : 166)
    },
  }
}
