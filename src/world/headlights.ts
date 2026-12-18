import * as T from 'three'
import type { Vehicle } from '../sim/traffic'
import type { Point } from '../model'

const budget = 16
const distance = 125
type Spot = { p: T.Vector4; axis: T.Vector4; near: number }

// A short list of the nearest pairs of lights is evaluated on the actual
// road surface. Grade and vertical position distinguish stacked road decks.
export function headlights(scene: T.Scene, night: { value: number }) {
  const emitters = Array.from({ length: 640 }, (): Spot => ({
    p: new T.Vector4(),
    axis: new T.Vector4(),
    near: 0,
  }))
  const active: Spot[] = []
  const pos = { value: emitters.slice(0, budget).map(() => new T.Vector4()) }
  const axes = { value: emitters.slice(0, budget).map(() => new T.Vector4()) }
  const count = { value: 0 }
  const material = (mat: T.Material) => {
    const before = mat.onBeforeCompile
    const key = mat.customProgramCacheKey() + '-moving-lamps'
    mat.customProgramCacheKey = () => key
    mat.onBeforeCompile = (s, r) => {
      before.call(mat, s, r)
      s.uniforms.lampPositions = pos
      s.uniforms.lampAxes = axes
      s.uniforms.lampCount = count
      s.uniforms.headlightLevel = night
      s.vertexShader =
        'varying vec3 roadPoint;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        roadPoint=(modelMatrix*vec4(transformed,1.)).xyz;
      `,
        )
      s.fragmentShader =
        `
        uniform vec4 lampPositions[${budget}],lampAxes[${budget}];
        uniform int lampCount;
        uniform float headlightLevel;
        varying vec3 roadPoint;
      ` +
        s.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `
        #include <emissivemap_fragment>
        if(lampCount>0){
          vec3 flux=vec3(0.);
          for(int j=0;j<${budget};j++){
            if(j>=lampCount)break;
            vec4 light=lampPositions[j],axis=lampAxes[j];
            vec3 delta=roadPoint-light.xyz;
            if(dot(delta,delta)>840.)continue;
            float along=dot(delta.xz,axis.xy);
            float h=delta.y-axis.z*along;
            float deck=1.-smoothstep(.18,1.32,abs(h));
            float lateral=abs(dot(delta.xz,vec2(-axis.y,axis.x)));
            float f=abs(along)-light.w;
            if(f<-.19||deck<=0.||lateral>6.)continue;
            if(along>0.) {
              float spread=.5+.218*f;
              float t=(lateral-.62-.074*f)/spread;
              float halo=exp(-t*t*1.42);
              float lengthwise=smoothstep(.18,3.71,f)*(1.-smoothstep(4.4,21.,f));
              flux+=vec3(.71,.84,1.)*deck*lengthwise*halo;
            }else{
              float t=(lateral-.59)*1.75;
              float tail=exp(-t*t)*smoothstep(-.16,.48,f)*(1.-smoothstep(.47,3.4,f));
              flux+=vec3(1.,.032,.008)*deck*tail*(.186+.59*axis.w);
            }
          }
          totalEmissiveRadiance+=headlightLevel*flux*(.32*diffuseColor.rgb+.049);
        }
      `,
        )
    }
  }
  for (const name of ['streets', 'trunk-streets', 'paint', 'directions']) {
    const mesh = scene.getObjectByName(name)
    if (mesh instanceof T.Mesh) material(mesh.material)
  }

  const g = new T.BufferGeometry()
  const positions = new T.BufferAttribute(new Float32Array(640 * 4 * 3), 3).setUsage(T.DynamicDrawUsage)
  const colors = new T.BufferAttribute(new Float32Array(640 * 4 * 3), 3).setUsage(T.DynamicDrawUsage)
  g.setAttribute('position', positions)
  g.setAttribute('flare', colors)
  const glow = new T.Points(
    g,
    new T.ShaderMaterial({
      depthWrite: false,
      transparent: true,
      blending: T.AdditiveBlending,
      uniforms: { night },
      vertexShader: `
      attribute vec3 flare;
      varying vec3 power;
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        float size=1120.*projectionMatrix[1][1]/max(gl_Position.w,.05);
        gl_PointSize=clamp(size,2.8,54.);
        power=flare*(.33+.67*smoothstep(.23,6.,size));
      }
    `,
      fragmentShader: `
      varying vec3 power;
      uniform float night;
      void main(){
        float r=length(gl_PointCoord-.5)*2.;
        float f=1.3*exp(-r*r*69.)+.286*exp(-r*r*6.)+.052*(1.-smoothstep(.12,1.,r));
        gl_FragColor=vec4(power,f*night);
      }
    `,
    }),
  )
  glow.frustumCulled = false
  glow.name = 'vehicle-lights'
  glow.renderOrder = 9
  scene.add(glow)
  let n = 0,
    cx = 0,
    cz = 0,
    project = false
  function start(camera: T.Camera, span: number) {
    active.length = 0
    glow.visible = night.value > 0.001
    count.value = n = 0
    cx = camera.position.x
    cz = camera.position.z
    project = camera instanceof T.PerspectiveCamera ? camera.position.y < 130 : span < 580
  }
  function add(v: Vehicle, p: Point, t: Point, d2: number) {
    if (!glow.visible) return
    if (project && d2 < distance * distance && active.length < emitters.length) {
      const spot = emitters[active.length]
      spot.near = d2
      spot.p.set(p[0], p[1], p[2], v.half)
      spot.axis.set(t[0], t[2], t[1], Number(v.brake))
      active.push(spot)
    }
    const facing = ((cx - p[0]) * t[0] + (cz - p[2]) * t[2]) / (Math.hypot(cx - p[0], cz - p[2]) || 1)
    const front = facing > 0
    // Lamp pair seen from the camera: u along the heading from the body centre,
    // side out from the centre line, lift above the road.
    let u: number, side: number, lift: number
    switch (v.kind) {
      case 0:
        u = front ? v.half - 0.1 : -v.half + 0.04
        side = front ? 0.595 : 0.65
        lift = 0.83
        break
      case 1:
        u = front ? v.half - 0.09 : -v.half + 0.06
        side = front ? 0.66 : 0.8
        lift = front ? 0.969 : 1.018
        break
      default:
        u = front ? v.half + 0.084 : -v.half - (v.kind === 3 ? 0.15 : 0.085)
        side = v.model.width * 0.5 - 0.236
        lift = v.kind === 3 ? 0.929 : 0.74
    }
    // Place the points in the body frame (the body tilts with the road slope):
    // up = right x forward, measured from the body origin 0.049 m above the road.
    const ux = -t[0] * t[1],
      uy = t[0] * t[0] + t[2] * t[2],
      uz = -t[2] * t[1]
    const k = (lift - 0.049) / (Math.hypot(ux, uy, uz) || 1)
    const value = 0.24 + 0.68 * Math.abs(facing)
    for (let i = -1; i <= 1; i += 2) {
      positions.setXYZ(
        n,
        p[0] + u * t[0] + k * ux - side * i * t[2],
        p[1] + 0.049 + u * t[1] + k * uy,
        p[2] + u * t[2] + k * uz + side * i * t[0],
      )
      if (front) colors.setXYZ(n, value, 0.93 * value, 0.865 * value)
      else colors.setXYZ(n, value * (v.brake ? 0.92 : 0.5), value * 0.051, value * 0.025)
      n++
    }
  }
  function end() {
    if (!glow.visible) return
    g.setDrawRange(0, n)
    positions.needsUpdate = colors.needsUpdate = true
    active.sort((a, b) => a.near - b.near)
    count.value = Math.min(active.length, budget)
    for (let i = 0; i < count.value; i++) {
      pos.value[i].copy(active[i].p)
      axes.value[i].copy(active[i].axis)
    }
  }
  return { start, add, end, count, glow }
}
