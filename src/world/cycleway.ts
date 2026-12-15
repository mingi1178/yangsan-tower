import type { Street } from '../model'
import * as T from 'three'
import { surface } from './batch'

/** Fine, slightly worn aggregate with the light cones of passing cyclists.
 * The real paths along both rivers carry no bicycle signs or lane lines. */
export function cycleSurface() {
  const mat = surface({ polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 })
  const beams = Array.from({ length: 4 }, () => new T.Vector4())
  const count = { value: 0 }
  const power = { value: 0 }
  mat.onBeforeCompile = (s) => {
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
      vec2 p=lane;
      vec2 aa=fwidth(p)+0.0001;
      float width=max(aa.x,aa.y);
      float grit=gravel(p*77.);
      float grain=(grit-.5)*(1.-smoothstep(.008,.036,width));
      grain+=(gravel(p*24.)-.5)*.44*(1.-smoothstep(.016,.077,width));
      float worn=sin(.31*p.x+cos(4.7*p.y))*.04+sin(.088*p.x)*.06;
      diffuseColor.rgb*=1.+.48*grain+worn;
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

type Paving = NonNullable<Street['surface']>[number]
// The two OSM ways along the creek meet at a slight angle. Process all
// contiguous sections together so the mitres, paving and shoulders carry on
// across the source boundary, even if the simulation file is unavailable.
export function cycleRuns(roads: Street[]): Street[] {
  const runs = roads.filter((r) => r.kind === 'cycleway' && !r.raised && !r.tunnel)
  for (const first of runs) {
    const end = first.points.at(-1)!
    const other = runs.find(
      (r) => r !== first && first.width === r.width && r.points[0].every((n, i) => n === end[i]),
    )
    if (!other) continue
    const start = first.points.length - 1
    const result: Street = {
      ...first,
      points: [...first.points, ...other.points.slice(1)],
      surface: [
        ...(first.surface ?? []),
        ...(other.surface ?? []).map(([i, ...paving]): Paving => [i + start, ...paving]),
      ],
    }
    return cycleRuns([...runs.filter((r) => r !== first && r !== other), result])
  }
  return runs
}
