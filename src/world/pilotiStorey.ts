import type { Building } from '../model'
import { type Kit, sides, patch, wallAt } from './buildingKit'
import { doorPair } from './commerce'
import { villaSite } from './villaSite'

const grey = 0x75736e,
  curb = 0xd6d1c5

// This is a true opening. Only the floor above spans the parking apron.
export function pilotiStorey(k: Kit, b: Building, seed: number) {
  const site = villaSite(b)
  const { at, soffit, lower, w, angle, pitch, n, stalls, depth } = site
  const { solid, detail, obstacles } = k
  const frame = [0x847361, 0x564740, 0x796d69, 0x4d4d4d][seed % 4]
  for (const f of sides(lower)) {
    patch(solid, f, 0, f.w, b.base, soffit, 0.003, frame, 0.55, 0.98)
    if (f.w > 1) patch(detail, f, 0, f.w, soffit - 0.365, soffit - 0.308, 0.021, grey)
  }
  const grade = (u: number, t: number, h = 0) => {
    const p = at(u, 0, t)
    p[1] = k.height(p[0], p[2]) + h
    return p
  }
  const tile = (l: number, r: number, a: number, q: number, h: number, col: number) => {
    detail.quad(grade(l, a, h), grade(l, q, h), grade(r, q, h), grade(r, a, h), col)
  }
  for (let i = 0; i < 4; i++) {
    const a = (-depth * i) / 4,
      r = a - depth / 4
    tile(0, pitch * n, a, r, 0.083, site.showroom ? 0xb6b9b2 : 0x8a8983)
    tile(pitch * n, w, a, r, 0.084, 0xb2a99d)
  }
  solid.box(...at(w / 2, soffit + 0.101, -depth / 2), w, 0.224, depth, 0xb4afa2, angle)
  solid.box(...at(w / 2, soffit + 0.084, 0), w + 0.413, 0.467, 0.271, frame, angle)
  if (site.showroom) {
    const wall = wallAt(at(0, 0), at(w, 0))
    const y = k.base(wall)
    for (let j = 0; j < 10; j++) {
      const u = (w * j) / 10,
        v = u + w / 10
      patch(k.panes, wall, u, v, y + 0.1, soffit - 0.183, 0.088, 0x7fabae)
      k.bar(wall, u, soffit - 1.947, 0.097, 0.053, 3.51, 0.106, 0x3e4143)
      if (j % 2 === 0)
        k.daylight.box(...at(v, soffit - 0.173, -2.12), 1.173, 0.083, 0.259, 0xfffae9, angle)
    }
    solid.box(...at(w * 0.5, soffit - 0.055, -depth * 0.5), w, 0.114, depth, 0xede9e5, angle)
    k.bar(wall, w * 0.5, soffit + 0.296, 0.18, w + 2.17, 1.037, 0.39, 0x957355)
    patch(
      k.name('HYUNDAI    양산남부', '', '#f7f7ee', 335, 44),
      wall,
      w / 2 - 4.02,
      w / 2 + 4.02,
      soffit - 0.109,
      soffit + 0.721,
      0.397,
    )
    obstacles.add('wall', at(0, y), at(w, y), 0.163, -0.6, 3.67)
    k.entranceGlow(wall, w * 0.5)
    return site
  }
  for (let i = 0; i <= n; i++) {
    const x = i * pitch
    tile(x - 0.039, x + 0.039, 0.024, -depth + 0.3, 0.104, curb)
    if (i === 0) continue
    const p = grade(x, -0.384)
    const h = soffit - p[1]
    solid.box(...at(x, p[1] + h / 2, -0.384), 0.337, h + 0.14, 0.452, frame, angle)
    obstacles.add('pier', grade(x, -0.513), grade(x, -0.243), 0.394, -0.1, h)
    for (const y of [0.406, 0.667])
      detail.box(...at(x, p[1] + y, -0.384), 0.358, 0.083, 0.469, 0xd19d52, angle)
  }
  for (const bay of stalls) {
    const x = bay.mid
    if (bay.occupied)
      obstacles.add('parked', grade(x, -4.17), grade(x, -1.45), 1.926, -0.03, bay.kind ? 1.8 : 1.53)
    for (const off of [-0.725, 0.725])
      detail.box(...grade(x + off, -4.63, 0.169), 0.493, 0.153, 0.193, 0x393938, angle)
  }
  const rear = wallAt(at(0, 0, -depth), at(w, 0, -depth))
  const entry = w - 0.817
  doorPair(k, rear, entry, k.base(rear, entry) + 0.11, 0.078, 1.11)
  detail.box(...at(entry, soffit - 0.104, -2.85), 0.228, 0.147, 1.36, 0x584c42, angle)
  k.daylight.box(...at(entry, soffit - 0.191, -2.85), 0.189, 0.034, 1.268, 0xffe5c3, angle)
  k.pool((x, t) => grade(entry + x, -2.85 + t, 0.145), 1.28, 2.48, 0xffdfb7, 0.26)
  const street = wallAt(at(0, 0), at(w, 0))
  const num = b.name.match(/ (\d+(?:-\d+)?)$/)?.[1]
  if (num)
    patch(
      k.name(num, '#304863', '#e4f3ff', 56, 29),
      street,
      entry - 0.902,
      entry - 0.437,
      soffit - 0.061,
      soffit + 0.193,
      0.151,
    )
  return site
}
