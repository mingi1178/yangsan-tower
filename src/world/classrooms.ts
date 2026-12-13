import type { Building } from '../model'
import { type Kit, type Wall, patch, shade, steel, chalk } from './buildingKit'
import { doorPair } from './commerce'
import { clamp } from './batch'
import { solar } from './solarPanel'

// Wall, projecting volume, roof edge and stair glazing. The position
// of the principal elevation follows the frontage of each playing field.
const palette: Record<string, number[]> = {
  geum: [0xc6895e, 0x737477, 0xf0b838, 0x445867],
  seok: [0xd8b394, 0xabc5c7, 0xf0c762, 0x4e777c],
  seong: [0xdbd8c8, 0x9c6555, 0xd8dbd7, 0x467985],
  beom: [0xa35c46, 0xc9965d, 0x73819a, 0x52758b],
  jung: [0x9e5742, 0xd6bda2, 0xa5b5b2, 0x537076],
  nambu: [0xd5cab3, 0xa5796e, 0xbcc4c7, 0x5c8580],
  siny: [0xb47652, 0xa58c79, 0xd3d0bd, 0x517075],
  sap: [0xdac9b0, 0x986653, 0xc9d9c3, 0x477783],
  sinj: [0xe6e2d9, 0x946b6d, 0xadd1da, 0x48748b],
  mul: [0xc0b1a1, 0x986861, 0xc3c7be, 0x4a666c],
}
const gates: Record<string, [number, number]> = {
  '987279962': [7, 0.481],
  '659441457': [0, 0.722],
  '574905659': [2, 0.462],
  '574905662': [22, 0.29],
  '490249501': [2, 0.649],
  '659660881': [4, 0.541],
  '659660887': [1, 0.48],
  '659660893': [5, 0.465],
  '668874480': [19, 0.642],
  r9304349: [8, 0.56],
}

// Independent glass lift cores and projecting landings. The gold band
// and two recessed dark strips of the Geumo link face the playground.
function vestibule(
  k: Kit,
  b: Building,
  f: Wall,
  x: number,
  half: number,
  bottom: number,
  top: number,
  accent: number,
  glass: number,
) {
  const { detail, bar, windows, lights } = k
  const geum = b.finish!.style === 'geum'
  const y = k.base(f, x) + 0.205
  const a = x - half,
    q = x + half
  const hi = geum ? top - 2.864 : top + 0.483
  const lo = y + 3.885,
    depth = geum ? 1.762 : 0.944
  const color = geum ? 0xd1d6d7 : accent
  bar(f, x, (hi + lo) / 2, depth / 2, half * 2, hi - lo, depth, color)
  for (const sign of [-1, 1]) {
    bar(f, x + sign * (half - 0.295), (hi + lo) / 2, depth + 0.037, 0.528, hi - lo, 0.35, chalk)
    for (const z of [0.461, depth + 1.41])
      bar(f, x + sign * (half - 0.88), y + 1.688, z, 0.411, 4.676, 0.449, 0x97a0a4)
  }
  const n = geum ? 2 : b.levels - 1
  const from = geum ? lo + 1.96 : lo + 0.689
  const step = (hi - from - (geum ? 3.46 : 0.303)) / n
  for (let i = 0; i < n; i++) {
    const yl = from + step * i
    windows(
      f,
      a + 0.829,
      q - 0.829,
      yl,
      yl + step - 0.362,
      Math.round(half * 1.24),
      depth + 0.128,
      steel,
      glass,
    )
    patch(detail, f, a + 0.831, q - 0.831, yl + step - 0.379, yl + step - 0.084, depth + 0.139, shade)
    patch(
      detail,
      f,
      a + 0.831,
      q - 0.831,
      yl + step * 0.72,
      yl + step * 0.72 + 0.072,
      depth + 0.144,
      0xbcc3c2,
    )
  }
  if (geum) {
    bar(f, x, hi - 0.131, depth * 0.5, half * 2 + 0.156, 0.263, depth + 0.55, 0xffbf29)
    patch(detail, f, a + 1, q - 1, hi - 2.781, hi - 1.113, depth + 0.12, 0x364456)
    for (let u = a + 1; u < q - 1.17; u += 0.172)
      patch(detail, f, u, u + 0.065, hi - 2.761, hi - 1.13, depth + 0.147, 0x637082)
    for (const s of [-1, 1])
      bar(f, x + s * half * 0.64, (bottom + hi) * 0.5, 0.32, 0.361, hi - bottom, 0.499, steel)
  }
  patch(k.glazing, f, a + 0.226, q - 0.226, y, y + 3.31, 0.21, 0x1d3640)
  for (const sign of [-1, 1]) doorPair(k, f, x + 1.411 * sign, y, 0.29, 2.445)
  bar(f, x, y + 3.459, 1.58, half * 2 + 0.334, 0.497, 4.018, 0x58626c)
  bar(f, x, y + 3.646, 1.661, half * 2 + 0.517, 0.175, 4.14, chalk)
  patch(
    k.name(b.name, '#3b5062', '#f6f3dc', 260, 38),
    f,
    x - 3.67,
    x + 3.67,
    lo + 0.344,
    lo + 1.401,
    depth + 0.172,
  )
  for (let i = 0; i < 3; i++)
    bar(
      f,
      x,
      y - 0.126 - i * 0.112,
      2.001 + 0.338 * i,
      half * 2 - 0.935,
      0.237,
      3.356 + 0.149 * i,
      0xcac7bd,
    )
  for (let j = -2; j <= 2; j++)
    lights.cylinder(...f.at(x + j * 1.65, y + 3.157, 2.85), 0.079, 0.076, 0xffe5af, 8)
  k.entranceGlow(f, x, half + 0.174)
}

