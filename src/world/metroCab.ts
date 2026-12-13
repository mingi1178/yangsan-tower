import type * as T from 'three'
import type { Point } from '../model'
import { Batch } from './batch'
import { label } from './signs'

const alloy = 0xd4d6d1,
  rubber = 0x1a2227
export const band = 0x50b47e,
  trim = 0x0b8367

/** Round corners, asymmetric cab glazing and two light clusters of the
 * original stainless steel 2000 series units. Local +X points down line. */
export function metroCab(group: T.Group, b: Batch, lamps: Batch, f: -1 | 1, destination: string) {
  const point = (x: number, y: number, z: number): Point => [f * x, y, f * z]
  const end = (x: number, y: number, z: number, w: number, h: number, d: number, c: number) =>
    b.box(f * x, y, f * z, w, h, d, c)
  for (const side of [-1, 1]) {
    // Keep the stripes level on the sides. The lower edge fans out across the face.
    const edge = [
      [8.25, 1.345, 0],
      [8.39, 1.326, 0.32],
      [8.52, 1.264, 0.65],
      [8.607, 1.161, 0.95],
      [8.637, 1.03, 1],
      [8.637, 0, 1],
    ]
    const profile = (p: number[], row: number): Point => {
      const [x, z, t] = p
      const [y, scale] = [
        [0.96, 1],
        [1.296 + 0.432 * (1 - t), 1],
        [1.857, 1],
        [1.916, 1],
        [1.982, 1],
        [2.16, 1],
        [2.205, 1],
        [2.936, 1],
        [3.094, 1],
        [3.45, 1],
        [3.492, 1],
        [3.58, 0.989],
        [3.7, 0.94],
        [3.77, 0.846],
        [3.8, 0.72],
      ][row]
      return point(8.25 + (x - 8.25) * scale, y, z * side * scale)
    }
    const tones = [
      0xb2b8b9,
      band,
      0xf6fcf8,
      trim,
      alloy,
      rubber,
      0x385563,
      0x243747,
      0x344952,
      rubber,
      alloy,
      0xd4d4cb,
      0xe5e6de,
      0xd4d5d2,
    ]
    for (let i = 1; i < edge.length; i++)
      for (let j = 0; j < tones.length; j++) {
        const a = edge[i - 1],
          d = edge[i]
        b.quad(
          profile(a, j),
          profile(a, j + 1),
          profile(d, j + 1),
          profile(d, j),
          i === 1 && j >= 5 && j <= 9 ? alloy : tones[j],
          j === 6 ? 0.48 : 0.93,
          j === 6 ? 1.34 : 1,
        )
      }
    end(8.653, 1.52, side * 0.79, 0.068, 0.326, 0.556, 0x849091)
    end(8.69, 1.525, side * 0.79, 0.033, 0.265, 0.501, 0x16262b)
    for (const [off, r] of [
      [-0.101, 0.098],
      [0.119, 0.067],
    ]) {
      const z = side * (0.79 + off),
        on = off < 0 === f > 0
      for (let i = 0; i < 12; i++) {
        const rim = (j: number, scale: number, x: number) =>
          point(
            x,
            1.525 + Math.sin((j * Math.PI) / 6) * r * scale,
            z + Math.cos((j * Math.PI) / 6) * r * scale,
          )
        b.quad(
          rim(i, 1.19, 8.713),
          rim(i, 1, 8.723),
          rim(i + 1, 1, 8.723),
          rim(i + 1, 1.19, 8.713),
          0xc7d0ce,
        )
        const bowl = on ? lamps : b
        bowl.tri(
          rim(i, 1, 8.723),
          rim(i + 1, 1, 8.723),
          point(8.738, 1.525, z),
          off < 0 ? (on ? 0xffeec0 : 0x8d8d83) : on ? 0xff2d14 : 0x5b2f2b,
        )
      }
    }
    // Recessed coupler between canted side cheeks of the front skirt.
    const a = point(8.6, 0.96, side * 1.22),
      d = point(8.489, 0.213, side * 1.026)
    const c = point(8.489, 0.213, side * 0.43),
      e = point(8.6, 0.96, side * 0.697)
    b.quad(a, e, c, d, 0xd0d4d1, 0.8)
    b.quad(a, d, point(7.9, 0.213, side * 1.026), point(7.9, 0.96, side * 1.22), 0xabb4b3)
    b.quad(c, e, point(8.11, 0.96, side * 0.697), point(8.11, 0.213, side * 0.43), 0x566368)
    end(8.528, 0.293, side * 0.226, 0.09, 0.16, 0.46, 0xc6cac9)
    end(8.667, 1.08, side * 0.641, 0.079, 0.079, 0.97, 0x859599)
    end(8.633, 0.71, side * 0.343, 0.084, 0.148, 0.115, 0x839393)
  }
  // A dark console behind the glazing and streaks of reflected sky.
  for (const [z, w] of [
    [0.65, 0.106],
    [0.836, 0.044],
    [-0.546, 0.086],
  ]) {
    b.quad(
      point(8.641, 2.207, z),
      point(8.641, 2.935, z - 0.234),
      point(8.641, 2.935, z - 0.234 - w),
      point(8.641, 2.207, z - w),
      0x526978,
      0.45,
      1.31,
    )
  }
  end(8.646, 2.26, 0.312, 0.009, 0.075, 1.383, 0x293942)
  end(8.654, 2.823, -0.452, 0.038, 1.344, 0.073, 0xe8e7df)
  end(8.66, 3.216, 0.02, 0.05, 0.287, 2.05, 0x233237)
  b.beam(point(8.69, 2.103, 0.323), point(8.69, 2.267, 0.684), 0.025, rubber)
  b.beam(point(8.68, 2.268, 0.161), point(8.68, 2.268, 1.03), 0.033, rubber)
  end(8.644, 1.581, 0, 0.028, 0.278, 0.305, 0x106498)
  for (let i = 0; i < 3; i++)
    b.beam(
      point(8.669, 1.59 - 0.059 * i, 0.121),
      point(8.669, 1.68 - 0.059 * i, -0.113),
      0.022,
      0x90d2a5,
    )
  end(8.132, 0.624, 0, 0.24, 0.709, 1.37, rubber)
  end(8.481, 0.651, 0, 0.57, 0.256, 0.476, 0x2f383e)
  end(8.807, 0.642, 0, 0.107, 0.155, 0.339, 0x576567)
  const face = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    text: string,
    bg: string,
    fg: string,
    bright: number,
  ) => label(group, point(x, y, z), w, h, (-f * Math.PI) / 2, text, '', bg, fg, bright)
  face(8.691, 3.227, 0.306, 1.17, 0.248, destination.split('').join(' '), '#202d31', '#ffb653', 1.1)
  face(8.691, 3.227, -0.744, 0.489, 0.194, '2호선', '#202d31', '#b9de79', 0.87)
  const unit = destination === '양산' ? '27' : '25'
  face(8.65, 1.198, 0.779, 0.492, 0.133, (f === 1 ? '29' : '20') + unit, '#c9ceca', '#293439', 0.12)
}
