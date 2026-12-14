import * as T from 'three'
import { Batch, lerp, local, random, surface, TAU } from './batch'
import { curtains } from './fountainShow'
import type { Point } from '../model'

const water = -5.35
type Clock = { value: number }

// Approximate low-water outlines from the winter aerial mosaic. Each row is
// northing (positive towards the headwaters) and the two exposed edges.
// Neither island changes the surveyed outline of the main channel.
const bars = [
  [
    [2141, 520, 526],
    [2149, 520, 537],
    [2169, 524, 543],
    [2190, 530, 556],
    [2216, 541, 566],
    [2240, 548, 579],
    [2263, 553, 587],
    [2284, 557, 599],
    [2311, 555, 614],
    [2336, 552, 622],
    [2354, 555, 641],
    [2377, 555, 653],
    [2410, 561, 674],
    [2440, 569, 690],
    [2460, 578, 703],
    [2491, 587, 706],
    [2523, 583, 707],
    [2541, 586, 703],
    [2574, 591, 704],
    [2598, 605, 701],
    [2614, 622, 696],
    [2627, 645, 689],
    [2644, 673, 681],
    [2647, 676, 678],
  ],
  [
    [1104, -126, -125],
    [1113, -123, -116],
    [1127, -116, -107],
    [1137, -109, -100],
    [1146, -102, -98],
    [1149, -100, -98],
  ],
]

function marsh(host: T.Group, low: boolean, dry: Clock, time: Clock) {
  const bed = new Batch(),
    stems = new Batch(),
    rng = random(665797101)
  const clumps: T.Matrix4[] = []
  const plant = (x: number, z: number, y: number, scale: number) => {
    const m = new T.Matrix4().makeRotationY(TAU * rng())
    m.scale(new T.Vector3(scale, scale, scale))
    clumps.push(m.setPosition(x, y, z))
  }
  for (const bar of bars) {
    for (let k = 1; k < bar.length; k++) {
      const [a, l, r] = bar[k - 1],
        [b, u, v] = bar[k]
      const station = (s: number, w: number, h: number): Point => {
        const x = lerp(l, u, s),
          z = lerp(a, b, s)
        return [lerp(x, lerp(r, v, s), w), water + h, -z]
      }
      for (const [i, j] of [
        [0, 0.034],
        [0.034, 0.93],
        [0.93, 1],
      ]) {
        const height = (w: number) => (w === 0 || w === 1 ? -0.292 : 0.628)
        bed.quad(
          station(0, i, height(i)),
          station(0, j, height(j)),
          station(1, j, height(j)),
          station(1, i, height(i)),
          i === 0.034 ? 0x97854d : 0x847251,
        )
      }
      const number = ((b - a) * (r - l + v - u)) / (low ? 23 : 10)
      for (let i = 0; i < number; i++) {
        const [x, y, z] = station(rng(), 0.048 + 0.862 * rng(), 0.578)
        plant(x, z, y, 0.615 + 0.741 * rng())
      }
    }
    for (const [d, l, r] of [bar[0], bar[bar.length - 1]]) {
      bed.quad(
        [l, water - 0.22, -d],
        [l, water + 0.628, -d],
        [r, water + 0.628, -d],
        [r, water - 0.22, -d],
        0x806c45,
      )
    }
  }
  const base = bed.add(host, surface(), '양산천 · 갈대섬', false)
  for (let k = 0; k < (low ? 5 : 9); k++) {
    const f = TAU * rng(),
      x = Math.sin(f) * 0.697,
      z = Math.cos(f) * 0.697
    const w = 0.24 + rng() * 0.18
    const h = 0.47 + 0.932 * rng()
    const t = TAU * rng(),
      dx = w * Math.cos(t),
      dz = w * Math.sin(t)
    stems.tri(
      [x - dx, -0.117, z - dz],
      [x + dx, -0.117, z + dz],
      [x + 0.173, h, z + 0.174],
      [0xc1b96e, 0x9fa353, 0xae944b, 0xcabb81][k % 4],
    )
  }
  const mat = surface()
  const rush = new T.InstancedMesh(stems.geometry(false), mat, clumps.length)
  clumps.forEach((m, i) => rush.setMatrixAt(i, m))
  rush.name = '양산천 · 갈대 군락'
  rush.computeBoundingSphere()
  host.add(rush)
  for (const m of [base.material, mat]) {
    m.onBeforeCompile = (s) => {
      s.uniforms.dry = dry
      s.uniforms.wave = time
      s.vertexShader =
        'uniform float wave;\n' +
        s.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        #ifdef USE_INSTANCING
          transformed.x+=.144*max(0.,position.y)*sin(wave*1.08+instanceMatrix[3].x*.26+instanceMatrix[3].z*.31);
        #endif
      `,
        )
      s.fragmentShader =
        'uniform float dry;\n' +
        s.fragmentShader.replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        diffuseColor.rgb*=mix(vec3(.682,1.027,.593),vec3(1.193,.886,.759),dry);
      `,
        )
    }
  }
}

