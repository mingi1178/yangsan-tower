import type { Building } from '../model'
import { type Kit, type Wall, patch, steel, chalk, shade, wallAt } from './buildingKit'
import { board, streetFacade, type Shop } from './geumoro'
import { rooftop } from './commerce'
import { frontagePlan, retailVolumes } from './sapnyangSite'

type Panel = Shop['upper'][number]
interface Store extends Shop {
  // Edges of the original survey polygon, followed by any return walls.
  front: number
  other?: Record<number, Panel[]>
  corner?: number
  glass?: number
  band?: number
}
const green = '#265641',
  red = '#b93f31',
  silver = '#edede8',
  black = '#2d343c',
  blue = '#31557d'
export const sapnyang: Record<string, Store> = {
  'entrance-study': {
    base: 0xddd7ce,
    front: 1,
    band: 0x404850,
    ground: [
      ['MAX 체대입시', black, undefined, 'studio'],
      ['양산교육원', '#e3ded6', black, 'civil'],
    ],
    upper: [['앤즈 스터디메이트', blue]],
    other: { 2: [['MAX', red, undefined, 'studio']] },
  },
  shinjin: {
    base: 0xe4ddcc,
    front: 1,
    ground: [
      ['한국감정금거래소', '#574430', '#f5da91', 'civil'],
      ['동물농장', silver, '#c55880'],
      ['1 + 1 COFFEE', black, undefined, 'dining'],
    ],
    upper: [
      ['양산동물메디컬센터', '#343a43'],
      ['GH 영수전문학원', silver, blue],
      ['GnB 영어', red],
      ['신진프라자', '#504540'],
    ],
    other: {
      0: [
        ['동물농장', '#b982a9'],
        ['프리비맨즈헤어', black, undefined, 'civil'],
      ],
    },
  },
  sushi: {
    base: 0xc9b9ae,
    front: 5,
    ground: [
      ['화림초밥', '#453534', undefined, 'dining'],
      ['커피에 흐르는 선율', '#d8d3c1', '#433328', 'dining'],
    ],
    upper: [['예수진 화장품', silver, black]],
    other: { 2: [['화림초밥', '#544438', undefined, 'dining']] },
  },
  'roof-plaza': {
    base: 0xba856b,
    front: 2,
    ground: [['지엘비빌딩', '#554944', undefined, 'lobby']],
    upper: [],
  },
  vision: {
    base: 0xe6dfd2,
    front: 2,
    corner: 1,
    glass: 0x417387,
    ground: [
      ['정직유부', silver, red, 'dining'],
      ['유가네닭갈비', red, undefined, 'dining'],
      ['으뜸50안경', blue],
      ['하이오커피', green, undefined, 'dining'],
    ],
    upper: [
      ['화미주 아티클헤어', black],
      ['무적떡볶이', '#cc4938'],
      ['토즈 스터디센터', '#f6ebd1', '#35322c'],
      ['GRAM STUDY', '#3b4641'],
    ],
    other: {
      0: [
        ['솔브', black],
        ['알통떡강정', '#eb8529', undefined, 'dining'],
        ['하이오커피', green, undefined, 'dining'],
      ],
      7: [
        ['GS25', '#228ab5'],
        ['커피도서관', '#4b403c', undefined, 'dining'],
      ],
      5: [['야돈부리', '#77403a', undefined, 'dining']],
    },
  },
  seorin: {
    base: 0xd4d6d5,
    front: 7,
    band: 0xd0d2cd,
    ground: [
      ['TEN PERCENT', black, '#ffda3c', 'dining'],
      ['이은지헤어', black, undefined, 'civil'],
      ['수백당', '#f4f0dc', '#373337', 'dining'],
    ],
    upper: [
      ['박승철 헤어스투디오', silver, black],
      ['프린트카페', '#f3f0ea', blue],
      ['리얼 야구존', '#303849'],
      ['이비인후과', silver, '#a34550'],
      ['빈체르 스터디카페', blue],
    ],
    other: {
      5: [
        ['서린프라자약국', '#196750'],
        ['렌즈미', black],
      ],
      10: [
        ['렌즈미', black],
        ['기장농수산', '#174c62'],
        ['오늘 정육점', '#c4433d'],
      ],
      4: [
        ['수백당', '#763b32', undefined, 'dining'],
        ['오늘네일', '#d18f80', undefined, 'civil'],
      ],
    },
  },
  centum: {
    base: 0x9a8b7a,
    front: 4,
    corner: 5,
    ground: [
      ['센텀타워', black, undefined, 'lobby'],
      ['BURGER KING', red, undefined, 'dining'],
    ],
    upper: [['보스 PC', black]],
    other: {
      6: [
        ['피카소헤어', black, undefined, 'civil'],
        ['버거킹', '#cb473b', undefined, 'dining'],
      ],
    },
  },
  newys: {
    base: 0xe4ded7,
    front: 1,
    corner: 0,
    glass: 0x45767f,
    ground: [
      ['롯데리아', '#f9c432', '#b32924', 'dining'],
      ['나우커피', '#f7dc37', '#17353c', 'dining'],
      ['배스킨라빈스', '#f4e9df', '#c05592', 'dining'],
    ],
    upper: [
      ['화이트펜슬', silver, black],
      ['마인드피아노', '#66486d'],
      ['OK PC', black],
      ['퀸 라인댄스', silver, '#c25257'],
      ['스매싱 탁구장', red],
    ],
    other: {
      5: [
        ['배스킨라빈스', '#f5ece9', '#cc5284', 'dining'],
        ['신전떡볶이', '#226b5b'],
      ],
    },
  },
}

