import type * as T from 'three'
import type { Point } from '../model'
import { Batch, local, TAU, surface } from './batch'
import type { Kit } from './buildingKit'
import fields from '../../data/overrides/playfields.json'

const white = 0xf8f5ea
const green = 0x346c62

function sandSurface() {
  const mat = surface()
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'varying vec2 dustPos;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n dustPos=position.xz;',
      )
    shader.fragmentShader =
      `
      varying vec2 dustPos;
      float fieldGrain(vec2 p) {
        vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float fieldNoise(vec2 p) {
        vec2 i=floor(p), u=fract(p);
        u=u*u*(3.-2.*u);
        return mix(mix(fieldGrain(i), fieldGrain(i+vec2(1.,0.)),u.x),
           mix(fieldGrain(i+vec2(0.,1.)),fieldGrain(i+1.),u.x),u.y)-.5;
      }
    ` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      float px=length(fwidth(dustPos));
      diffuseColor.rgb*=1.+.118*fieldNoise(.321*dustPos)+.069*fieldNoise(2.5*dustPos)
        +.38*(fieldGrain(floor(dustPos*58.))-.5)*(1.-smoothstep(.006,.036,px));
    `,
      )
  }
  return mat
}

// Each school has its own levelled surface. The same metres and axes
// also drive grading, tree exclusions and the photo checks in Python.
export function schoolGrounds(parent: T.Group, k: Kit) {
  const sand = new Batch()
  const { solid, detail, net } = k
  for (const field of fields) {
    const { x, z, degrees, width: w, depth: d, id } = field
    const angle = (degrees * Math.PI) / 180
    const level = k.height(x, z) + 0.081
    const at = (u: number, y: number, v: number): Point => local(x, level + y, z, angle, u, v)
    const box = (u: number, y: number, v: number, a: number, b: number, c: number, tone: number) =>
      solid.box(...at(u, y, v), a, b, c, tone, angle)
    const stripe = (u: number, v: number, a: number, b: number, th = 0.117, col = 0xeee6d4) =>
      detail.line(at(u, 0.019, v), at(a, 0.019, b), th, 0, col)
    sand.box(
      ...at(0, -0.206, 0),
      w,
      0.412,
      d,
      id === 'jung' || id === 'seok' ? 0xd5bb93 : 0xccb790,
      angle,
    )
    for (const s of [-1, 1]) {
      box(0, -0.154, (d * s) / 2, w + 0.19, 0.329, 0.224, 0xa69a88)
      box((s * w) / 2, -0.153, 0, 0.203, 0.328, d, 0xb3aa9d)
    }
    // Faint chalk, with room behind the goal frames and their mesh.
    const W = w * 0.5 - 3.64,
      D = d * 0.5 - 2.917
    const small = w < 67
    const circle = (x: number, z: number, r: number, start = 0, end = TAU, n = 40) => {
      for (let i = 0; i < n; i++) {
        const a = start + ((end - start) * i) / n,
          b = start + ((end - start) * (i + 1)) / n
        stripe(x + r * Math.cos(a), z + r * Math.sin(a), x + r * Math.cos(b), z + r * Math.sin(b))
      }
    }
    if (id === 'nambu') {
      for (let j = 0; j < 3; j++) {
        const r = 15.75 + j * 1.059
        for (const s of [-1, 1]) {
          stripe(-14.836, r * s, 14.836, r * s, 0.111, 0xb97455)
          for (let a = 0; a < 32; a++) {
            const p = (q: number) =>
              at(
                s * (14.836 + r * Math.sin((q * Math.PI) / 32)),
                0.019,
                r * Math.cos((q * Math.PI) / 32),
              )
            detail.line(p(a), p(a + 1), 0.111, 0, 0xb97455)
          }
        }
      }
    } else {
      stripe(0, -D, 0, D)
      circle(0, 0, D * 0.266)
    }
    for (const s of [-1, 1]) {
      const t = W * s
      if (id !== 'nambu') {
        stripe(-W, s * D, W, s * D)
        stripe(t, -D, t, D)
        const q = Math.min(10.45, W * 0.274)
        stripe(t - s * q, -D * 0.49, t - s * q, D * 0.49)
        for (const a of [-1, 1]) {
          stripe(t - s * q, D * 0.49 * a, t, D * 0.49 * a)
          stripe(t - s * 3.4, 4.34 * a, t, 4.34 * a)
        }
        stripe(t - s * 3.4, -4.34, t - s * 3.4, 4.34)
      }
      const half = small ? 2.49 : 3.02,
        h = small ? 1.956 : 2.161
      for (const a of [-1, 1]) {
        const foot = at(t, 0, a * half),
          head = at(t, h, a * half)
        const heel = at(t + 1.619 * s, 0, a * half),
          ridge = at(t + 0.66 * s, h, a * half)
        solid.beam(foot, head, 0.109, white)
        detail.beam(heel, ridge, 0.066, white)
        detail.beam(head, ridge, 0.068, white)
        detail.beam(heel, foot, 0.066, white)
        net.quad(foot, head, ridge, heel, white, 1, 1, 2.3, 2.49)
      }
      solid.beam(at(t, h, -half), at(t, h, half), 0.116, white)
      detail.beam(at(t + s * 1.619, 0, -half), at(t + s * 1.619, 0, half), 0.066, white)
      net.quad(
        at(t + 1.619 * s, 0, -half),
        at(t + 0.66 * s, h, -half),
        at(t + 0.66 * s, h, half),
        at(t + 1.619 * s, 0, half),
        white,
        1,
        1,
        6.82,
        2.44,
      )
      // End nets, with braced corners and padded lower posts.
      const span = d * 0.5 - 1.54,
        runs = Math.ceil((span * 2) / 5.1),
        a = (w * 0.5 + 0.067) * s
      const reach = small ? 3.911 : 5.02
      for (let i = 0; i <= runs; i++) {
        const v = -span + (span * 2 * i) / runs
        box(a, reach / 2, v, 0.086, reach, 0.086, green)
        box(a, 0.59, v, 0.163, 1.205, 0.169, i % 2 ? 0x47847a : 0x457e6d)
        if (i === 0 || i === runs)
          detail.beam(at(a, reach - 0.21, v), at(a, 0, v - Math.sign(v) * 2.73), 0.078, green)
      }
      for (const y of [0.225, 1.235, reach]) detail.beam(at(a, y, -span), at(a, y, span), 0.054, green)
      net.quad(
        at(a, 0, -span),
        at(a, reach, -span),
        at(a, reach, span),
        at(a, 0, span),
        0x5c8579,
        0.86,
        1,
        span * 2,
        reach,
      )
    }
    // Three-step concrete terrace and segmented shade along the school side.
    const v = -d / 2 - 0.435
    const runs = id === 'geum' ? 2 : 3
    for (const sign of [-1, 1]) {
      if (id === 'seok' && sign === 1) continue
      if (id === 'mul' && sign === -1) continue
      const u = w * 0.271 * sign
      for (let j = 0; j < 3; j++) {
        box(u, 0.095 + j * 0.111, v - j * 0.493, 15.55, 0.227 + 0.222 * j, 0.525, 0xb2a997)
        box(u, 0.223 + j * 0.222, v + 0.169 - j * 0.493, 15.56, 0.059, 0.219, 0xd1cbc2)
      }
      if (id === 'jung' || id === 'sinj' || id === 'siny') continue
      for (let i = 0; i <= runs; i++) {
        const a = u + (i / runs - 0.5) * 13.89
        solid.beam(at(a, 0.297, v - 0.864), at(a, 3.183, v - 0.864), 0.132, green)
        detail.beam(at(a, 1.92, v - 0.864), at(a, 2.91, v + 0.784), 0.07, green)
        if (i === runs) continue
        for (let j = 0; j < 6; j++) {
          const q = (x: number, m: number) =>
            at(x, 3.017 + 0.283 * Math.sin((m * Math.PI) / 6), v - 1.335 + 0.367 * m)
          const b = a + 13.89 / runs
          solid.quad(q(a, j), q(a, j + 1), q(b, j + 1), q(b, j), i % 2 ? 0x709e98 : 0x548688)
        }
      }
    }
  }
  sand.add(parent, sandSurface(), 'school-playgrounds', false)
}