// One seasonal evening scene, independent of the basin in Mulgeum.
// These are illustrative start times and durations, not a live timetable.
export function riverShowTime(season: number, minute: number) {
  const starts = season === 1 ? [1230, 1320] : [1170, 1260]
  return season !== 3 && starts.some((t) => minute >= t && minute < t + 26)
}

export function riverside(host: T.Group, low: boolean, time: Clock, night: Clock, dry: Clock) {
  marsh(host, low, dry, time)
  const trim = new Batch(),
    lit = new Batch()
  // OSM w229422011, immediately above the marshes upstream of Saedeul.
  const a = 0.5037
  const gate = (u: number, h: number, v = 0) => local(114.18, water + h, -1514.64, a, u, v)
  for (const side of [-1, 1]) {
    trim.box(...gate(53.58 * side, 0.177), 36.302, 1.548, 3.517, 0xabaa9c, a)
    trim.box(...gate(39.879 * side, 0.301), 3.092, 1.611, 20.68, 0x989485, a)
    trim.box(...gate(39.879 * side, 0.333), 2.644, 1.679, 18.98, 0x626d66, a)
    for (let i = -4; i <= 4; i++)
      trim.box(...gate(39.879 * side, 1.2, i * 2.08), 3.107, 0.136, 0.346, 0xe5e5da, a)
    trim.box(...gate(64.75 * side, 0.291), 1.843, 1.477, 12.392, 0xa6a994, a)
    trim.box(...gate(21.61 * side, -0.121, -1.04), 41.81, 0.568, 0.71, 0x9b9c96, a)
  }
  trim.box(...gate(0, 0.861, -8.24), 148, 0.362, 1.078, 0xb5b8ae, a)
  for (let x = -69; x <= 69; x += 9.23)
    trim.box(...gate(x, 0.109, -8.24), 0.245, 1.344, 0.262, 0x727975, a)
  // The floating musical fountain (w665797115) runs along the channel,
  // 84.6 x 3.2 m. Share the ballistic shader, not the circular park layout.
  const axis = -0.9796,
    x = 515.85,
    z = -2072.54
  const here = (u: number, v: number, h: number) => local(x, water + h, z, axis, u, v)
  trim.box(...here(0, 0, 0.009), 81.4, 0.495, 3.2, 0x303838, axis)
  for (const k of [-1, 1]) {
    trim.cylinder(...here(40.7 * k, 0, -0.243), 1.6, 0.491, 0x636764, 12)
    trim.box(...here(0, 1.478 * k, 0.254), 81.4, 0.216, 0.243, 0x9fa39d, axis)
    lit.box(...here(0, 1.49 * k, 0.371), 81.4, 0.085, 0.117, 0x47dbaf, axis)
  }
  const jets: number[][] = []
  for (let i = -21; i <= 21; i++) {
    const u = i * 1.87
    jets.push([u, 0, 0, 0.14, i === 0 ? 21.48 : i % 5 === 0 ? 12.9 : 6.57, 0])
    for (const k of [-1, 1]) {
      if (i % 2 === 0) jets.push([u, 0.816 * k, i % 4 === 0 ? 2.71 : -2.71, 4.71 * k, 3.82, 4])
      lit.box(...here(u, 0.685 * k, 0.313), 0.43, 0.19, 0.43, 0x68e6d5, axis)
    }
  }
  trim.add(host, surface(), '양산천 · 보와 분수 부대시설', false)
  const light = surface()
  light.onBeforeCompile = (s) => {
    s.uniforms.dusk = night
    s.fragmentShader =
      'uniform float dusk;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        'outgoingLight+=diffuseColor.rgb*dusk*1.75;\n#include <opaque_fragment>',
      )
  }
  lit.add(host, light, '양산천 · 수상 분수대 윤곽 조명', false)
  const flow = curtains(jets, { showTime: time, darkness: night })
  flow.geometry.boundingSphere = new T.Sphere(new T.Vector3(0, 10, 0), 45)
  flow.name = '양산천 · 수상 음악분수'
  flow.position.set(x, water + 0.353, z)
  flow.rotation.y = -axis
  flow.visible = false
  host.add(flow)
  return (season: number, minute: number) => {
    flow.visible = riverShowTime(season, minute)
  }
}
