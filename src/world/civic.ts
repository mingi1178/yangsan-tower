import type { Building, Point } from '../model'
import { type Kit, type Wall, basalt, chalk, shade, steel, patch } from './buildingKit'
import { frame, railing } from './architecturalKit'
import { solar } from './solarPanel'
import { memorial } from './memorial'

const linen = 0xd7d5ca,
  tile = 0xb6b5ae,
  blue = 0x34556d
function vestibule(
  k: Kit,
  f: Wall,
  x: number,
  span: number,
  name: string,
  accent: number,
  depth = 2.61,
) {
  const { bar, windows, base } = k
  const y = base(f, x)
  const w = span * 0.5
  const sign = Math.min(span - 0.3, 1.034 * name.length + 0.74)
  windows(f, x - w, x + w, y + 0.081, y + 3.149, Math.round(span / 1.18), 0.247, shade, 0x234255)
  for (const s of [-1, 1]) {
    bar(f, x + 1.31 * s, y + 1.461, 0.286, 0.141, 2.941, 0.26, steel)
    bar(f, x + 0.265 * s, y + 1.375, 0.445, 0.055, 0.748, 0.089, chalk)
    const pt = f.at(x + (w - 0.226) * s, y - 0.581, depth - 0.232)
    k.solid.cylinder(...pt, 0.158, 3.62, 0xb4b8b6, 10)
    bar(f, x + s * 1.051, y + 2.993, depth - 0.729, 1.28, 0.089, 0.169, 0xc1c6c4)
    k.lights.box(
      ...f.at(x + s * 1.051, y + 2.934, depth - 0.729),
      1.19,
      0.071,
      0.145,
      0xfff5db,
      f.angle,
    )
  }
  bar(f, x, y + 3.412, depth / 2, span + 0.257, 0.897, depth + 0.042, accent)
  bar(f, x, y + 3.948, depth / 2, span + 0.451, 0.187, depth + 0.198, steel)
  patch(
    k.name(name, '', '#ffffff', 330, 34),
    f,
    x - sign * 0.5,
    x + sign * 0.5,
    y + 3.026,
    y + 3.858,
    depth + 0.071,
  )
  k.obstacles.add('canopy', f.at(x - w, y, depth / 2), f.at(x + w, y, depth / 2), depth, 2.947, 4.061)
  k.pool(
    (u, v) => {
      const [a, , b] = f.at(x + u, 0, depth + v)
      return [a, k.height(a, b) + 0.115, b] as Point
    },
    w,
    depth * 0.926,
    0xf3dfc7,
    0.172,
  )
}

