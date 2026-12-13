import type { Street } from '../model'
import * as T from 'three'
import { surface } from './batch'

// One stencil per direction. UV.y measures the width of one half of the road,
// so the signs and edges follow every change of bearing, grade and width.
function cycleStamp() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 640
  const c = canvas.getContext('2d')!
  c.fillStyle = c.strokeStyle = 'white'
  c.lineCap = c.lineJoin = 'round'
  c.lineWidth = 11
  function line(...points: number[]) {
    c.beginPath()
    c.moveTo(points[0], points[1])
    for (let j = 2; j < points.length; j += 2) c.lineTo(points[j], points[j + 1])
    c.stroke()
  }
  // Longitudinal stretch compensates for foreshortening at eye level.
  c.beginPath()
  c.moveTo(128, 22)
  c.lineTo(195, 128)
  c.lineTo(141, 101)
  c.lineTo(141, 218)
  c.lineTo(115, 218)
  c.lineTo(115, 101)
  c.lineTo(61, 128)
  c.closePath()
  c.fill()
  c.save()
  c.translate(0, 250)
  c.scale(1, 1.97)
  for (const cx of [60, 196]) {
    c.beginPath()
    c.arc(cx, 126, 43, 0, 2 * Math.PI)
    c.stroke()
  }
  line(60, 126, 99, 69, 169, 69, 122, 126, 60, 126)
  line(122, 126, 92, 50)
  line(76, 50, 105, 50)
  line(196, 126, 158, 40, 183, 40)
  c.beginPath()
  c.arc(122, 126, 8, 0, 2 * Math.PI)
  c.fill()
  c.restore()
  const stamp = new T.CanvasTexture(canvas)
  stamp.anisotropy = 4
  return stamp
}

export function cycleSurface() {
  const mat = surface({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })
  const stamp = cycleStamp()
  const beams = Array.from({ length: 4 }, () => new T.Vector4())
  const count = { value: 0 }
  const power = { value: 0 }
  mat.addEventListener('dispose', () => stamp.dispose())
  mat.onBeforeCompile = (s) => {
    s.uniforms.stamp = { value: stamp }
    s.uniforms.cycleBeams = { value: beams }
    s.uniforms.beamCount = count
    s.uniforms.beamPower = power
    s.vertexShader =
      'varying vec2 lane, bikeXZ;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nlane=uv;bikeXZ=position.xz;',
      )
    s.fragmentShader =
      `
      uniform sampler2D stamp;
      uniform vec4 cycleBeams[4];
      uniform int beamCount;
      uniform float beamPower;
      varying vec2 lane,bikeXZ;
      float gravel(vec2 p) {
        vec3 q=fract(floor(p).xyx*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      ` +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
      #include <color_fragment>
      float depth=length(vViewPosition);
      vec2 p=lane*vec2(1.,1.62);
      vec2 aa=fwidth(p)+0.0001;
      float width=max(aa.x,aa.y);
      float grit=gravel(p*77.);
      float grain=(grit-.5)*(1.-smoothstep(.008,.036,width));
      grain+=(gravel(p*24.)-.5)*.44*(1.-smoothstep(.016,.077,width));
      float worn=sin(.31*p.x+cos(4.7*p.y))*.04+sin(.088*p.x)*.06;
      float fade=pow(abs(lane.y),5.)*.145;
      diffuseColor.rgb*=1.+.48*grain+worn+fade;
      // Seldom repeated paint, with no continuous centre stripe. A pair of
      // advance arrows is read from opposite ends of the same strip.
      float u=mod(lane.x+26.,80.)-40.;
      float dir=sign(lane.y);
      vec2 q=vec2((abs(lane.y)-.5)*dir*1.48,u*dir*.286)+.5;
      float paint=texture2D(stamp,clamp(q,0.,1.)).a*(1.-smoothstep(1.67,1.77,abs(u)));
      float edge=1.-smoothstep(.018,.036+aa.y,1.62-abs(p.y));
      edge*=1.-smoothstep(.02,.115,aa.y);
      float dash=(1.-smoothstep(.018,.031+aa.y,abs(p.y)))*(1.-smoothstep(.76,.8+aa.x,abs(mod(u+2.,4.)-2.)));
      dash*=(1.-smoothstep(7.,9.,abs(u)))*(1.-smoothstep(.03,.16,aa.y));
      float pigment=max(max(paint*.85,edge*.43),dash*.67);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.89,.84,.70),pigment*(.92+.31*grain)*(1.-smoothstep(44.,108.,depth)));
      `,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `
      #include <emissivemap_fragment>
      for(int j=0;j<4;j++) {
        if(j>=beamCount)break;
        vec4 a=cycleBeams[j];
        vec2 v=bikeXZ-a.xy;
        float forward=dot(v,a.zw);
        float lateral=dot(v,vec2(-a.w,a.z));
        float cone=lateral/max(.34,.245*forward+.1);
        float spot=smoothstep(.85,3.75,forward)*(1.-smoothstep(3.9,11.4,forward))/(1.+cone*cone*2.9);
        totalEmissiveRadiance+=spot*beamPower*(diffuseColor.rgb*.485+.026)*vec3(.91,.98,1.);
      }
      `,
        )
  }
  return { mat, beams, count, power }
}

// The two OSM ways along the creek meet at a slight angle. Process all
// contiguous sections together so the mitres, paint and shoulders carry on
// across the source boundary, even if the simulation file is unavailable.
export function cycleRuns(roads: Street[]): Street[] {
  const runs = roads.filter((r) => r.kind === 'cycleway' && !r.raised && !r.tunnel)
  for (const first of runs) {
    const end = first.points.at(-1)!
    const other = runs.findIndex(
      (r) => r !== first && first.width === r.width && r.points[0].every((n, i) => n === end[i]),
    )
    if (other < 0) continue
    const result = { ...first, points: [...first.points, ...runs[other].points.slice(1)] }
    return cycleRuns([...runs.filter((r) => r !== first && r !== runs[other]), result])
  }
  return runs
}
