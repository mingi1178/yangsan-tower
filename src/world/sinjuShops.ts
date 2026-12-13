import type { Building } from '../model'
import { patch, type Wall, type Kit, chalk, steel, shade } from './buildingKit'
import { board, type Shop } from './geumoro'
import { doorPair, awning, rooftop } from './commerce'

type Panel = Shop['upper'][number]
// Edges are listed in the order of the original survey, starting on the
// service side. Long walls hidden against the next shop are mostly blind.
type Row = { stone: number; faces: Record<number, Panel[]>; upper: Panel[] }
const white = '#f4f1e7',
  navy = '#223452',
  dark = '#303136',
  red = '#c53a33'
const offices: Record<string, Row> = {
  'sinju-bake': {
    stone: 0xd5c4ac,
    faces: {
      0: [
        ['빵무라', '#594136', white, 'bakery'],
        ['더리터', '#18488f', '#ffda44', 'dining'],
        ['풀흔', '#4e6155'],
      ],
    },
    upper: [],
  },
  'sinju-cafe': {
    stone: 0xcdc5b7,
    faces: {
      2: [
        ['COMPOSE COFFEE', '#fac22b', dark, 'dining'],
        ['GS25', '#1386ae'],
      ],
      5: [
        ['나라공인중개사사무소', '#bf4333'],
        ['헤어바이봄', dark],
        ['이편한대림세탁', '#2a509a'],
      ],
    },
    upper: [['고운소리 음악교습소', white, '#852d3c']],
  },
  'hs-post': { stone: 0xdad9d2, faces: { 2: [['양산황산우체국', red, white, 'civil']] }, upper: [] },
  'hs-nam': {
    stone: 0xc8bca8,
    faces: {
      2: [
        ['GS 리테일', '#248f99'],
        ['남양프라자', '#434042', white, 'lobby'],
      ],
    },
    upper: [
      ['보노헤어', '#433936'],
      ['시원신통한의원', white, '#76522a'],
      ['윤선생 IGSE', navy],
      ['하E 영어학원', white, dark],
    ],
  },
  'hs-m': {
    stone: 0xafa69d,
    faces: {
      8: [
        ['굿샵', dark],
        ['가야서점 문구팬시', navy, '#f8d651'],
      ],
    },
    upper: [
      ['피아노 음악학원', navy, white],
      ['고공수 스터디카페', white, dark],
      ['터닝포인트 영어학원', '#e9ce59', navy],
      ['M 프라자', dark],
    ],
  },
  'hs-bread': {
    stone: 0xb3ab9a,
    faces: {
      6: [
        ['황산정육점', '#f1dc48', red],
        ['PARIS BAGUETTE', '#3a3738', white, 'bakery'],
      ],
    },
    upper: [['원탑 태권도', white, navy]],
  },
  'hs-study': {
    stone: 0xbcb8bc,
    faces: { 2: [['홈  마  트', red]] },
    upper: [
      ['위에듀', white, navy],
      ['잇올 스파르타', red],
      ['STARDOM      PC', white, navy],
      ['독서실', navy],
    ],
  },
  'hs-sy': {
    stone: 0xd7c9b2,
    faces: {
      2: [
        ['S & Y', dark, white, 'lobby'],
        ['킴스 고기백화점', red],
        ['킴스 식육식당', '#523425', white, 'dining'],
      ],
      3: [['카페 051', dark, white, 'dining']],
      4: [['CAFE 051', dark, white, 'dining']],
      6: [['온다한의원', '#28916a', white, 'lobby']],
    },
    upper: [
      ['온다한의원', '#269466'],
      ['윈썸 스터디카페', dark],
      ['하이클래스 학원', navy],
      ['토리 PC', '#9c3731'],
    ],
  },
}

