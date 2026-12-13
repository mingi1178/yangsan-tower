import type { Building } from '../model'
import { patch, steel, shade, type Kit, type Wall } from './buildingKit'
import { board, streetFacade, type Shop } from './geumoro'
import { rooftop } from './commerce'

// Yangju-ro is the north frontage. The pharmacy is around the east
// corner on Yangsanyeok-ro. Tenant order away from photos is approximate.
export const yangjuShops: Record<string, Shop> = {
  yangwoo: {
    base: 0xd2c2ae,
    ground: [
      ['자연드림', '#649747'],
      ['크린토피아', '#168ea0'],
      ['봉구스밥버거', '#df623a'],
    ],
    upper: [
      ['남부태권도 예절관', '#264882'],
      ['정안합기도', '#c53d2b'],
      ['더배움수학', '#eae8d5', '#333437'],
      ['명품골프존', '#234d37'],
    ],
  },
  neoworld: {
    base: 0xc1b89f,
    ground: [
      ['CU', '#674390'],
      ['피자스쿨', '#f7b731', '#243469'],
      ['굽네치킨', '#c43629'],
      ['종로떡집', '#f6eee2', '#953321'],
    ],
    upper: [
      ['네오인테리어', '#3c5544'],
      ['클랑음악학원', '#eee6d4', '#343435'],
      ['더원 스터디라운지', '#414058'],
    ],
  },
  hanul: {
    base: 0xd0b287,
    ground: [
      ['가마치통닭', '#b83524', '#ffe46b'],
      ['두부본가어묵', '#e9d9b8', '#643627'],
      ['투다리', '#ad332c'],
      ['네네치킨', '#ec8b22'],
    ],
    upper: [
      ['강경숙헤어샵', '#533545'],
      ['스터디고', '#203750'],
      ['우리수한의원', '#e2eed6', '#267946'],
      ['리즈 영수학원', '#ba3332'],
    ],
  },
  lotte: { base: 0xe2ddd2, ground: [], upper: [] },
  phoenix: {
    base: 0xdcd4c8,
    ground: [
      ['PARIS BAGUETTE', '#1d3956'],
      ['다원 온누리약국', '#ffc82b', '#9c281d'],
      ['아리랑웰빙떡', '#f6eadf', '#346538'],
    ],
    upper: [
      ['알리바바 호프', '#bc383c'],
      ['명소아청소년과', '#f4e9d2', '#294f65'],
      ['잉글리쉬무무', '#f7c935', '#262938'],
      ['마이스터디카페', '#39465b'],
    ],
  },
}

function supermarket(k: Kit, f: Wall, y: number, top: number) {
  const { w, mid } = f
  patch(k.solid, f, 0.04, w - 0.04, y + 0.02, top - 0.255, 0.079, 0x5f6766)
  k.bay(f, 0.21, w - 0.216, y + 0.107, y + 3.363, 0.144, 3, 11)
  for (let i = 0; i <= 11; i++) {
    const u = 0.187 + ((w - 0.374) * i) / 11
    k.bar(f, u, y + 1.77, 0.192, 0.084, 3.26, 0.112, steel)
  }
  k.bar(f, mid, y + 2.546, 0.191, w - 0.34, 0.097, 0.124, steel)
  k.bar(f, mid, y + 3.39, 0.183, w + 0.111, 0.431, 0.397, 0x333334)
  k.bar(f, mid, y + 3.174, 0.658, w - 0.166, 0.132, 1.381, 0x383b38)
  k.lights.box(...f.at(mid, y + 3.093, 1.17), w - 0.761, 0.054, 0.117, 0xfffce5, f.angle)
  for (let i = 0; i < 3; i++) {
    const u = 0.169 + i * 2.017
    patch(k.detail, f, u, u + 1.979, y + 0.274, y + 2.468, 0.216, 0xd6e6dc)
    patch(
      k.detail,
      f,
      u + 0.064,
      u + 1.904,
      y + 0.326,
      y + 1.657,
      0.237,
      [0x829e50, 0x9abc89, 0x5c9745][i],
    )
    patch(
      k.name(['채소', '신선식품', '과일'][i], '', '#396341', 105, 28),
      f,
      u + 0.103,
      u + 1.854,
      y + 1.76,
      y + 2.342,
      0.254,
    )
  }
  // Steel cart bay on one side of the double sliding doors.
  for (let j = 0; j < 5; j++) {
    const u = 2.089 + j * 0.528
    const near = 1.344
    for (const s of [-1, 1]) {
      k.bar(f, u, y + 0.674, near + s * 0.286, 1.08, 0.397, 0.054, steel)
      k.bar(f, u, y + 0.687, near + s * 0.32, 0.868, 0.193, 0.033, 0xa5b5ab)
      k.detail.beam(
        f.at(u - 0.271, y + 0.524, near + s * 0.257),
        f.at(u - 0.372, y + 0.169, near + s * 0.257),
        0.033,
        steel,
      )
      k.solid.box(...f.at(u - 0.36, y + 0.179, near + s * 0.258), 0.122, 0.141, 0.092, shade, f.angle)
      for (let i = -2; i <= 2; i++)
        k.bar(f, u + i * 0.18, y + 0.676, near + s * 0.346, 0.031, 0.34, 0.019, 0x6b777c)
    }
    k.bar(f, u + 0.492, y + 0.794, near, 0.078, 0.298, 0.582, steel)
    k.bar(f, u + 0.527, y + 0.973, near, 0.088, 0.097, 0.661, 0xbc3233)
  }
  k.obstacles.add('carts', f.at(1.618, y, 1.331), f.at(4.634, y, 1.331), 0.78, -0.117, 1.115)
  for (const u of [6.178, 7.612, 9.033]) k.bar(f, u, y + 1.39, 0.267, 0.112, 2.684, 0.117, 0xb8c5ba)
  patch(
    k.name('양산남부점', '', '#eae5dc', 157, 27),
    f,
    w - 3.539,
    w - 0.379,
    y + 3.212,
    y + 3.61,
    0.404,
  )
  board(
    k,
    f,
    ['LOTTE  super', '#f5f4f3', '#c42b38'],
    0.011,
    w - 0.011,
    y + 3.67,
    top - y - 3.558,
    0.341,
  )
  k.entranceGlow(f, mid, 5.762, 0xf9fff6)
}

