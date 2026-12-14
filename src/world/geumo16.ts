import type { Building } from '../model'
import { type Kit, type Wall, shade, steel } from './buildingKit'
import { doorPair, rooftop } from './commerce'
import { board, canopy, streetFacade, type Shop } from './geumoro'

const white = '#f8f6ed',
  coal = '#303039',
  blue = '#245492',
  red = '#b23334',
  green = '#2b5146'
type Sign = Shop['ground'][number]
type Row = Shop & { west?: Sign[]; east?: Sign[]; corner?: Sign[]; trim?: number; awning?: number }
// Signs follow the ground floor, left to right from the far pavement.
// Secondary frontages exist only where a side street opens up.
const stores: Record<string, Row> = {
  '4': {
    base: 0x757b80,
    ground: [
      ['슈퍼맨텔레콤', blue],
      ['그집 정육점', coal, white, 'dining'],
    ],
    corner: [['혜원약국', white, red, 'civil']],
    west: [
      ['봉구스 밥버거', '#e5992f', coal, 'dining'],
      ['와이즈메디타워', coal, white, 'lobby'],
    ],
    upper: [
      ['서울이비인후과', white, blue],
      ['삼성영어', blue],
      ['M & M HAIR', coal],
      ['우리동네 방과후', '#286b77'],
    ],
    trim: 0x343947,
  },
  centum: {
    base: 0xc0b8ad,
    ground: [],
    west: [
      ['훈훈약국', white, red, 'civil'],
      ['센텀빌딩', coal, white, 'lobby'],
      ['옛날통닭', red, white, 'dining'],
    ],
    east: [
      ['찬장', green, white, 'dining'],
      ['이좋은 부동산', blue, white, 'civil'],
    ],
    upper: [
      ['미호의원', '#eedddc', coal],
      ['Y & P 필라테스', coal],
    ],
  },
  '6': {
    base: 0xc5ab94,
    ground: [
      ['텐퍼센트 커피', '#f4eae1', coal, 'dining'],
      ['TOUS les JOURS', green, '#f9deab', 'bakery'],
    ],
    corner: [['뚜레쥬르', green, '#f9deab', 'bakery']],
    west: [['위너빌딩', coal, white, 'lobby']],
    upper: [['석산윤쌤 수학', white, blue]],
    trim: 0x664e42,
    awning: 0x223b2d,
  },
  '8': {
    base: 0x797575,
    ground: [
      ['아이스탑', '#379cc9', white, 'bakery'],
      ['만복상회', '#663932', white, 'dining'],
    ],
    upper: [['사라보라', '#854a64']],
    trim: 0x333438,
  },
  '10': {
    base: 0xc4c6c5,
    ground: [
      ['COMPOSE COFFEE', '#ffca35', coal, 'dining'],
      ['이성타워', coal, white, 'lobby'],
    ],
    upper: [['수진산업', white, coal]],
    awning: 0x292b2a,
  },
  '12': {
    base: 0xe4dbcb,
    ground: [
      ['신전떡볶이', white, '#e3692f', 'dining'],
      ['스시모리', coal, white, 'dining'],
    ],
    east: [
      ['투다리', '#823124', white, 'dining'],
      ['금꽃한우', white, red, 'dining'],
    ],
    upper: [['금꽃한우', coal, '#f5c16b']],
    trim: 0x525254,
  },
  '16': {
    base: 0xc6b49d,
    ground: [
      ['삼천리자전거', white, red, 'studio'],
      ['CU', white, '#774598'],
    ],
    west: [
      ['CU 양산석산점', '#70549d', white],
      ['네오헤어', coal, white, 'studio'],
    ],
    upper: [['나디 필라테스', white, coal]],
    trim: 0xb25543,
  },
  '18': {
    base: 0xa1a5a0,
    ground: [
      ['오레시피', '#9eb74c', white, 'dining'],
      ['코코래빗', '#fcdbd4', coal],
    ],
    upper: [],
    awning: 0x625852,
  },
  '18-1': {
    base: 0xe1dace,
    ground: [
      ['참행복하누', '#833a34', white, 'dining'],
      ['반도6차 부동산', blue, white, 'civil'],
    ],
    upper: [
      ['루브르 미술학원', white, '#34626c'],
      ['구스헤어', coal],
    ],
  },
  '20': {
    base: 0xbababa,
    ground: [
      ['석산갈매기', '#342e28', '#ffcb74', 'dining'],
      ['막내딸집 건어물', green, white],
    ],
    upper: [
      ['디폴헤어', coal],
      ['윤필라테스', '#766763'],
      ['아이윌영어', blue],
    ],
    trim: 0x364a5a,
  },
  '22': {
    base: 0x9c795f,
    ground: [
      ['하루스시', coal, white, 'dining'],
      ['석산수정 공인중개사', white, blue, 'civil'],
    ],
    upper: [
      ['블루클럽', blue],
      ['크림 미술학원', '#fed777', coal],
    ],
    awning: 0x41495a,
  },
  '24': {
    base: 0xe3ddcf,
    ground: [
      ['석산행운 복권방', red, white],
      ['상구네', coal, white, 'dining'],
    ],
    east: [['네일의 여운', '#f2dfe9', coal, 'studio']],
    upper: [],
    trim: 0x555451,
  },
}
function storeFront(
  k: Kit,
  b: Building,
  f: Wall,
  row: Row,
  signs: Sign[],
  primary: boolean,
  corner: boolean,
) {
  const { w, mid } = f,
    y = k.base(f)
  streetFacade(k, f, b.h, primary ? row : { ...row, upper: [] }, b.levels, signs, true, false)
  const trim = row.trim ?? steel
  for (const x of [0.137, w - 0.137])
    k.bar(f, x, (b.h + y) / 2, 0.086, 0.271, b.h - y + 0.25, 0.274, trim)
  const pitch = w / signs.length
  for (let i = 0; i < signs.length; i++) {
    const x = pitch * (i + (i % 2 === 0 ? 0.384 : 0.605))
    if (pitch > 3.6) doorPair(k, f, x, y + 0.152, 0.256, Math.min(pitch * 0.51, 2.154))
    if (row.awning && !corner)
      canopy(k, f, i * pitch + 0.17, (i + 1) * pitch - 0.17, y + 3.315, row.awning)
  }
  if (corner) {
    const name = b.finish!.style === 'g16-4' ? '와이즈메디타워' : '위너빌딩'
    board(k, f, [name, coal, white], 0.374, w - 0.374, b.h - 1.39, 1.36)
    for (let i = 0; i < Math.min(3, row.upper.length); i++)
      board(k, f, row.upper[i], 0.297, w - 0.297, y + 4.92 + i * 1.13, 1.102, 0.343)
  }
  if (b.finish!.style === 'g16-16') {
    k.bar(f, mid, b.h - 0.72, 0.19, w, 1.08, 0.111, trim)
    k.bar(f, mid, y + 4.61, 0.19, w, 0.23, 0.111, trim)
  }
  if (b.finish!.style === 'g16-6' && primary) {
    for (const u of [w * 0.58, w - 0.88]) k.bar(f, u, y + 1.63, 0.29, 0.384, 3.13, 0.18, 0x21372d)
    k.bar(f, 0.75 * w, y + 0.46, 0.25, 0.5 * w, 0.79, 0.224, 0x20342b)
  }
}

