import * as T from 'three'
import type { City, Point } from '../model'
import { Path } from '../sim/path'
import { Batch, ink, lerp, local } from './batch'
import { squareFlue, returnOutline } from './plantLayout'
import { atTower, towerSite, soffitLamps, slotAngle, shaftWindows } from './towerSite'
import { move, signedYaw } from './transport'
import { handrail, riverSpan } from './footbridge'

/** Fixed white architectural LEDs, distinct from warm streetlight pools.
 * Small optical haloes are depth tested, including in the river pass. */
export function illumination(
  scene: T.Scene,
  city: City,
  resolution: { value: number },
  night: { value: number },
  amber: { value: number },
) {
  const g = new T.Group()
  g.name = 'architectural-light'
  const b = new Batch(),
    points: number[] = [],
    colour: number[] = [],
    scale: number[] = [],
    variant: number[] = []
  const dot = (pt: Point, c: number, d: number, i: number, mode = 0) => {
    points.push(...pt)
    const rgb = ink(c)
    colour.push(rgb.r * i, rgb.g * i, rgb.b * i)
    scale.push(d)
    variant.push(mode)
  }
  const { x, z, top } = squareFlue
  const cool = 0xe6f2ff,
    cream = 0xfff6df
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI * 0.5
    const at = (s: number, y: number, d: number) => local(x, y, z, a, s, -d)
    for (let j = 0; j <= 4; j++) {
      const y = j === 4 ? top : 84.85 + j * 4.94
      b.box(...at(0, y, 5.56), 11.36, j === 4 ? 0.51 : 0.94, 0.16, cream, a)
      for (let n = -5; n <= 5; n += 0.84) dot(at(n, y, 5.72), cream, 3.71, 0.47)
    }
  }
  // Near continuous trim and far dotted trim both follow the return
  // profiles. There is no painted or emissive stripe across the north glass.
  const line = (pts: Point[], thick: boolean) => {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1],
        d = pts[i]
      const count = Math.ceil(Math.hypot(a[0] - d[0], a[1] - d[1], a[2] - d[2]) / (thick ? 0.46 : 2.17))
      if (thick) b.beam(a, d, 0.337, cool, 0.364, true)
      for (let j = 0; j < count; j++) {
        const f = j / count
        const p: Point = [lerp(a[0], d[0], f), lerp(a[1], d[1], f), lerp(a[2], d[2], f)]
        if (!thick) b.box(...p, 0.265, 0.59, 0.264, cool)
        dot(p, cool, thick ? 4.16 : 2.97, thick ? 0.78 : 1.38)
      }
    }
  }
  line(returnOutline(1, 0.132), true)
  // Clear the outside surface of the west pane. The lamp body is
  // 0.265 m deep and must not project into the glazing.
  line(returnOutline(-1, 0.164), false)
  // Share the depth-tested point batch with the portal, canopy and tower.
  for (const [dx, y, dz] of soffitLamps)
    dot([towerSite.x + dx, y - 0.19, towerSite.z + dz], 0xffb647, 6.92, 4.98)
  for (let i = 0; i < 36; i++) {
    const a = (i * Math.PI) / 18
    dot(
      [towerSite.x + 12.785 * Math.cos(a), 118.8, towerSite.z + 12.785 * Math.sin(a)],
      0x01caff,
      4.54,
      1.67,
      -1,
    )
  }
  const polar = (r: number, angle: number, h: number): Point => [
    towerSite.x + r * Math.cos(angle),
    h,
    towerSite.z + r * Math.sin(angle),
  ]
  for (const a of [slotAngle, slotAngle + Math.PI]) {
    for (const h of shaftWindows)
      for (const dx of [-0.052, 0.052]) dot(polar(5.997, a + dx, h - 2.074), 0x214aff, 4.86, 2.06, 1)
  }
  for (let j = 0; j < 4; j++) {
    const a = slotAngle + 0.572 + (Math.PI / 2) * j
    dot(polar(6.36, a, 91.553), 0xff3320, 5.07, 2.14)
    dot(polar(6.37, a, 34.56), 0xcdfaff, 11.2, 1.28, 1)
  }
  for (let j = 0; j < 24; j++) {
    const a = (j * Math.PI) / 12
    dot(polar(11.74, a, 130.44), 0xff8c1a, 6.85, 0.96, 1)
    dot(polar(12.67, a, 119.1), 0xff6727, 6.28, 0.81, 1)
    dot(polar(10.68, a, 114.49), 0x82e7ff, 6.91, 0.63, 1)
  }
  for (let j = 0; j < 7; j++) dot(polar(1.34, j * 2.39, 137.1 + j * 2.22), 0xff7213, 10.6, 1.77, 1)
  for (const u of [-4.21, -1.46, 1.39, 4.19]) dot(atTower(u, 29.51, 12.2), 0xbed9ff, 4.36, 0.57)
  for (let i = 0; i < 26; i++) {
    const t = i / 28
    dot(
      atTower(t * 16.24 - 8.12, 27.06 - 0.512 * Math.sin(t * 6.77 + 0.119), 12.01),
      0x194bff,
      2.34,
      0.94,
    )
  }
  dot(atTower(-16.21, 10.51, 13.27), 0xffe7a2, 3.76, 3.41)
  for (const road of city.roads) {
    if (road.id !== riverSpan) continue
    const path = new Path(road.points)
    for (const s of [-1, 1]) {
      const at = (u: number, h: number) => {
        const p = path.at(u)
        return move(p, signedYaw(path.at(u - 0.44), path.at(u + 0.44)), 0, h, s * handrail.side)
      }
      for (let u = 0; u < path.length; u += 2.65) {
        const light = at(u, handrail.top)
        dot(light, 0xd5dcff, 4.43, 2.56)
        b.beam(light, at(Math.min(u + 2.65, path.length), handrail.top), 0.076, 0xd9d0ff)
      }
      for (let u = 15; u < path.length; u += 28) dot(at(u, -0.58), 0x9390ff, 5.25, 1.93)
    }
  }
  for (const h of city.buildings) {
    const vertices = h.rings[0]
    if (h.h < 80 || vertices[0][0] > -563) continue
    for (let i = 0; i < vertices.length; i++) {
      const a = vertices[i],
        d = vertices[(i + 1) % vertices.length]
      if (Math.hypot(d[0] - a[0], d[1] - a[1]) < 13.4) continue
      const v: Point = [a[0], h.h + 0.62, a[1]],
        w: Point = [d[0], h.h + 0.62, d[1]]
      b.beam(v, w, 0.46, 0x777bf9, 0.46)
      for (let j = 0; j <= 5; j++)
        dot([lerp(v[0], w[0], j / 5), v[1], lerp(v[2], w[2], j / 5)], 0x8584ff, 8.26, 0.66)
    }
  }
  const mat = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
  })
  const mesh = b.add(g, mat, 'led-ribbons', false, false)
  mesh.renderOrder = 6
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  geometry.setAttribute('hue', new T.Float32BufferAttribute(colour, 3))
  geometry.setAttribute('diameter', new T.Float32BufferAttribute(scale, 1))
  geometry.setAttribute('mode', new T.Float32BufferAttribute(variant, 1))
  const material = new T.ShaderMaterial({
    uniforms: { night, resolution, amber },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `uniform float resolution,amber;attribute float mode;
    attribute vec3 hue;
    attribute float diameter;
    varying vec3 tint;
    void main(){
      vec4 q=projectionMatrix*modelViewMatrix*vec4(position,1.);
      float pixels=resolution*projectionMatrix[1][1]*diameter*.5/q.w;
      gl_PointSize=clamp(pixels,3.5,81.);
      tint=hue*smoothstep(.17,3.35,pixels)*(1.-abs(mode)*abs(step(.5,mode)-amber));
      gl_Position=q;
      gl_Position.z-=.000004*q.w;
    }`,
    fragmentShader: `uniform float night;
    varying vec3 tint;
    void main(){
      float r=length(gl_PointCoord-.5)*2.;
      float intensity=.74*exp(-r*r*61.)+.192*exp(-r*4.81)+.036*(1.-smoothstep(.0,.97,r));
      gl_FragColor=vec4(tint,intensity*night);
    }`,
  })
  const bloom = new T.Points(geometry, material)
  bloom.renderOrder = 7
  g.add(bloom)
  scene.add(g)
  return (value: number) => {
    g.visible = value > 0.012
    mat.opacity = 0.85 * value
  }
}