function rearWall(k: Kit, f: Wall, y: number, top: number, n: number, back: boolean) {
  const { w, mid } = f
  if (w < 2.79) return
  if (back && w > 7.4) {
    k.shutter(f, mid, y, 3.101, 2.84)
    for (const x of [mid - 2.368, mid + 2.311])
      k.windows(f, x - 0.42, x + 0.42, y + 1.014, y + 2.551, 1)
  }
  if (n < 3) return
  const step = (top - y - 4.47) / (n - 1)
  for (let j = 1; j < n; j++) {
    const base = y + 4.47 + (j - 1) * step
    patch(k.detail, f, 0.03, w - 0.03, base, base + 0.046, 0.037, 0x9e9891)
    const m = Math.max(1, Math.floor(w / (back ? 3.76 : 5.763)))
    for (let i = 0; i < m; i++) {
      const u = (w * (i + 0.5)) / m
      k.windows(f, u - 0.904, u + 0.904, base + 0.823, base + step - 0.761, 2, 0.116, steel, 0x536675)
      if (back && (j + i) % 3 === 0) k.bar(f, u, base + 0.426, 0.318, 0.937, 0.603, 0.509, 0xbcc2c4)
    }
  }
  if (w > 4.78) k.bar(f, 0.257, (top + y) * 0.5, 0.086, 0.108, top - y, 0.128, steel)
}

