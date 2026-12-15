import * as T from 'three'
import type { Point } from '../model'
import { Batch, lerp, surface } from './batch'
import type { Kit } from './roadDeck'
import { color, lift, ribbon, type Vec } from './sapnyangRailing'
import type { RoadFrame } from './surveyedRoad'
import data from '../../data/overrides/sapnyang-bridge.json'

const wall = data.noiseWall

/** Noise wall on the north side of the west approach: posts with hooks, glass, yellow rungs, a brown
 * slatted lower band (diamond motifs on every fourth bay) and a concrete curb. The glass goes to the
 * parent as a mesh of its own.
 * Its height (5.0 m glass top, 1.8 m lower band) comes from one picture and its east end at s 165
 * is an estimate: the pictures show it to s 174, but the model's ground falls away there. */
export function noiseWall(
  parent: T.Object3D,
  { works, rails, obstacles }: Kit,
  f: RoadFrame,
  ground: (p: Point) => number,
) {
  const glass = new Batch()
  const count = Math.round((wall.to - wall.from) / wall.bay)
  const posts = Array.from({ length: count + 1 }, (_, i) => {
    const s = lerp(wall.from, wall.to, i / count),
      p = f.at(s, wall.t, 0)
    return { s, p, g: ground(p) }
  })
  for (const { s, p, g } of posts) {
    const y0 = g - wall.embed
    works.box(
      p[0],
      (y0 + p[1] + wall.top) / 2,
      p[2],
      0.16,
      p[1] + wall.top - y0,
      0.22,
      color('post'),
      f.yaw(s),
      0.8,
    )
    works.beam(
      lift(p, wall.top),
      f.at(s, wall.t + wall.hook[0], wall.top + wall.hook[1]),
      0.12,
      color('post'),
    )
  }
  // A flat ribbon on both faces of the wall, between two points given as (s, height above the road).
  const wallRibbon = (p: Vec, q: Vec, w: number, off: number, hue: number) => {
    for (const side of [1, -1])
      ribbon(works, (s, h) => f.at(s, wall.t + side * off, h), [p, q], w, hue, side < 0)
  }
  for (let i = 1; i < posts.length; i++) {
    const [a, b] = [posts[i - 1], posts[i]]
    const at = (q: typeof a, h: number): Point => f.at(q.s, wall.t, h)
    const low = (q: typeof a, h: number): Point => [q.p[0], q.g + h, q.p[2]]
    const bay = i - 1,
      motif = bay % wall.motif === 1
    // Curb: a closed box on the wall line.
    const [yb, yt] = [Math.min(a.g, b.g) - wall.embed, Math.max(a.g, b.g) + wall.curb]
    const [m0, m1] = [at(a, 0), at(b, 0)]
    works.box(
      (m0[0] + m1[0]) / 2,
      (yb + yt) / 2,
      (m0[2] + m1[2]) / 2,
      Math.hypot(m1[0] - m0[0], m1[2] - m0[2]),
      yt - yb,
      0.3,
      color('curb'),
      f.yaw((a.s + b.s) / 2),
      0.85,
    )
    // Height above the road of the bottom of the lower panel, the higher of its two ends.
    const bottom = Math.max(a.g + wall.curb - a.p[1], b.g + wall.curb - b.p[1])
    if (wall.base - bottom > 0) {
      // Lower panel from the curb up to the glass.
      const shade = motif ? 0.7 : 0.85
      works.quad(
        low(a, wall.curb),
        at(a, wall.base),
        at(b, wall.base),
        low(b, wall.curb),
        color('panel'),
        shade,
        shade,
      )
      if (motif) {
        const m = (a.s + b.s) / 2
        for (const h of [-0.4, 0.4, 1.2]) {
          if (h - 0.36 < bottom + 0.05) continue
          const v: Vec[] = [
            [m - 0.3, h],
            [m, h + 0.36],
            [m + 0.3, h],
            [m, h - 0.36],
          ]
          for (let k = 0; k < 4; k++) wallRibbon(v[k], v[(k + 1) % 4], 0.05, 0.04, color('rhombus'))
        }
      } else {
        // Diagonal slats at 45 degrees, clipped to the panel; the slope alternates by bay.
        const sign = bay % 2 ? -1 : 1,
          gap = wall.bay / wall.slats,
          len = b.s - a.s
        const span = Math.ceil((wall.base - bottom) / gap) + 1
        for (let n = -span; n <= wall.slats + span; n++) {
          // Line x = c + sign * y, clipped to 0 <= x <= len and bottom <= y <= base.
          const c = n * gap - sign * bottom
          const [ya, yb] = [-c * sign, (len - c) * sign]
          const y0 = Math.max(bottom, Math.min(ya, yb)),
            y1 = Math.min(wall.base, Math.max(ya, yb))
          if (y1 - y0 < 0.02) continue
          wallRibbon([a.s + c + sign * y0, y0], [a.s + c + sign * y1, y1], 0.03, 0.03, color('slat'))
        }
      }
    }
    glass.quad(at(a, wall.base), at(a, wall.top), at(b, wall.top), at(b, wall.base), color('glass'))
    // Rungs about 0.45 m apart over the whole height, one at the base and one at the top.
    const heights = [wall.base, wall.top]
    for (let h = bottom + wall.rungs; h <= wall.top - 0.1; h += wall.rungs) heights.push(h)
    for (const h of heights) rails.line(at(a, h), at(b, h), 0.05, 0.05, color('bar'))
    obstacles.add(
      'noise-wall',
      a.p,
      b.p,
      0.3,
      Math.min(a.g - a.p[1], b.g - b.p[1]) - wall.embed,
      wall.top + 0.4,
    )
  }
  if (glass.idx.length) {
    const mat = surface({ transparent: true, opacity: 0.35, depthWrite: false })
    mat.forceSinglePass = true
    glass.add(parent, mat, 'sapnyang-screens', false)
  }
}
