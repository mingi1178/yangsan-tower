import * as T from 'three'
import type { Point, Height } from '../model'
import { Batch, surface, clamp, lerp } from './batch'
import { move, signedYaw, strip } from './transport'

type Approach = {
  id: number
  w: number
  lanes: number
  /** Lanes left of the way out, when the two groups differ. */
  left?: number
  fade: number
  points: Point[]
  piers: number[]
  open: number[]
}

/** Join the inner roadway to the regional pavement. Both the guideway
 * approach and these decks belong to the perspective-only group. */
export function edgeways(host: T.Group, height: Height, raw: ArrayBuffer, night: { value: number }) {
  const routes: Approach[] = JSON.parse(new TextDecoder().decode(raw))
  const civil = new Batch(),
    lines = new Batch(),
    lamps = new Batch()
  for (const { id, w, lanes, left, fade, points, piers, open } of routes) {
    const south = id === 305952967 || id === 305952968
    const paired = id === 170417861
    const fly = id === 1177509841
    const max = points.length - 1
    const pave = points.map(([x, y, z], i): Point => {
      const t = clamp((i / max - fade) / (1 - fade), 0, 1)
      const valley = height(x, z)
      const m = lerp(y, valley + 0.18, t * t * (3 - 2 * t))
      return [x, Math.max(m, valley + Math.min(0.31, t * 1.12)), z]
    })
    const at = (j: number, y: number, r = 0) =>
      move(pave[j], signedYaw(pave[Math.max(0, j - 1)], pave[Math.min(max, j + 1)]), 0, y, r)
    strip(civil, pave, w, 0, 0, south ? 0x62686b : 0x737674)
    const paint = 0xe3e0ce
    for (let i = 1; i <= max; i++) {
      const tip = pave[i],
        prev = pave[i - 1]
      const above = tip[1] - height(tip[0], tip[2])
      const viaduct = above > 2.84
      const cut = viaduct ? 1.747 : Math.max(0.43, above + 0.73)
      // One top surface only. A second pale slab directly underneath
      // produced depth stripes hundreds of metres from the camera.
      const beam = viaduct ? w * 0.387 : w * 0.496
      const soffit = fly ? 0xa6a7a3 : 0x9ca29e
      for (const side of [-1, 1]) {
        const lip = side * w * 0.5,
          r = side * beam
        const face = (h0: number, x0: number, h1: number, x1: number, c: number) =>
          civil.quad(at(i - 1, h0, x0), at(i - 1, h1, x1), at(i, h1, x1), at(i, h0, x0), c)
        face(-0.439, lip, 0, lip, 0xbdbdb7)
        face(-0.439, r, -0.439, lip, 0x92948d)
        face(-cut, r, -0.439, r, soffit)
      }
      if (viaduct)
        civil.quad(
          at(i - 1, -cut, -beam),
          at(i - 1, -cut, beam),
          at(i, -cut, beam),
          at(i, -cut, -beam),
          0x888b85,
        )
      for (const side of [-1, 1]) {
        // Bit 1 opens the +side parapet, bit 2 the -side one (a deck inside another opens both).
        const bit = side > 0 ? 1 : 2
        if (open[i] & bit || open[i - 1] & bit) continue
        const offset = side * (w / 2 - 0.124)
        const a = at(i - 1, 0, offset),
          b = at(i, 0, offset)
        civil.line(a, b, 0.274, 0.761, 0xc4c3b9)
        lines.line(at(i - 1, 0.755, offset), at(i, 0.755, offset), 0.31, 0.074, 0xa6a9a4)
        const shoulder = side * (w / 2 - 0.423)
        lines.line(at(i - 1, 0.042, shoulder), at(i, 0.042, shoulder), 0.143, 0, paint)
      }
      for (let j = 1; j < lanes; j++) {
        const center = paired && j === (left ?? lanes / 2)
        if (!center && i % 2 === 0) continue
        const r = (j / lanes - 0.5) * (w - 0.744)
        lines.line(
          at(i - 1, 0.043, r),
          at(i, 0.043, r),
          center ? 0.213 : 0.138,
          0,
          center ? 0xe7b53d : paint,
        )
      }
      if (piers.includes(i) && above > 3.415) {
        const a = signedYaw(prev, tip)
        civil.cylinder(...at(i, -above - 1.34), 1.121, above - 0.41, 0xb4b6b3, 10, 0.979)
        civil.box(...at(i, -1.985), 2.233, 0.781, w * 0.834, 0xadb2ae, a)
        civil.box(...at(i, -2.487), 2.084, 0.288, w * 0.562, 0x9ea39f, a)
        civil.cylinder(...at(i, -2.816), 1.193, 0.57, 0xafb4b4, 10, 1.81)
      }
      // Avoid the high crossing and the noses of the merging slip roads.
      if (
        i % 7 === 3 &&
        !open[i] &&
        i < max - 3 &&
        (fly || Math.hypot(tip[0] - 1126, tip[2] + 585) > 44)
      ) {
        const a = signedYaw(prev, tip)
        const side = id === 1177509830 || id === 305952968 ? -1 : 1
        const p = at(i, 0.53, side * (w * 0.5 - 0.142))
        const q = move(p, a, 0, 7.46, -1.916 * side)
        lines.cylinder(...p, 0.114, 7.19, 0x626e71, 7, 0.073)
        lines.beam(move(p, a, 0, 7.091, 0), q, 0.12, 0x666d72)
        lines.box(...q, 0.418, 0.164, 1.16, 0x566570, a)
        lamps.box(...move(q, a, 0, -0.117, 0), 0.371, 0.087, 1.091, 0xffe1ac, a)
      }
    }
  }
  civil.add(host, surface(), 'outer-decks', false)
  lines.add(
    host,
    surface({ polygonOffset: true, polygonOffsetFactor: -0.43, polygonOffsetUnits: -1.7 }),
    'outer-deck-trim',
    false,
  )
  const material = surface()
  material.onBeforeCompile = (s) => {
    s.uniforms.nightLevel = night
    s.fragmentShader =
      'uniform float nightLevel;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        'outgoingLight+=nightLevel*diffuseColor.rgb*2.5;\n#include <opaque_fragment>',
      )
  }
  lamps.add(host, material, 'outer-deck-lamps', false)
}
