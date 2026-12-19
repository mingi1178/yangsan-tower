import * as T from 'three'
import type { Point } from '../model'
import { strip } from './geometry'
import type { RGB } from './style'

/** A polyline with its look. Widths and dashes are CSS pixels. */
export interface Stroke {
  runs: Point[][]
  w: number
  core: RGB
  coreNight: RGB
  alpha?: number
  dash?: [number, number]
}
const VERT = /* glsl */ `
attribute vec3 aA;
attribute vec3 aB;
attribute vec2 aDist;
attribute float aW;
attribute vec2 aDash;
attribute vec4 aCol;
attribute vec3 aColN;
uniform vec2 uRes;
uniform float uDpr;
uniform float uPhone;
uniform float uNight;
uniform float uOpacity;
varying vec2 vSa;
varying vec2 vSb;
varying float vHalf;
varying vec2 vDist;
varying vec2 vDash;
varying vec4 vCol;
varying float vScale;
void main() {
  bool ortho = projectionMatrix[3][3] > 0.5;
  vec4 a = modelViewMatrix * vec4(aA, 1.0);
  vec4 b = modelViewMatrix * vec4(aB, 1.0);
  if (!ortho) {
    float near = projectionMatrix[3][2] / (projectionMatrix[2][2] - 1.0);
    float za = a.z + near;
    float zb = b.z + near;
    if (za > 0.0 && zb > 0.0) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    vec4 a0 = a;
    vec4 b0 = b;
    if (za > 0.0) a = mix(a0, b0, za / (za - zb));
    if (zb > 0.0) b = mix(b0, a0, zb / (zb - za));
    a.xyz *= 0.9988;
    b.xyz *= 0.9988;
  } else {
    a.z += 2.0;
    b.z += 2.0;
  }
  vec4 pa = projectionMatrix * a;
  vec4 pb = projectionMatrix * b;
  vec2 sa = (pa.xy / pa.w * 0.5 + 0.5) * uRes;
  vec2 sb = (pb.xy / pb.w * 0.5 + 0.5) * uRes;
  vec2 d = sb - sa;
  float len = length(d);
  vec2 dir = len > 1e-4 ? d / len : vec2(1.0, 0.0);
  vec2 nrm = vec2(-dir.y, dir.x);
  float depth = ortho ? 1.0 : max(-0.5 * (a.z + b.z), 0.05);
  float scale = projectionMatrix[1][1] * 0.5 * uRes.y / depth;
  float css = scale / uDpr;
  float gain = clamp(1.0 + 0.25 * log2(max(css, 0.35) / 0.35), 1.0, 1.5);
  float w = max(aW * uPhone * gain, 1.0) * uDpr;
  float hw = w * 0.5 + 1.0;
  float ext = aDash.y > 0.0 ? 0.0 : hw;
  float u = position.x;
  vec2 sp = mix(sa, sb, u) + dir * (u * 2.0 - 1.0) * ext + nrm * position.y * hw;
  vec4 pm = mix(pa, pb, u);
  gl_Position = vec4((sp / uRes * 2.0 - 1.0) * pm.w, pm.z, pm.w);
  vSa = sa;
  vSb = sb;
  vHalf = hw;
  vDist = aDist;
  vDash = aDash;
  vScale = scale;
  vCol = vec4(mix(aCol.rgb, aColN, uNight), aCol.a * uOpacity);
}`
const FRAG = /* glsl */ `
uniform float uDpr;
varying vec2 vSa;
varying vec2 vSb;
varying float vHalf;
varying vec2 vDist;
varying vec2 vDash;
varying vec4 vCol;
varying float vScale;
void main() {
  vec2 p = gl_FragCoord.xy;
  vec2 ab = vSb - vSa;
  float len = length(ab);
  vec2 dir = len > 1e-4 ? ab / len : vec2(1.0, 0.0);
  float along = dot(p - vSa, dir);
  float sd = length(p - (vSa + dir * clamp(along, 0.0, len)));
  float cov = clamp(vHalf - 1.0 + 0.5 - sd, 0.0, 1.0);
  if (vDash.y > 0.0) {
    if (along < 0.0 || along > len) discard;
    float tt = len > 1e-4 ? clamp(along / len, 0.0, 1.0) : 0.0;
    float metres = mix(vDist.x, vDist.y, tt);
    float period = (vDash.x + vDash.y) * uDpr;
    float phase = mod(metres * vScale, period);
    cov *= clamp(vDash.x * uDpr - phase + 0.5, 0.0, 1.0);
  }
  if (cov <= 0.002) discard;
  gl_FragColor = vec4(vCol.rgb, vCol.a * cov);
}`
function geometry(strokes: Stroke[]) {
  const strips = strokes.map((s) => strip(s.runs))
  const n = strips.reduce((m, st) => m + st.count, 0)
  const aA = new Float32Array(n * 3),
    aB = new Float32Array(n * 3),
    aDist = new Float32Array(n * 2),
    aW = new Float32Array(n),
    aDash = new Float32Array(n * 2),
    aCol = new Float32Array(n * 4),
    aColN = new Float32Array(n * 3)
  let at = 0
  strokes.forEach((s, k) => {
    const st = strips[k]
    aA.set(st.a, at * 3)
    aB.set(st.b, at * 3)
    aDist.set(st.dist, at * 2)
    for (let i = 0; i < st.count; i++, at++) {
      aW[at] = s.w
      aDash.set(s.dash ?? [0, 0], at * 2)
      aCol.set([...s.core, s.alpha ?? 1], at * 4)
      aColN.set(s.coreNight, at * 3)
    }
  })
  const geo = new T.InstancedBufferGeometry()
  geo.setAttribute(
    'position',
    new T.BufferAttribute(new Float32Array([0, -1, 0, 0, 1, 0, 1, 1, 0, 1, -1, 0]), 3),
  )
  geo.setIndex([0, 1, 2, 0, 2, 3])
  for (const [name, list, size] of [
    ['aA', aA, 3],
    ['aB', aB, 3],
    ['aDist', aDist, 2],
    ['aW', aW, 1],
    ['aDash', aDash, 2],
    ['aCol', aCol, 4],
    ['aColN', aColN, 3],
  ] as const)
    geo.setAttribute(name, new T.InstancedBufferAttribute(list, size))
  geo.instanceCount = n
  return geo
}
export class Ribbon {
  readonly mesh: T.Mesh
  readonly material: T.ShaderMaterial
  constructor(strokes: Stroke[]) {
    const geo = geometry(strokes)
    this.material = new T.ShaderMaterial({
      vertexShader: VERT,
      fragmentShader: FRAG,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: {
        uRes: { value: new T.Vector2(1, 1) },
        uDpr: { value: 1 },
        uPhone: { value: 1 },
        uNight: { value: 0 },
        uOpacity: { value: 0 },
      },
    })
    this.mesh = new T.Mesh(geo, this.material)
    this.mesh.frustumCulled = false
    this.mesh.matrixAutoUpdate = false
    this.mesh.visible = false
  }
  /** Swap the lines for new ones (same look) without touching the material or the fade. */
  replace(strokes: Stroke[]) {
    const old = this.mesh.geometry
    this.mesh.geometry = geometry(strokes)
    old.dispose()
  }
  /** Per frame: screen size, pixel ratio, phone scale, night mix and fade. */
  set(res: T.Vector2, dpr: number, phone: number, night: number, opacity: number) {
    const u = this.material.uniforms
    u.uRes.value.copy(res)
    u.uDpr.value = dpr
    u.uPhone.value = phone
    u.uNight.value = night
    u.uOpacity.value = opacity
    this.mesh.visible = opacity > 0.002
  }
  dispose() {
    this.mesh.geometry.dispose()
    this.material.dispose()
  }
}