function recess(k: Kit, f: Wall, b: Building, j: number) {
  const h = k.base(f),
    s = (b.h - h) / b.levels
  const n = Math.max(1, Math.floor(f.w / 5))
  if (f.w < 4.12) return
  for (let i = 0; i < b.levels; i++) {
    const y = h + s * i
    for (let c = 0; c < n; c++) {
      const x = (f.w * (c + 0.5)) / n,
        w = Math.min(3.17, (f.w / n) * 0.551)
      if ((c + j) % 4 === 3 && i) continue
      k.windows(f, x - w / 2, x + w / 2, y + s * 0.325, y + s * 0.726, Math.ceil(w / 1.16), 0.096)
      if (i && (i + c + j) % 4 === 2) {
        k.bar(f, x, y + 0.688, 0.334, 1.176, 0.72, 0.429, 0xc0c2bd)
        for (let l = 0; l < 6; l++)
          patch(
            k.detail,
            f,
            x - 0.458,
            x + 0.061,
            y + 0.431 + 0.079 * l,
            y + 0.476 + 0.079 * l,
            0.566,
            0x59656b,
          )
      }
    }
    patch(k.detail, f, 0, f.w, y + s - 0.245, y + s - 0.194, 0.052, 0x857e75)
  }
}

// A separate entrance sill, stainless stiles, glazing marks and pull bars
// prevent a shopfront from reading as a continuous sheet of display glass.
function doors(k: Kit, f: Wall, u: number, y: number, color: number, wide = false) {
  const half = wide ? 1.14 : 0.924,
    z = 0.293
  for (const sign of [-1, 1]) {
    const x = u + sign * half
    k.bar(f, x, y + 1.24, z, 0.077, 2.453, 0.126, color)
    k.bar(f, u + sign * 0.041, y + 1.192, z, 0.046, 2.306, 0.068, color)
    k.bar(f, u + sign * 0.154, y + 1.076, z + 0.081, 0.036, 0.641, 0.053, steel)
    for (const h of [0.783, 1.366])
      k.bar(f, u + sign * 0.155, y + h, z + 0.043, 0.037, 0.034, 0.114, color)
    k.bar(f, u + sign * 0.543 * half, y + 0.871, z + 0.048, 0.883 * half, 0.072, 0.015, 0xcad1cf)
  }
  k.bar(f, u, y + 2.438, z, 2 * half + 0.11, 0.158, 0.136, color)
  k.bar(f, u, y + 0.12, z + 0.051, 2 * half + 0.137, 0.072, 0.214, 0x8f8e87)
  k.lights.box(...f.at(u, y + 2.332, z + 0.024), 0.756, 0.035, 0.065, 0xffebc1, f.angle)
}

