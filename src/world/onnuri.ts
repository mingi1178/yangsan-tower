import type { Building } from '../model'
import { frame } from './architecturalKit'
import { type Kit, type Wall, patch, wallAt, shade, steel } from './buildingKit'
import { doorPair } from './commerce'
import { planFor } from './roofProfile'

/** One register entry. Dimension the auditorium, stairs and classrooms
 * independently from the joined plan, even where it crosses the map edge. */
export function onnuri(k: Kit, b: Building) {
  const plan = planFor(b)
  const [x, , z] = plan.at(32, 0, 19.8)
  const { box, at } = frame(k.solid, x, z, plan.angle)
  const { windows, bar } = k
  const pale = 0xf1efe6,
    ash = 0xc6c9cb,
    navy = 0x1b3549,
    azure = 0x215478
  const y = b.h - 26.1
  const side = (u: number, v: number, end: number, w: number) => wallAt(at(u, 0, v), at(end, 0, w))
  const solid = (
    l: number,
    r: number,
    a: number,
    d: number,
    top: number,
    color: number,
    base = b.base,
  ) => box((l + r) / 2, (base + top) / 2, (a + d) / 2, r - l, top - base, d - a, color)
  const curtain = (f: Wall, lo: number, hi: number, cols: number, rows: number) => {
    patch(k.solid, f, -0.05, f.w + 0.05, lo - 0.2, hi + 0.17, 0.05, navy)
    const pitch = (hi - lo) / rows
    for (let i = 0; i < rows; i++) {
      const h = lo + i * pitch
      windows(f, 0, f.w, h, h + pitch - 0.145, cols, 0.128, navy, i % 3 ? azure : 0x173e5b)
    }
    for (let i = 0; i <= cols; i++)
      bar(f, (f.w * i) / cols, (hi + lo) / 2, 0.135, 0.074, hi - lo + 0.28, 0.094, navy)
  }
  // Gable of the large hall and the lower strip of skylights facing the yard.
  solid(-26, 22.5, -13.85, 9.4, b.h - 3.06, 0xd8d8d3)
  solid(-14.42, 22.5, -13.86, 4.19, b.h - 0.63, pale, b.h - 3.15)
  const ridge = -4.82
  for (const v of [-13.95, 4.28]) {
    const point = (u: number, h: number, t: number) => at(u, b.h + h, t)
    const a = point(-14.6, -0.56, v),
      c = point(22.66, -0.56, v),
      p = point(22.66, 0, ridge),
      q = point(-14.6, 0, ridge)
    k.solid.quad(a, c, p, q, 0xd6a16b)
    k.solid.quad(at(-14.6, b.h - 0.83, v), at(22.66, b.h - 0.83, v), c, a, steel)
    for (let i = 0; i <= 24; i++) {
      const u = -14.6 + (37.26 * i) / 24
      k.detail.beam(point(u, -0.56, v), point(u, 0, ridge), 0.052, 0xb2845c)
    }
  }
  for (const u of [-14.48, 22.52]) {
    for (const v of [-13.87, 4.22])
      k.solid.quad(
        at(u, b.h - 0.78, v),
        at(u, b.h - 0.55, v),
        at(u, b.h, ridge),
        at(u, b.h - 0.78, ridge),
        pale,
      )
  }
  const gallery = side(-14.25, 9.4, 14.95, 9.4)
  for (let i = 0; i < 5; i++) {
    const l = 1.12 + i * 5.76
    for (let j = 0; j < 3; j++) {
      const u = l + j * 1.29
      windows(gallery, u, u + 0.73, y + 10.6, y + 17.38, 1, 0.142, steel, navy)
      bar(gallery, u + 0.365, y + 14, 0.164, 0.767, 0.13, 0.089, steel)
    }
    for (const h of [1.13, 5.52]) windows(gallery, l - 0.47, l + 4.67, y + h, y + h + 2.06, 4)
    box(-11.1 + 5.84 * i, b.h - 2.9, 6.98, 4.6, 0.35, 2.35, shade)
    for (let j = 0; j < 4; j++)
      box(-12.78 + 5.84 * i + j * 1.12, b.h - 2.69, 6.98, 1.028, 0.102, 2.15, 0x96b5c4)
  }
  for (const h of [0.65, 4.58, 8.61, 18.94, 22.88])
    bar(gallery, gallery.mid, y + h, 0.12, gallery.w, 0.22, 0.31, ash)
  for (const f of [side(22.5, -13.85, -14.4, -13.85), side(22.5, 9.4, 22.5, -13.85)]) {
    for (let i = 0; i < 4; i++) {
      const pos = ((i + 0.5) * f.w) / 4
      for (const h of [1.18, 5.7, 11.5])
        windows(f, pos - 1.83, pos + 1.83, y + h, y + h + (h > 10 ? 5 : 1.86), 3)
    }
  }

  // Blue glass wraps the stairs on each side of the bell tower.
  solid(-32, -14.4, -19.8, -8.8, b.h - 1, ash)
  solid(-26.17, -14.43, -3.18, 9.44, b.h - 1.47, pale, y + 8.4)
  for (const f of [
    side(-32, -19.8, -32, -8.8),
    side(-32, -8.8, -26.03, -8.8),
    side(-26, -19.8, -32, -19.8),
  ])
    curtain(f, y + 0.46, b.h - 1.34, Math.round(f.w / 1.52), 10)
  curtain(side(-26.17, -3.18, -26.17, 9.44), y + 10.12, b.h - 3.3, 9, 6)
  curtain(side(-26.17, 9.44, -14.43, 9.44), y + 10.12, b.h - 3.3, 8, 6)
  for (let j = 0; j < 7; j++)
    windows(
      side(-26.17, -3.18, -26.17, 9.44),
      0.64 + j * 1.61,
      1.42 + j * 1.61,
      b.h - 2.87,
      b.h - 1.96,
      1,
      0.067,
      ash,
      navy,
    )
  const lobby = side(-26, -3, -26, 9.4)
  curtain(lobby, y + 0.3, y + 8.16, 8, 4)
  doorPair(k, lobby, lobby.mid, y + 0.13, 0.25)
  bar(lobby, lobby.mid, y + 3.587, 1.45, 7.34, 0.32, 3.29, ash)
  k.entranceGlow(lobby, lobby.mid)
  const name = side(-26, 9.4, -14.4, 9.4)
  windows(name, 1.02, 10.74, y + 2.45, y + 4, 7)
  patch(k.name('양산온누리교회', '#e8e8e4', '#1b3449'), name, 1.31, 10.19, y + 6.21, y + 7.92, 0.072)

  solid(-27.7, -21.4, -8.81, -3.21, b.h + 5.92, pale)
  solid(-26.9, -21.65, -8.53, -3.46, b.h + 13.18, pale, b.h + 5.87)
  const label = k.art.panel(40, 224, (c) => {
    c.fillStyle = '#1e3553'
    c.font = 'bold 34px system-ui,sans-serif'
    Array.from('온누리교회').forEach((s, i) => c.fillText(s, 20, 25 + 43.3 * i))
  })
  for (const f of [side(-26.9, -8.53, -26.9, -3.46), side(-26.9, -3.46, -21.65, -3.46)])
    patch(label, f, f.mid - 0.72, f.mid + 0.72, b.h + 6.3, b.h + 13, 0.04)
  for (const target of [k.solid, k.lights]) {
    const m = frame(target, x, z, plan.angle)
    const d = target === k.solid ? 0.29 : 0.31
    m.box(-24.3, b.h + 17.42, -5.8, d, 8.24 + d, d, pale)
    m.box(-24.3, b.h + 18.96, -5.8, d + 0.045, d, 4.52 + d, pale)
  }

  // The classrooms are linked on the two lower levels.
  solid(15, 22.5, 9.39, 13.01, y + 9.52, ash)
  curtain(side(15, 9.4, 15, 13), y + 0.29, y + 9.29, 3, 5)
  curtain(side(22.5, 13, 22.5, 9.4), y + 0.29, y + 9.29, 3, 5)
  solid(11, 22.5, 13, 28.74, b.h - 1.02, pale)
  solid(11.01, 18.65, 28.73, 31.35, y + 3.57, ash)
  doorPair(k, side(11.01, 31.35, 18.65, 31.35), 4.02, y + 0.17)
  const vestibule = side(11.01, 31.35, 18.65, 31.35)
  bar(vestibule, vestibule.mid, y + 3.54, 0.33, 7.83, 0.31, 1.16, steel)
  windows(vestibule, 0.28, 2.33, y + 0.48, y + 2.51, 2)
  windows(vestibule, 5.71, 7.28, y + 0.48, y + 2.51, 2)
  k.entranceGlow(vestibule, vestibule.mid, 2.47)
  const west = side(11, 13, 11, 28.74)
  for (const f of [
    west,
    side(11, 28.74, 22.5, 28.74),
    side(22.5, 28.74, 22.5, 13),
    side(22.5, 13, 11, 13),
  ]) {
    bar(f, f.mid, b.h - 0.98, 0, f.w + 0.21, 0.69, 0.25, ash)
    for (let i = 0; i < 6; i++) {
      if (i === 0 && f.w < 13) continue
      const h = y + 1.21 + i * 4.01
      const start = f.w * 0.56
      if (i > 1)
        for (let j = 0; j < 3; j++)
          windows(f, 0.98 + (j * start) / 3.52, 1.86 + (j * start) / 3.52, h, h + 1.91, 1)
      windows(f, i > 1 ? start : 0.69, f.w - 0.216, h, h + 1.77, i > 1 ? 4 : 10, 0.113, steel, navy)
    }
  }
}
