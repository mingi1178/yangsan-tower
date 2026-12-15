import { MathUtils, Vector3 } from 'three'
import { UNDERSIDE } from '../world/batch'
import type { Obstacles } from '../world/collision'

/** Pivot-plane width / eye distance. Limit the long side on phones, and
 * converge to a true plan view over the last few degrees of elevation. */
export function convergence(pitch: number, aspect: number) {
  return 0.86 * Math.min(1, aspect * 1.17) * MathUtils.smoothstep(Math.PI / 2 - pitch, 0, 0.22)
}

/** Screen margins the board is fitted between, in CSS pixels. */
export function margins(w: number, h: number) {
  const narrow = w < 740,
    compact = h < 540
  return { header: compact ? 18 : narrow ? 95 : 53, footer: compact ? 76 : 135 }
}

/** The eight corners of the board: a square floor plate, underside to roof line. */
export const BOX: [number, number, number][] = []
for (const x of [-1006, 1006])
  for (const z of [-1006, 1006]) for (const y of [UNDERSIDE - 5, 145]) BOX.push([x, y, z])

/** Fit a square cutaway with unequal top and bottom margins. In camera
 * coordinates the on-screen height of a corner is (y-offset)/(span-k*depth),
 * expressed in viewport widths. Solve the upper and lower bounds together,
 * then slide the pivot along the central ray until it rests on the ground. */
export function fitBoard(
  w: number,
  h: number,
  yaw: number,
  pitch: number,
  header: number,
  footer: number,
) {
  const k = convergence(pitch, w / h)
  const sn = Math.sin(yaw),
    cs = Math.cos(yaw),
    s = Math.sin(pitch),
    c = Math.cos(pitch)
  const limit = Math.min(1, (0.65 * h) / (header + footer))
  const top = (0.5 * h - header * limit) / w,
    bottom = (footer * limit - 0.5 * h) / w
  const side = w < 740 ? 0.467 : 0.461
  let maxTop = -Infinity,
    minBottom = Infinity,
    span = 0
  for (const [x, y, z] of BOX) {
    const flat = x * sn - z * cs
    const dz = k * (flat * c + y * s),
      dy = y * c - flat * s
    span = Math.max(span, Math.abs(x * cs + z * sn) / side + dz)
    maxTop = Math.max(maxTop, dy + top * dz)
    minBottom = Math.min(minBottom, dy + bottom * dz)
  }
  span = Math.max(span, (maxTop - minBottom) / (top - bottom))
  const offset = (maxTop + minBottom - span * (top + bottom)) * 0.5
  const center = new Vector3((-sn * offset) / s, 0, (cs * offset) / s)
  return { center, width: span + (k * offset * c) / s }
}

/** Where the eight board corners land on a w x h screen once the opening view
 * is fitted. Pure math, so a start picture can be placed before any data loads. */
export function fittedCorners(w: number, h: number, yaw: number, pitch: number) {
  const { header, footer } = margins(w, h)
  const { center, width } = fitBoard(w, h, yaw, pitch, header, footer)
  const k = convergence(pitch, w / h)
  const sn = Math.sin(yaw),
    cs = Math.cos(yaw),
    s = Math.sin(pitch),
    c = Math.cos(pitch)
  const out = [sn * c, s, -cs * c],
    up = [-sn * s, c, cs * s],
    right = [-cs, 0, -sn]
  const dist = width / k
  const eye = [center.x + out[0] * dist, center.y + out[1] * dist, center.z + out[2] * dist]
  const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  return BOX.map((p): [number, number] => {
    const d = [p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]]
    const z = -dot(d, out)
    return [w / 2 + (dot(d, right) / z) * (w / k), h / 2 - (dot(d, up) / z) * (w / k)]
  })
}

/** A near orbit can place the optical centre *inside* the next building.
 * Move only along the viewing ray and pair the change with an equal change
 * in focal length. The target stays put even when a wall is close behind it. */
export function boardClearance(solids: Obstacles) {
  const eye = new Vector3(),
    end = new Vector3()
  return (pivot: Vector3, out: Vector3, requested: number, width: number, aspect: number) => {
    if (pivot.y + requested * out.y > 217) return requested
    const pad = Math.min(1.37, 0.48 + requested * 0.003)
    const clear = (d: number) => {
      eye.copy(pivot).addScaledVector(out, d)
      end.copy(eye).addScaledVector(out, -Math.min(3.74, d * 0.06))
      if (solids.sweep(eye, end, pad, true) < 1) return false
      // Walls have no thickness at the centre of a large floorplate.
      // Test upward as well, but leave the space under bridges open.
      end.copy(eye).setY(216)
      return solids.sweep(eye, end, pad, true) === 1 || solids.last !== 'roof'
    }
    if (clear(requested)) return requested
    const shortest = Math.max(width, width / aspect) * 0.69
    const step = MathUtils.clamp(requested * 0.018, 0.47, 2.8)
    for (let i = 1; i <= 192; i++) {
      const offset = i * step
      if (requested - offset >= shortest && clear(requested - offset)) return requested - offset
      if (clear(requested + offset)) return requested + offset
    }
    return Math.max(requested, (228 - pivot.y) / out.y)
  }
}