function ribbon(k: Kit, f: Wall & { i: number }, b: Building, store: Store, main: boolean) {
  const top = b.h,
    y = k.base(f),
    h = 4.734,
    p = (top - h - y) / (b.levels - 1),
    w = f.w
  const glass = store.glass ?? 0x6c9195
  const face = main ? store.ground : store.other![f.i]
  const width = w / face.length
  for (const [i, label] of face.entries()) {
    const start = i * width + 0.135,
      end = start + width - 0.27
    k.bay(
      f,
      start,
      end,
      y + 0.152,
      y + 3.4,
      0.146,
      label[3] ?? 2 + i,
      Math.max(3, Math.round(width / 1.448)),
    )
    board(k, f, label, start - 0.05, end + 0.05, y + 3.461, 0.951)
    if (width > 3.51)
      doors(
        k,
        f,
        start + (width - 0.27) * (i % 2 === 0 ? 0.69 : 0.35),
        y,
        i % 2 === 1 ? 0xbebcb5 : 0x434a4b,
      )
    k.bar(f, start, y + 1.713, 0.171, 0.149, 3.436, 0.25, steel)
    k.bar(f, start + width * 0.5, y + 2.544, 0.182, width - 0.11, 0.077, 0.119, steel)
    k.bar(f, start + width * 0.5, y + 0.069, 0.308, width - 0.165, 0.17, 0.669, 0xaca79d)
    k.lights.box(
      ...f.at(start + width * 0.485, y + 3.378, 0.209),
      width - 0.725,
      0.045,
      0.113,
      0xffefd1,
      f.angle,
    )
  }
  const col = store.band ?? 0xd2d1cc
  for (let i = 1; i < b.levels; i++) {
    const base = y + h + (i - 1) * p
    const n = Math.max(2, Math.round(w / 1.331))
    k.windows(f, 0.237, w - 0.237, base + 0.135, base + p - 1.142, n, 0.136, steel, glass)
    for (const a of [0.639, p - 1.831]) k.bar(f, w / 2, base + a, 0.166, w - 0.357, 0.051, 0.071, steel)
    k.bar(f, w / 2, base + p - 0.463, 0.127, w + 0.034, 1.104, 0.091, col)
    for (let j = 0; j < w - 1; j += 1.578)
      patch(k.detail, f, j, j + 0.022, base + p - 0.962, base + p + 0.021, 0.182, 0x94938d)
    const sign = store.upper[i - 1]
    const breadth = Math.min(w - 0.573, main ? 10.817 : 8.342)
    if (sign && (main || i === 2 || i === b.levels - 1)) {
      const l = main && i % 2 === 1 ? w - breadth - 0.258 : 0.245
      board(k, f, sign, l, l + breadth, base + p - 1.192, 1.038, 0.239)
    }
  }
  if (main) k.entranceGlow(f, w / 2, Math.min(w * 0.47, 6.742), 0xffdeaa)
}

