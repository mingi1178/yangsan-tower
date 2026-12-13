import { towerSite } from './towerSite'
import * as T from 'three'
import { Batch, TAU, local, surface } from './batch'
import { label, litSurface, polar } from './signs'
import type { Building, Point, XZ } from '../model'
import { plantUtilities } from './utilities'
import { curvedScreen, plantRoof, verge, riverMural } from './cladding'
import type { Obstacles } from './collision'

/** The stack occupies the recessed corner of the recovery centre.
 * Local +X runs south-west, parallel to the long surveyed wall of OSM 471335245. */
export function recoveryCentre(
  scene: T.Scene,
  buildings: Building[],
  low: boolean,
  obstacles: Obstacles,
) {
  const group = new T.Group()
  group.position.set(towerSite.x, 0, towerSite.z)
  group.rotation.y = -towerSite.angle
  group.name = 'recovery-centre-471335245'
  const walls = new Batch(),
    metal = new Batch(),
    glazing = new Batch()
  const ivory = 0xe0e4e5,
    silver = 0xc2cacd,
    rib = 0x8695a1,
    steel = 0x516171
  const sign = litSurface(0.08)
  const wash = { value: 0 }
  const roof: XZ[] = plantRoof()
  const top = roof.map(([x, z]) => new T.Vector2(x, z))
  for (const [i, j, k] of T.ShapeUtils.triangulateShape(top, [])) {
    const point = (index: number, h: number): Point => [top[index].x, h, top[index].y]
    walls.tri(point(i, 33), point(k, 33), point(j, 33), 0xdfe1dd)
    walls.tri(point(i, 32.31), point(j, 32.31), point(k, 32.31), 0x454b52)
  }
  for (const [i, [x, z]] of roof.entries()) {
    const [u, v] = roof[(i + 1) % roof.length]
    const a = Math.atan2(v - z, u - x),
      len = Math.hypot(v - z, u - x)
    const pt = (dx: number, y: number, off = 0) => local(x, y, z, a, dx, off)
    const bar = (
      b: Batch,
      dx: number,
      y: number,
      w: number,
      h: number,
      d: number,
      c: number,
      off = 0.02,
    ) => b.box(...pt(dx, y, off), w, h, d, c, a)
    bar(metal, len / 2, 32.74, len + 0.22, 1.07, 0.57, ivory)
    bar(metal, len / 2, 32.17, len, 0.17, 0.49, steel)
    bar(metal, len / 2, 33.31, len + 0.23, 0.13, 0.72, silver)
    for (let j = 0; j < len; j += 2.41) bar(metal, j, 32.77, 0.029, 0.94, 0.04, rib, 0.321)
  }
  // The process hall starts behind the shaft, leaving a full-height
  // opening under the overhanging roof on the southeast side.
  walls.box(10.86, 15.61, -3.23, 0.59, 33.38, 33.7, 0x7c8992)
  for (let i = 0; i < 24; i++) metal.box(10.528, 1.34 * i, -3.23, 0.046, 0.034, 33.7, 0x5d6971)
  walls.box(80.3, 15.4, -25.98, 28.6, 33.81, 12.62, ivory)
  walls.box(80.48, 23.73, -32.43, 20.69, 15.81, 0.36, steel)
  walls.box(80.48, 23.72, -32.69, 19.16, 15.26, 0.18, 0x769aaa)
  walls.box(80.48, 18.38, -32.84, 19.1, 4.45, 0.21, 0xc5d5d2)
  for (let k = 0; k < 3; k++) {
    const x = 74.9 + 5.57 * k
    metal.box(x, 12.01, -32.43, 5.14, 4.56, 0.21, 0x385565)
    for (let j = -1; j <= 1; j++) metal.box(x + j * 1.71, 12.03, -32.58, 0.069, 4.61, 0.097, 0xd0dddf)
    metal.box(x, 8.09 - k * 1.53, -32.44, 5.42, 1.44, 0.21, 0x6082ab)
  }
  label(group, [80.48, 18.13, -33.06], 15.8, 2.26, Math.PI, '양산시 자원회수시설', '', '', '#254159')
  for (const [x, y, z] of [
    [9.15, 15.77, -8.53],
    [8.96, 15.77, 0.36],
    [-10.85, 15.77, -9.81],
  ]) {
    walls.box(x, y, z, 0.87, 33.08, 0.87, 0xadb7bd)
    metal.box(x, y, z - 0.45, 0.091, 32.92, 0.04, steel)
  }
  // The long high wall holds its place on the river side. The corrected
  // shaft stands closer to the curved screen than to this elevation.
  walls.box(55.64, 15.55, 15.45, 77.54, 34, 9.08, 0xc6d1d7)
  walls.box(52.62, 15.4, -3.46, 83.66, 33.8, 33.57, ivory)
  for (let x = 12; x < 67; x += 2) {
    const z = verge(x) + 2.83
    walls.box(x, 15.43, (z - 19.8) / 2, 2.07, 33.68, -19.8 - z, 0x435460)
  }
  for (let j = 0; j < 25; j++) {
    const y = 1.29 * j + 0.42
    metal.box(55.64, y, 20.03, 77.54, 0.042, 0.12, rib)
    if (j % 3 === 1)
      for (let k = 0; k < 5; k++)
        metal.box(23 + ((k * 17 + j * 7) % 68), y + 0.63, 20.09, 3.05, 0.68, 0.11, 0xa3b6ca)
  }
  for (let i = 0; i < 33; i++) {
    const x = 30.3 + i * 1.5
    glazing.box(x, 16.1, 20.28, 1.48, 22, 0.3, 0x516371)
    metal.box(x - 0.74, 16.27, 20.54, 0.065, 22.4, 0.26, rib)
  }
  for (let j = 0; j < 14; j++)
    metal.box(54.5, 5.3 + j * 1.62, 20.53, 49.5, 0.11, 0.16, 0x768a8e, 0, 0.7)
  for (let i = 0; i < 6; i++) {
    const x = 31.6 + i * 9.16
    walls.box(x, 4.35, 20.87, 6.35, 8.6, 2.3, 0xe0e2e2)
    metal.box(x, 7.93, 21.92, 6.77, 0.43, 0.76, rib)
    metal.box(x, 2.68, 22.13, 5.3, 5.36, 0.27, 0x536568)
    for (let j = 0; j < 10; j++) metal.box(x, 0.65 + 0.44 * j, 22.3, 5.18, 0.13, 0.16, 0x79878e)
  }
  // Seen through the high opening there is sky on either side of the
  // cylinder. Only a narrow, panelled projection runs toward the gate.
  walls.box(10.03, 15.41, 9.64, 5.09, 33.64, 6.86, 0xcaced0)
  walls.box(13.85, 15.54, 15.71, 6.35, 33.58, 7.15, 0xb8c2c8)
  walls.box(10.56, 16.96, 10.87, 11.1, 5.71, 7.19, 0xb5bbc2)
  walls.box(9.74, 13.9, 11.2, 9.41, 0.39, 6.34, 0x505c66)
  for (let i = 0; i < 22; i++) {
    const y = i * 1.44 + 0.45
    metal.box(9.02, y, 13.1, 3.12, 0.031, 0.058, 0x90979b)
    metal.box(7.45, y, 9.64, 0.072, 0.039, 6.86, 0x8b9094)
    metal.box(10.64, y, 16.08, 0.092, 0.039, 6.76, 0x7c878f)
  }
  for (let j = 0; j < 8; j++) {
    const y = 14.13 + 0.803 * j
    metal.box(10.56, y, 14.49, 11.1, 0.039, 0.059, 0x80858b)
    metal.box(4.97, y, 10.87, 0.077, 0.039, 7.21, 0x777f87)
  }
  for (let j = 0; j < 5; j++) metal.box(5.04 + j * 2.72, 16.96, 14.5, 0.039, 5.71, 0.067, 0x848b91)
  walls.box(0, 1.22, 5.66, 17.6, 2.54, 1.05, 0xb7b9bc)
  const entry = new T.Group()
  entry.name = 'tower-entry-ne'
  entry.rotation.y = -Math.PI / 2
  group.add(entry)
  const lobby = entrance(entry, sign)
  // An amber wash ends at the edge of the plant's overhang, leaving
  // the silver cladding and the long process hall in shadow.
  const soffit = surface()
  soffit.onBeforeCompile = (shader) => {
    shader.uniforms.wash = wash
    shader.vertexShader =
      'varying vec3 site;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nsite=position;')
    shader.fragmentShader =
      'varying vec3 site;uniform float wash;\n' +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
    float attenuation=1.-smoothstep(6.,27.,length(site.xz*vec2(1.,.8)+vec2(6.,0.)));
    float strips=smoothstep(0.,.032,abs(fract(site.z*1.1)-.5)+fwidth(site.z)*.08);
    float ceiling=1.-step(.006,abs(site.y-32.31));
    float spill=(1.-smoothstep(10.,19.,length(site.xz)))*(1.-smoothstep(31.91,32.82,site.y))*(.45+.25*cos(.21*site.y));
    totalEmissiveRadiance+=vec3(.96,.265,.013)*wash*mix(spill,attenuation*(.67+.33*strips),ceiling);`,
      )
  }
  curvedScreen(group, metal, obstacles)
  // Sheet seams and roof monitors.
  for (let i = -6; i < 94; i += 1.53) {
    const z = verge(i) + 0.34
    const high =
      Math.abs(i) > 6.1 ? (i > 17 ? 19.85 : 13.16) : -Math.sqrt(Math.max(0, 6.47 ** 2 - i * i))
    metal.box(i, 33.024, (z + high) / 2, 0.033, 0.047, high - z, 0xbec5c9)
  }
  for (let j = 0; j < 8; j++) {
    const x = 23.68 + j * 5.61
    walls.box(x, 33.61, -0.74, 2.91, 1.17, 18.63, 0x939e9f)
    metal.box(x, 34.22, -0.74, 3.3, 0.18, 18.93, 0xe7e9e5)
    for (let i = 0; i < 6; i++)
      metal.box(x - 1.49, 33.15 + i * 0.14, -0.74, 0.18, 0.071, 18.38, 0x49545b)
  }
  for (let j = 0; j < 36; j++) {
    const a = (j * TAU) / 36
    metal.box(...polar(6.49, a, 33.4), 0.13, 0.81, 0.13, 0x8d9ca1, a)
    metal.beam(polar(6.49, a, 33.82), polar(6.49, a + TAU / 36, 33.82), 0.063, steel)
  }
  // South-west white gable and lower service annex.
  const angle = -1.585
  const p = (u: number, y: number, v: number) => local(94.65, y, -8.51, angle, u, v)
  walls.box(...p(-2.27, 16, 0), 52.84, 33.24, 0.64, ivory, angle)
  for (let i = 0; i < 23; i++) {
    const y = 0.69 + 1.4 * i
    metal.box(...p(-2.27, y, 0.34), 52.5, 0.043, 0.05, 0xa8bac4, angle)
    if (i % 3 === 0)
      for (let j = 0; j < 4; j++)
        metal.box(...p(((i * 7 + j * 11) % 44) - 21, y + 0.68, 0.35), 4.3, 1.29, 0.084, 0xb0c2d2, angle)
  }
  riverMural(group, p(-11.64, 26.14, 0.52), angle)
  walls.box(102.99, 7.47, -5.34, 17.98, 16.12, 40, ivory)
  walls.box(113.77, 7.47, -16.43, 4.5, 16.12, 17.69, ivory)
  for (let i = 0; i < 14; i++) metal.box(111.98, 1 + i, -5.34, 0.21, 0.111, 40, rib)
  for (let i = 0; i < 6; i++) {
    walls.box(102.9, 16, 10.39 - i * 5.99, 12, 0.96, 1.74, 0x8e9aa1)
    metal.box(102.9, 16.5, 10.39 - i * 5.99, 12.3, 0.14, 1.9, ivory)
  }
  // Framed loading doors, pipes and the sheet-metal returns of the annex.
  for (let i = 0; i < 6; i++) {
    const z = 10.68 - i * 6.3
    const x = i > 2 ? 116.06 : 112.04
    metal.box(x, 12, z, 0.19, 1.17, 4.59, 0x425961)
    for (let j = -1; j <= 1; j++) metal.box(x + 0.12, 12, z + 1.17 * j, 0.08, 1.26, 0.071, 0xb5c1c9)
    if (i % 2) metal.box(x + 0.03, 2.83, z, 0.19, 5.66, 4.17, 0x8b999d)
  }
  for (let j = 0; j < 4; j++) {
    const x = 32.13 + j * 13.7
    metal.box(x, 13.39, 20.77, 13.68, 1.38, 0.48, 0x6a777e)
    metal.box(x, 12.55, 20.99, 13.68, 0.22, 0.79, 0xb6bfc0)
    metal.box(x, 22.16, 20.71, 0.15, 17.33, 0.34, 0x9fadb2)
  }
  walls.add(group, soffit, 'recovery-shell')
  metal.add(group, surface(), 'roof-and-screens')
  glazing.add(
    group,
    new T.MeshPhongMaterial({ vertexColors: true, shininess: 45, specular: 0x9ba9b6 }),
    'plant-glass',
  )
  scene.add(group)
  const utilities = plantUtilities(scene, buildings, low, obstacles)
  return { group, entry, sign, wash, lobby, utilities }
}

/** u is visitor's right as seen from the forecourt, v points toward parking. */
function entrance(entry: T.Group, sign: T.Material) {
  const tile = new Batch(),
    trim = new Batch(),
    glass = new Batch(),
    crest = new Batch(),
    jamb = new Batch()
  const pale = 0xe3e1dd,
    edge = 0xb9bec3,
    bronze = 0x9d6e4b
  const casing = 9.86,
    reveal = 4.065,
    lintel = 26.43
  for (const s of [-1, 1]) {
    const pier = (casing + reveal) / 2
    tile.box(s * pier, 16.17, 11.14, casing - reveal, 33.23, 0.84, 0xd8dfe3)
    for (let j = 0; j < 48; j++) {
      const y = 0.68 * j + 0.31
      trim.box(s * pier, y, 11.575, casing - reveal - 0.02, 0.014, 0.018, 0x919999)
      for (const x of [pier - 1.28, pier + 1.18])
        trim.box(s * x, y + 0.34, 11.569, 0.012, 0.669, 0.019, 0xb0b7bb)
    }
    jamb.box(s * (reveal + 0.03), 16.44, 11.135, 0.104, 20.27, 0.84, 0xb4b8b5)
    trim.box(s * reveal, 16.44, 11.566, 0.071, 20.27, 0.11, 0xe9eceb)
    trim.box(s * (casing - 0.08), 16.47, 11.63, 0.152, 32.8, 0.15, edge)
  }
  tile.box(0, (32.42 + lintel) / 2, 11.14, 2 * reveal, 32.42 - lintel, 0.84, pale)
  jamb.box(0, lintel, 11.135, 2 * reveal, 0.092, 0.84, 0xc6c9ca)
  const revealLight = surface({ emissive: 0xff960d, emissiveIntensity: 0 })
  jamb.add(entry, revealLight, 'portal-reveals')
  tile.box(0, 32.63, 11.26, 2 * casing + 0.33, 1.61, 1.49, 0xc0cad3)
  trim.box(0, 31.81, 11.966, 2 * casing + 0.35, 0.097, 0.184, 0x434f59)
  trim.box(0, lintel + 0.097, 11.62, 2 * reveal, 0.19, 0.14, 0x595f67)
  for (let k = 0; k < 13; k++) trim.box((k - 6) * 1.53, 32.56, 12.028, 0.034, 1.44, 0.063, 0x8b969b)
  for (let k = 0; k < 8; k++) trim.box(0, 26.83 + k * 0.68, 11.587, 2 * reveal, 0.018, 0.038, 0xa9afb1)
  // Reuse the raised letters over the stair. A separate metal backing
  // sets them in relief on the high portal, even under diffuse daylight.
  const lower = raisedTitle(entry, sign)
  const upper = lower.clone()
  entry.add(upper)
  upper.name = 'upper-portal-letters'
  upper.scale.set(2.91, 2.29, 1.4)
  upper.position.set(-5.08, 29.49 - 5.746 * upper.scale.y, 11.878 - 15.382 * upper.scale.z)
  const returns = new T.Mesh(upper.geometry, new T.MeshLambertMaterial({ color: 0x343538 }))
  returns.scale.set(3.002, 2.41, 1.51)
  returns.position.set(-5.194, 29.39 - 5.746 * returns.scale.y, 11.738 - 15.382 * returns.scale.z)
  returns.name = 'portal-letter-returns'
  returns.castShadow = true
  entry.add(returns)
  // Two independently swept ribbons cross above the recessed central bay.
  for (const orange of [false, true]) {
    const point = (i: number, s: number): Point => {
      const u = i / 56
      const t = orange ? 0.101 + 0.899 * u : 0.922 * u
      const centre = 27.2 - 0.512 * Math.sin(t * 6.77 + 0.119) + (orange ? 0.118 : -0.144)
      const thickness =
        (0.34 + 0.144 * Math.cos(t * TAU)) * (orange ? 0.38 + 0.62 * u : 0.92 - 0.22 * u)
      return [t * 16.24 - 8.12 - 0.1 * s, centre + thickness * s, orange ? 11.964 : 11.785]
    }
    for (let i = 0; i < 56; i++) {
      crest.quad(
        point(i, -1),
        point(i, 1),
        point(i + 1, 1),
        point(i + 1, -1),
        orange ? 0xf2851d : 0x1a34a5,
        0.67,
        1,
      )
      const a = point(i, -1),
        b = point(i + 1, -1)
      trim.quad(a, b, [b[0], b[1], 11.56], [a[0], a[1], 11.56], 0x424550)
    }
  }
  const brand = label(entry, [0.24, 32.67, 12.209], 5.37, 1.25, 0, 'Yangsan', '', '', '#244780', 0.31)
  brand.rotation.z = 0.065
  label(entry, [0.92, 33.32, 12.211], 2.63, 0.64, 0, 'Active', '', '', '#886c3e', 0.26)
  crest.beam([-2.87, 31.82, 12.206], [-2.37, 33.11, 12.206], 0.13, 0x38558c, 0.265, true)
  crest.beam([-2.36, 32.67, 12.227], [-3.04, 33.37, 12.227], 0.15, 0xb7504c, 0.431, true)
  // Recessed doors and a tapered bronze canopy, measured in perspective
  // against the stair width. Front edge and lower fascia are separate.
  const soffit = new Batch(),
    strips = new Batch()
  trim.box(0, 3.04, 9.58, 10.08, 5.68, 2.56, 0x293d47)
  glass.box(0, 3.32, 10.937, 8.58, 2.95, 0.12, 0x456566)
  for (let i = -4; i < 4; i++) {
    const x = 1.05 * i + 0.525
    const side = i < -2 || i > 1
    glass.box(x, 3.01, 11.018, 0.99, 2.09, 0.026, side ? 0x687873 : 0x4e6565)
    glass.box(x, 3.83, 11.038, 0.978, 0.158, 0.028, 0x86a293)
    glass.box(x, 3.25, 11.037, 0.17, 1.13, 0.03, 0x89a59a)
    glass.box(x + 0.272, 2.118, 11.041, 0.286, 0.514, 0.02, side ? 0x334c52 : 0x304c45)
    glass.box(x - 0.262, 3, 11.045, 0.032, 1.827, 0.019, 0xa3ab94)
    glass.box(x - 0.353, 3.33, 11.046, 0.154, 0.44, 0.03, side ? 0x386486 : 0x325353)
    trim.box(x, 2.89, 11.082, 0.923, 0.027, 0.022, 0xad9c77)
  }
  label(entry, [3.85, 4.07, 11.127], 0.6, 0.46, 0, '안내', '', '#b42627', '#fff5ef', 0.24)
  label(
    entry,
    [-2.82, 2.941, 11.131],
    0.856,
    1.68,
    0,
    '양산타워',
    'YANGSAN',
    '#245073',
    '#e1eae0',
    0.36,
  )
  for (let i = -4; i <= 4; i++) {
    trim.box(i * 1.051, 3.35, 11.026, 0.063, 3.13, 0.09, 0xc2b8a8)
    if (i < 4) glass.box(i * 1.05 + 0.526, 2.81, 11.062, 0.963, 0.042, 0.035, 0xa1c4cb)
  }
  for (const y of [1.83, 3.98, 4.59]) trim.box(0, y, 11.048, 8.47, 0.101, 0.095, 0x9cabb3)
  for (const x of [-0.17, 0.17]) trim.box(x, 2.75, 11.12, 0.037, 1.07, 0.07, 0xe5e6d7)
  label(
    entry,
    [0, 4.32, 11.101],
    4.78,
    0.43,
    0,
    '양산타워에 오신 것을 환영합니다',
    '',
    '#172733',
    '#93daac',
    0.69,
  )
  for (const s of [-1, 1]) {
    trim.box(s * 4.65, 2.65, 11.16, 0.75, 4.31, 1.06, 0xd4d2ce)
    const left = s === -1
    const mid = left ? 12.39 : 13.63
    // Leave a clear side passage between the bronze pier and the doors.
    trim.beam([s * 4.63, 1.38, mid], [s * 5.12, 5.06, mid], left ? 3.39 : 0.974, bronze, 0.75, true)
    trim.box(s * 4.51, 3.5, mid, 0.24, 2.58, left ? 2.93 : 0.944, 0xb18863)
    if (!left) trim.box(4.88, 4.51, 12.22, 0.92, 0.68, 2.14, bronze)
    trim.box(s * 4.47, 1.855, 12.49, 0.51, 0.08, 1.13, 0x775332)
    for (let i = left ? 0 : 2; i < 3; i++)
      trim.box(s * 4.376, 3.41, 11.48 + i * 0.912, 0.037, 2.806, 0.015, 0x613e2d)
    if (s === -1) {
      for (const end of [11.29, 13.49])
        strips.beam([-4.363, 2.154, 12.14], [-4.363, 4.764, end], 0.041, 0xfff7dc, 0.056, true)
    }
    // Handrails sit on the sloping stone edge outside the painted risers.
    const inset = left ? 0 : 0.844
    tile.line(
      [s * 5.47, 1.82 - 0.46 * inset, 12.32 + inset],
      [s * 5.47, 0.12, 16.06],
      0.24,
      0.442,
      0xbc9680,
    )
    for (const y of [0.67, 0.89, 1.11])
      trim.beam(
        [s * 5.47, 1.82 + y - 0.46 * inset, 12.31 + inset],
        [s * 5.47, 0.21 + y, 16.02],
        0.056,
        0x8a9594,
      )
    for (let i = left ? 0 : 1; i < 4; i++)
      trim.cylinder(s * 5.47, 2.04 - i * 0.553, 12.37 + 1.158 * i, 0.045, 0.944, 0x969e9e, 7)
  }
  tile.box(0, 0.952, 11.65, 10.77, 1.86, 1.39, 0xc7c9cd)
  for (let i = 0; i < 11; i++) {
    const y = 1.803 - i * 0.153,
      z = 12.46 + i * 0.326
    tile.box(0, y, z, 10.72, 0.154, 0.33, 0xd5dadd)
    trim.box(0, y - 0.023, z + 0.171, 10.686, 0.108, 0.026, 0x90b9d9)
    trim.box(0, y + 0.055, z + 0.175, 10.68, 0.029, 0.03, 0xe9e5d6)
    const offset = 1.332 + 0.09 * i
    trim.box(-offset, y - 0.018, z + 0.189, 0.159 + 0.054 * i, 0.113, 0.014, 0x2e498e)
    trim.box(1.69 + 0.16 * i, y - 0.018, z + 0.189, 0.25 + 0.119 * i, 0.113, 0.014, 0x2865a3)
    trim.box(0, y + 0.078, z + 0.157, 10.71, 0.008, 0.017, 0x978e85)
    // Return faces prevent light leaks through the ends of the stairs.
    for (const s of [-1, 1])
      tile.box(s * 5.321, (y + 0.229) * 0.5, z, 0.14, Math.max(0.109, y - 0.08), 0.331, 0xb7b0a9)
  }
  const brow = (run: number, level: number, k: number): Point => [
    k * (5.627 + 0.41 * level),
    4.792 + level * 1.588,
    run,
  ]
  const l = brow(15.31, 0, -1),
    r = brow(15.31, 0, 1),
    a = brow(15.31, 1, -1),
    b = brow(15.31, 1, 1)
  const metal = 0xbf9361
  trim.quad(r, b, a, l, metal, 0.94, 1)
  for (const i of [-1, 1]) {
    trim.quad(brow(10, 0, i), brow(10, 1, i), brow(15.31, 1, i), brow(15.31, 0, i), metal)
  }
  trim.quad(a, b, brow(10, 1, 1), brow(10, 1, -1), 0x74553c)
  trim.box(0, 6.375, 15.3, 12.16, 0.079, 0.104, 0x805235)
  trim.box(0, 5.011, 15.33, 11.34, 0.018, 0.033, 0x714a30)
  soffit.quad(r, l, brow(10, 0, -1), brow(10, 0, 1), 0xb7865e)
  for (let x = -5; x <= 5; x++) trim.box(x, 4.781, 12.93, 0.014, 0.014, 4.66, 0x594432)
  for (let i = 0; i < 6; i++) strips.cylinder((i - 2.5) * 1.85, 4.714, 13.4, 0.094, 0.067, 0xfff1bf, 8)
  strips.beam([-4.55, 4.81, 15.346], [-4.96, 6.19, 15.346], 0.044, 0xfff8dc, 0.143, true)
  strips.beam([-4.55, 4.76, 15.32], [-4.53, 4.76, 11.17], 0.09, 0xfffaed, 0.061, true)
  const title = label(
    entry,
    [3.055, 5.267, 15.36],
    3.36,
    0.334,
    0,
    'YANGSAN  TOWER',
    '',
    '',
    '#eddfce',
    0.12,
  )
  for (let i = -1; i < 3; i++) {
    const x = (i - 1) * 1.051 + 0.62
    trim.box(x, 3.531, 11.114, 0.776, 0.617, 0.025, 0xe3e0d0)
    trim.box(x, 3.773, 11.134, 0.741, 0.105, 0.021, 0xb04334)
    trim.box(x - 0.11, 3.56, 11.135, 0.497, 0.104, 0.024, 0x728d48)
    for (let j = 0; j < 3; j++) trim.box(x, 3.442 - j * 0.072, 11.135, 0.61, 0.021, 0.017, 0x626b64)
    if (i === 2) trim.box(x + 0.249, 3.456, 11.152, 0.114, 0.144, 0.026, 0x466587)
  }
  label(entry, [4.21, 4.077, 11.763], 0.347, 0.285, 0, '34', '', '#285663', '#ecede9', 0.16)
  const glow = litSurface(0.1),
    under = litSurface(0.075),
    panes = litSurface(0.12)
  strips.add(entry, glow, 'entry-strips', false)
  soffit.add(entry, under, 'canopy-soffit')
  // Shallow ramp next to the stair, with a landing and parallel railings.
  const ramp = (k: number, side = 0, y = 0): Point => [
    7.044 + 2.796 * k + side,
    1.889 - 1.694 * k + y,
    12.36 + 12.12 * k,
  ]
  const stone = 0xb3aea0
  tile.line(ramp(0, 0, -0.181), ramp(1, 0, -0.181), 1.984, 0.182, stone)
  tile.box(6.16, 0.969, 12.352, 3.96, 1.834, 1.579, stone)
  for (let j = 0; j < 44; j++)
    trim.beam(ramp(j / 44, -0.961, 0.013), ramp(j / 44, 0.961, 0.013), 0.027, 0x968674, 0.006, true)
  for (const s of [-1, 1]) {
    tile.quad(ramp(0, s, -1.83), ramp(0, s), ramp(1, s), ramp(1, s, -0.23), stone, 0.56, 1)
    const start = s < 0 ? 0.067 : 0
    for (const dy of [0.37, 0.56, 0.78, 1.01])
      trim.beam(ramp(start, s, dy), ramp(1, s, dy), 0.046, 0x838b8d)
    for (let j = 0; j < 10; j++)
      trim.cylinder(...ramp(start + ((1 - start) * j) / 9, s, -0.135), 0.04, 1.162, 0x747e80, 8)
  }
  tile.add(entry, surface(), 'lobby-panels')
  trim.add(entry, surface(), 'lobby-metal')
  glass.add(entry, panes, 'lobby-glass')
  crest.add(entry, sign, 'signs', false)
  const downlight = new T.PointLight(0xffefcd, 0, 18, 2)
  downlight.position.set(0, 4.43, 14.69)
  entry.add(downlight)
  return { glow, under, panes, downlight, revealLight, brand: brand.material, title: title.material }
}

// Individual channel letters stand proud of the fascia and cast real shadows.
// Widths and spacing are scaled from the close view, in metres.
function raisedTitle(parent: T.Group, lit: T.Material) {
  const b = new Batch(),
    ink = 0xf6eadb,
    z = 15.382
  const ring = (x: number, y: number, r: number, w = 0.077) => {
    const p = (i: number): Point => [
      x + r * Math.cos((i * TAU) / 32),
      y + r * Math.sin((i * TAU) / 32),
      z,
    ]
    for (let i = 0; i < 32; i++) b.beam(p(i), p(i + 1), 0.122, ink, w)
  }
  const bar = (x: number, y: number, w: number, h: number) => b.box(x, y, z, w, h, 0.121, ink)
  const ah = (x: number, y: number, h: number, ya = false) => {
    bar(x, y, 0.082, h)
    bar(x + 0.104, y + (ya ? 0.088 : 0.044), 0.128, 0.076)
    if (ya) bar(x + 0.104, y - 0.09, 0.128, 0.074)
  }
  // 양
  ring(0.022, 5.91, 0.139, 0.086)
  ah(0.329, 5.893, 0.491, true)
  ring(0.136, 5.441, 0.135, 0.081)
  // 산
  b.beam([1.034, 6.09, z], [0.855, 5.726, z], 0.122, ink, 0.088, true)
  b.beam([1.022, 5.969, z], [1.207, 5.746, z], 0.122, ink, 0.085, true)
  ah(1.378, 5.878, 0.519)
  bar(1.008, 5.452, 0.082, 0.302)
  bar(1.216, 5.342, 0.365, 0.082)
  // 타
  bar(1.957, 5.888, 0.083, 0.403)
  for (let j = 0; j < 3; j++) bar(2.146, 5.732 + j * 0.159, 0.319, 0.079)
  ah(2.459, 5.847, 0.561)
  // 워
  ring(3.137, 5.91, 0.147)
  bar(3.148, 5.642, 0.493, 0.078)
  bar(3.129, 5.537, 0.079, 0.157)
  bar(3.543, 5.831, 0.074, 0.578)
  bar(3.438, 5.556, 0.142, 0.063)
  return b.add(parent, lit, '양산타워')
}