// A narrow central entry, stock behind the side panes, and deep cloth
// awnings. Keep the bookshop's blade sign clear of the projecting fabric.
function retail(k: Kit, f: Wall, key: string, panels: Panel[], y: number, top: number) {
  const { w } = f
  const post = key === 'hs-post',
    bread = key === 'hs-bread',
    study = key === 'hs-study',
    m = key === 'hs-m'
  const frame = post ? steel : bread || study || m ? 0x514949 : 0x757a7e
  const eave = key === 'sinju-bake' ? top - 0.37 : y + (post ? 4.09 : bread || study ? 4.85 : 4.51)
  const soffit = eave - (study ? 1.54 : post ? 0.83 : 1.18)
  const edges = post
    ? [0, w]
    : bread
      ? [0, w * 0.328, w]
      : m
        ? [0, w * 0.36, w]
        : panels.map((_, i) => (i * w) / panels.length).concat(w)
  patch(k.solid, f, 0, w, y, eave, 0.046, frame)
  panels.forEach((p, i) => {
    const l = edges[i] + 0.155,
      r = edges[i + 1] - 0.155,
      center = (l + r) / 2
    const n = Math.max(3, Math.round((r - l) / 1.49))
    k.bay(f, l, r, y + 0.124, soffit, 0.105, p[3] ?? (m ? 5 : 3), n)
    for (let t = 0; t <= n; t++)
      k.bar(f, l + ((r - l) * t) / n, (soffit + y) / 2, 0.121, 0.073, soffit - y, 0.094, frame)
    k.bar(f, center, y + 2.624, 0.144, r - l, 0.082, 0.096, frame)
    k.bar(f, center, y + 0.027, 0.32, r - l + 0.164, 0.165, 0.772, 0xb9b3ac)
    const gate = post ? center - 2.47 : study ? center + 1.411 : bread && i === 1 ? l + 2.319 : center
    doorPair(k, f, gate, y, 0.216, Math.min(2.24, (r - l) * 0.42))
    if (post) {
      k.bar(f, center, eave - 0.424, 0.179, w, 0.929, 0.378, 0xb82825)
      board(k, f, p, center - 6.839, center + 2.3, soffit, 0.829, 0.403)
      for (const u of [gate - 2.57, gate + 2.57]) {
        k.bar(f, u, y + 1.54, 0.264, 0.387, 3.11, 0.673, 0xc5c4c0)
      }
      k.bar(f, gate, y + 2.973, 0.734, 6.21, 0.24, 1.71, 0x8d9399)
      k.bar(f, r - 2.22, y + 0.681, 1.08, 0.712, 1.417, 0.553, 0xca342b)
      k.bar(f, r - 2.22, y + 1.135, 1.38, 0.56, 0.111, 0.087, shade)
      k.obstacles.add('postbox', f.at(r - 2.46, y, 1.08), f.at(r - 1.98, y, 1.08), 0.67, 0, 1.45)
    } else {
      board(k, f, p, l - 0.105, r + 0.105, soffit + 0.028, eave - soffit - 0.127)
      if (m || study || (bread && i === 0))
        awning(k, f, center, soffit - 0.041, r - l + 0.115, m ? 0x187978 : 0xc92b47)
    }
    k.lights.box(
      ...f.at(center, soffit - 0.115, 0.311),
      Math.min(7, r - l - 0.52),
      0.049,
      0.118,
      0xfff6d3,
      f.angle,
    )
    k.entranceGlow(f, gate, Math.min(5.9, (r - l) * 0.655))
  })
  if (m) {
    k.bar(f, w - 0.433, y + 5.824, 0.663, 0.975, 1.374, 0.277, 0xb93831)
    patch(k.name('책', red, white, 41, 49), f, w - 0.892, w + 0.026, y + 5.174, y + 6.474, 0.808)
    k.bar(f, w - 0.431, y + 5.762, 0.271, 0.236, 0.52, 0.622, steel)
  }
  if (study) {
    for (let j = 0; j < 6; j++) {
      const u = 1.51 + j * 0.816
      k.bar(f, u, y + 0.339, 1.22, 0.748, 0.524, 0.699, j % 2 ? 0xbb9061 : 0x848456)
      k.bar(f, u, y + 0.64, 1.22, 0.69, 0.092, 0.633, 0x523b2b)
      for (let t = -1; t <= 1; t++)
        k.detail.cylinder(
          ...f.at(u + t * 0.198, y + 0.74, 1.238),
          0.096,
          0.14,
          j % 2 ? 0xdc9b28 : 0x98a647,
          6,
        )
    }
    k.obstacles.add('stock', f.at(1.34, y, 1.22), f.at(5.76, y, 1.22), 0.904, 0, 0.91)
  }
  return eave
}

