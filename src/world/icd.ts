import type { Building } from '../model'
import { type Kit, type Wall, patch, steel, shade } from './buildingKit'
import { icdVolumes } from './icdSite'

const marine = 0x24457b,
  pale = 0xcacfd3
export function depot(k: Kit, b: Building) {
  const main = b.finish!.style === 'icd-main'
  const office = b.finish!.style === 'icd-wing'
  const { bar, windows, detail, solid } = k
  for (const [index, block] of (main ? icdVolumes(b) : [b]).entries()) {
    const { walls, top, angle, at, w, d } = k.mass(block, office ? 0xd9e1e1 : 0xc4c5bf)
    const dock = index === 1
    for (const f of walls) {
      const y = k.base(f)
      const front = Math.cos(f.angle - angle) > 0.94
      const flank = Math.sin(f.angle - angle) > 0.94
      const rear = Math.cos(f.angle - angle) < -0.94
      if (main && front && !dock) {
        // A high transom clears the projecting lower roof.
        windows(f, 1, f.w - 1, y + 7.605, y + 8.865, 11, 0.07, pale)
        continue
      }
      if (dock && rear) continue
      patch(solid, f, 0, f.w, y - 0.36, y + 0.782, 0.021, marine)
      patch(solid, f, 0, f.w, top - 0.414, top + 0.037, 0.041, marine)
      patch(detail, f, 0, f.w, y + 3.17, y + 3.455, 0.044, 0x3b6e9b)
      for (let v = y + 0.864; v < top - 0.489; v += 0.363)
        patch(detail, f, 0, f.w, v, v + 0.022, 0.031, 0x90989d)
      for (const x of [0.147, f.w - 0.147])
        bar(f, x, (y + top) * 0.5, 0.079, 0.153, top - y, 0.166, steel)
      if (office) {
        const bays = Math.max(1, Math.floor(f.w / 3.21))
        for (let j = 0; j < bays; j++) {
          const u = ((j + 0.5) * f.w) / bays
          for (const t of [0, 1]) {
            if (!t && (front || flank) && j === 0) {
              patch(detail, f, u - 0.743, u + 0.743, y, y + 2.592, 0.074, 0x456578)
              windows(f, u - 0.642, u + 0.642, y + 1.04, y + 2.322, 2, 0.169, steel)
              canopy(f, u, 2.688, 2.03)
            } else if (f.w > 2.32)
              windows(
                f,
                u - 0.865,
                u + 0.865,
                y + 1.094 + t * 3.41,
                y + 2.322 + t * 3.41,
                2,
                0.134,
                pale,
              )
          }
        }
        continue
      }
      if (front || (!dock && flank)) {
        const count = dock ? 3 : front ? 1 : main ? 3 : 2
        const step = f.w / count
        for (let j = 0; j < count; j++) {
          const u = (j + 0.5) * step
          const size = Math.min(4.71, step - 1.16)
          k.shutter(f, u, y, size, dock ? 4.35 : 5.257)
          canopy(f, u, dock ? 4.62 : 5.56, size + 0.55)
          for (const side of [-1, 1]) {
            const p = u + side * (size / 2 + 0.217)
            for (let v = 0; v < 6; v++)
              bar(f, p, y + 0.157 + v * 0.258, 0.229, 0.202, 0.26, 0.243, v % 2 ? 0x383940 : 0xfbb540)
          }
        }
      }
      if (!dock)
        windows(
          f,
          0.594,
          f.w - 0.594,
          top - 1.777,
          top - 0.704,
          Math.ceil(f.w / 2.2),
          0.119,
          pale,
          0x53717e,
        )
      if (rear || (!front && !flank))
        for (let r = 1.5; r < f.w - 1.13; r += 3.65) {
          bar(f, r, y + 2.444, 0.183, 1.36, 0.848, 0.324, 0x68777c)
          for (let j = 0; j < 7; j++)
            patch(
              detail,
              f,
              r - 0.636,
              r + 0.636,
              y + 2.12 + j * 0.103,
              y + 2.156 + j * 0.103,
              0.37,
              steel,
            )
        }
    }
    if (!office) {
      const roof = block.h
      const point = (u: number, v: number) =>
        at(u, roof - Math.abs(1 - (v * 2) / d) * (block.finish!.rise ?? 0) + 0.017, v)
      for (let u = 0.28; u < w - 0.19; u += 0.83) {
        for (const v of [0, d])
          detail.beam(point(u, v), point(u, d * 0.5), 0.062, dock || main ? 0x577fa4 : 0xa4b2bf)
      }
      solid.box(...at(w / 2, roof + 0.051, d / 2), w + 0.14, 0.138, 0.332, steel, angle)
    }
    if (dock) {
      solid.box(...at(w + 2.811, top - 0.357, d / 2), 5.729, 0.217, d + 0.13, 0xd0d6d7, angle)
      for (const v of [0.221, d - 0.221]) {
        const h = top - 0.394,
          p = at(w + 5.384, 0, v)
        const floor = k.height(p[0], p[2])
        solid.box(...at(w + 5.384, (h + floor) / 2, v), 0.21, h - floor, 0.21, shade, angle)
        k.obstacles.add('post', at(w + 5.33, floor, v), at(w + 5.448, floor, v), 0.25, 0, h - floor)
      }
      k.obstacles.add('canopy', at(w, top, d / 2), at(w + 5.68, top, d / 2), d, -0.483, -0.243)
    }
  }

  function canopy(f: Wall, u: number, h: number, width: number) {
    const y = k.base(f)
    bar(f, u, y + h, 0.654, width, 0.174, 1.421, marine)
    for (const side of [-1, 1]) {
      const x = u + side * (width / 2 - 0.201)
      detail.beam(f.at(x, y + h + 0.523, 0.062), f.at(x, y + h, 1.25), 0.054, steel)
    }
    k.lights.box(...f.at(u, y + h - 0.113, 0.865), 1.314, 0.098, 0.138, 0xffeed2, f.angle)
    k.entranceGlow(f, u, 3.717, 0xffefd7)
  }
}
