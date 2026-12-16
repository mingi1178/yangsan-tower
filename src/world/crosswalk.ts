import * as T from 'three'
import { Batch, ink } from './batch'
import type { Obstacles } from './collision'
import type { Traffic } from '../sim/traffic'

const stop = [
  '...##...',
  '..####..',
  '...##...',
  '..####..',
  '.######.',
  '.######.',
  '.#.##.#.',
  '...##...',
  '..####..',
  '..#..#..',
  '..#..#..',
  '..#..#..',
]
const go = [
  '....##..',
  '....##..',
  '..###...',
  '.####...',
  '.#.###..',
  '.#.##.##',
  '...##...',
  '..####..',
  '..#..#..',
  '.##..##.',
  '.#....#.',
  '##....##',
]

// Both approaches to the station have a painted crossing and a cut kerb.
// The pole, tactile strip and simulation share the same local coordinates.
export function crossings(
  parent: T.Object3D,
  traffic: Traffic,
  paint: Batch,
  posts: Batch,
  pavement: Batch,
  obs: Obstacles,
) {
  const leds = new Batch()
  const faces: { index: number; start: number; end: number; walk: boolean; lit?: boolean }[] = []
  for (const [index, walk] of traffic.crossings.entries()) {
    const half = walk.half
    const angle = Math.atan2(walk.dz, walk.dx)
    const at = (u: number, v: number, h = 0) => walk.at(u, v, h)
    if (!walk.surveyed)
      for (let i = -6; i <= 6; i++)
        paint.line(at(-2.65, i * 0.963, 0.069), at(2.65, i * 0.963, 0.069), 0.492, 0, 0xf3f2e7)
    for (const side of [-1, 1]) {
      const p = (u: number, v: number, h = 0) => at(u, (half + v) * side, h)
      const edge = (u: number, v: number) => p(u, v, 0.026 + Math.min(1, v / 1.02) * 0.115)
      pavement.quad(edge(-2.79, 0), edge(-2.79, 1.02), edge(2.79, 1.02), edge(2.79, 0), 0xb5aca3)
      pavement.quad(edge(-2.79, 1.02), edge(-2.79, 2.68), edge(2.79, 2.68), edge(2.79, 1.02), 0xb6ac9f)
      for (let j = -8; j <= 8; j++)
        paint.line(p(j * 0.31, 1.036, 0.158), p(j * 0.31, 1.472, 0.158), 0.296, 0, 0xf6bd49)
      posts.cylinder(...p(2.66, 0.79, -0.23), 0.093, 3.788, 0x495256, 10, 0.071)
      posts.cylinder(...p(2.66, 0.79, -0.18), 0.149, 0.827, 0x384046, 10, 0.131)
      obs.add('crossing-light', p(2.59, 0.79), p(2.73, 0.79), 0.204, -0.18, 3.6)
      posts.box(...p(2.66, 0.62, 2.924), 0.464, 0.916, 0.218, 0x1a252a, angle)
      for (const green of [false, true]) {
        const mid = green ? 2.715 : 3.133
        posts.box(...p(2.66, 0.433, mid + 0.188), 0.426, 0.029, 0.248, 0x233234, angle)
        const start = leds.pos.length / 3
        const shape = green ? go : stop
        for (const [i, row] of shape.entries())
          for (let j = 0; j < row.length; j++) {
            if (row[j] !== '#') continue
            const q = (u: number, v: number) =>
              p(2.66 + side * (j - 3.5 + u) * 0.028, 0.504, mid + (5.5 - i + v) * 0.028)
            leds.quad(q(-0.46, -0.46), q(-0.46, 0.46), q(0.46, 0.46), q(0.46, -0.46), 0x273131)
          }
        faces.push({ index, walk: green, start, end: leds.pos.length / 3 })
      }
    }
  }
  if (!faces.length) return () => {}
  const material = new T.MeshBasicMaterial({ side: T.DoubleSide, vertexColors: true })
  const signs = leds.add(parent, material, 'pedestrian-signals', false, false)
  const colors = signs.geometry.getAttribute('color')
  return () => {
    for (const face of faces) {
      const walk = traffic.crossings[face.index]
      const lit = face.walk
        ? walk.walking && (!walk.flashing || Math.cos(traffic.time * 9.42) > 0)
        : !walk.walking
      if (face.lit === lit) continue
      face.lit = lit
      const c = ink(!lit ? 0x21302c : face.walk ? 0x2aff99 : 0xff4a2b)
      for (let i = face.start; i < face.end; i++) colors.setXYZ(i, c.r, c.g, c.b)
      colors.needsUpdate = true
    }
  }
}