export function sapnyangShop(k: Kit, b: Building) {
  const { hall } = frontagePlan(b)
  const style = hall.finish!.style,
    store = sapnyang[style]
  const plan = k.mass(hall, store.base)
  for (const f of plan.walls) {
    const front = f.i === store.front,
      other = store.other?.[f.i]
    if (f.i === store.corner) {
      const title: Panel =
        style === 'vision'
          ? ['비젼플라자', '#444348', undefined, 'lobby']
          : style === 'newys'
            ? ['뉴양산프라자', silver, black, 'lobby']
            : ['센텀타워', '#393736', undefined, 'lobby']
      streetFacade(k, f, hall.h, store, hall.levels, [title], true, false)
    } else if ((front || other) && f.w > 4.5) {
      if (
        (style === 'seorin' || style === 'newys' || style === 'centum' || style === 'vision') &&
        f.w > 6.4
      )
        ribbon(k, f, hall, store, front)
      else streetFacade(k, f, hall.h, store, hall.levels, other ?? store.ground, false, false)
    } else recess(k, f, hall, f.i)
  }
  if (style === 'seorin') {
    // Slim stone tower and a recessed wall return at the pharmacy corner.
    const f = plan.walls[5],
      y = k.base(f)
    k.bar(f, f.w - 0.413, (y + b.h) / 2, 0.334, 0.697, b.h - y + 0.656, 0.612, 0x9b9ea0)
    for (const [i, sign] of store.upper.entries()) {
      const t = y + 5.612 + i * 3.852
      board(k, f, sign, 0.262, f.w - 0.885, t, 1.021, 0.271)
    }
  }
  if (style === 'shinjin') {
    const f = plan.walls[1],
      t = k.base(f)
    // The middle unit has a plum awning with a low display window.
    const shop = f.w / 3
    const sep = shop - 0.228
    k.bar(f, sep, t + 1.706, 0.343, 0.267, 3.34, 0.37, 0x36332e)
    doors(k, f, 1.552, t, 0x695538)
    doors(k, f, shop + 1.58, t, 0x423939)
    k.bar(f, shop * 1.64, t + 0.823, 0.328, shop * 0.682, 0.78, 0.224, 0x929c99)
    for (const y of [0.347, 0.811, 1.24, 1.907])
      k.bar(f, shop * 1.64, t + y, 0.413, shop * 0.691, 0.047, 0.119, 0xcecfc4)
    const post = wallAt(f.at(sep - 0.379, 0, 1.194), f.at(sep + 0.379, 0, 1.194))
    k.bar(post, 0.379, t + 1.153, 0, 0.755, 2.287, 0.182, 0x473b2e)
    for (const [i, text] of ['금 매입', '귀금속', '순 금'].entries())
      patch(
        k.name(text, '#433828', '#ffdc82', 96, 45),
        post,
        0.019,
        0.739,
        t + 0.731 + 0.434 * i,
        t + 1.043 + 0.434 * i,
        0.115,
      )
    k.obstacles.add('board', post.at(0.091, t), post.at(0.657, t), 0.251, -0.12, 2.268)
    k.bar(f, f.w * 0.5, t + 3.417, 0.614, 6.88, 0.194, 1.347, 0xa06a95)
    for (const dx of [-2, 0, 2])
      k.lights.box(...f.at(f.w * 0.5 + dx, t + 3.308, 1.157), 0.395, 0.037, 0.12, 0xffefcd, f.angle)
  }
  if (style === 'newys') {
    const f = plan.walls[0]
    k.detail.cylinder(...f.at(0.299, b.h - 0.011, -0.363), 0.302, 2.867, steel, 10)
    for (let j = 0; j < 5; j++)
      k.detail.cylinder(...f.at(0.299, b.h + 0.273 + j * 0.45, -0.363), 1.064, 0.058, steel, 14)
  }
  rooftop(k, plan, b.h, Number(b.id) % 49)
}

