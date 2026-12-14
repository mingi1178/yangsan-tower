import layout from '../../data/overrides/drive-through.json'
import type { Building } from '../model'
import { patch, wallAt, type Kit, type Wall, steel, shade } from './buildingKit'
import { canopy, board } from './geumoro'

const graphite = 0x383536,
  warm = 0xd5b38c,
  red = 0xbe2924,
  offWhite = 0xe1e0dd
export function diningWindow(k: Kit, f: Wall, l: number, r: number, lo: number, hi: number, n: number) {
  k.bay(f, l, r, lo, hi, 0.092, 'dining', n)
  for (let i = 0; i <= n; i++)
    k.bar(f, l + (i * (r - l)) / n, (lo + hi) * 0.5, 0.127, 0.089, hi - lo + 0.105, 0.137, graphite)
  k.bar(f, (l + r) / 2, lo + 0.772 * (hi - lo), 0.119, r - l, 0.064, 0.129, graphite)
  k.bar(f, (l + r) / 2, lo - 0.108, 0.076, r - l + 0.18, 0.245, 0.231, 0x494449)
}

export function serviceWindow(k: Kit, f: Wall, u: number, y: number, title: string, colour: number) {
  k.bar(f, u, y + 1.36, 0.15, 2.516, 2.726, 0.385, graphite)
  k.windows(f, u - 1.079, u + 1.079, y + 0.961, y + 2.386, 3, 0.386, 0x696b6b, 0x4d6673)
  k.bar(f, u, y + 0.913, 0.338, 2.431, 0.104, 0.366, steel)
  k.bar(f, u, y + 2.814, 0.437, 3.28, 0.24, 1.211, colour)
  k.lights.box(...f.at(u, y + 2.671, 0.751), 1.736, 0.049, 0.164, 0xfff1de, f.angle)
  patch(
    k.name(title, '#302c2b', '#fff9d4', 144, 35),
    f,
    u - 0.972,
    u + 0.972,
    y + 2.196,
    y + 2.624,
    0.428,
  )
  k.entranceGlow(f, u, 1.971)
}

function pylons(k: Kit, cafe: boolean) {
  // Plant the freestanding marker outside both the one-way loop and the
  // river sidewalk. The lettering is for site recognition in the model.
  const [x, z, angle, h] = cafe ? layout.pylons.cafe : layout.pylons.restaurant
  const y = k.height(x, z)
  const at = (u: number, d: number, v = 0): [number, number, number] => [
    x + u * Math.cos(angle) - v * Math.sin(angle),
    d + y,
    z + u * Math.sin(angle) + v * Math.cos(angle),
  ]
  k.solid.cylinder(x, y - 0.087, z, 0.391, 0.511, 0x808182, 12, 0.329)
  k.solid.cylinder(x, y - 0.134, z, 0.197, h + 0.169, graphite, 10, 0.173)
  k.obstacles.add('sign', at(-0.103, 0), at(0.103, 0), 0.386, -0.146, h)
  for (const s of [-1, 1]) {
    const f = wallAt(at(-s * 1.68, 0, s * 0.167), at(s * 1.68, 0, s * 0.167))
    if (cafe) {
      patch(
        k.name('Angel-in-us', '#292724', '#edc692', 185, 51),
        f,
        0.124,
        3.237,
        y + h - 0.44,
        y + h + 0.442,
        0.053,
      )
      patch(
        k.name('Drive Thru', '#292724', '#f1efe6', 154, 32),
        f,
        0.375,
        2.985,
        y + h - 1.137,
        y + h - 0.58,
        0.053,
      )
    } else {
      patch(
        k.name('McDonald’s', '#ba2524', '#fff9de', 203, 46),
        f,
        0,
        3.36,
        y + h - 0.413,
        y + h + 0.304,
        0.053,
      )
      patch(
        k.name('McDrive', '#312d2b', '#ffe5a1', 167, 39),
        f,
        0.256,
        3.104,
        y + h - 1.135,
        y + h - 0.481,
        0.046,
      )
    }
  }
  k.bar(wallAt(at(-1.68, 0), at(1.68, 0)), 1.68, y + h - 0.382, 0, 3.38, 1.594, 0.328, graphite)
  if (!cafe) {
    for (const u of [-0.613, 0.613])
      for (let i = 0; i < 12; i++) {
        const arc = (j: number) =>
          at(u + 0.61 * Math.cos((j * Math.PI) / 12), h + 0.401 + 1.918 * Math.sin((j * Math.PI) / 12))
        k.lights.beam(arc(i), arc(i + 1), 0.196, 0xffc739, 0.268, true)
      }
  }
}