/** Preserve chamfers and the light wells at the back of each building.
 * Choose fronts by outward direction so the two clipped blocks don't change
 * shop order when the survey writer rotates the first vertex. */
export function geumo16(k: Kit, b: Building) {
  const key = b.finish!.style.slice(4)
  const row = stores[key]
  const plan = k.mass(b, row.base)
  const { top, angle } = plan
  for (const f of plan.walls) {
    const along = Math.cos(f.angle - angle),
      side = Math.sin(f.angle - angle)
    const front = along < -0.94 && f.w > 8 && row.ground.length > 0
    const corner = along < -0.315 && side > 0.4 && side < 0.95
    const signs = front
      ? row.ground
      : corner
        ? row.corner
        : side > 0.93
          ? row.west
          : side < -0.59
            ? row.east
            : null
    if (signs && signs.length && f.w > 4.79) {
      storeFront(k, b, f, row, signs, front || (side > 0.93 && key === 'centum'), corner)
      continue
    }
    const y = k.base(f)
    k.bar(f, f.mid, top + 0.19, -0.026, f.w + 0.07, 0.402, 0.204, steel)
    if (f.w < 3.06) continue
    const rear = along > 0.8
    if (rear && f.w > 5) doorPair(k, f, 1.82, y + 0.08, 0.103, 1.85)
    const step = (top - y) / b.levels
    for (let j = 1; j < b.levels; j++) {
      const h = y + j * step
      k.bar(f, f.mid, h, 0.032, f.w, 0.102, 0.163, 0x92918a)
      if (f.w < 4.1) continue
      const x = f.w * 0.46
      k.windows(
        f,
        x - 0.86,
        x + 0.86,
        h + 1.13,
        h + Math.min(2.67, step - 0.46),
        2,
        0.079,
        steel,
        shade,
      )
      if (rear && f.w > 8.3) k.windows(f, f.w - 2.97, f.w - 0.81, h + 1.13, h + 2.63, 2)
    }
  }
  rooftop(k, plan, top, parseInt(b.id, 10))
}
