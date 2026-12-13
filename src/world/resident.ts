import * as T from 'three'
import type { Point } from '../model'
import { Batch, local, pick, random, surface } from './batch'
import type { Obstacles } from './collision'
import { label, litSurface } from './signs'
import { solar } from './solarPanel'
import { forecourt } from './residentCourt'

// Metres from the NW vertex of way 471840293. +Z looks towards Gangbyeon-ro.
// The wing heights, return, stair and gallery are photo estimates.
const rotation = -0.30716,
  floor = 1.28
const at = (u: number, y: number, v: number) => local(259.68, floor + y, -154.85, rotation, u, v)
const rim = 0xe7eaeb,
  alloy = 0xb6c4c9,
  seam = 0x708491,
  shadow = 0x233943
const cap = 16.02 - floor,
  lowCap = 11.27 - floor
const terrace = 4.68,
  soffit = 3.86,
  head = 13.45

/** View-dependent sky and tree line on the curtain wall. Solid spandrels take
 * less reflection than the vision panels. Night light is grouped by room. */
function glazing(night: T.IUniform<number>) {
  const mat = new T.MeshPhongMaterial({
    vertexColors: true,
    shininess: 85,
    specular: 0x65767c,
    side: T.DoubleSide,
  })
  mat.onBeforeCompile = (s) => {
    s.uniforms.facilityNight = night
    s.vertexShader =
      'varying vec3 localPane;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n localPane=position;')
    s.fragmentShader =
      'uniform float facilityNight; varying vec3 localPane;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
      vec3 viewRay=normalize(vViewPosition);
      vec3 env=inverseTransformDirection(reflect(-viewRay,normal),viewMatrix);
      float grazing=pow(max(0.,1.-dot(normal,viewRay)),3.);
      float a=env.x+env.z*.28;
      float ridge=.11+.053*sin(11.*a)+.033*cos(23.*a)+.025*sin(51.*a)+.019*cos(218.*a);
      float horizon=smoothstep(ridge-.016,ridge+.016,env.y);
      vec3 tint=mix(vec3(.036,.095,.077),mix(vec3(.59,.86,.94),vec3(.13,.42,.71),max(0.,env.y)),horizon);
      float reflected=.044+grazing*.35+vColor.g*.29;
      float skyGap=.5+.5*sin(a*16.7+env.y*7.6);
      float openSky=smoothstep(.2,.68,env.y);
      tint+=openSky*(.152*skyGap);
      outgoingLight+=vColor.rgb*vec3(.07,.233,.253)*(1.-facilityNight);
      outgoingLight=mix(outgoingLight,tint*(1.-.95*facilityNight),reflected);
      vec3 cell=floor((localPane+vec3(.3,-.38,.1))/vec3(4.7,4.45,5.3));
      float bright=fract(sin(dot(cell,vec3(17.13,4.61,8.77)))*383.372);
      float light=localPane.y<3.83?.7:mix(.027,.86,smoothstep(.42,.78,bright));
      outgoingLight+=mix(vec3(.54,.85,1.),vec3(1.,.78,.46),bright)*light*facilityNight*(.04+vColor.g*1.63);
      #include <opaque_fragment>`,
      )
  }
  return mat
}
export function residentFacility(parent: T.Group, obstacles: Obstacles) {
  const group = new T.Group()
  group.position.fromArray(at(0, 0, 0))
  group.rotation.y = -rotation
  group.name = '양산주민편익시설'
  parent.add(group)
  const solid = new Batch(),
    pane = new Batch(),
    detail = new Batch(),
    lamps = new Batch()
  const night = { value: 0 },
    rand = random(471840293)
  const wall = (x: number, z: number, w: number, d: number, h: number, base: number, color: number) =>
    solid.box(x + w * 0.5, (h + base) * 0.5, z + d * 0.5, w, h - base, d, color)
  const obstacle = (x: number, z: number, w: number, d: number, lo: number, hi: number) => {
    obstacles.add('resident', at(x, 0, z + d / 2), at(x + w, 0, z + d / 2), d, lo, hi)
  }
  const grid = (
    x: number,
    z: number,
    bays: number,
    width: number,
    ang = 0,
    base = terrace,
    top = head,
    type: 'glass' | 'door' | 'tile' | 'pool' | 'dark' = 'glass',
  ) => {
    const origin = (s: number, y: number, k = 0): Point => local(x, y, z, ang, s, k)
    const step = width / bays
    const levels =
      type === 'tile'
        ? [0, 0.257, 0.514, 0.771, 1]
        : type === 'door'
          ? [0, 0.189, 0.593, 0.754, 1]
          : type === 'pool'
            ? [0, 0.218, 0.422, 0.685, 0.89, 1]
            : [0, 0.212, 0.397, 0.535, 0.632, 0.795, 1]
    const tile = type === 'tile'
    const shades =
      type === 'glass'
        ? [0x8ad5db, 0xa1d9e0, 0x277a96, 0x164461, 0x4198b0, 0xa4e5f2]
        : type === 'dark'
          ? [0x173b45, 0x24515e, 0x173746, 0x102e3e, 0x154054, 0x18303d]
          : type === 'pool'
            ? [0x102731, 0x153d4d, 0x226076, 0x5aabb7, 0xbee4dd]
            : [0x276670, 0x1e4a51, 0x173946, 0x42848a]
    const h = (i: number) => base + (top - base) * levels[i]
    for (let i = 0; i < bays; i++) {
      const s = i * step,
        t = (i + 1) * step
      const gain = 0.85 + rand() * 0.2
      for (let j = 0; j < levels.length - 1; j++) {
        const y = h(j),
          yt = h(j + 1)
        const shade = tile
          ? pick([0xae643c, 0xb16a40, 0xba6f42, 0xb86535, 0xac5e32], rand())
          : shades[j]
        const batch = tile ? solid : pane
        batch.quad(origin(t, y), origin(t, yt), origin(s, yt), origin(s, y), shade, gain * 0.79, gain)
        // Partly open awning windows set into the third-storey glazing.
        if (type === 'glass' && j === 3 && rand() < 0.149) {
          pane.quad(
            origin(t - 0.04, y, 0.32),
            origin(t - 0.04, yt, 0.04),
            origin(s + 0.04, yt, 0.04),
            origin(s + 0.04, y, 0.32),
            0x376279,
          )
          detail.beam(origin(s, y, 0.32), origin(t, y, 0.32), 0.064, alloy)
          for (const u of [s + 0.04, t - 0.04])
            detail.beam(origin(u, y, 0.32), origin(u, yt, 0.05), 0.042, alloy)
        }
      }
    }
    for (let i = 0; i < levels.length; i++) {
      const wide = type === 'glass' && i === 2
      solid.box(
        ...origin(width / 2, h(i), 0.016),
        width,
        tile ? 0.019 : wide ? 0.182 : 0.069,
        tile ? 0.018 : 0.102,
        tile ? 0xc09f85 : alloy,
        ang,
      )
    }
    for (let j = 0; j <= bays; j++) {
      const u = j * step,
        fin = type === 'glass'
      solid.box(
        ...origin(u, (base + top) / 2, fin ? 0.115 : 0.022),
        tile ? 0.018 : fin ? 0.114 : 0.084,
        top - base,
        tile ? 0.032 : fin ? 0.337 : 0.113,
        tile ? 0xc2aa92 : rim,
        ang,
        0.82,
      )
      if (fin)
        detail.box(...origin(u, (base + top) / 2, 0.289), 0.061, top - base, 0.036, 0xc5d1d2, ang)
    }
  }
  // Recessed central bay between the two upper volumes. A thin metal rim
  // continues across the slot, leaving the light well open to the sky.
  wall(0.18, 0.18, 57.91, 18.1, cap - 0.67, -2, 0xd4dfe2)
  wall(0.24, 18.26, 57.78, 6.19, terrace, -2, shadow)
  wall(0.21, 18.26, 21.95, 6.43, cap - 0.76, terrace - 0.3, shadow)
  wall(30.27, 18.26, 27.61, 6.43, cap - 0.76, terrace - 0.3, shadow)
  wall(22.16, 18.26, 8.11, 2.84, cap - 0.86, terrace, 0x3e5260)
  grid(0.12, 24.93, 15, 22.25)
  grid(30.1, 24.93, 19, 27.9)
  grid(22.37, 24.93, 3, 3.71, -Math.PI / 2, terrace, head, 'dark')
  grid(30.1, 21.22, 3, 3.71, Math.PI / 2)
  grid(22.36, 21.22, 6, 7.74, 0, terrace, head, 'dark')
  grid(0.12, 6.02, 13, 18.91, Math.PI / 2)
  grid(57.99, 24.93, 10, 14.89, -Math.PI / 2, lowCap, head)
  grid(53.5, 0.1, 33, 49.5, Math.PI, terrace, head, 'dark')
  grid(0.28, 24.87, 14, 17.65, 0, 0.044, terrace, 'tile')
  grid(0.21, 7.2, 14, 17.67, Math.PI / 2, 0.044, terrace, 'tile')
  grid(17.97, 24.85, 6, 8.42, 0, 0.051, soffit, 'door')
  grid(26.39, 24.85, 5, 7.26, 0, 0.051, soffit, 'door')
  grid(33.65, 24.85, 5, 7.25, 0, 0.051, soffit, 'dark')
  for (const x of [26.39, 33.65]) solid.box(x, 1.89, 25, 0.18, 3.78, 0.39, rim)
  for (const y of [0.17, 1.01, 2.31, 2.74]) detail.box(30, y, 24.99, 7.46, 0.094, 0.082, rim)
  for (const x of [29.72, 30.32]) detail.box(x, 1.25, 25.092, 0.036, 0.68, 0.088, rim)
  solid.box(30, 2.61, 25.04, 7.41, 0.46, 0.22, 0x293d47)
  label(group, [30, 2.6, 25.175], 3.71, 0.342, 0, '양산주민편익시설', '', '', '#eaecea', 0.61)
  for (const x of [9.21, 12.2, 15.18]) {
    solid.box(0.12, 2.55, x, 0.12, 1.2, 2.94, alloy)
    pane.box(0.038, 2.55, x, 0.07, 1.06, 2.81, 0x143540)
  }
  // The west-wall base has narrow vents beside the service door.
  for (let j = 0; j <= 28; j++) {
    const x = 0.41 + j * 2.047
    detail.box(x, 1.77, 0.134, 0.027, 5.21, 0.076, 0xa5b0b3)
  }
  for (const x of [4.4, 22.2, 29.32, 47.35]) {
    solid.box(x, 1.36, 0.067, 2.68, 3.34, 0.137, seam)
    for (let i = 0; i < 7; i++) detail.box(x, 0.64 + i * 0.191, -0.033, 2.21, 0.135, 0.07, 0x41545a)
  }
  for (const x of [29.72, 32.45]) {
    solid.box(x, 2.35, 25.08, 0.14, 0.124, 0.187, shadow)
  }
  // Orange panelled return below the east end of the gallery.
  wall(40.85, 24.29, 15.53, 11.2, soffit, -0.58, shadow)
  grid(40.8, 35.64, 12, 15.75, 0, 0.04, soffit, 'tile')
  grid(40.8, 24.85, 8, 10.79, Math.PI / 2, 0.04, soffit, 'tile')
  obstacle(40.8, 24.8, 15.75, 10.84, -1, soffit)
  for (const x of [43.72, 47.94, 51.42]) {
    solid.box(x, 2.65, 35.66, 3.12, 0.58, 0.13, alloy)
    pane.box(x, 2.65, 35.74, 2.94, 0.43, 0.06, 0x26434a)
    detail.box(x + 0.47, 2.65, 35.79, 0.044, 0.5, 0.04, rim)
  }
  for (const z of [27.59, 30.13, 32.67]) {
    solid.box(40.76, 1.83, z, 0.24, 1.71, 2.01, alloy)
    detail.box(40.61, 1.83, z, 0.074, 1.66, 1.97, 0x18699a)
    for (let i = 0; i < 5; i++)
      detail.box(
        40.56,
        2.28 - i * 0.21,
        z + 0.13 * (i % 2),
        0.03,
        i > 0 ? 0.038 : 0.107,
        1.42 - 0.25 * (i % 2),
        i === 0 ? 0xe6d684 : rim,
      )
  }
  // Roof parapet, white panel joints, mint waterproofing and PV arrays.
  wall(-0.22, -0.26, 58.52, 19.12, cap - 0.53, head - 0.18, alloy)
  wall(-0.22, 18.84, 22.85, 6.72, cap - 0.52, head - 0.18, alloy)
  wall(29.93, 18.84, 28.37, 6.72, cap - 0.52, head - 0.18, alloy)
  wall(0.14, 0.1, 57.8, 18.38, cap - 0.41, cap - 0.55, 0x78a98c)
  for (const [x, w] of [
    [0.14, 22.13],
    [30.29, 27.65],
  ])
    wall(x, 18.48, w, 6.89, cap - 0.41, cap - 0.55, 0x749a83)
  const rimBar = (x: number, z: number, w: number, d: number) => {
    solid.box(x, cap - 0.62, z, w, 1.23, d, alloy)
    solid.box(x, cap - 0.042, z, w + 0.11, 0.084, d + 0.12, rim)
    solid.box(x, cap - 1.22, z, w + 0.055, 0.076, d + 0.046, seam)
  }
  for (const z of [25.48, -0.18]) rimBar(29, z, 58.53, 0.42)
  for (const x of [-0.09, 58.09]) rimBar(x, 12.65, 0.4, 25.91)
  for (const x of [22.46, 30.06]) rimBar(x, 21.69, 0.3, 7.59)
  rimBar(26.25, 18.35, 7.5, 0.3)
  for (let i = 0; i < 38; i++) detail.box(i * 1.55, cap - 0.66, 25.706, 0.015, 1.11, 0.018, seam)
  for (const [x, z, color] of [
    [47.58, 25.737, 0x365260],
    [47.52, 25.85, 0xf7fbff],
  ]) {
    label(
      group,
      [x, cap - (z > 25.8 ? 0.645 : 0.692), z],
      10.12,
      1.13,
      0,
      group.name,
      '',
      '',
      `#${color.toString(16)}`,
      z > 25.8 ? 0.43 : 0,
    )
  }
  wall(29.4, 0.39, 14.11, 8.63, cap + 3.28, cap - 0.48, 0xc5ccd0)
  wall(29.97, 0.98, 12.94, 7.42, cap + 3.34, cap + 3.26, 0x619c83)
  for (const x of [33.05, 34.68, 39.65]) {
    solid.cylinder(x, cap + 3.33, 3.86, 0.368, 0.96, rim, 10)
    solid.cylinder(x, cap + 4.22, 3.86, 0.53, 0.197, alloy, 10)
  }
  obstacle(29.25, 0.39, 14.56, 8.8, cap - 0.91, cap + 4.49)
  for (const [x, z, w, d] of [
    [9.95, 3.1, 17.46, 4],
    [15.8, 10.79, 28.9, 7.9],
    [10.64, 20.28, 18.72, 7.99],
    [24.8, 17.2, 8.2, 4.1],
  ]) {
    solar(solid, (s, y, t) => [x + s, y, z + t], 0, w, d, cap - 0.14)
  }
  // Taller tilted array visible above the street elevation in the winter view.
  const pv = (u: number, v: number): Point => [31.6 + u, cap + 0.13 + v * 0.312, 24.4 - v]
  solid.quad(pv(0, 0), pv(25.63, 0), pv(25.63, 10.71), pv(0, 10.71), 0x223451)
  for (let i = 0; i <= 16; i++) {
    const u = (i * 25.63) / 16
    solid.beam(pv(u, 0), pv(u, 10.71), 0.042, 0x8d9ba7)
    if (i % 2 === 0) {
      solid.beam(pv(u, 10), [31.6 + u, cap - 0.42, 14.4], 0.113, alloy)
      solid.beam(pv(u, 0), [31.6 + u, cap - 0.42, 24.4], 0.113, alloy)
      solid.beam(pv(u, 10.55), pv(u, 0.37), 0.12, seam)
    }
  }
  for (let i = 0; i < 7; i++) solid.beam(pv(0, i * 1.785), pv(25.63, i * 1.785), 0.049, 0x8391a4)
  obstacle(31.45, 13.7, 25.84, 10.8, cap - 0.4, cap + 3.59)

  // Long, lower wing at right. Side glazing and raking portal frame.
  wall(58.63, 0.24, 23.89, 43.72, lowCap - 0.74, -2, alloy)
  grid(58.46, 25.12, 13, 20.64, Math.PI / 2, 0.06, lowCap - 0.89, 'pool')
  wall(58.84, 43.41, 23.47, 1.84, lowCap - 0.6, -1.2, shadow)
  for (const x of [58.25, 82.67]) {
    solid.beam([x, 0, 45.25], [x, lowCap - 0.08, 47.21], 0.73, rim, 1.12, true)
    solid.beam([x, lowCap - 0.51, 0.05], [x, lowCap - 0.51, 47.53], 0.79, rim, 0.99, true)
    for (let j = 0; j < 25; j++) detail.box(x, lowCap - 0.51, j * 1.92, 0.802, 0.92, 0.021, alloy)
  }
  const face = (x: number, t: number, s = 0): Point => [x, lowCap * t, 45.22 + t * 1.968 + s]
  solid.quad(face(82.71, 0), face(82.71, 1), face(58.3, 1), face(58.3, 0), 0xe1e5e4)
  // Abstract colour fields take the place of transient event graphics.
  const tones = [0x676595, 0x6c77ac, 0x7c89c0, 0x7f8cc9, 0x75b0c8, 0xb9d8d0, 0x8bc5c5, 0x55769c]
  for (let i = 0; i < 24; i++) {
    const x = 58.82 + i * 0.975
    const cut = 0.62 + 0.239 * Math.sin(i * 0.23)
    for (const [a, b, k] of [
      [0.071, cut, Math.floor(i / 3)],
      [cut, 0.925, 7 - Math.floor(i / 3)],
    ]) {
      const v = a === cut ? 0.62 + 0.239 * Math.sin((i + 1) * 0.23) : a
      const w = b === cut ? 0.62 + 0.239 * Math.sin((i + 1) * 0.23) : b
      detail.quad(
        face(x + 0.976, v, 0.093),
        face(x + 0.976, w, 0.093),
        face(x, b, 0.093),
        face(x, a, 0.093),
        tones[k],
      )
    }
    detail.box(82.527, 4.67, i * 1.81 + 0.87, 0.059, 9, 0.043, seam)
  }
  wall(58.16, 0.04, 24.77, 46.66, lowCap - 0.35, lowCap - 0.86, 0x89948d)
  for (const z of [0.18, 46.86]) solid.box(70.52, lowCap - 0.39, z, 24.83, 0.81, 0.68, rim)
  for (let x = 59.42; x < 82.38; x += 0.84)
    detail.box(x, lowCap - 0.328, 23.2, 0.057, 0.055, 45.35, 0xa6aca6)
  grid(82.41, 0.08, 17, 24.18, Math.PI, 0.36, lowCap - 0.91, 'dark')
  for (let i = 0; i < 17; i++) {
    const z = i * 2.32 + 2.79
    detail.box(82.61, 3.45, z, 0.166, 0.83, 1.98, seam)
  }
  // The open gallery bends in front of the lobby, then squares off
  // over the orange service block. The soffit follows the same edge.
  // Join the edge to the actual two ends of the last tread, with no
  // co-planar landing under the steps or unsupported triangular gap.
  const edge = (x: number) =>
    x < 14.32
      ? 28.2
      : x <= 21.26
        ? 28.2 + ((x - 14.32) * 5.58) / 6.94
        : x < 45
          ? 30.156 + (x < 31 ? 0.038196 : 0.044704) * (x - 31) ** 2
          : 38.918
  const points = [0, 2.05, 4.11, 6.15, 8.26, 10.16, 12.2, 14.32, 21.26]
  for (let i = 1; i <= 20; i++) points.push(21.26 + (i * 23.74) / 20)
  points.push(46.87, 48.74, 50.61, 52.48, 52.49, 54.37, 56.25, 58.17)
  const gallery = (x: number) => (x > 52.48 ? 36.45 : edge(x))
  const rails = (a: Point, b: Point) => {
    for (const j of [0.16, 0.37, 0.59, 0.78, 1.05]) {
      detail.beam([a[0], a[1] + j, a[2]], [b[0], b[1] + j, b[2]], j > 1 ? 0.078 : 0.035, alloy)
    }
    detail.cylinder(a[0], a[1], a[2], 0.044, 1.09, seam, 7)
  }
  for (let i = 0; i < points.length - 1; i++) {
    const x = points[i],
      u = points[i + 1],
      z = gallery(x),
      v = gallery(u)
    const deck = (h: number, down: boolean, color: number) => {
      const p: Point[] = [
        [x, h, 24.44],
        [x, h, z],
        [u, h, v],
        [u, h, 24.44],
      ]
      if (down) p.reverse()
      solid.quad(p[0], p[1], p[2], p[3], color)
    }
    deck(terrace, false, 0x918080)
    deck(soffit, true, 0x95a2aa)
    solid.quad([u, soffit, v], [u, terrace, v], [x, terrace, z], [x, soffit, z], rim, 0.76)
    solid.beam([x, terrace + 0.019, z], [u, terrace + 0.019, v], 0.093, seam, 0.07)
    detail.beam([x, soffit, z], [x, terrace, z], 0.022, alloy)
    if (x !== 14.32) rails([x, terrace, z - 0.16], [u, terrace, v - 0.16])
    if (i % 2 === 0) {
      const u = (x + points[i + 1]) / 2,
        v = (z + gallery(points[i + 1])) / 2
      detail.cylinder(u, soffit - 0.046, v - 1.04, 0.148, 0.05, shadow, 10)
      lamps.cylinder(u, soffit - 0.052, v - 1.04, 0.105, 0.038, 0xfff4d5, 10)
      if (v > 31) lamps.cylinder(u, soffit - 0.059, v - 3.67, 0.11, 0.068, 0xffedcc, 10)
    }
    obstacle(x, 24.94, u - x, Math.min(z, v) - 24.94, soffit - 0.12, terrace + 1.11)
  }
  for (const x of [0, 58.17]) {
    const v = gallery(x)
    solid.box(x, (soffit + terrace) / 2, (24.5 + v) / 2, 0.13, terrace - soffit, v - 24.5, rim)
    rails([x, terrace, 24.8], [x, terrace, v])
  }
  for (const [x, z] of [
    [1, 26.3],
    [9.46, 26.55],
    [17.8, 27.69],
    [23.25, 29.6],
    [34.62, 29.69],
    [44.87, 36.58],
    [52.26, 36.28],
  ]) {
    solid.cylinder(x, -0.29, z, 0.37, soffit + 0.29, 0xf0e8e9, 18)
    solid.cylinder(x, 0.028, z, 0.41, 0.15, alloy, 18)
    obstacle(x - 0.21, z - 0.41, 0.42, 0.82, -0.16, soffit)
  }
  for (const x of [2.67, 20.65, 30.94, 55.98]) solid.cylinder(x, terrace, 24.99, 0.22, 1.53, rim, 16)
  // Diagonal flight, fanning from street level into the second floor.
  const step = (i: number, f: number, h: number): Point => {
    const t = i / 28
    return [3.25 + 11.07 * t + 6.94 * f, h, 37.48 - 9.28 * t + f * 5.58]
  }
  for (let i = 0; i < 28; i++) {
    const y = ((i + 1) * terrace) / 28
    solid.quad(step(i, 0, y), step(i, 1, y), step(i + 1, 1, y), step(i + 1, 0, y), 0xb1a69f)
    solid.quad(
      step(i, 0, y),
      step(i, 0, y - terrace / 28),
      step(i, 1, y - terrace / 28),
      step(i, 1, y),
      0x8f8885,
    )
    detail.beam(step(i, 0, y), step(i, 1, y), 0.053, 0xd8cdc1, 0.034)
    for (const f of [0, 1])
      solid.quad(step(i, f, y), step(i + 1, f, y), step(i + 1, f, -0.26), step(i, f, -0.26), alloy)
  }
  for (const f of [0, 0.5, 1]) {
    for (let i = 0; i < 28; i += 4)
      rails(step(i, f, ((i + 1) * terrace) / 28), step(i + 4, f, ((i + 5) * terrace) / 28))
  }
  obstacles.add('exterior-stairs', at(6.72, 0, 40.27), at(17.79, terrace, 30.99), 8.9, -terrace, 1.3)
  solid.box(29.05, -0.195, 26.45, 58.14, 0.34, 4.02, alloy)
  // Thin warm soffit seams and a shadow line across the drop-off.
  for (let z = 25.73; z < 38; z += 1.19) {
    for (let i = 0; i < points.length - 1; i++) {
      const x = points[i],
        u = points[i + 1]
      if (Math.min(gallery(x), gallery(u)) > z)
        detail.box((x + u) / 2, soffit - 0.011, z, u - x, 0.018, 0.022, seam)
    }
  }
  solid.box(26.34, 9.91, 21.56, 7.98, 0.38, 0.84, alloy)
  for (let i = 0; i < 6; i++)
    rails([22.36 + i * 1.31, 10.1, 21.92], [22.36 + (i + 1) * 1.31, 10.1, 21.92])
  const court = forecourt(group, solid, detail, lamps, obstacle)
  const light = litSurface()
  // Approximate bounced light under the canopy without adding a
  // scene-wide point light for each fixture.
  const envelope = surface()
  envelope.onBeforeCompile = (s) => {
    s.uniforms.night = night
    s.vertexShader =
      'varying vec3 panel;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n panel=position;')
    s.fragmentShader =
      'varying vec3 panel; uniform float night;\n' +
      s.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `
      float depth=1.-smoothstep(3.6,5.3,panel.y);
      float welcome=exp(-.022*pow(abs(panel.z-29.),2.));
      float side=exp(-.034*pow(abs(panel.x-41.),2.));
      vec2 islet=(panel.xz-vec2(29.,29.))*vec2(.086,.224);
      float glow=exp(-dot(islet,islet))+.36*welcome*side;
      float joints=.973+.027*smoothstep(.035,.052,min(fract(panel.y/.86+.23),fract(panel.x/1.15)));
      diffuseColor.rgb*=mix(1.,joints,depth);
      totalEmissiveRadiance+=diffuseColor.rgb*(vec3(.96,.811,.651)*glow*depth*(.13+night*.7));
    `,
      )
  }
  solid.add(group, envelope, 'resident-envelope')
  pane.add(group, glazing(night), 'resident-glazing')
  detail.add(group, surface(), 'resident-metal')
  lamps.add(group, light, 'resident-downlights', false, false)
  return (factor: number) => {
    night.value = factor
    light.emissiveIntensity = 0.18 + 3.1 * factor
    court(factor)
  }
}