// One tall but single-storey restaurant, with a recessed service roof.
// Do not fit an automatic second floor into the registered 8.75 metres.
export function restaurant(k: Kit, b: Building) {
  const { walls, at, angle, w, d, top } = k.mass({ ...b, h: b.h - 2.692 }, 0x5c5652)
  const face = walls.reduce((p, f) => (Math.cos(f.angle - angle) > Math.cos(p.angle - angle) ? f : p))
  for (const f of walls) {
    const { mid, w } = f,
      y = k.base(f)
    const c = Math.cos(f.angle - angle),
      s = Math.sin(f.angle - angle)
    k.bar(f, mid, top + 0.158, 0.046, w + 0.14, 0.536, 0.367, graphite)
    patch(k.solid, f, 0.021, w - 0.021, top - 1.681, top + 0.046, 0.048, graphite)
    patch(k.detail, f, 0, w, top - 1.731, top - 1.635, 0.116, 0xbda683)
    if (f === face || s < -0.975) {
      const start = f === face ? 1.14 : 0.55
      diningWindow(k, f, start, w - 0.566, y + 0.303, top - 1.833, Math.ceil((w - start) / 1.711))
      const x = f === face ? w * 0.334 : w * 0.62
      k.bar(f, x, top - 1.517, 0.574, w * 0.637, 0.22, 1.311, red)
      for (const u of [x - w * 0.286, x + w * 0.286]) {
        k.bar(f, u, (y + top - 1.564) * 0.5, 0.832, 0.149, top - y - 1.51, 0.184, 0x53504d)
      }
      const label = k.name('McDonald’s', '', '#fff5e9', 305, 53)
      patch(label, f, mid - 3.483, mid + 3.483, top - 1.389, top - 0.174, 0.141)
      if (f === face) {
        for (let u = w - 5.42; u < w - 0.432; u += 0.26)
          k.bar(f, u, y + 2.144, 0.228, 0.124, 4.31, 0.181, warm)
        for (const u of [3.1, 4.3, 5.5]) k.bar(f, u, y + 1.224, 0.236, 0.075, 2.471, 0.092, steel)
        k.bar(f, 4.305, y + 0.169, 0.53, 4.142, 0.228, 1.26, 0xb4b1ab)
      }
      k.entranceGlow(f, mid, 5.744)
    } else if (c < -0.95) {
      serviceWindow(k, f, 4.66, y, '결제', red)
      serviceWindow(k, f, w - 3.72, y, '받는 곳', red)
      for (let u = 7.16; u < w - 6.2; u += 0.393)
        k.bar(f, u, y + 2.073, 0.061, 0.247, 4.13, 0.143, 0x89735c)
    } else if (w > 6.7) {
      k.shutter(f, 3.018, y, 2.78, 2.517)
      k.windows(f, 5.59, w - 0.814, y + 1.127, y + 2.677, 3)
    }
  }
  k.solid.box(...at(w * 0.577, top + 1.213, d * 0.393), 8.625, 2.53, 4.518, 0x716e67, angle)
  k.solid.box(...at(w * 0.577, b.h - 0.066, d * 0.393), 8.915, 0.159, 4.81, 0x9d9b93, angle)
  for (let j = 0; j < 4; j++) {
    const u = 3.441 + 1.273 * j,
      v = d * 0.39
    k.detail.box(...at(u, top + 0.61, v), 1.127, 1.22, 1.12, offWhite, angle)
    k.detail.cylinder(...at(u, top + 1.222, v), 0.371, 0.097, 0x515253, 9)
  }
  pylons(k, false)
}