export function schoolBlock(k: Kit, b: Building) {
  const style = b.finish!.style
  const [face, accent, edge, glass] = palette[style]
  const { bar, windows, detail, solid } = k
  const { walls, top, angle, at, w, d, inside } = k.mass(b, face)
  const gate = gates[b.id],
    geum = style === 'geum',
    n = b.levels
  const y = b.base + 0.852
  const floor = (top - y - 0.717) / n
  for (const f of walls) {
    const a = f.w
    if (a < 0.238) continue
    bar(f, f.mid, top - 0.277, 0.015, a + 0.089, geum ? 0.777 : 0.626, 0.296, edge)
    bar(f, f.mid, top + 0.111, 0.015, a + 0.198, 0.161, 0.386, chalk)
    if (a < 2.64) continue
    bar(f, f.mid, y + 0.105, 0.039, a, 0.95, 0.161, 0x80776b)
    const main = gate?.[0] === f.i
    const mid = main ? gate[1] * a : 0
    const half = geum ? 7.68 : clamp(a * 0.114, 4.739, 6.922)
    if (main) vestibule(k, b, f, mid, half, y, top, accent, glass)
    const long = a > 15.7
    const width = style === 'seok' ? 7.761 : style === 'sap' ? 8.439 : geum ? 8.774 : 8.14
    const rooms = (l: number, r: number) => {
      const count = Math.max(1, Math.round((r - l) / width))
      const unit = (r - l) / count
      if (unit < 2.25) return
      for (let j = 0; j < count; j++) {
        const u = l + j * unit
        const corner =
          (geum && main && (u < 8.6 || u > a - 12)) || (style === 'beom' && !main && a > 21)
        const stair = !main && ((!long && a > 4.9 && a < 9.8) || (j === 1 && count > 4))
        if (corner || stair)
          bar(f, u + unit / 2, (top + y) / 2 - 0.366, 0.052, unit, top - y - 0.562, 0.173, accent)
        const strip = (main && j === 0) || j % 4 === 3
        if (strip && long)
          bar(f, u + 0.043, (top + y) / 2 - 0.099, 0.195, 0.232, top - y - 0.293, 0.46, 0xdedcce)
        const side = stair ? 0.235 : long ? 0.105 : 0.213
        const l1 = u + unit * side,
          r1 = u + unit * (1 - side)
        if (r1 - l1 < 1.21) continue
        for (let i = 0; i < n; i++) {
          const low = y + floor * i
          const base = low + floor * (stair ? 0.143 : 0.301)
          const high = low + floor * (stair ? 0.918 : 0.816)
          const col = stair ? 0x395361 : glass
          const offset = corner || stair ? 0.229 : 0.117
          const count = Math.max(2, Math.round((r1 - l1) / (stair ? 1.119 : 1.294)))
          windows(f, l1, r1, base, high, count, offset, 0xd8d9d4, col)
          patch(
            detail,
            f,
            l1,
            r1,
            high - floor * 0.135,
            high - floor * 0.135 + 0.081,
            offset + 0.019,
            0xd2d7d5,
          )
          if (!long) continue
          if (i > 0)
            patch(
              detail,
              f,
              u + 0.033,
              u + unit - 0.02,
              low - 0.053,
              low + 0.084,
              offset + 0.006,
              geum ? 0xeee9de : 0xd7d2c6,
            )
          if (main || stair)
            bar(f, (l1 + r1) / 2, base - 0.09, offset + 0.009, r1 - l1 + 0.196, 0.112, 0.313, 0xbdbdbb)
          if (style === 'seok' || style === 'sap') {
            const color = [edge, 0x98aabc, accent, 0xb8c7c3][(j + i * 2) % 4]
            patch(detail, f, u + 0.21, l1 - 0.12, low + 0.14, low + floor - 0.089, 0.26, color)
          }
        }
      }
    }
    if (main) {
      rooms(0.414, mid - half - 0.121)
      rooms(mid + half + 0.121, a - 0.418)
    } else if (a > 5.4) rooms(0.265, a - 0.265)
    if (a > 8.64 && (!main || mid > 7))
      bar(f, 0.336, (top + y) / 2, 0.15, 0.116, top - y, 0.129, 0xb4b6b8)
  }
  // Stairs and roof services remain entirely within each wing, including
  // the angled slab at Sinju and the branches at Seoksan and Beomeo.
  let modules = 0
  for (let v = 1.665; v + 4.45 < d; v += 14.25) {
    for (const [a, q] of inside(v, v + 4.352)) {
      if (q - a < 9.14 || modules >= 5) continue
      for (let u = a + 4.91; u < q - 3.88 && modules < 5; u += 41.52) {
        const h = modules % 2 === 0 ? 1.841 : 0.845
        solid.box(...at(u, top + h / 2, v + 2.16), 5.901, h, 3.627, 0xd1cec3, angle)
        solid.box(...at(u, top + h, v + 2.16), 6.144, 0.226, 3.863, 0xacaeaa, angle)
        for (let i = 0; i < 3; i++)
          solid.box(...at(u, top + 0.287 + i * 0.185, v + 3.981), 3.731, 0.117, 0.094, 0x5f7179, angle)
        modules++
      }
    }
  }
  if (geum)
    solar(detail, (u, h, v) => at(w - 7.11 + u, h, d - 21.8 + v), angle, 9.36, 12.31, top + 0.437)
}