export function yangjuFront(k: Kit, b: Building) {
  const code = b.finish!.style,
    shop = yangjuShops[code]
  const plan = k.mass(b, shop.base)
  const { walls, angle, top, at, w, d } = plan
  const north = Math.min(
    ...walls.map((f) => (Math.cos(f.angle - angle) < -0.953 ? f.at(f.mid, 0)[2] : Infinity)),
  )
  for (const f of walls) {
    const face = Math.cos(f.angle - angle),
      s = Math.sin(f.angle - angle)
    const y = k.base(f),
      { w: span, mid } = f
    if (face < -0.952 && span > 8.91 && f.at(mid, 0)[2] < north + 4.25) {
      if (code === 'lotte') supermarket(k, f, y, top)
      else {
        const names: Shop['ground'] =
          code === 'phoenix'
            ? [
                ['PARIS BAGUETTE', '#203554'],
                ['반찬미식가', '#d7cb7a', '#1c471a'],
                ['치킨매니아', '#bd3f29'],
              ]
            : shop.ground
        streetFacade(k, f, top, shop, b.levels, names, false, false)
        const extra: Shop['upper'] = [
          ['한울빌딩', '#554636'],
          ['인클래스학원', '#e9ddc5', '#24608a'],
          ['김용진영어', '#3f5697'],
          ['컷트클럽', '#6b3536'],
        ]
        const step = (top - y - 4.51) / (b.levels - 1)
        for (let i = 1; i < b.levels; i++) {
          const deck = y + 4.51 + (i - 1) * step
          const c = i % 2 === 0 ? 0xf1eeea : code === 'hanul' ? 0xdbc890 : 0xbccbd4
          k.bar(f, mid, deck + 0.138, 0.153, span + 0.066, 0.242, 0.214, c)
          if (code === 'hanul') board(k, f, extra[i - 1], 11.74, 19.216, deck + 0.568, 0.957, 0.238)
        }
        if (code === 'neoworld') {
          const pitch = span / names.length,
            u = 1.5 * pitch
          board(k, f, ['PIZZA  School', '#ffbc20', '#234477'], u - 2.3, u + 2.3, y + 2.585, 0.611)
          for (let j = -2; j <= 2; j++) {
            const v = u + j * 0.86
            k.bar(f, v, y + 0.618, 0.208, 0.721, 0.593, 0.041, 0xf4b64b)
            patch(k.detail, f, v - 0.292, v + 0.292, y + 0.441, y + 0.512, 0.237, 0xb73a21)
          }
        }
      }
    } else if (code === 'phoenix' && s < -0.436 && span > 3.12) {
      const long = span > 17
      streetFacade(
        k,
        f,
        top,
        shop,
        b.levels,
        long
          ? [
              ['아리랑웰빙떡', '#ffce3e', '#5e3622'],
              ['다원 온누리약국', '#f9f6d5', '#388466'],
              ['PARIS BAGUETTE', '#1d3956'],
            ]
          : [['BAKERY', '#263e52']],
        !long,
        false,
      )
      if (long) {
        board(k, f, ['약', '#f9f8db', '#cc3228'], 7.81, 8.671, y + 1.12, 0.91, 0.411)
        board(k, f, ['처방전  ·  조제', '#247258'], 9.434, 13.98, y + 2.53, 0.491)
        k.bar(f, 3.984, (top + y) * 0.5, 0.234, 0.16, top - y - 0.64, 0.309, steel)
        for (const x of [0.268, span - 0.239])
          k.bar(f, x, (top + y) * 0.5, 0.176, 0.171, top - y, 0.283, 0xaaa29b)
        const pitch = (top - y - 4.51) / (b.levels - 1)
        for (let i = 0; i < 4; i++) {
          const deck = y + 4.51 + i * pitch
          k.bar(f, mid, deck + 0.141, 0.146, span, 0.421, 0.267, 0xd0c3ac)
          if (i === 1)
            board(k, f, ['성장  ·  비만클리닉', '#3d4650'], 0.52, 13.02, deck + 0.461, 0.73, 0.221)
          if (i === 0) {
            for (let j = 0; j < 7; j++) {
              const u = 0.571 + j * 1.844
              patch(
                k.detail,
                f,
                u,
                u + 1.794,
                deck + 0.486,
                deck + 1.085,
                0.223,
                j % 2 ? 0xf9de85 : 0xaf6d87,
              )
            }
          }
        }
      }
    } else if (code === 'hanul' && face > 0.952 && span > 9.62 && f.at(mid, 0)[2] > north + 27) {
      rearWall(k, f, y, top, b.levels, false)
      k.bay(f, 0.25, span - 0.35, y + 0.046, y + 3.37, 0.105, 1, 6)
      board(k, f, ['한울빌딩', '#594b38'], 0.4, span - 0.48, y + 3.45, 0.792)
      for (let j = 0; j <= 6; j++)
        k.bar(f, 0.25 + (j * (span - 0.6)) / 6, y + 1.67, 0.148, 0.061, 3.34, 0.081, steel)
    } else if (code === 'hanul' && face > 0.961 && span > 1.5 && span < 3.1) {
      k.bay(f, 0.021, span - 0.028, y + 0.046, y + 3.393, 0.144, 'lobby', 2)
      k.bar(f, mid, y + 3.436, 0.57, span - 0.041, 0.176, 1.193, shade)
    } else rearWall(k, f, y, top, b.levels, face > 0.924)
    k.bar(f, mid, top + 0.374, 0.021, span + 0.051, 0.148, 0.313, 0xbec0ba)
  }
  if (code === 'lotte') {
    for (let u = 1.42; u < w - 0.89; u += 1.273)
      k.detail.box(...at(u, top + 0.065, d * 0.5), 0.092, 0.137, d - 0.31, 0xcac8bf, angle)
  } else rooftop(k, plan, top, Number(b.id) % 57)
}
