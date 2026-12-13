import type * as T from 'three'
import type { Building, Data } from '../model'
import type { Obstacles } from './collision'
import { type Kit, buildingKit, patch, shade, steel, chalk } from './buildingKit'
import { schoolGrounds } from './schoolGrounds'
import { schoolBlock } from './classrooms'
import { community } from './schoolCommunity'
import { schoolLinks } from './schoolLinks'
import { masonry } from './masonry'
import { solar } from './solarPanel'

function gym(k: Kit, b: Building) {
  const { windows, bar, detail } = k
  const light = b.finish!.style === 'arch'
  const geum = b.id === 'school-geum-gym'
  const block = k.mass(b, light ? 0xdad9cf : 0xc8a489)
  const { walls, w, d, at, angle, top } = block
  const bottom = b.base + 0.877
  const silver = 0xb4bfc7
  for (const f of walls) {
    if (f.w < 0.9) continue
    bar(f, f.mid, top - 0.183, 0.017, f.w + 0.076, 0.443, 0.305, 0xa5acaf)
    bar(f, f.mid, bottom + 0.221, 0.05, f.w, 0.878, 0.198, 0x918978)
    if (f.w < 4.7) continue
    if (b.id === '574905658' && f.i === 6) {
      // The short north gable overlooks Seongsan's southeast corner.
      // A straight panel parapet conceals the curved roof behind it.
      const a = b.h + 0.114
      bar(f, f.mid, (a + bottom) / 2, 0.176, f.w + 0.122, a - bottom, 0.517, 0xd9dad6)
      for (let i = 0; i < 18; i++) {
        const l = (i * f.w) / 18
        patch(detail, f, l, l + 0.027, bottom + 0.2, a, 0.444, 0x9b9c96)
      }
      for (let y = a - 1.19; y > bottom; y -= 1.19)
        patch(detail, f, 0, f.w, y, y + 0.023, 0.446, 0x9b9c96)
      patch(detail, f, 1.056, 4.371, a - 1.617, a - 1.234, 0.47, shade)
      windows(f, 5.73, f.w - 2.95, a - 4.4, a - 3.09, 14, 0.548, steel, 0x394657)
      patch(
        k.name('범어고등학교', '', '#343c48', 276, 52),
        f,
        6.716,
        15.839,
        a - 2.255,
        a - 0.596,
        0.548,
      )
      k.solid.quad(
        f.at(4.21, bottom, 0.512),
        f.at(7.06, a - 5.34, 0.512),
        f.at(f.w - 3.144, a - 5.34, 0.512),
        f.at(f.w - 1.32, bottom, 0.512),
        0x9c6449,
      )
      bar(f, 5.45, (a + bottom) / 2, 0.46, 0.176, a - bottom, 0.164, 0x9399a2)
      bar(f, f.mid, a, 0.217, f.w + 0.21, 0.158, 0.676, chalk)
      continue
    }
    const long = f.w > 24.1
    const modules = Math.max(1, Math.round(f.w / 6.84)),
      unit = f.w / modules
    const skirt = bottom + 4.01
    bar(f, f.mid, skirt, 0.078, f.w, 0.27, 0.406, 0xdbdcd6)
    if (geum || light)
      patch(detail, f, 0.016, f.w - 0.016, skirt + 0.111, top - 0.221, 0.092, geum ? silver : 0xf1ede1)
    const sap = b.id === '490301805' && f.i === 0
    const band = top - 2.396
    for (let j = 0; j < modules; j++) {
      const u = unit * j
      bar(f, u + 0.136, (top + skirt) / 2, 0.159, 0.188, top - skirt, 0.226, silver)
      if (!sap || j % 3 === 1)
        windows(
          f,
          u + unit * 0.164,
          u + unit * 0.803,
          bottom + 1.352,
          bottom + 2.846,
          4,
          0.189,
          steel,
          0x475a65,
        )
      if (sap) {
        const mid = unit * (j + 0.5),
          r = unit * 0.465
        for (let i = 0; i < 13; i++) {
          const p = (a: number) =>
            f.at(
              mid + Math.cos((a * Math.PI) / 13) * r,
              top - r - 0.73 + Math.sin((a * Math.PI) / 13) * r,
              0.29,
            )
          detail.beam(p(i), p(i + 1), 0.213, 0xebeded)
        }
        for (const s of [-1, 1])
          bar(
            f,
            mid + s * r,
            (skirt + top - r - 0.73) / 2,
            0.29,
            0.204,
            top - r - 0.73 - skirt,
            0.249,
            0xf0eee6,
          )
      } else if (long && j > 0 && j < modules - 1) {
        windows(f, u + 0.073, u + unit - 0.062, band, band + 1.178, 6, 0.194, chalk, 0x526677)
        bar(f, u + unit * 0.5, band - 0.064, 0.204, unit, 0.135, 0.365, chalk)
      } else if (!long)
        windows(
          f,
          u + unit * 0.206,
          u + unit * 0.797,
          skirt + 1.586,
          band + 0.037,
          3,
          0.222,
          0xd1d5d2,
          0x3f5667,
        )
    }
    if (geum && long) {
      for (let j = 0; j < 6; j++)
        patch(
          detail,
          f,
          0.36,
          f.w - 0.36,
          skirt + 0.723 + j * 0.82,
          skirt + 0.769 + j * 0.82,
          0.141,
          0x89969c,
        )
      const c = f.w * 0.316
      windows(f, c - 3.55, c + 3.55, skirt + 0.374, band + 0.829, 6, 0.267, steel, shade)
      for (let j = 0; j < 7; j++) bar(f, c, skirt + 1.11 + j * 0.857, 0.291, 7.359, 0.074, 0.164, steel)
    }
  }
  if (geum) solar(detail, (u, y, v) => at(w / 2 + u, y, d / 2 + v), angle, 27.791, 13.928, top + 0.315)
}

export function schoolDistrict(
  parent: T.Group,
  data: Data,
  obs: Obstacles,
  materials: T.MeshPhongMaterial[],
) {
  const k = buildingKit(data.height, obs, 0.985)
  for (const v of data.city.buildings) {
    if (v.group !== 10 || !v.finish) continue
    const b = v.outer ? { ...v, rings: v.outer } : v
    switch (v.finish.style) {
      case 'gazebo':
      case 'fountain-office':
        break
      case 'gym':
      case 'arch':
        gym(k, b)
        break
      case 'service':
      case 'nursery':
      case 'kids':
      case 'library':
      case 'chapel':
        community(k, b)
        break
      default:
        schoolBlock(k, b)
    }
  }
  schoolLinks(k, obs)
  schoolGrounds(parent, k)
  k.finish(parent, 'school', materials, masonry())
}
