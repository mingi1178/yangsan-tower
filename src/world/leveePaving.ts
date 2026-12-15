import * as T from 'three'
import type { City, Height, Street, XZ } from '../model'
import works from '../../data/overrides/levee-works.json'
import { along, beside, dense, gap, onStairs, type Site, wall } from './leveeStairs'
import { parkCourt, parkFrame } from './parkCourt'
import { parkPaving } from './parkPaving'
import { strip } from './roadSurface'
import { isWalk } from './transport'

export const tones: Record<string, number> = {
  pale: 0xcdc9bf,
  white: 0xe6e5df,
  dark: 0x77736b,
  brown: 0x80604c,
  board: 0x8d7c69,
  clay: 0xb08b7c,
  rough: 0x9b9d97,
  plaza: 0xcdbaa8,
  green: 0x6f9c7e,
  slab: 0xb4bab8,
  panel: 0xb1aca7,
  slate: 0x788184,
  joint: 0x737c7e,
  sand: 0xb9b196,
  grass: 0x67754b,
  line: 0xd5dfd2,
  walk: 0x9a9185,
}

/** Whether a place lies on a paving or a flight of stairs. */
export const onWorks = (x: number, z: number, margin = 0.3) =>
  onStairs(x, z, margin) || works.pads.some(({ ring }) => gap(ring, x, z) < margin)

const crosses = (ring: number[][], { points, width }: Street) => {
  const [[x, z]] = ring
  return (
    points.some((p) => Math.hypot(p[0] - x, p[2] - z) < 80) &&
    dense(
      points.map((p) => [p[0], p[2]]),
      1,
    ).some((p) => gap(ring, ...p) < width / 2 + 0.2)
  )
}

/** Surface of the pavings, and the ground everywhere else. A paving lies over
 * the mapped paths that cross it, and sinks to the ground beside them. It runs
 * out gently to a path that it only meets. */
function surfaces(ground: Height, roads: City['roads']): Height {
  const floors = works.pads.map(({ ring, low, meets }) => {
    const over = roads.filter((r) => isWalk(r) && (crosses(ring, r) || meets?.includes(r.id)))
    const top = (x: number, z: number) => {
      const levels = over.map((r) => {
        const [y, away] = along(r.points, x, z),
          past = away - r.width / 2
        const sink = meets?.includes(r.id)
          ? 0.08 * Math.max(0, past - 1)
          : 0.2 * Math.max(0, past - (low ? 0 : 0.3))
        return y + 0.03 - sink
      })
      return Math.max(ground(x, z) + (low ? 0.115 : 0.137), ...levels)
    }
    return { ring, top }
  })
  return (x, z) => (floors.find((f) => gap(f.ring, x, z) < 0.05)?.top ?? ground)(x, z)
}

/** Pavings, kerbs, gutters and the court. Returns the level of the surface. */
export function pavements(parent: T.Group, k: Site, roads: City['roads']): Height {
  const floor = surfaces(k.height, roads)
  const layers = works.pads.map(({ ring, look, deg, tone }): City['parkPaving'][number] => {
    const outline = ring.map(([x, z]) => new T.Vector2(x, z))
    const faces = T.ShapeUtils.triangulateShape(outline, []).flat(),
      color = tone ? tones[tone] : undefined
    const side = color ?? 0xa7a59c
    wall(k.solid, dense([...ring, ring[0]]), 0.08, floor, (x, z) => k.height(x, z) - 0.1, side)
    return [look as 'stone', ring.map(([x, z]): XZ => [x * 100, z * 100]), faces, deg, color]
  })
  parkPaving(parent, (x, z) => floor(x, z) - 0.057, layers, 1.5)
  for (const { path, w, look } of works.strips) {
    const line = dense(path, 2.5)
    strip(
      k.detail,
      line.map(([x, z]) => [x, k.height(x, z), z]),
      w,
      0.02,
      0,
      tones[look],
      k.height,
    )
  }
  for (const { path, w, up, look } of works.walls) {
    const line = dense(path),
      [left, right] = [-0.5, 0.5].map((side) => beside(line, side * w))
    const low = (x: number, z: number) => {
      const away = line.map(([u, v]) => (u - x) ** 2 + (v - z) ** 2)
      const i = away.indexOf(Math.min(...away))
      return Math.min(k.height(...left[i]), k.height(...right[i]))
    }
    const [top, foot] = [up, -0.2].map(
      (h): Height =>
        (x, z) =>
          low(x, z) + h,
    )
    wall(k.solid, line, w, top, foot, tones[look])
  }
  inlays({ ...k, height: floor })
  for (const court of works.courts)
    parkCourt({ ...k, height: floor }, { ...court, tone: tones[court.tone] })
  return floor
}

function inlays(k: Site) {
  for (const { x, z, deg, rows } of works.inlays) {
    const { a, p, flat } = parkFrame(k, x, z, deg)
    const patch = (u: number, v: number, w: number, d: number, color: number) =>
      k.detail.grid(Math.ceil(w / 0.8), Math.ceil(d / 0.8), color, (s, t) => [
        p(u + (s - 0.5) * w, v + (t - 0.5) * d, 0.05),
        1,
      ])
    for (const row of rows) {
      const [u, v, w, d] = row as number[],
        kind = row[4] as string
      if (kind === 'nest') {
        // Three frames side by side, so that no layer lies on another.
        for (const [size, hole, color] of [
          [1, 0.64, 0x6a5f5a],
          [0.64, 0.3, 0xd6c8b9],
          [0.3, 0, 0x6a5f5a],
        ]) {
          const [mid, thick] = [(size + hole) / 4, (size - hole) / 2]
          for (const side of [-1, 1]) {
            patch(u, v + side * mid * d, size * w, thick * d, color)
            if (hole) patch(u + side * mid * w, v, thick * w, hole * d, color)
          }
        }
      } else if (kind === 'seat') {
        const y = p(u, v)[1]
        k.solid.box(...flat(u, v, y + 0.2), w, 0.5, d, 0x4b4f52, a)
        k.obstacles.add('bench', flat(u - w / 2, v, y), flat(u + w / 2, v, y), d, -0.1, 0.45)
      } else patch(u, v, w, d, tones[kind])
    }
  }
}