function workplaces(k: Kit, b: Building) {
  const { bar, windows, detail, solid, base } = k
  const plan = k.mass(b, 0xdadbd5)
  const { walls, top, angle, at } = plan
  const [x0, , z0] = at(0, 0, 0)
  const { box } = frame(solid, x0, z0, angle)
  const color = 0x587f85
  for (const f of walls) {
    if (f.w < 1) continue
    const y = base(f),
      h = (top - y - 0.7) / 4
    const front = f.i === 2
    bar(f, f.mid, y + 0.614, 0.073, f.w, 1.36, 0.155, 0x949a99)
    if (front) {
      const n = 31,
        step = f.w / n
      for (let j = 0; j < n; j++) {
        const x = j * step
        for (let m = 0; m < 4; m++) {
          const bottom = y + m * h
          const full = j >= 18 && j < 23
          windows(
            f,
            x,
            x + step,
            bottom + (full ? 0.12 : 0.535),
            bottom + h - 0.113,
            1,
            0.148,
            0x718989,
            full ? 0x2e656e : color,
          )
          bar(f, x + step * 0.5, bottom + h - 0.597, 0.172, step, 0.076, 0.084, 0xb4c2bb)
        }
        bar(f, x, y + 2 * h, 0.188, 0.128, 4 * h, 0.447, chalk)
      }
      for (let i = 1; i < 4; i++) bar(f, f.mid, y + i * h, 0.144, f.w, 0.36, 0.414, 0xabbaba)
      bar(f, f.mid, top - 0.539, 0.182, f.w + 0.52, 0.854, 0.683, 0xc7c9c8)
      bar(f, f.mid, top + 0.035, 0.499, f.w + 0.79, 0.251, 1.15, chalk)
      const label = k.name('근로복지공단 양산지사', '', '#243d5a', 375, 43)
      patch(label, f, 16.281, 32.84, top - 1.061, top - 0.09, 0.562)
      vestibule(k, f, 33.9, 8.44, '근로복지공단 양산지사', 0x355772, 3.98)
    } else {
      const n = Math.round(f.w / 3.61)
      for (let j = 0; j < n; j++) {
        const x = ((j + 0.5) * f.w) / n,
          r = (f.w / n) * 0.355
        for (let i = 0; i < 4; i++)
          windows(
            f,
            x - r,
            x + r,
            y + h * i + 1.043,
            y + h * (i + 1) - 0.331,
            2,
            0.083,
            0x647b87,
            0x396675,
          )
      }
      for (let i = 1; i < 4; i++) bar(f, f.mid, y + h * i, 0.05, f.w, 0.279, 0.216, 0xa8b8b3)
    }
  }
  // Green waterproofing and rear mechanical terrace visible from the gallery.
  box(21.81, top + 1.038, 5.96, 31.75, 2.097, 6.724, 0xcccec8)
  box(21.81, top + 2.128, 5.96, 32, 0.153, 7.147, 0x729485)
  for (let i = 0; i < 5; i++) {
    const x = 12.773 + i * 3.416
    box(x, top + 2.418, 5.95, 3.16, 0.413, 3.98, 0x3d5a58)
    for (const z of [5.13, 6.842]) detail.cylinder(...at(x, top + 2.642, z), 0.728, 0.079, 0x70807f, 10)
  }
  const y = base(walls[2])
  box(41.65, y + 3.671, 25.62, 8.733, 0.39, 11.04, steel)
  for (const i of [-1, 1])
    for (const j of [-1, 1]) {
      const [x, , z] = at(41.65 + i * 4.063, 0, 25.62 + j * 5.16)
      const floor = k.height(x, z)
      solid.cylinder(x, floor - 0.3, z, 0.153, y + 3.93 - floor, steel, 8)
    }
  for (let i = 0; i < 6; i++) box(37.756 + i * 1.559, y + 3.878, 25.62, 0.074, 0.076, 11.026, basalt)
  // The pink apron is crossed by a darker linear paving course and street trees.
  const p = (x: number, z: number, dy = 0.088): Point => {
    const [u, , v] = at(x, 0, z)
    return [u, k.height(u, v) + dy, v]
  }
  for (let j = 0; j < 6; j++)
    for (let i = 0; i < 25; i++) {
      const u = 0.67 + i * 2.012,
        v = 19.56 + j * 1.72
      detail.quad(
        p(u, v),
        p(u, v + 1.694),
        p(u + 1.987, v + 1.694),
        p(u + 1.987, v),
        j === 3 || i % 6 === 4 ? 0x826d64 : 0xb59685,
      )
    }
  for (let j = 0; j < 9; j += 1) {
    const u = 2.31 + j * 3.15
    const [x, y, z] = p(u, 30.822)
    solid.box(x, y, z, 2.851, 0.299, 1.637, 0x969692, angle)
    solid.box(x, y + 0.214, z, 2.61, 0.256, 1.483, 0x5f7152, angle)
  }
}

