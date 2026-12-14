import * as T from 'three'
import type { Height } from '../model'
import { Batch, TAU, lerp, local } from './batch'

// Yangsan Stadium. Pitch axis and the cantilever on the southeast stand
// are from the mapped footprints. Seat colours follow the overhead photo.
export function municipalStadium(
  host: T.Group,
  civil: Batch,
  trim: Batch,
  lit: Batch,
  level: Height,
  low: boolean,
) {
  const angle = (-55.43 * Math.PI) / 180,
    y = Math.max(4.145, level(730, -2016) + 0.322)
  const p = (u: number, h: number, v: number) => local(730, y + h, -2016, angle, u, v)
  const glass = 0x384b51,
    zinc = 0xc8cbca,
    white = 0xf3f0df,
    pearl = 0xe5e5da,
    concrete = 0xb7b9ae,
    grey = 0x77888b,
    slate = 0x41575c
  // One circular mesh for the infield and all running lanes. Computing
  // lane and pitch boundaries on this surface preserves subpixel lines
  // without stacking almost coplanar triangles a few centimetres apart.
  const geom = new T.CircleGeometry(1, low ? 64 : 112)
  geom.scale(93.67, 60.3, 1)
  geom.rotateX(-Math.PI / 2)
  geom.rotateY(-angle)
  const surface = new T.MeshLambertMaterial({ color: white })
  surface.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec2 fieldCoord;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nfieldCoord=(uv-.5)*vec2(187.34,120.6);',
      )
    shader.fragmentShader =
      'varying vec2 fieldCoord;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
    #include <color_fragment>
    vec2 q=abs(fieldCoord);
    vec2 antialias=max(fwidth(fieldCoord),vec2(.004));
    float px=length(antialias)*.55;
    float curve=length(vec2(max(q.x-42.195,0.),q.y));
    float track=1.-smoothstep(46.26-px,46.26+px,curve);
    float inside=max(q.x-54.56,q.y-34.81);
    float grass=1.-smoothstep(-px,px,inside);

    float stroke=min(q.x,abs(length(q)-9.15));
    stroke=min(stroke,abs(max(q.x-51.8,q.y-33.68)));
    stroke=min(stroke,abs(max(max(35.3-q.x,q.x-51.8),q.y-20.12)));
    stroke=min(stroke,abs(max(max(46.3-q.x,q.x-51.8),q.y-9.16)));
    stroke=min(stroke,max(0.,length(vec2(q.x-40.8,q.y))-.158));
    stroke=min(stroke,max(q.x-35.3,abs(length(vec2(q.x-40.8,q.y))-9.15)));
    float pitchLine=1.-smoothstep(.078-px,.079+px,stroke);
    float stripes=.861+.139*step(6.02,mod(fieldCoord.x,12.04));
    vec3 pitch=vec3(.071,.254,.102)*stripes;
    pitch=mix(pitch,vec3(.87,.91,.796),pitchLine*min(1.,.15/px));
    float lanes=abs(fract((curve-36.5)/1.22+.5)-.5)*1.22;
    lanes=(1.-smoothstep(.047-px,.048+px,lanes))*min(1.,.112/px)*step(36.27,curve);
    lanes=max(lanes,(1.-smoothstep(.05-px,.056+px,abs(q.x-42.195)))*step(36.5,q.y)*min(.14/px,1.));
    vec3 red=mix(vec3(.537,.132,.102),vec3(.81,.72,.601),lanes);
    vec3 ground=mix(vec3(.095,.32,.282),red,track);
    ground=mix(ground,pitch,grass);
    float fleck=fract(52.982*fract(dot(floor(fieldCoord*22.),vec2(.06711,.00583))));
    diffuseColor.rgb=ground*(.983+.204*(fleck-.5)*(1.-smoothstep(.02,.18,px)));
    `,
      )
  }
  const field = new T.Mesh(geom, surface)
  field.position.set(730, y, -2016)
  field.name = '양산종합운동장 · 경기장과 트랙'
  field.receiveShadow = true
  host.add(field)
  for (const sign of [-1, 1]) {
    const end = 51.8 * sign
    for (const side of [-1, 1]) {
      trim.beam(p(end, 0.032, side * 3.66), p(end, 2.533, side * 3.66), 0.134, white)
      trim.beam(p(end + sign * 2.17, 0.064, side * 3.66), p(end, 2.533, side * 3.66), 0.075, pearl)
    }
    trim.beam(p(end, 2.533, -3.66), p(end, 2.533, 3.66), 0.148, white)
  }
  // A continuous sloping bowl. The concrete stair aisles run radially
  // through the colour blocks. Give each seating row an actual riser.
  const sections = low ? 64 : 112
  const point = (i: number, t: number, h: number) => {
    const r = (TAU * i) / sections
    return p((93.67 + t * 24.265) * Math.cos(r), h, (60.3 + t * 34.47) * Math.sin(r) + t * 1.32)
  }
  for (let i = 0; i < sections; i++) {
    const a = (i * TAU) / sections
    const sector = Math.floor(((i + 0.5) * 32) / sections)
    const step = ((sector + 1) * sections) / 32 - i
    const stand = Math.cos(a),
      under = Math.sin(a) > 0.87
    const tint =
      Math.abs(stand) > 0.792
        ? 0xe5b957
        : Math.abs(stand) < 0.28
          ? under
            ? 0x3f7893
            : 0xcd5652
          : Math.abs(stand) > 0.643
            ? 0xbdbbb0
            : 0x8eb49c
    const ring = (t0: number, h0: number, t1: number, h1: number, col: number) => {
      civil.quad(
        point(i, t0, h0),
        point(i + 1, t0, h0),
        point(i + 1, t1, h1),
        point(i, t1, h1),
        col,
        0.892,
        1,
      )
    }
    // Wide turf surround below the stands.

    ring(0, 0, 0.13, 0.301, 0x77a99b)
    ring(0.13, 0.3, 0.13, 1.651, concrete)
    ring(0.13, 1.652, 0.25, 1.652, 0xa7a79d)
    ring(0.25, 1.651, 0.25, 3.358, grey)
    if (low) {
      ring(0.25, 3.358, 0.85, 12.381, tint)
    } else {
      for (let r = 0; r < 15; r++) {
        const t = 0.25 + r * 0.04
        const h = 3.358 + r * 0.602
        ring(t, h, t + 0.041, h, tint)
        ring(t + 0.04, h, t + 0.04, h + 0.602, Math.abs(stand) < 0.28 && under ? 0x345266 : tint)
      }
    }
    ring(0.85, 12.388, 0.974, 12.463, pearl)
    ring(0.974, 12.463, 0.98, 13.211, white)
    ring(0.98, 13.211, 1, 13.211, pearl)
    ring(0.99, -4.429, 0.99, 12.832, concrete)
    ring(1, 12.541, 1, 13.226, slate)
    if (step <= 1) {
      const j = i + step
      trim.beam(point(j, 0.243, 3.763), point(j, 0.854, 12.78), 1.43, pearl, 0.661)
      trim.beam(point(j, 0.998, -1.161), point(j, 1, 13.168), 1.023, pearl)
      const at = (t: number, h: number) => point(j, t, h)
      trim.beam(at(0.254, 3.768), at(0.248, 4.38), 0.1, grey)
      if (sector % 2 === 0) {
        const gate = (offset: number, h: number) => point(j + (offset * sections) / 700, 0.995, h)
        civil.quad(gate(-2, -3.44), gate(-2, 4.21), gate(2, 4.21), gate(2, -3.44), slate)
        lit.beam(gate(-1.62, 4.177), gate(1.62, 4.177), 0.274, 0xffdda1)
      }
    }
    for (const h of [2.63, 7.209, 10.82])
      trim.beam(point(i, 0.999, h), point(i + 1, 0.999, h), 0.343, slate)
    trim.beam(point(i, 0.124, 1.815), point(i + 1, 0.124, 1.815), 0.224, pearl)
  }
  // A small fan roof is supported at the rear edge. Leave the brick-red
  // running track unobstructed in a view from the home stand.
  const over = (i: number, f: number, h = 0) => {
    const a = (i / 10 - 0.5) * 0.618,
      r = lerp(61.37, 99.265, f)
    return p(r * Math.sin(a) * 1.283, 18.93 + 2.76 * (1 - f) + h, r * Math.cos(a))
  }
  for (let j = 0; j < 10; j++) {
    civil.quad(over(j, 0), over(j + 1, 0), over(j + 1, 1), over(j, 1), 0x637378)
    trim.beam(over(j, 0, 1.73), over(j, 1, 0.372), 0.274, pearl)
    trim.beam(over(j, 0, 0.21), over(j + 1, 0, 1.712), 0.188, white)
    trim.beam(over(j, 0, 1.719), over(j + 1, 0, 0.206), 0.174, white)
    trim.beam(over(j, 0, 1.755), over(j + 1, 0, 1.755), 0.232, pearl)
    trim.beam(over(j, 1, 0.283), over(j + 1, 0, 1.695), 0.164, zinc)
    if (j % 2 === 0) {
      trim.beam(over(j, 0.936, -9.84), over(j, 0.936, 1.192), 0.933, concrete)
      trim.beam(over(j, 0.931, -5.85), over(j, 0.4, 1.232), 0.533, pearl)
    }
  }
  for (const u of [-1, 1])
    for (const v of [-1, 1]) {
      const a = (h: number, t = 0) => p((78.713 - 2.98 * t) * u, h, (71.889 - 2.82 * t) * v)
      civil.cylinder(...a(-3.227), 0.768, 41.372, 0xb6bab3, 10, 0.454)
      const az = angle + Math.atan2(-u, v)
      civil.box(...a(38.7), 9.99, 4.24, 0.717, slate, az)
      for (let k = -1; k <= 1; k++) {
        lit.box(...a(38.777 + k * 1.28, 0.125), 9.46, 0.75, 0.328, 0x879497, az)
      }
      for (const sign of [-1, 1])
        trim.beam(a(34.3), local(...a(37.14), az, 4.051 * sign, 0), 0.31, grey)
    }
  // Yangsan Indoor Gymnasium, a separate low white vault north of the field.
  const g = (a: number, f: number, h: number) =>
    local(786, 4.23 + h, -2188, 0.321, 37.38 * Math.cos(a) * f, 27.82 * Math.sin(a) * f)
  for (let j = 0; j < 38; j++) {
    const a = (TAU * j) / 38,
      b = (TAU * (j + 1)) / 38
    const arc = (w: number, h: number, u: number, l: number, c: number) => {
      civil.quad(g(a, w, h), g(b, w, h), g(b, u, l), g(a, u, l), c, 0.84, 1)
    }
    arc(1, -1.82, 1, 3.077, concrete)
    arc(1, 3.077, 1, 12.872, glass)
    arc(1.04, 12.821, 1.042, 14.272, pearl)
    arc(1.042, 14.272, 0.65, 17.33, white)
    civil.tri(g(a, 0.65, 17.33), g(b, 0.65, 17.33), g(0, 0, 18.136), pearl)
    trim.beam(g(a, 1.014, 2.89), g(a, 1.014, 13.06), 0.598, concrete)
    if (j % 3 === 0) lit.beam(g(a, 0.999, 11.172), g(b, 0.999, 11.172), 0.34, 0xffefd2)
  }
}
