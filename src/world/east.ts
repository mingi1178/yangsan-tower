import type * as T from 'three'
import type { Building, Data } from '../model'
import type { Obstacles } from './collision'
import { type Kit, buildingKit, patch, steel, shade, basalt, chalk, wallAt } from './buildingKit'
import { rooftopPitches } from './futsal'
import { civic } from './civic'
import { yards } from './yards'
import { garage } from './autoShops'
import { shabu } from './driveThrough'
import { workshop } from './workshops'

function hub(k: Kit, b: Building) {
  const { bar, solid, detail, windows, shutter, base } = k
  const plan = k.mass(b, 0xededef)
  const { walls, at, top, angle } = plan
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, c: number) =>
    solid.box(...at(x, y, z), w, h, d, c, angle)
  for (const f of walls) {
    const face = f.i === 1,
      side = f.i === 3
    const ground = base(f)
    const h = top - ground
    const col = Math.round(f.w / 4.553)
    for (let j = 1; j < col; j++) {
      const x = (f.w * j) / col
      patch(detail, f, x - 0.041, x + 0.041, ground, top, 0.044, 0xa9b3bc)
      if ((j + f.i * 2) % 5 !== 1) {
        const y = top - 6.2 - ((j * 3 + f.i) % 6) * 2.44
        patch(detail, f, x - 0.56, x + 0.56, y, y + 2.38, 0.101, j % 2 ? 0xabb8c6 : 0xc6c9cb)
      }
    }
    for (let i = 1; i < 15; i++) {
      const y = top - (h * i) / 15
      patch(detail, f, 0.04, f.w - 0.04, y - 0.033, y + 0.033, 0.046, 0xbac1c6)
    }
    patch(solid, f, 0, f.w, b.base, ground + 1.5, 0.073, basalt)
    if (face || side) {
      const start = face ? f.w - 24 : 3.06
      const end = face ? f.w - 1.45 : 17.91
      patch(
        k.name('형지 양산물류센터', '', '#5f6775', 412, 48),
        f,
        start,
        end,
        top - 6.75,
        top - 4.02,
        0.21,
      )
      if (face) {
        patch(
          k.name('패션그룹형지', '', '#a54a4b', 265, 56),
          f,
          1.21,
          20.82,
          top - 7.86,
          top - 3.868,
          0.21,
        )
        for (const [j, t, c] of [
          [0, '패션라운지', '#bc4d44'],
          [1, '지펠리체', '#3b5b70'],
        ] as const) {
          patch(
            k.name(t, c, '#ffffff', 232, 56),
            f,
            1.44,
            16.52,
            ground + 11.4 + j * 5.37,
            ground + 15.52 + j * 5.37,
            0.245,
          )
        }
      }
    }
    if (f.i === 4 || face) {
      const n = face ? 8 : 6
      for (let j = 0; j < n; j++)
        shutter(f, (face ? 22.05 : 5.1) + j * 6.168, ground + 0.651, 4.978, 4.39)
      const length = 6.168 * n + 1.87,
        mid = (face ? 22.05 : 5.1) + 3.084 * (n - 1)
      bar(f, mid, ground + 0.46, 0.849, length, 1.15, 1.847, 0xacafb1)
      bar(f, mid, ground + 5.84, 1.244, length, 0.38, 2.756, 0xcfd4d1)
      for (let j = 0; j < n; j++) {
        const u = (face ? 22.05 : 5.1) + j * 6.168 - 2.88
        solid.beam(f.at(u, ground + 7.35, 0.077), f.at(u, ground + 6.03, 2.41), 0.068, basalt)
      }
      if (f.i === 4) {
        for (let i = 0; i < 5; i++) {
          for (let j = 0; j < 9; j++) {
            const x = 1.833 + 4.795 * j
            if ((i + j * 7) % 6 > 1)
              patch(
                k.glazing,
                f,
                x,
                x + 0.838,
                top - 5.75 - i * 5.18,
                top - 1.22 - i * 5.18,
                0.181,
                0x4b6177,
              )
          }
          windows(f, 47, 60, ground + i * 4.08 + 1.48, ground + i * 4.08 + 2.874, 10)
        }
        patch(
          k.name('패션그룹형지', '', '#8e383e', 284, 60),
          f,
          44.1,
          63.14,
          top - 7.61,
          top - 3.319,
          0.254,
        )
        patch(
          k.name('양산물류센터', '', '#495463', 224, 48),
          f,
          49.63,
          62.89,
          top - 10.64,
          top - 7.64,
          0.256,
        )
        for (const [u, message, bg, fg] of [
          [16.71, '패션 라운지', '#e7cf74', '#303c4d'],
          [23.06, '지펠리체', '#8e628e', '#fffefc'],
        ] as const) {
          const poster = k.art.panel(92, 322, (c) => {
            c.fillStyle = bg
            c.fillRect(0, 0, 92, 322)
            c.font = 'bold 42px sans-serif'
            c.fillStyle = fg
            ;[...message].forEach((g, j) => c.fillText(g, 46, 34 + 48 * j))
          })
          patch(poster, f, u, u + 5.55, top - 23.2, top - 2.77, 0.286)
        }
      }
    } else if (f.i === 0) {
      for (let i = 0; i < 4; i++)
        windows(f, 7, 73, ground + 6.4 * i + 3.8, ground + 6.4 * i + 5.13, 40, 0.101)
      bar(f, f.mid, top - 1.14, 0.229, f.w, 1.74, 0.56, 0xcd8756)
    } else {
      const n = Math.floor(f.w / 8.5)
      for (let i = 0; i < n; i++)
        windows(f, 3.9 + 8.5 * i, 8.5 * i + 7.67, ground + 1.54, ground + 3.225, 3)
      if (side) shutter(f, f.w - 4.93, ground, 4.93)
    }
    bar(f, f.mid, top - 0.132, 0.061, f.w, 0.67, 0.248, 0xd3d6d9)
  }
  box(28.2, top + 0.312, 76.21, 55.84, 0.611, 22.48, 0xe5e5e2)
  for (let j = 0; j < 44; j++) box(1.22 + 1.255 * j, top + 0.632, 76.21, 0.06, 0.071, 22.45, 0xbcc4c7)
  for (const x of [10.1, 26.6, 43.13]) {
    solid.cylinder(...at(x, top + 0.562, 76), 0.523, 0.822, steel, 10)
    solid.cylinder(...at(x, top + 1.36, 76), 0.748, 0.169, chalk, 10)
  }
  box(47.21, top + 2.43, 60, 8.54, 5.16, 8.55, 0xdcdfdc)
  box(47.21, top + 5.072, 60, 9.018, 0.174, 8.949, chalk)
  box(59.6, top + 1.531, 4.192, 24.3, 3.225, 7.864, 0xd4d3c4)
  for (let i = 0; i < 6; i++) box(50 + i * 3.55, top + 1.637, 8.146, 2.5, 1.73, 0.12, 0x436275)
  for (let j = 0; j < 11; j++) {
    for (const x of [80.09, 82.21]) {
      const z = 12 + j * 6.129
      box(x, top + 0.48, z, 1.355, 1.049, 1.68, 0xb5bdc2)
      detail.cylinder(...at(x, top + 1.016, z), 0.491, 0.044, shade, 10)
    }
  }
  rooftopPitches(k, plan, top)
}