export function orderPoint(k: Kit, b: Building) {
  const { angle, walls, top } = k.mass(b, graphite)
  for (const f of walls) {
    const y = k.base(f)
    k.bar(f, f.mid, top + 0.073, 0.087, f.w + 0.168, 0.434, 0.441, graphite)
    if (Math.cos(f.angle - angle) < 0.94) continue
    k.bar(f, f.mid, top + 0.083, 0.476, 3.16, 0.317, 1.64, red)
    k.bar(f, f.mid, y + 1.638, 0.113, 2.629, 1.72, 0.211, 0x242322)
    for (let i = 0; i < 3; i++) {
      const x = 0.28 + 0.804 * i
      patch(
        k.name(['McDrive', '주문', 'PICK UP'][i], '#312625', '#f1dfad', 91, 28),
        f,
        x,
        x + 0.722,
        y + 2.105,
        y + 2.378,
        0.246,
      )
      for (let j = 0; j < 3; j++) {
        patch(
          k.lights,
          f,
          x + 0.074,
          x + 0.227,
          y + 1.038 + 0.373 * j,
          y + 1.252 + 0.373 * j,
          0.264,
          [0xe9ad52, 0xd1653c, 0xeaa242][j],
        )
        for (const d of [0, 0.1])
          patch(
            k.detail,
            f,
            x + 0.273,
            x + 0.672,
            y + 1.064 + 0.373 * j + d,
            y + 1.111 + 0.373 * j + d,
            0.263,
            0xe1d9bd,
          )
      }
    }
    k.entranceGlow(f, f.mid, 1.685, 0xffe3ad)
    k.lights.box(...f.at(f.mid, top - 0.126, 0.713), 1.676, 0.05, 0.174, 0xffefcc, f.angle)
  }
}

// The higher volume sits toward one side of the lower deck, sharing
// the coffee shop's site and its measured drive aisle. The other half of
// the mapped footprint is not a freestanding workshop.
export function coffeeShop(k: Kit, b: Building) {
  const { walls, angle, w, d, at, top } = k.mass({ ...b, h: b.h - 4.4 }, 0x353131)
  const box = (x: number, y: number, z: number, sx: number, sy: number, sz: number, c: number) =>
    k.solid.box(...at(x, y, z), sx, sy, sz, c, angle)
  for (const f of walls) {
    const { w, mid } = f,
      y = k.base(f)
    const front = Math.cos(f.angle - angle)
    patch(k.detail, f, 0, w, top - 1.194, top + 0.273, 0.114, graphite)
    k.bar(f, mid, top + 0.268, 0.042, w + 0.09, 0.178, 0.451, 0x2c2826)
    if (front > 0.941) {
      diningWindow(k, f, 0.355, w - 0.355, y + 0.174, top - 1.191, 9)
      canopy(k, f, mid - 1.924, mid + 1.924, top - 1.118, 0xb83232, 1.051)
      patch(
        k.name('Angel-in-us', '', '#f3e7db', 199, 43),
        f,
        mid - 2.197,
        mid + 2.197,
        top - 1.041,
        top - 0.094,
        0.184,
      )
      for (const u of [mid - 1.33, mid + 1.33])
        k.bar(f, u, y + 1.441, 0.185, 0.148, 2.913, 0.151, offWhite)
      k.entranceGlow(f, mid, 4.39)
    } else if (front < -0.94) {
      serviceWindow(k, f, mid + 2.211, y, 'Drive Thru', 0xa28c5b)
      k.windows(f, 1.42, 5.364, y + 1.584, y + 2.676, 4)
    } else {
      diningWindow(k, f, 0.768, w - 0.675, y + 0.733, top - 1.244, 10)
      for (let x = 1.15; x < w - 1.03; x += 2.723)
        k.bar(f, x, y + 1.76, 0.163, 0.311, 3.477, 0.252, graphite)
    }
  }
  const l = 3.121,
    r = w - 0.474,
    back = d - 9.847,
    front = d - 0.38
  box((l + r) / 2, b.h - 2.187, (back + front) / 2, r - l, 4.417, front - back, graphite)
  box(
    (l + r) / 2,
    b.h - 0.056,
    (back + front) / 2,
    r - l + 0.219,
    0.201,
    front - back + 0.197,
    0x2e2a2b,
  )
  for (const f of [
    wallAt(at(l, 0, front), at(r, 0, front)),
    wallAt(at(l, 0, back), at(l, 0, front)),
    wallAt(at(r, 0, front), at(r, 0, back)),
  ]) {
    diningWindow(k, f, 0.164, f.w - 0.199, top + 0.379, b.h - 0.923, Math.ceil(f.w / 1.794))
    canopy(k, f, 0.081, f.w - 0.081, b.h - 0.619, 0xa53633, 0.58)
    k.bar(f, f.mid, b.h - 0.339, 0.063, f.w, 0.632, 0.18, graphite)
  }
  const sign = wallAt(at(r, 0, front), at(r, 0, back))
  patch(
    k.name('Angel-in-us Coffee', '', '#fbe0ae', 277, 34),
    sign,
    0.566,
    sign.w - 0.566,
    b.h - 0.683,
    b.h - 0.048,
    0.201,
  )
  for (let j = 0; j < 3; j++) box(6.1 + j * 1.799, top + 0.667, 2.34, 1.413, 1.216, 1.682, steel)
  pylons(k, true)
}

