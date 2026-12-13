import * as T from 'three'
import { Batch, random, TAU } from './batch'
import type { Point } from '../model'

/** Close deciduous silhouettes in winter. Each tree forks at heights
 * proportional to its trunk. The same mesh is instanced across the site. */
export function branches() {
  const b = new Batch(),
    rand = random(459311)
  const axis = new T.Vector3(),
    right = new T.Vector3(),
    up = new T.Vector3()
  const stem = (a: T.Vector3, d: T.Vector3, foot: number, tip: number) => {
    axis.copy(d).sub(a).normalize()
    right.set(axis.y, -axis.x, 0).normalize()
    up.crossVectors(axis, right)
    const at = (p: T.Vector3, r: number, t: number): Point => {
      const u = r * Math.cos(t),
        v = r * Math.sin(t)
      return [p.x + u * right.x + v * up.x, p.y + u * right.y + v * up.y, p.z + u * right.z + v * up.z]
    }
    const n = foot > 0.008 ? 6 : 3
    let x = at(a, foot, 0),
      y = at(d, tip, 0)
    const color = foot > 0.005 ? 0x8b8179 : 0x69606a
    for (let i = 1; i <= n; i++) {
      const t = (i * TAU) / n,
        c = at(a, foot, t),
        e = at(d, tip, t)
      b.quad(x, c, e, y, color)
      x = c
      y = e
    }
  }
  function fork(a: T.Vector3, dir: T.Vector3, len: number, width: number, depth: number) {
    const d = a.clone().addScaledVector(dir, len)
    stem(a, d, width, depth ? width * 0.7 : width * 0.24)
    if (!depth) return
    const side = new T.Vector3(-dir.z, 0.21 * (rand() - 0.5), dir.x).normalize()
    const lateral = new T.Vector3().crossVectors(side, dir)
    const turn = rand() * TAU
    side.multiplyScalar(Math.cos(turn)).addScaledVector(lateral, Math.sin(turn))
    for (const s of [-1, 1]) {
      const next = dir.clone().addScaledVector(side, s * (0.17 + 0.52 * rand()))
      next.y += 0.08 + rand() * 0.17
      fork(
        d,
        next.normalize(),
        len * (0.59 + 0.25 * rand()),
        width * (s > 0 ? 0.657 : 0.553),
        depth - 1,
      )
    }
  }
  let trunk = new T.Vector3()
  for (let i = 0; i < 10; i++) {
    const height = 0.27 + 0.055 * i,
      angle = 2.398 * i + rand() * 0.36
    const node = new T.Vector3(0.027 * Math.sin(i * 0.47), height, 0.019 * Math.cos(i * 0.89))
    const radius = 0.016 - 0.0013 * i
    stem(trunk, node, radius + 0.0016, radius)
    const slope = 0.53 + i * 0.13 + 0.41 * rand()
    const dir = new T.Vector3(Math.cos(angle), slope, Math.sin(angle)).normalize()
    fork(node, dir, (0.153 - 0.0065 * i) * (0.87 + 0.29 * rand()), radius * 0.692, 5)
    trunk = node
  }
  fork(trunk, new T.Vector3(-0.05, 1, 0.13), 0.068, 0.0038, 5)
  return b.geometry(false)
}