function labor(k: Kit, b: Building) {
  const { bar, windows, base, solid } = k
  const { top, walls, at, angle } = k.mass(b, linen)
  const [x, , z] = at(0, 0, 0)
  const { box } = frame(solid, x, z, angle)
  for (const f of walls) {
    const y = base(f)
    if (f.w < 1.3) continue
    const dr = (top - y - 0.41) / 3
    const curve = f.i >= 2 && f.i <= 5
    const projection = f.i === 8
    const count = Math.max(1, Math.round(f.w / 1.36))
    bar(f, f.mid, y + 0.35, 0.09, f.w, 0.799, 0.238, tile)
    for (let i = 0; i < 3; i++) {
      const bottom = y + dr * i
      if (curve || projection || f.i === 0) {
        const pad = curve ? 0.025 : 0.687
        windows(
          f,
          pad,
          f.w - pad,
          bottom + (curve ? 0.36 : 1.132),
          bottom + dr - 0.551,
          count,
          0.131,
          0x707c81,
          curve ? 0x487886 : 0x49636e,
        )
        bar(f, f.mid, bottom + dr - 0.758, 0.146, f.w - 2 * pad, 0.089, 0.119, steel)
        bar(f, f.mid, bottom + dr - 0.274, 0.206, f.w, 0.573, 0.459, 0xe0e1dd)
        if (!curve)
          for (let j = 1; j < count; j += 4)
            bar(
              f,
              pad + (j * (f.w - pad * 2)) / count,
              bottom + dr * 0.5,
              0.181,
              0.219,
              dr,
              0.387,
              0xdeded8,
            )
      } else if (f.w > 4) {
        windows(f, 0.952, f.w - 0.952, bottom + 1.066, bottom + dr - 0.655, count)
        bar(f, f.mid, bottom + dr, 0.063, f.w, 0.285, 0.209, 0xaeb1ad)
      }
    }
    bar(f, f.mid, top - 0.169, 0.119, f.w + 0.096, 0.39, 0.449, 0xb1b8b2)
    if (projection) {
      vestibule(k, f, f.w - 6.278, 9.331, b.name, 0x3c565f)
      patch(
        k.name('고용노동부 양산지청', '', '#223952', 328, 35),
        f,
        1.465,
        15.452,
        top - 1.475,
        top - 0.264,
        0.468,
      )
      bar(f, 8.52, top - 0.886, 0.247, 14.605, 1.302, 0.373, 0xd2d5d3)
    }
  }
  // Long light roof, two low ventilation housings and recessed corner.
  box(15.77, top + 0.346, 8.82, 26.81, 0.693, 4.899, 0xa7a6a0)
  for (const u of [11.71, 16.87, 21.95]) box(u, top + 0.959, 8.82, 1.744, 0.592, 2.414, 0x939493)
  box(19.01, top + 1.623, 3.76, 6.091, 3.35, 5.924, 0xe2e2de)
  box(19.01, top + 3.39, 3.76, 6.517, 0.194, 6.232, chalk)
  for (let i = 0; i < 5; i++) box(23.18 + 0.986 * i, top + 0.618, 3.811, 0.822, 1.259, 1.713, steel)
  box(37.93, top + 0.167, 16.093, 9.52, 0.327, 16.8, 0xe0e0d9)
  railing(k.detail, at(3.42, top + 0.175, 14.917), at(29.91, top + 0.175, 14.917), 0.864, 2.62)
}