function upperFloor(k: Kit, f: Wall, key: string, h: number, cap: number, sign?: Panel) {
  const { w, mid } = f
  const bakery = key === 'hs-bread',
    post = key === 'hs-post',
    glass = key === 'hs-study'
  const columns = Math.max(1, Math.round(w / (glass ? 5.926 : 4.716)))
  const pitch = w / columns
  const sill = post ? 0.906 : 0.189
  const beam = post ? 0.872 : bakery ? 2.96 : 1.272
  for (let i = 0; i < columns; i++) {
    const l = pitch * i + (post ? 0.453 : 0.167),
      r = pitch * (i + 1) - (post ? 0.453 : 0.167)
    k.windows(
      f,
      l,
      r,
      h + sill,
      cap - beam,
      Math.round(pitch / 1.59),
      0.112,
      glass ? 0x3e6d72 : steel,
      glass ? 0x296872 : 0x385664,
    )
    patch(k.detail, f, l, r, h + sill + 0.671, h + sill + 0.765, 0.142, steel)
  }
  k.bar(f, mid, cap - 0.064, 0.117, w, 0.122, 0.297, 0x979999)
  if (post || !sign) return
  if (bakery) {
    k.bar(f, mid, cap - 1.476, 0.103, w, 2.841, 0.184, 0xdcd9cc)
    k.bar(f, mid, cap - 2.355, 0.213, w, 0.37, 0.066, 0x304877)
    k.bar(f, mid, cap - 1.94, 0.213, w, 0.312, 0.066, 0xb93136)
    board(k, f, sign, 1.72, w - 1.72, cap - 1.719, 1.366)
    k.bar(f, mid, cap + 0.563, 0.047, w - 2.35, 1.313, 0.338, 0x6d6360)
    board(k, f, ['태 권 도', red], 1.795, w - 1.795, cap + 0.063, 1.021)
    return
  }
  const span = Math.min(w - 0.344, 12.65)
  board(k, f, sign, mid - span / 2, mid + span / 2, cap - 1.237, 1.12)
}

export function sinjuShops(k: Kit, b: Building) {
  const key = b.finish!.style
  const row = offices[key]
  const model = k.mass(b, row.stone)
  const { walls, top, angle } = model
  for (const f of walls) {
    const { w, mid, i } = f,
      y = k.base(f)
    k.bar(f, mid, top + 0.162, 0.036, w + 0.115, 0.325, 0.244, 0x9a9c9b)
    const panels = row.faces[i]
    if (panels) {
      const eave = retail(k, f, key, panels, y, top)
      const step = (top - eave) / Math.max(1, b.levels - 1)
      for (let j = 1; j < b.levels; j++) {
        const display = key === 'hs-sy' ? i === 2 || i === 4 : key !== 'sinju-cafe' || i === 2
        upperFloor(
          k,
          f,
          key,
          eave + (j - 1) * step,
          eave + j * step,
          display ? row.upper[j - 1] : undefined,
        )
      }
    } else if (w > 2.1) {
      const end = Math.cos(f.angle - angle)
      const blank =
        Math.abs(end) < 0.21 && !key.startsWith('sinju-') && !['hs-sy', 'hs-post'].includes(key)
      const step = (top - y) / b.levels
      k.bar(f, mid, y + 0.29, 0.048, w, 0.686, 0.134, 0x888785)
      for (let j = 0; j < b.levels; j++) {
        const h = y + j * step
        patch(k.detail, f, 0.033, w - 0.033, h + step - 0.341, h + step - 0.199, 0.037, 0xa2a19d)
        if (blank) continue
        const n = Math.max(1, Math.floor(w / 5.29))
        for (let m = 0; m < n; m++) {
          const u = ((m + 0.5) * w) / n
          const dx = Math.min(2.089, (w / n) * 0.32)
          k.windows(f, u - dx, u + dx, h + 1.043, h + Math.min(3.153, step - 0.531), 3, 0.079, chalk)
        }
      }
    }
  }
  if (b.levels > 1) rooftop(k, model, b.h, Math.round(model.d * 3))
}
