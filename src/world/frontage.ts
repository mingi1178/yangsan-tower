import type { Building, XZ } from '../model'
import { fuelRoof, retailVolumes } from './sapnyangSite'
import { terminalVolumes } from './terminalSite'
import { icdVolumes } from './icdSite'
import { fieldSite } from './pnuSite'
import { hasRecess, villaSite } from './villaSite'
import { rangeVolumes } from './graceSite'
import { worksVolumes } from './spurSite'
import { serviceVolumes } from './gokServiceSite'
import { Batch, local } from './batch'

const stationLot = '955220105'
export function podium(b: Building): Building {
  return b.id === stationLot ? { ...b, levels: 5, h: 20.43 } : b
}

type Volume = Building & { suspended?: true }

// A canopy has a usable lower face. Only the first volume is elevated,
// subsequent sections enclose the solid rear room or office at ground level.
function suspended([canopy, ...walls]: Building[]): Volume[] {
  return [{ ...canopy, suspended: true }, ...walls]
}

/** The registered outline is the dark podium, not the pale upper tower.
 * Both share one map ID. Count the footprint once in the source inventory. */
export function volumes(b: Building): Volume[] {
  if (b.finish && ['oil', 'east-pumps', 'east-bays', 'ic-gas', 'spur-lpg'].includes(b.finish.style))
    return suspended([fuelRoof(b)])
  if (b.finish?.style === 'icd-main') return icdVolumes(b)
  if (b.finish?.style === 'pnu-field') {
    const { upper, lower } = fieldSite(b)
    return suspended([upper, lower])
  }
  if (hasRecess(b)) {
    const { upper, lower } = villaSite(b)
    return suspended([upper, lower])
  }
  if (b.finish?.style === 'range') return suspended(rangeVolumes(b))
  if (b.finish?.style === 'spur-works') return suspended(worksVolumes(b))
  if (b.finish?.style === 'gok-service') return suspended(serviceVolumes(b))
  if (b.finish?.style === 'appliance') return retailVolumes(b)
  if (b.finish?.style === 'terminal') return terminalVolumes(b)
  if (b.parts?.length) return b.parts.map((part) => ({ ...b, ...part, parts: undefined }))
  if (b.id === '471840293') {
    // The low pool hall shares the east wall of the three-storey block.
    const [a, b0, c, d, e, f] = b.rings[0]
    const joint: XZ = [b0[0] + f[0] - a[0], b0[1] + f[1] - a[1]]
    return [
      { ...b, rings: [[a, b0, joint, f]] },
      { ...b, rings: [[joint, c, d, e]], h: 11.27, levels: 1 },
    ]
  }
  if (b.id !== stationLot) return [b]
  const lower = podium(b)
  const ring: XZ[] = [
    [-523.69, 123.87],
    [-502.52, 125.98],
    [-502.2, 123.66],
    [-484.42, 125.39],
    [-489.95, 169.31],
    [-493.31, 171.95],
    [-527.55, 168.44],
  ]
  return [
    lower,
    {
      ...b,
      id: 'namyangsan-upper',
      base: lower.h - 0.095,
      levels: b.levels - lower.levels,
      rings: [ring],
    },
  ]
}
export function paleBlock(b: Building) {
  return b.id === 'namyangsan-upper' || b.id === '955220104'
}
export function stationBays(b: Building, trim: Batch, i: number, angle: number, w: number) {
  const [x, z] = b.rings[0][i],
    h = b.h - b.base
  const bar = (u: number, y: number, l: number, v: number, d: number, c: number, k = 0.13) =>
    trim.box(...local(x, y, z, angle, u, -k), l, v, d, c, angle)
  const lower = b.id === stationLot
  const pale = b.id === 'namyangsan-upper'
  const mid = b.base + h * 0.5,
    stone = pale ? 0xf8f5f0 : 0xb4b6b2
  if (lower) {
    for (let j = 0; j <= b.levels; j++)
      bar(w * 0.5, b.base + (h * j) / b.levels, w + 0.17, 0.704, 0.46, 0x374543)
    if (w > 13) {
      for (let j = 1; j <= 3; j++) bar((w * j) / 4, mid, 0.29, h, 0.35, 0x27363a)
      for (let j = 1, n = Math.round(w / 1.68); j < n; j++)
        bar((w * j) / n, mid, 0.07, h, 0.143, 0x5b6768, 0.238)
      for (let j = 0; j <= b.levels; j++) {
        const y = b.base + (h * j) / b.levels
        bar(w / 2, y + 0.36, w, 0.124, 0.274, 0x8a9694, 0.24)
        bar(w / 2, y - 0.35, w, 0.118, 0.251, 0x687978, 0.245)
      }
      bar(w / 2, b.h + 0.47, w + 0.12, 0.95, 0.379, 0x404b4e)
      bar(w / 2, b.h + 1, w + 0.25, 0.14, 0.528, 0x808988)
    }
    return
  }
  bar(w / 2, b.h + 0.32, w + 0.16, 0.84, 0.32, stone)
  if (w < 9) return
  for (const j of [0, 1]) {
    const u = j ? w - 1.47 : 1.21
    bar(u, mid, 1.72, h, 0.47, stone)
    bar(u + 1.06, mid, 0.27, h, 0.31, 0x7e8783)
  }
  const n = Math.floor(w / 11)
  for (let j = 1; j < n; j++) bar((w * j) / n, mid, 0.46, h, 0.44, pale ? 0xe5e3d8 : 0x88939a)
  if (pale && w > 28) {
    // Narrow spandrels and pale articulated corner bands on the
    // tower. The darker curtain wall stops at the podium roof.
    for (let k = 0; k <= b.levels; k++) {
      const y = b.base + (h * k) / b.levels
      bar(w / 2, y, w - 0.14, 0.193, 0.224, 0xe0ded9, 0.091)
    }
    for (const u of [2.36, w - 2.33]) {
      bar(u, mid, 0.47, h, 0.531, 0xb49d84, 0.263)
      bar(u, mid, 0.26, h, 0.581, 0xd5c5af, 0.281)
    }
    for (let j = 0; j < 5; j++) {
      const q = 3.04 + j * 2.83
      bar(q, b.h + 0.47, 2.32, 1.01, 1.61, 0x98a19e, -1.91)
      bar(q, b.h + 1.021, 2.39, 0.146, 1.7, 0xcdcdca, -1.91)
      bar(q, b.h + 1.1, 0.89, 0.103, 0.87, 0x444853, -1.91)
    }
    const c = w * 0.762
    bar(c, mid, 5.47, h, 0.28, 0xc1b7a6)
    for (let j = 0; j < b.levels; j++)
      bar(c - 0.93, b.base + (h * (j + 0.54)) / b.levels, 0.914, 1.35, 0.147, 0x506367, 0.303)
  }
  if (w > 27) {
    if (!pale) {
      for (let j = 1; j < b.levels; j++)
        bar(w / 2, b.base + (h * j) / b.levels, w, 0.123, 0.24, 0x989b9b, 0.094)
      bar(w * 0.436, mid, 1.04, h, 0.4, 0x876855, 0.126)
    }
    bar(w * 0.3, b.h + 1.3, 6.35, 2.84, 4.88, 0xc6c7c1, -4.54)
    for (let j = 0; j < 3; j++) bar(w * 0.51 + j * 2.62, b.h + 0.65, 2.16, 1.44, 2.89, 0xabadaa, -3.48)
  }
}