function lounge(k: Kit, b: Building) {
  const { at, angle, top, walls, w, d } = k.mass(b, 0xe2e3df)
  const { base, windows, bar, solid } = k
  const brass = 0xab784e
  for (const f of walls) {
    const y = base(f),
      end = top - 7.61
    const front = f.i === 1 || f.i === 2
    for (let i = 0; i < 2; i++) {
      windows(
        f,
        0.12,
        f.w - 0.12,
        y + 4.19 * i + 0.18,
        y + 4.19 * (i + 1) - 0.13,
        Math.round(f.w / 1.638),
        0.171,
        basalt,
        0x52727c,
      )
      bar(f, f.mid, y + 4.19 * (i + 1), 0.174, f.w, 0.293, 0.419, 0x849398)
    }
    const h = (end - y - 8.37) / (b.levels - 3)
    for (let j = 0; j < b.levels - 3; j++) {
      const fy = y + 8.37 + j * h
      for (let i = 0; i < 6; i++) {
        const x = (f.w * i) / 6 + 0.169
        windows(f, x, x + f.w * 0.089, fy + 0.633, fy + h - 0.431, 2, 0.106, basalt, 0x365367)
        bar(f, x + f.w * 0.097, fy + h * 0.5, 0.135, 0.208, h, 0.281, steel)
      }
      bar(f, f.mid, fy, 0.11, f.w, 0.356, 0.33, 0xababaa)
    }
    bar(f, f.mid, end + 3.38, 0.631, f.w + 1.05, 6.77, 1.42, brass)
    windows(f, 1.05, f.w - 6.93, end + 0.51, top - 2.064, 18, 1.384, 0x939c9b, 0x869799)
    bar(f, f.mid, top + 0.835, 0.746, f.w + 1.91, 0.549, 1.548, brass)
    for (const x of [0.118, f.w - 6.53, f.w - 0.244])
      bar(f, x, top - 0.24, 0.784, 0.286, 2.245, 1.424, brass)
    if (!front) continue
    bar(f, f.mid, y + 4.13, 0.538, 16.92, 0.964, 0.915, 0x43474c)
    patch(k.name('Fashion Lounge', '#363e43'), f, f.mid - 7.8, f.mid + 7.8, y + 3.596, y + 4.654, 1.027)
    patch(
      k.name('형지', '', '#6b3335', 134, 61),
      f,
      f.w - 6.14,
      f.w - 0.676,
      top - 4.261,
      top - 1.911,
      1.404,
    )
    for (const s of [-1, 1]) bar(f, f.mid + s * 2.514, y + 1.77, 0.32, 0.166, 3.55, 0.616, basalt)
  }
  solid.box(...at(w * 0.277, top + 1.337, d * 0.53), 6.7, 2.721, 12.12, 0xcccfc8, angle)
  for (let i = 0; i < 5; i++) {
    solid.box(...at(w * 0.49, top + 0.82, 6.2 + i * 3.81), 2.174, 1.653, 2.55, steel, angle)
    solid.cylinder(...at(w * 0.49, top + 1.68, 6.2 + i * 3.81), 0.818, 0.121, shade, 12)
  }
}

