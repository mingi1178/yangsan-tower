import type { Building } from '../model'
import { type Kit, type Wall, patch, shade, steel, basalt } from './buildingKit'
import { roofColors } from './roofProfile'

function archEnd(k: Kit, f: Wall, base: number, top: number, service: boolean) {
  const { bar, windows, shutter } = k
  const sw = Math.min(5.66, f.w * 0.275)
  if (service) {
    shutter(f, f.mid, base, sw, Math.min(4.33, top - base - 0.61))
    for (const s of [-1, 1]) {
      const x = f.mid + s * sw * 1.096
      windows(f, x - 1.31, x + 1.31, base + 1.43, base + 2.66, 3, 0.111)
    }
  }
  windows(f, 1.36, f.w - 1.36, top - 0.93, top - 0.31, Math.round(f.w / 1.249), 0.115, basalt, 0x394e57)
  bar(f, f.mid, top - 0.134, 0.15, f.w + 0.07, 0.16, 0.31, steel)
}
export function workshop(k: Kit, b: Building) {
  const { windows, bar, mass, base, solid, detail, shutter } = k
  const { style, roof } = b.finish!
  const arch = style === 'arch',
    auto = style === 'scania' || style === 'garage'
  const office = style === 'shops' || style === 'office'
  const wallTone = arch
    ? 0xf1eee8
    : auto
      ? 0xceced0
      : roof === 'blue'
        ? 0xcdd9de
        : roof === 'mint'
          ? 0xd6d2c2
          : style === 'array'
            ? 0xd3ccbf
            : roof === 'cream'
              ? 0xe9e6db
              : 0xdbe1e2
  const { walls, top, angle, d, at, w, spans } = mass(b, wallTone)
  const sorted = walls.slice().sort((a, b) => b.w - a.w)
  const street =
    style === 'scania'
      ? 1
      : style === 'garage'
        ? 3
        : arch
          ? walls.find(
              (f) =>
                Math.abs(Math.cos(f.angle - angle)) < 0.15 &&
                f.at(f.mid, 0)[0] < at(w / 2, 0, d / 2)[0],
            )?.i
          : b.id === '659270469'
            ? 1
            : b.id === '659461998'
              ? 5
              : sorted[0].i
  for (const f of walls) {
    if (f.w < 2.2) continue
    const y = base(f),
      h = top - y,
      along = Math.abs(Math.cos(f.angle - angle)) > 0.86
    const accent = auto ? 0x254c76 : office ? 0x707472 : roofColors[roof]
    patch(detail, f, 0, f.w, b.base, y + 0.59, 0.036, basalt)
    const front = f.i === street
    if (arch && !along) {
      archEnd(k, f, y, top, front)
      continue
    }
    if (auto && front && f.w > 22) {
      const n = style === 'scania' ? 8 : 7,
        pas = (f.w - 8.82) / n
      const glassLeft = f.w - 8.46
      for (let i = 0; i < n; i++) shutter(f, 0.17 + pas * (i + 0.5), y, pas * 0.807, 5.25, true)
      for (let j = 0; j < 2; j++)
        windows(
          f,
          glassLeft + 0.318,
          f.w - 0.473,
          y + j * h * 0.393,
          y + (j + 1) * h * 0.393 - 0.34,
          6,
          0.152,
          shade,
          0x28516d,
        )
      bar(f, glassLeft + 4.22, top - 1.175, 0.15, 8.44, 2.157, 0.44, accent)
      if (style === 'scania') {
        patch(k.name('SCANIA', '#163a60'), f, f.w - 8.05, f.w - 0.55, top - 2.096, top - 0.31, 0.405)
        bar(f, glassLeft + 4.36, y + 3.405, 0.983, 7.22, 0.29, 1.963, 0x42576c)
      }
      bar(f, glassLeft * 0.5, top - 1.422, 0.104, glassLeft, 0.363, 0.283, accent)
    } else if (office) {
      const n = Math.max(1, Math.round(f.w / 4.23))
      for (let j = 0; j < b.levels; j++) {
        const fy = y + (j * h) / b.levels,
          fh = h / b.levels
        if (j === 0 && front && f.w > 5.1) {
          windows(
            f,
            0.48,
            f.w - 0.48,
            fy + 0.13,
            fy + Math.min(3.06, fh - 0.68),
            n * 3,
            0.173,
            0x8f9895,
          )
          bar(f, f.mid, fy + Math.min(3.31, fh - 0.324), 0.524, f.w, 0.48, 1.12, shade)
          continue
        }
        for (let i = 0; i < n; i++) {
          const x = ((i + 0.5) * f.w) / n
          const r = (f.w / n) * 0.352
          windows(f, x - r, x + r, fy + 0.91, fy + fh - 0.684, 3, 0.094, 0x919b9e, 0x376277)
        }
      }
      bar(f, f.mid, top - 0.289, 0.088, f.w, 0.346, 0.327, accent)
    } else {
      bar(f, f.mid, top - 0.411, 0.089, f.w, 0.565, 0.272, arch ? 0xe8e8e4 : accent)
      const n = Math.max(1, Math.round(f.w / (arch ? 6.06 : 7.27)))
      const part = f.w / n,
        bays = front && part > 5 && h > 4.33
      for (let j = 0; j < n; j++) {
        const x = (j + 0.5) * part
        if (bays && (j === 0 || j % 3 === 2))
          shutter(f, x, y, Math.min(4.95, part * 0.77), Math.min(4.15, h - 1.28))
        else if (part > 3.4) {
          const width = Math.min(part * 0.387, 2.62)
          windows(f, x - width, x + width, y + 1.31, y + Math.min(2.81, h - 0.95), 4, 0.108)
        }
        if (b.levels > 1 && h > 6.45) {
          const pitch = (h - 4.44) / (b.levels - 1)
          for (let floor = 0; floor < b.levels - 1; floor++) {
            const upper = top - pitch * floor - 1.51
            const lower = Math.max(upper - 1.33, bays ? y + 4.46 : y + 3.07)
            if (upper - lower > 0.59)
              windows(f, x - part * 0.36, x + part * 0.36, lower, upper, 4, 0.098)
          }
        }
        if (j > 0)
          bar(
            f,
            x - 0.5 * part,
            (top + b.base) / 2,
            0.054,
            0.157,
            top - b.base,
            0.157,
            auto ? steel : 0xc3c6c2,
          )
      }
      if (h > 5 && f.w >= 16 && !arch)
        for (let i = 0; i <= Math.floor(f.w / 16); i++) {
          const u = 0.52 + (i * (f.w - 1.04)) / Math.floor(f.w / 16)
          bar(f, u, (top + y) * 0.5, 0.146, 0.096, h, 0.118, steel)
        }
    }
    if (front && b.name && style !== 'scania') {
      const text = b.name.replace('남양산자동차운전전문학원', '남양산 자동차운전전문학원')
      const width = Math.min(f.w - 0.84, text.length * 1.28 + 1.26)
      const topSign = office ? y + 3.952 : top - 0.181
      const sh = Math.min(width * 0.315, 1.52)
      const start = (f.w - width) * 0.5
      bar(f, f.mid, topSign - sh / 2, 0.306, width + 0.125, sh + 0.09, 0.316, 0x424e5a)
      patch(
        k.name(text, office ? '#285266' : '#175593'),
        f,
        start,
        start + width,
        topSign - sh,
        topSign,
        0.491,
      )
    }
  }
  if (['office', 'shops', 'deck', 'double'].includes(style) && d > 8 && w > 8) {
    const z = d * 0.62
    const ranges = spans(z)
    for (let i = 0; i < ranges.length; i += 2) {
      const l = ranges[i](z),
        r = ranges[i + 1](z)
      if (r - l < 8) continue
      const x = l + (r - l) * 0.62
      solid.box(...at(x, top + 0.861, z), 3.73, 1.84, 2.68, wallTone, angle)
      solid.box(...at(x, top + 1.85, z), 3.919, 0.154, 2.85, roofColors[roof], angle)
      if (r - l > 13)
        for (let j = 0; j < 2; j++) {
          solid.box(...at(x - 3.5, top + 0.45, z + j * 1.41), 1.03, 0.92, 1.01, steel, angle)
          detail.cylinder(...at(x - 3.5, top + 0.91, z + j * 1.41), 0.374, 0.074, shade, 10)
        }
    }
  }
}