function community(k: Kit, b: Building) {
  const { solid, bar, base, windows } = k
  const { at, top, angle, walls } = k.mass(b, 0xd8d8cc)
  const [x, , z] = at(0, 0, 0)
  const { box } = frame(solid, x, z, angle)
  for (const f of walls) {
    const rounded = f.i < 3 || f.i >= 7
    const y = base(f)
    const ph = (top - y - 1.532) / b.levels
    for (let j = 0; j < b.levels; j++) {
      const lo = y + ph * j
      const border = rounded ? 0.023 : 0.821
      windows(
        f,
        border,
        f.w - border,
        lo + (rounded ? 0.143 : 0.933),
        lo + ph - 0.471,
        Math.max(1, Math.round(f.w / 1.72)),
        0.122,
        0x92a6ae,
        rounded ? 0x487585 : 0x49636e,
      )
      bar(f, f.mid, lo + ph - 1.178, 0.144, f.w, 0.129, 0.139, steel)
      bar(f, f.mid, lo + ph - 0.239, 0.148, f.w, 0.476, 0.341, rounded ? steel : 0xd6d4c6)
    }
    if (rounded) bar(f, 0.026, (y + top) * 0.5, 0.118, 0.132, top - y, 0.26, steel)
    if (f.i === 3) {
      vestibule(k, f, 12.223, 8.37, '양산시복지재단', 0x4e6d78, 2.25)
      bar(f, f.mid, top - 1.115, 0.3, f.w, 2.081, 0.624, 0xe2e3db)
      patch(
        k.name('도시통합관제센터', '', '#314559', 288, 40),
        f,
        2.186,
        16.385,
        top - 1.845,
        top - 0.46,
        0.677,
      )
    }
  }
  solar(solid, (u, y, v) => at(10.16 + u, y, 17.632 + v), angle, 17.48, 15.378, top + 0.34)
  box(10.311, top + 1.356, 6.274, 14.89, 2.782, 3.446, 0xdee0d7)
  box(10.311, top + 2.79, 6.274, 15.13, 0.177, 3.861, 0x749483)
  box(23.777, top + 1.657, 16.14, 5.523, 3.333, 14.52, 0xc7cfcf)
  solid.cylinder(...at(29.25, top, 4.374), 3.135, 1.323, 0xd6d0bd, 12)
  solid.cylinder(...at(29.25, top + 1.282, 4.374), 3.394, 0.237, 0xa4aeae, 12)
  for (let i = 0; i < 4; i++) box(19.396, top + 0.618, 5.91 + i * 1.672, 1.433, 1.258, 1.46, tile)
}