function postOffice(k: Kit, b: Building) {
  const plan = k.mass(b, 0xdad9cc)
  const { top, at, walls, angle } = plan
  const { solid, detail, base, windows, bar, shutter } = k
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, c: number) =>
    solid.box(...at(x, y, z), w, h, d, c, angle)
  // Three higher sides surround the inset flat roof and dark service deck.
  box(55.26, top + 1.61, 7.36, 88.62, 3.229, 13.114, chalk)
  box(34.73, top + 0.094, 31.16, 50.81, 0.135, 25.54, 0x719787)
  box(43.24, top + 0.256, 49.31, 83.21, 0.51, 8.401, 0x76776d)
  for (let i = 0; i < 16; i++) box(4.115 + i * 5.168, top + 0.533, 49.31, 0.078, 0.064, 8.05, 0xa8b4ae)
  box(73.772, top + 0.213, 28.22, 22.631, 0.411, 32.11, 0x696e6b)
  box(30, top + 0.116, 30.51, 37.95, 0.196, 22.04, 0x63856b)
  for (let i = 0; i < 3; i++) {
    const x = 25 + i * 15.13
    box(x, top + 3.47, 5.66, 3.74, 0.412, 3.41, 0x4b5654)
    box(x, top + 3.722, 5.66, 2.84, 0.101, 2.59, 0x657674)
  }
  for (let j = 0; j < 2; j++) {
    const z = 31.72 + j * 6.11
    solid.cylinder(...at(55.421, top + 0.151, z), 2.192, 2.632, 0xc8c6b8, 18, 1.978)
    solid.cylinder(...at(55.421, top + 2.8, z), 1.697, 0.19, 0x657375, 18)
    detail.cylinder(...at(55.421, top + 3.017, z), 0.58, 0.27, chalk, 12)
  }
  for (const f of walls) {
    const y = base(f)
    const dock = f.i === 5
    if (f.w < 7.64) continue
    bar(f, f.mid, y + 0.24, 0.056, f.w, 0.95, 0.194, basalt)
    if (dock) {
      const n = 10
      for (let j = 0; j < n; j++) shutter(f, f.w * 0.5 + (j - 4.5) * 6.76, y + 0.95, 4.49, 4.14)
      bar(f, f.mid, y + 0.42, 1.25, f.w - 2.12, 1.095, 2.61, 0xa4a9a8)
      bar(f, f.mid, y + 5.43, 1.98, f.w - 2, 0.41, 4.09, basalt)
      for (let i = 0; i <= n; i++) {
        const x = f.mid + (i - 5) * 6.76
        if (i < n) {
          k.lights.box(...f.at(x + 3.38, y + 5.188, 3.344), 2.31, 0.082, 0.325, 0xffedd3, f.angle)
          k.pool(
            (u, v) => {
              const [px, , pz] = f.at(x + 3.38 + u, 0, 5.2 + v)
              return [px, k.height(px, pz) + 0.096, pz]
            },
            4.958,
            4.73,
            0xefd4b6,
            0.213,
          )
        }
        solid.beam(f.at(x, y + 6.77, 0.09), f.at(x, y + 5.581, 3.7), 0.123, steel)
      }
      windows(f, 2.73, f.w - 3.11, y + 6.68, y + 7.71, Math.round(f.w / 2.7))
    } else {
      const n = Math.max(2, Math.round(f.w / 2.31))
      for (let j = 0; j < 2; j++)
        windows(f, 1.154, f.w - 1.154, y + 1.231 + j * 4.07, y + 2.982 + j * 4.07, n)
      if (f.i === 4 || f.i === 1) {
        const title = k.name('부산국제우체국', '#b53532', '#fffbf5', 452, 48)
        const end = Math.min(f.w - 1, 23.44)
        bar(f, end - 9.15, top - 0.826, 0.158, 18.952, 1.943, 0.39, 0xab302c)
        patch(title, f, end - 18.21, end, top - 1.662, top + 0.132, 0.404)
        if (f.i === 4) {
          k.lights.box(...f.at(11.27, y + 3.335, 2.41), 8.25, 0.087, 0.129, 0xfff8e6, f.angle)
          k.pool(
            (u, v) => {
              const [px, , pz] = f.at(11.27 + u, 0, 3.884 + v)
              return [px, k.height(px, pz) + 0.12, pz]
            },
            7.19,
            3.87,
            0xffeec5,
            0.27,
          )
          windows(f, 7, 15.281, y, y + 3.32, 6, 0.347)
          bar(f, 11.27, y + 3.584, 1.37, 9.71, 0.42, 2.897, 0xb83732)
        }
      }
    }
  }
  const east = wallAt(at(99.651, 0, 13.84), at(99.651, 0, 0.83))
  windows(east, 1.1, 12.1, top + 0.974, top + 2.35, 6)
}

export function eastDistrict(
  parent: T.Group,
  data: Data,
  obstacles: Obstacles,
  materials: T.MeshPhongMaterial[],
) {
  const k = buildingKit(data.height, obstacles)
  for (const b of data.city.buildings) {
    if (!b.finish) continue
    if (b.group === 8) {
      civic(k, b)
      continue
    }
    if (b.group !== 7) continue
    switch (b.finish.style) {
      case 'service-wing':
        garage(k, b)
        break
      case 'shabu':
        shabu(k, b)
        break
      case 'hub':
        hub(k, b)
        break
      case 'lounge':
        lounge(k, b)
        break
      case 'post':
        postOffice(k, b)
        break
      default:
        workshop(k, b)
    }
  }
  yards(k, data.city)
  k.finish(parent, 'east', materials)
}
