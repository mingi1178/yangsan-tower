import * as T from 'three'
import type { Point } from '../model'
import { Batch, surface, TAU } from './batch'

export function parkedCycles(slots: T.Matrix4[], low: boolean, name: string) {
  const cycle = new Batch()
  for (const dir of [-1, 1]) {
    const hub: Point = [0.514 * dir, 0.334, 0]
    const n = low ? 9 : 14
    const at = (i: number): Point => [
      hub[0] + Math.cos((TAU * i) / n) * 0.314,
      hub[1] + Math.sin((TAU * i) / n) * 0.314,
      0,
    ]
    for (let j = 0; j < n; j++) {
      cycle.beam(at(j), at(j + 1), 0.047, 0x272b2e)
      if (!low && j % 2 === 0) cycle.beam(hub, at(j), 0.009, 0x79878a)
    }
    cycle.beam(hub, [0, 0.315, 0], 0.045, 0x454b4f)
    cycle.beam(hub, [dir > 0 ? 0.36 : -0.19, 0.73, 0], 0.054, 0xc4cbcb)
  }
  cycle.beam([-0.204, 0.816, 0], [0, 0.319, 0], 0.061, 0x464747)
  cycle.beam([-0.199, 0.682, 0], [0.373, 0.732, 0], 0.067, 0x468388)
  cycle.beam([0, 0.319, 0], [0.371, 0.693, 0], 0.058, 0x426a81)
  cycle.beam([0.347, 0.913, 0], [0.371, 0.693, 0], 0.048, 0xb9bfc0)
  cycle.box(0.344, 0.925, 0, 0.043, 0.064, 0.439, 0x292927)
  cycle.box(-0.204, 0.823, 0, 0.26, 0.071, 0.147, 0x363630)
  const bikes = new T.InstancedMesh(cycle.geometry(false), surface(), slots.length)
  bikes.name = name
  slots.forEach((m, i) => bikes.setMatrixAt(i, m))
  bikes.castShadow = !low
  return bikes
}