export function shabu(k: Kit, b: Building) {
  const { walls, top, angle, w, d, at } = k.mass(b, 0x363539)
  for (const f of walls) {
    const { w, mid } = f,
      y = k.base(f)
    if (w < 6) continue
    const main = Math.cos(f.angle - angle) > 0.87 || Math.sin(f.angle - angle) < -0.85
    const n = Math.round(w / 3.011)
    for (let i = 0; i < 4; i++) {
      const lo = y + ((top - y) * i) / 4
      if (i >= 2 && main) {
        diningWindow(k, f, 0.378, w - 0.378, lo + 0.661, lo + 3.236, n * 2)
        for (let j = 0; j < n; j++)
          k.bar(f, 0.25 + (j * w) / n, lo + 1.867, 0.199, 0.126, 3.718, 0.369, warm)
      } else {
        k.windows(f, 0.418, w - 0.414, lo + 1.02, lo + 2.74, n, 0.119, 0x625a52, 0x3d454d)
        for (let j = 1; j < n; j++)
          k.bar(f, (j * w) / n, lo + 1.85, 0.174, 0.379, 3.721, 0.273, 0x747372)
      }
    }
    if (main) {
      const size = Math.min(w - 1.37, 12.663)
      board(
        k,
        f,
        ['샤브올데이', '#343334', '#f5e0ad'],
        mid - size * 0.5,
        mid + size * 0.5,
        top - 2.557,
        2.318,
      )
      if (w > 24) {
        k.bay(f, mid - 2.771, mid + 2.771, y + 0.114, y + 3.57, 0.364, 'lobby', 4)
        k.bar(f, mid, y + 3.731, 0.733, 8.811, 0.369, 2.109, 0xbca771)
        k.entranceGlow(f, mid, 4.519)
      }
    }
    k.bar(f, mid, top + 0.27, 0.018, w + 0.038, 0.237, 0.38, shade)
  }
  k.solid.box(...at(w * 0.59, top + 1.451, d * 0.56), 6.136, 2.922, 7.19, 0x777a7a, angle)
  for (let j = 0; j < 6; j++)
    k.detail.box(
      ...at(w * 0.354, top + 0.668, d * 0.247 + j * 2.511),
      1.763,
      1.346,
      1.697,
      offWhite,
      angle,
    )
}