function retailFace(k: Kit, f: Wall, y: number, top: number, label?: Panel, showLabel = true) {
  const w = f.w
  const side = label?.[0].startsWith('TOUS')
  k.bay(
    f,
    0.135,
    w - 0.124,
    y + 0.129,
    y + 3.942,
    0.19,
    side ? 'bakery' : label ? 2 : 'lobby',
    Math.max(2, Math.ceil(w / 1.866)),
  )
  if (showLabel && w > 2.83) {
    doors(k, f, w * 0.5, y, side ? 0x554436 : 0xb0b7b5, true)
    if (label) {
      for (const sign of [-1, 1]) {
        const a = w / 2 + sign * Math.max(1.736, w * 0.344)
        k.bar(
          f,
          a,
          y + 0.59,
          0.303,
          Math.min(w * 0.188, 2.918),
          0.88,
          0.144,
          side ? 0x2c5249 : 0xdbd9d1,
        )
        k.bar(f, a, y + 1.08, 0.321, Math.min(w * 0.19, 2.952), 0.082, 0.167, 0xb4b6ae)
      }
    }
  }
  k.bar(f, f.mid, y + 3.285, 0.219, w - 0.289, 0.118, 0.121, shade)
  k.bar(f, f.mid, y + 0.092, 0.211, w + 0.054, 0.179, 0.433, 0x847f7a)
  if (label) {
    const l = Math.max(0.062, w / 2 - 4.672)
    k.bar(f, w / 2, y + 4.71, 0.101, w, 1.45, 0.193, side ? 0x635c54 : 0xedece3)
    if (showLabel) board(k, f, label, l, w - l, y + 3.984, 1.418, 0.36)
  }
  k.windows(
    f,
    0.211,
    w - 0.211,
    y + 5.621,
    top - 0.682,
    Math.max(2, Math.round(w / 1.926)),
    0.146,
    0x8e9495,
    0x4a6479,
  )
  k.bar(f, f.mid, top - 0.356, 0.203, w + 0.07, 0.617, 0.354, chalk)
  k.entranceGlow(f, f.mid, Math.min(5.45, w * 0.463), 0xfff4cb)
}
export function retailStore(k: Kit, b: Building) {
  const [podium, tower, cap] = retailVolumes(b)
  const { at, angle } = frontagePlan(b)
  const low = k.mass(podium, 0xebe9e3),
    high = k.mass({ ...tower, finish: { ...b.finish!, roof: 'lead' } }, 0xf2f1e9)
  const core = k.mass({ ...cap, finish: { ...b.finish!, roof: 'blue' } }, 0xf0efe8)
  const store: Panel = ['다 이 소', silver, '#bd3131'],
    bread: Panel = ['TOUS les JOURS', '#625342', '#ede9d7']
  for (const f of low.walls) {
    const y = k.base(f)
    if ([4, 5, 6, 9, 10].includes(f.i)) {
      retailFace(k, f, y, podium.h, [9, 10].includes(f.i) ? bread : store, ![6, 9, 10].includes(f.i))
      if (f.i === 5 || f.i === 6) {
        k.bar(f, 0.092, y + 2.759, 0.285, 0.226, 5.612, 0.386, 0xbf322f)
        k.bar(f, f.mid, y + 5.49, 0.292, f.w, 0.174, 0.405, 0xc82a28)
      }
    } else recess(k, f, podium, f.i)
  }
  const f = low.walls[7],
    y = k.base(f)
  const joint = f.w * 0.407
  retailFace(k, wallAt(f.at(0, 0), f.at(joint, 0)), y, podium.h, bread)
  retailFace(k, wallAt(f.at(joint, 0), f.at(joint + 3.216, 0)), y, podium.h)
  retailFace(k, wallAt(f.at(joint + 3.216, 0), f.at(f.w, 0)), y, podium.h, store)
  for (const u of [joint + 3.215, f.w - 0.12])
    k.bar(f, u, y + 2.754, 0.285, 0.22, 5.561, 0.378, 0xc62f30)
  k.bar(f, (joint + 3.215 + f.w) / 2, y + 5.413, 0.308, f.w - joint - 3.22, 0.199, 0.314, 0xc62f30)
  for (const upper of high.walls) {
    const w = upper.w,
      s = (tower.h - tower.base) / 3
    if (w < 3.01) continue
    for (let j = 0; j < 3; j++) {
      const z = tower.base + j * s
      if (upper.i === 0 || upper.i === 3) {
        for (const u of [w * 0.204, w * 0.279, w * 0.78])
          k.windows(upper, u - 0.382, u + 0.386, z + 1.136, z + 2.289, 1, 0.101)
      } else {
        k.windows(
          upper,
          0.556,
          w - 0.598,
          z + 0.676,
          z + s - 1.22,
          Math.max(2, Math.round(w / 1.952)),
          0.119,
          0xcdd1ce,
          0x486981,
        )
        k.bar(upper, w * 0.5, z + 1.73, 0.163, w - 1.1, 0.076, 0.079, steel)
      }
      k.bar(upper, w * 0.5, z + s - 0.19, 0.102, w, 0.167, 0.169, 0xaaa9a0)
    }
  }
  for (const surface of core.walls) {
    if (surface.w < 6.153) continue
    const text: Panel = surface.i === 2 ? ['블리비의원', '#625b84'] : ['다이소', '#b42e30']
    const l = surface.mid - 2.717
    board(k, surface, text, l, l + 5.434, cap.base + 0.562, 2.813)
  }
  const south = high.walls[4]
  board(k, south, ['블리비의원', '#756692'], 2.82, 14.13, tower.h - 2.113, 1.81)
  k.solid.box(...at(9.107, tower.h + 0.573, 8.55), 6.451, 1.119, 4.14, 0x959a99, angle)
  for (const u of [7.61, 10.634])
    k.detail.cylinder(...at(u, tower.h + 1.121, 8.55), 1.207, 0.098, shade, 14)
}