function expressway(k: Kit, b: Building) {
  const { solid, detail, windows, bar, base } = k
  const { top, at, angle, walls } = k.mass(b, 0xdbcdb8)
  const [x, , z] = at(0, 0, 0)
  const { box } = frame(solid, x, z, angle)
  for (const f of walls) {
    const y = base(f),
      dr = (top - y - 1.883) / b.levels
    if (f.w < 2.23) continue
    const cols = Math.max(1, Math.round(f.w / 1.588))
    const tower = f.i >= 3 && f.i <= 5
    for (let i = 0; i < b.levels; i++) {
      const lo = y + dr * i
      const pad = tower ? 0.079 : 0.37
      windows(
        f,
        pad,
        f.w - pad,
        lo + (tower ? 0.064 : 1.044),
        lo + dr - (tower ? 0.493 : 1.429),
        cols,
        0.153,
        steel,
        tower ? 0x366178 : blue,
      )
      bar(f, f.mid, lo + dr - (tower ? 1.632 : 2.184), 0.16, f.w - 2 * pad, 0.107, 0.195, 0x8a9daa)
      bar(f, f.mid, lo + dr - 0.252, 0.12, f.w, 0.48, 0.346, 0xe8e5dc)
    }
    bar(f, f.mid, top - 0.114, 0.267, f.w + 0.477, 0.55, 0.69, 0xd9dedb)
    if (!tower)
      for (let i = 0; i < cols; i += 4) {
        const u = 0.24 + ((f.w - 0.47) / cols) * i
        bar(f, u, (y + top) * 0.5, 0.196, 0.254, top - y, 0.415, 0xc8c7bd)
      }
    if (f.i === 4) vestibule(k, f, f.mid, 5.144, '양산지사', 0x284668, 2.98)
    if (f.i === 6) {
      bar(f, f.w - 10.091, top - 0.875, 0.442, 19.86, 1.979, 0.315, 0xedeae1)
      patch(
        k.name('한국도로공사 양산지사', '', '#2d506a', 375, 48),
        f,
        f.w - 19.532,
        f.w - 0.89,
        top - 1.782,
        top - 0.018,
        0.641,
      )
    }
  }
  for (const [u, v, w, d, h] of [
    [9.11, 26.13, 16.24, 10.44, 1.033],
    [23.91, 20.47, 9.19, 20.51, 1.821],
    [40.86, 19.43, 9.76, 21.88, 2.67],
    [32.321, 12.224, 6.738, 8.16, 4.05],
  ]) {
    box(u, top + h / 2, v, w, h, d, 0x9ca4a0)
    box(u, top + h + 0.051, v, w + 0.334, 0.197, d + 0.293, 0xd9d9cf)
    for (const s of [-1, 1]) box(u + w * 0.465 * s, top + h + 0.263, v, 0.087, 0.222, d, 0xb4b7b0)
  }
  // Curved white rib visible on the east end of the maintenance branch.
  const arc = (i: number, r: number, y: number) =>
    at(46.51 + Math.cos((i * Math.PI) / 10) * r, y, 10.97 + Math.sin((i * Math.PI) / 10) * r)
  for (let i = -5; i < 5; i++) {
    const p = arc(i, 15.39, top + 0.4)
    solid.beam(p, arc(i + 1, 15.39, top + 0.4), 0.329, chalk, 0.31)
    solid.beam(p, arc(i, 4.25, top + 0.435), 0.262, chalk)
    if (i % 2 === 0) {
      const floor = k.height(p[0], p[2])
      solid.cylinder(p[0], floor - 0.1, p[2], 0.17, top + 0.56 - floor, chalk, 7)
    }
  }
  box(46.47, top - 0.036, 2.73, 10.56, 0.321, 8.07, 0x6e8786)
  box(46.53, top - 0.25, 8.54, 4.21, 0.423, 8.406, 0x738780)
  // Both tennis courts share a fence. Their terrace is up the slope.
  const cy = 12.506
  box(92.1, cy - 0.62, -0.63, 30.16, 1.23, 34.26, 0x967561)
  for (const center of [84.722, 99.48]) {
    const q = (u: number, v: number, dy = 0) => at(center + u, cy + dy, v - 0.63)
    box(center, cy + 0.028, -0.63, 11.962, 0.094, 25.773, 0x638466)
    for (const u of [-5.485, -4.115, 0, 4.115, 5.485]) {
      const end = u === 0 ? 6.4 : 11.885
      detail.line(q(u, -end, 0.093), q(u, end, 0.093), 0.092, 0, chalk)
    }
    for (const z of [-11.885, -6.4, 6.4, 11.885]) {
      const w = Math.abs(z) > 10 ? 5.485 : 4.115
      detail.line(q(-w, z, 0.093), q(w, z, 0.093), 0.092, 0, chalk)
    }
    for (let j = 0; j < 2; j++) {
      const a = j === 0 ? -6.147 : 0,
        b = j === 0 ? 0 : 6.147
      const hi = j === 0 ? 1.16 : 1.018,
        end = j === 0 ? 1.018 : 1.16
      k.net.quad(q(a, 0), q(a, 0, hi), q(b, 0, end), q(b, 0), shade, 1, 1, 9, 1.49)
      solid.beam(q(a, 0, hi), q(b, 0, end), 0.067, chalk)
      solid.cylinder(...q(j === 0 ? a : b, 0), 0.081, 1.21, shade, 7)
    }
  }
  for (const sign of [-1, 1]) {
    for (const axis of [0, 1]) {
      const p = (j: number, y: number) =>
        axis
          ? at(92.1 + sign * 15.014, y, -17.626 + 3.4 * j)
          : at(77.104 + 3 * j, y, -0.63 + sign * 16.991)
      k.net.quad(p(0, cy), p(0, cy + 3.5), p(10, cy + 3.5), p(10, cy), 0x416853, 1, 1, 31, 3.85)
      solid.beam(p(0, cy + 3.496), p(10, cy + 3.496), 0.062, 0x416853)
      for (let j = 0; j <= 10; j++) solid.beam(p(j, cy), p(j, cy + 3.55), 0.087, 0x435f53)
    }
  }
}

export function civic(k: Kit, b: Building) {
  switch (b.finish!.style) {
    case 'memorial':
      return memorial(k, b)
    case 'work':
      return workplaces(k, b)
    case 'labor':
      return labor(k, b)
    case 'center':
      return community(k, b)
    case 'roads':
      return expressway(k, b)
  }
}
