import * as T from 'three'
import { Batch, random, surface } from './batch'
import { axis, back, court, lip } from './musicSite'

/** Each nozzle has an outlet and a landing in the curved basin. */
export function nozzles() {
  const targets: number[][] = []
  for (let i = -15; i <= 15; i++) {
    const u = i * 2.061
    targets.push([u, back(u) + 3.37, 0.183, -0.139, i % 5 === 0 ? 11.84 : 8.41, 0])
    targets.push([u, back(u) + 6.13, -0.233, 0.149, 5.478, 1])
    targets.push([u, lip(u) - 2.041, 0, -0.35, 3.25, 2])
    targets.push([u, lip(u) - 3.975, 0, 0.43, 2.489, 3])
  }
  for (let i = -7; i <= 7; i++) {
    const c = i * 3.826
    for (const side of [-1, 1]) {
      const u = c - side * 2.673,
        z = back(u) + 2.39
      const y = lip(c + side * 2.673) - 2.385
      targets.push([u, z, side * 5.346, y - z, 5.696, 4])
    }
  }
  for (let i = 0; i < 12; i++) {
    const a = (Math.PI * i) / 6
    targets.push([
      3.1 * Math.cos(a),
      -21.73 + Math.sin(a) * 2.53,
      -1.47 * Math.cos(a),
      -1.39 * Math.sin(a),
      13.75,
      5,
    ])
  }
  return targets
}

const colorWave = `
vec3 fountainColor(float x,float time,float line){
 float h=3.91+line*.587+sin(x*.187+time*.473)*1.347+1.943*sin(.255*time);
 vec3 hue=.5+.5*cos(h+vec3(.0,4.18879,2.09439));
 return .037+pow(hue,vec3(1.84));
}`

// Phase spans the full flight time at maximum pressure. Evaluate the
// valve at the instant each droplet left its nozzle. Gravity then acts
// only on the time elapsed since launch. Falling spray and the core use
// the same trajectory and neither jumps when the pressure changes.
const ballistic = `
float jetHeight(vec4 aim,float x,float departure){
 float k=aim.w,t=departure*.79;
 float a=.627+.36*sin(t*1.59+.183*x+k*.812);
 if(k>1.5&&k<3.5)a=.596+.373*sin(t*2.269-.226*x);
 if(k>3.5)a=.896+.078*cos(t*2.1+.274*x);
 if(k>4.5)a=.805+.175*cos(t*.896);
 return a*aim.z;
}
vec3 jet(vec3 source,vec4 aim,float phase,float drag){
 float period=sqrt(8.*aim.z/9.80665);
 float age=phase*period;
 float apex=jetHeight(aim,source.x,showTime-age)*drag;
 float landing=sqrt(8.*apex/9.80665);
 float y=4.903325*age*(landing-age);
 vec3 p=source;
 p.y+=y;
 p.xz+=aim.xy*min(1.,age/landing);
 p.x+=max(0.,y)*.013+.018*sin(22.*phase+showTime*4.42);
 return p;
}
`

