import { patch, type Kit, type Wall } from './buildingKit'

// 112 beside Ssangyong 104, viewed from the southeast on the estate path.
export function brickNursery(k: Kit, f: Wall, y: number, top: number) {
  k.bar(f, f.mid, top - 0.048, 0.401, f.w + 0.634, 0.274, 1.17, 0xeee6cf)
  k.bar(f, f.mid, top + 0.095, 0.403, f.w + 0.651, 0.134, 1.203, 0x815048)
  const len = Math.floor(f.w / 3.37),
    step = f.w / len
  const ink = 0x364343
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < len; i++) {
      const u = step * (i + 0.492),
        wide = i < 3 || i === len - 1
      const h = y + (j + 0.54) * (top - y) * 0.5,
        a = wide ? 0.79 : 0.426,
        v = wide ? 1.045 : 0.507
      k.bar(f, u, h, 0.069, a * 2 + 0.152, v * 2 + 0.168, 0.128, 0x3b3027)
      k.windows(f, u - a, u + a, h - v, h + v, wide ? 2 : 1, 0.146, ink, 0x2b474d)
      k.bar(f, u, h - v - 0.083, 0.164, a * 2 + 0.253, 0.118, 0.228, 0x61372a)
      if (wide) k.bar(f, u, h - v * 0.46, 0.227, a * 2, 0.061, 0.093, ink)
    }
  const title = '쌍용어린이집'
  for (let i = 0; i < title.length; i++) {
    const x = 2.42 + i * 1.103
    patch(
      k.name(
        title[i],
        '',
        ['#eb9bb6', '#f69955', '#92c383', '#79ace0', '#c395d7', '#dda76d'][i],
        63,
        68,
      ),
      f,
      x - 0.537,
      x + 0.537,
      y + (top - y) * 0.5 - 0.526,
      y + (top - y) * 0.5 + 0.589,
      0.151,
    )
  }
  const n = Math.ceil(f.w / 3.72)
  for (let i = 0; i < n; i++) {
    const u = ((i + 0.5) * f.w) / n
    k.bar(f, u, y + 0.417, 2.755, f.w / n + 0.023, 1.027, 0.36, 0x91533c)
    k.bar(f, u, y + 0.968, 2.755, f.w / n + 0.052, 0.137, 0.48, 0xd3c5b1)
    if (i % 2 === 0) k.bar(f, u, y + 0.683, 2.09, f.w / n - 0.28, 1.056, 0.743, 0x53653e)
  }
  k.obstacles.add('fence', f.at(0, y, 2.755), f.at(f.w, y, 2.755), 0.493, -0.08, 1.044)
}