export function curtains(
  jets: number[][],
  common: { showTime: { value: number }; darkness: { value: number } },
) {
  const g = new T.InstancedBufferGeometry()
  const spine: number[] = [],
    ix: number[] = []
  const size = 34
  for (let i = 0; i <= size; i++) {
    const j = i * 2
    spine.push(i / size, -1, 0, i / size, 1, 0)
    if (i < size) ix.push(j, j + 1, j + 3, j + 3, j + 2, j)
  }
  g.setIndex(ix)
  g.setAttribute('position', new T.Float32BufferAttribute(spine, 3))
  g.setAttribute(
    'outlet',
    new T.InstancedBufferAttribute(new Float32Array(jets.flatMap((j) => [j[0], 0.084, j[1]])), 3),
  )
  g.setAttribute(
    'aim',
    new T.InstancedBufferAttribute(new Float32Array(jets.flatMap((j) => j.slice(2))), 4),
  )
  g.instanceCount = jets.length
  g.boundingSphere = new T.Sphere(new T.Vector3(0, 7, -15), 40)
  const material = new T.ShaderMaterial({
    uniforms: common,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexShader: `
      uniform float showTime, darkness;
      attribute vec3 outlet;
      attribute vec4 aim;
      varying vec4 tint;
      varying vec2 st;
      ${colorWave}
      ${ballistic}
      void main(){
        float t=position.x;
        float edge=position.y;
        vec3 p=jet(outlet,aim,t,1.);
        vec3 tangent=jet(outlet,aim,t+.006,1.)-jet(outlet,aim,max(.0,t-.006),1.);
        vec2 f=(mat3(modelViewMatrix)*tangent).xy;
        vec2 dir=normalize(vec2(-f.y,f.x)+vec2(1.e-6));
        if(aim.w!=4.)dir=vec2(1.,0.);
        vec4 view=modelViewMatrix*vec4(p,1.);
        float r=aim.w>4.5?.142:.074;
        float scale=min(2.7,max(1.,-view.z*.009));
        view.xy+=edge*dir*(r+.163*t)*scale;
        gl_Position=projectionMatrix*view;
        float shimmer=.873+.124*sin(88.*t-13.*showTime+outlet.x);
        vec3 c=fountainColor(outlet.x,showTime,aim.w);
        vec3 day=vec3(.76,.898,.973);
        vec3 night=mix(c*1.54+vec3(.178),c*.621+.157,smoothstep(.0,5.,p.y));
        float density=(.842-.596*t)*smoothstep(-.05,.118,p.y);
        tint=vec4(mix(day,night,darkness)*shimmer,density);
        st=vec2(edge,p.y);
      }`,
    fragmentShader: `
      varying vec4 tint;
      varying vec2 st;
      void main(){
        if(st.y<0.)discard;
        float a=(1.-abs(st.x));
        gl_FragColor=vec4(tint.rgb,tint.a*a*(.416+.718*a));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new T.Mesh(g, material)
  mesh.renderOrder = 1
  mesh.name = 'fountain-streams'
  return mesh
}

export function fountainShow(parent: T.Group, basin: Batch, low: boolean) {
  const t = { value: 0 },
    night = { value: 0 },
    running = { value: 0 }
  const waterMaterial = new T.MeshPhongMaterial({
    side: T.DoubleSide,
    shininess: 72,
    specular: 0xa5bebc,
  })
  const water = basin.add(parent, waterMaterial, 'fountain-water', false)
  const common = { showTime: t, darkness: night }
  waterMaterial.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, common, { running })
    s.vertexShader =
      'varying vec2 pond;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      pond=position.xz-vec2(${court.x},${court.z});
    `,
      )
    s.fragmentShader =
      'varying vec2 pond; uniform float running, showTime, darkness;\n' +
      colorWave +
      '\n' +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      vec2 k=mat2(.99744,-.0715,.0715,.99744)*pond;
      float m=showTime;
      float waves=sin(k.x*3.1+sin(5.*k.y+2.64*m)+m)+.78*cos(k.y*7.21-4.23*m+.14*k.x);
      float chop=sin(k.x*17.5+waves)*cos(k.y*28.6+waves*3.6+m)*.75;
      float aa=1.-smoothstep(.033,.34,length(fwidth(k)));
      float r=(waves+chop*1.88)*aa;
      vec2 tile=abs(fract(k*1.983+.047*r)-.5);
      float grid=smoothstep(.456,.499,max(tile.x,tile.y))*aa;
      float glint=pow(clamp(r*.305+.201,0.,1.),6.);
      vec3 turq=mix(vec3(.107,.249,.228),vec3(.212,.444,.443),running);
      diffuseColor.rgb=(turq*(.88+.092*r-.22*grid)+.283*glint)*mix(1.,.24,darkness);
    `,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `
      #include <emissivemap_fragment>
      float distToBack=abs(k.y-(-26.06+.00873*k.x*k.x)+.13*r);
      float reflectBand=.44/(1.+.326*distToBack*distToBack);
      float needles=pow(max(0.,cos(k.x*3.049+r*.55)),5.)*aa;
      vec3 lamp=fountainColor(k.x+.19*r,m,1.);
      totalEmissiveRadiance+=darkness*running*lamp*(.078+reflectBand+needles*.354)*max(0.,.401+.22*r+glint);
    `,
        )
  }
  const anchor = new T.Group()
  anchor.position.set(court.x, court.ground - 0.298, court.z)
  anchor.rotation.y = -axis
  parent.add(anchor)
  const outlets = new Batch()
  const rand = random(221180)
  const pos: number[] = [],
    aim: number[] = [],
    spawn: number[] = []
  const jets = nozzles()
  for (const [x, z] of jets) {
    outlets.cylinder(x, -0.082, z, 0.166, 0.126, 0x919c96, 8, 0.115)
    outlets.cylinder(x, 0.033, z, 0.072, 0.101, 0x8e8c74, 7, 0.061)
  }
  const fixtures = outlets.add(anchor, surface(), 'music-nozzles', false)
  const n = low ? 87 : 167
  // Interleave the outlets so a distant or mobile view can use fewer
  // samples for every stream without making alternate streams disappear.
  for (let i = 0; i < n; i++) {
    for (const [x, z, dx, dz, h, group] of jets) {
      pos.push(x, 0.084, z)
      aim.push(dx, dz, h, group)
      const angle = rand() * Math.PI * 2
      const variance = rand() ** 2
      spawn.push(
        (i * 0.618033989 + rand() * 0.006) % 1,
        Math.sin(angle) * variance,
        Math.cos(angle) * variance,
        rand(),
      )
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geometry.setAttribute('flight', new T.Float32BufferAttribute(aim, 4))
  geometry.setAttribute('seed', new T.Float32BufferAttribute(spawn, 4))
  geometry.boundingSphere = new T.Sphere(new T.Vector3(0, 7.5, -15), 40)
  const viewHeight = { value: 800 },
    compact = { value: 1 }
  const mat = new T.ShaderMaterial({
    transparent: true,
    depthTest: true,
    depthWrite: false,
    uniforms: { ...common, bufferHeight: viewHeight, sprayGain: compact },
    vertexShader: `
      uniform float showTime, darkness,bufferHeight,sprayGain;
      attribute vec4 flight;
      attribute vec4 seed;
      varying vec4 drop;
      ${colorWave}
      ${ballistic}
      void main(){
        float cycle=showTime*.79;
        float row=flight.w;
        float x=position.x;
        float particle=fract(seed.x+showTime/sqrt(8.*flight.z/9.80665));
        vec3 p=jet(position,flight,particle,.866+.142*seed.w);
        float rise=max(0.,p.y);
        float mist=step(.883,seed.w);
        float drift=particle*(row>4.5?.856:.582)*(1.+.677*mist);
        p.xz+=seed.yz*(drift+.035);
        if (p.y<-.052){
          p.y=.091+seed.w*.211;
          p.xz+=seed.yz*1.184;
          mist=1.;
        }
        vec4 view=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        float metres=bufferHeight*projectionMatrix[1][1]*.5/max(.1,gl_Position.w);
        float foam=.086+.076*seed.w+.105*particle+.662*mist;
        gl_PointSize=clamp(foam*metres*sprayGain,1.,55.);
        float pulse=.83+.168*sin(cycle*5.71+x);
        vec3 c=fountainColor(x,showTime,row);
        vec3 daylight=vec3(.681,.851,1.)*pulse;
        vec3 dusk=mix(1.419*c+vec3(.214),.47*c+.136,smoothstep(.0,7.,rise));
        float visibility=mix(1.,.155,mist)*mix(.54,.745,darkness);
        drop=vec4(mix(daylight,dusk,darkness),visibility*(1.-.35*particle)*(.59+seed.w*.563));
      }`,
    fragmentShader: `
      varying vec4 drop;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        float d=dot(q,q);
        if(d>1.) discard;
        gl_FragColor=vec4(drop.rgb,drop.a*(1.-d)*(1.-d*.394));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const spray = new T.Points(geometry, mat)
  spray.name = 'musical-fountain'
  const viewport = new T.Vector4()
  spray.onBeforeRender = (r) => {
    viewHeight.value = r.getCurrentViewport(viewport).w
  }
  spray.renderOrder = 2
  const cores = curtains(jets, common)
  anchor.add(spray, cores)
  return {
    spray,
    water,
    fixtures,
    clock: t,
    update(distance: number, lite: boolean, time: number, dark: number, active: boolean) {
      t.value = time
      night.value = dark
      running.value = active ? 1 : 0
      fixtures.visible = distance < 251
      cores.visible = active && distance < 1360
      spray.visible = active && distance < (lite ? 765 : 1255)
      const count = distance > 460 ? 24 : distance > 219 ? 47 : lite ? 72 : n
      compact.value = Math.sqrt(n / count)
      geometry.setDrawRange(0, count * jets.length)
    },
  }
}
