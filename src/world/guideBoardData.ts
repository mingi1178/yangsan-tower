/** The six direction boards of the model (T03 방향 표지): real place, real shape, text read from street view.
 * Pure data, no three.js. What could not be read is a `blank` cell with the reason: it is never painted. */
export type Span = [from: number, to: number]
/** Metres from the face's top-left corner, y down. */
export type XY = [x: number, y: number]
export type Cell =
  | {
      kind: 'text'
      text: string
      x: Span
      y: Span
      align?: 'left' | 'center' | 'right'
      color?: string
      spacing?: number
    }
  | {
      kind: 'arrow'
      path: XY[]
      width: number
      head: number
      length: number
      round?: number
      fill?: string
      edge?: string
    }
  | { kind: 'chevron'; x: Span; y: Span; dir: 1 | -1; width: number }
  | { kind: 'ring'; at: XY; r: number; width: number }
  | { kind: 'national'; number: string; at: XY; w: number; h: number }
  | {
      kind: 'expressway'
      number: string
      at: XY
      w: number
      h: number
      field: string
      digits: string
      band?: string
      rim?: string
    }
  | { kind: 'rail'; x: Span; y: Span }
  | { kind: 'exit'; number: string; name: string; ink: number }
  | { kind: 'blank'; why: string; x?: Span; y?: Span }
export type Face = {
  w: number
  h: number
  /** Near edge, m from the structure root along the reach axis. */
  reach: number
  /** Metres above `ref`, the highest carriageway surface under the board. */
  bottom: number
  /** Plates on a cantilever: the height of the pipe they stand on. */
  posts?: number
  fill: string
  bands?: { y: Span; fill: string; dividers?: number[] }[]
  frame?: ('left' | 'right')[]
  cells: Cell[]
}
/** Along the reach axis; negative is behind the root. */
export type Pipes = { r: number; y: number[]; from: number; to: number }
export type Structure =
  | {
      kind: 'mast'
      radius: Span
      top: number
      pipes?: Pipes
      arms?: { y: number; to: number }[]
      collars?: number[]
      bands?: { y: Span; color: string }[]
    }
  | { kind: 'wall'; post: Span; pipes: Pipes }
  | {
      kind: 'gantry'
      ways: number[]
      median: number
      radius: number
      top: number
      chords: Span
      depth: number
      clear: number
    }
export type Board = {
  key: string
  lane: string
  way: number
  side: 1 | -1
  /** The real point: mast foot, panel centre (wall), median column (gantry). */
  at: [x: number, z: number]
  photo: string
  structure: Structure
  panels: Face[]
  plates: Face[]
}

export const GREEN = '#0a6a50',
  BAND = '#0a7a55',
  BLUE = '#0a3fb0',
  DEEP = '#0a2aa0',
  WHITE = '#f5f6f1',
  BLACK = '#141718',
  YELLOW = '#f2c200',
  RED = '#c8202c',
  PINK = '#ee9db4',
  NATIONAL = '#1d4fa6',
  SHIELD = '#1f4ea8',
  NAVY = '#1b2f6e',
  PAPER = '#f4f4ef',
  SLATE = '#4a5f7d'
const EXIT: Cell = { kind: 'exit', number: '3', name: '남양산', ink: 0.45 }

// Text y ranges are the visible ink of the whole string as read. 'Mulgeum' and '500m' (sw1) and '300m' (south1) ran into the
// rim and were trimmed to its inner edge. Positions inside the west-in band and plates and the sapa band, and the
// arrowhead proportions, are layout choices (배치 추정): the readings give the content and its order only.
export const BOARDS: Board[] = [
  {
    key: 'ne1',
    lane: 'ne1',
    way: 305952988,
    side: 1,
    at: [-206.86, 413.72],
    photo: 't03r-ne1-k24-b',
    structure: {
      kind: 'wall',
      post: [5.3, 7.6],
      pipes: { r: 0.1, y: [5.8, 7.1], from: 0.08, to: 4.15 },
    },
    panels: [
      {
        w: 4.3,
        h: 2.7,
        reach: 0.15,
        // read 4.0 +- 0.5 m, raised by the 5 m rule
        bottom: 5.0,
        fill: GREEN,
        cells: [
          { kind: 'national', number: '35', at: [0.8, 1.3], w: 1.2, h: 0.75 },
          { kind: 'text', text: '남양산', x: [1.45, 3.11], y: [0.83, 1.37] },
          { kind: 'text', text: 'S.Yangsan', x: [1.5, 3.2], y: [1.75, 2.13], align: 'left' },
          {
            kind: 'arrow',
            path: [
              [3.53, 1.42],
              [4.07, 0.88],
            ],
            width: 0.16,
            head: 0.42,
            length: 0.3,
          },
          { kind: 'text', text: '150m', x: [3.38, 4.15], y: [1.975, 2.325], align: 'right' },
        ],
      },
    ],
    plates: [{ w: 2.7, h: 0.75, reach: 0.15, bottom: 7.7, fill: GREEN, cells: [EXIT] }],
  },
  {
    key: 'sw1',
    lane: 'sw1',
    way: 1177509853,
    side: -1,
    at: [794.93, -380.87],
    photo: 't03r-sw1-k24-c',
    structure: {
      kind: 'gantry',
      ways: [1177509853, 1177509839],
      median: 1177509825,
      radius: 0.22,
      top: 7.25,
      chords: [5.7, 6.9],
      depth: 0.7,
      clear: 0.6,
    },
    panels: [
      {
        w: 3.4,
        h: 2.6,
        reach: 2.8,
        bottom: 5.0,
        fill: GREEN,
        cells: [
          { kind: 'text', text: '서(W)', x: [0.18, 0.82], y: [0.3, 0.46], align: 'left' },
          { kind: 'blank', why: "'서(W)' 옆 작은 글씨는 읽을 수 없다" },
          {
            kind: 'arrow',
            path: [
              [0.52, 2.5],
              [0.52, 0.57],
            ],
            width: 0.29,
            head: 0.55,
            length: 0.43,
          },
          {
            kind: 'expressway',
            number: '551',
            at: [0.52, 1.59],
            w: 0.72,
            h: 0.6,
            field: NAVY,
            digits: WHITE,
            rim: WHITE,
          },
          { kind: 'blank', why: '551 방패 윗띠 색은 가릴 수 없어 띠를 그리지 않는다' },
          { kind: 'text', text: '(서)부산 대구', x: [1.0, 3.32], y: [0.41, 0.95], align: 'left' },
          { kind: 'text', text: 'W.Busan Daegu', x: [1.0, 3.32], y: [1.09, 1.43], align: 'left' },
          { kind: 'text', text: '물금', x: [1.0, 3.32], y: [1.55, 2.08], align: 'left' },
          { kind: 'text', text: 'Mulgeum', x: [1.0, 3.32], y: [2.23, 2.56], align: 'left' },
        ],
      },
      {
        w: 3.4,
        h: 2.6,
        reach: 10.9,
        bottom: 5.0,
        fill: GREEN,
        cells: [
          { kind: 'text', text: '남양산', x: [0.18, 2.1], y: [0.52, 1.23] },
          { kind: 'text', text: 'S.Yangsan', x: [0.18, 2.1], y: [1.31, 1.67] },
          { kind: 'national', number: '35', at: [2.75, 1.11], w: 1.06, h: 0.75 },
          {
            kind: 'arrow',
            path: [
              [2.735, 2.125],
              [3.225, 1.635],
            ],
            width: 0.12,
            head: 0.32,
            length: 0.22,
            fill: PINK,
            edge: WHITE,
          },
          { kind: 'text', text: '500m', x: [2.3, 3.25], y: [2.18, 2.56], align: 'right' },
        ],
      },
    ],
    // flush right: 10.9 + 3.4 - 2.73
    plates: [{ w: 2.73, h: 0.76, reach: 11.57, bottom: 7.6, fill: GREEN, cells: [EXIT] }],
  },
  {
    key: 'south1',
    lane: 'south1',
    way: 1500221269,
    side: 1,
    at: [873.0, -116.2],
    photo: 't03r-s1-k26-b',
    structure: { kind: 'mast', radius: [0.2, 0.14], top: 8.0, collars: [5.81, 7.73] },
    panels: [
      {
        w: 4.7,
        h: 3.2,
        reach: 0.2,
        bottom: 5.3,
        fill: GREEN,
        cells: [
          { kind: 'text', text: '부산', x: [0.85, 1.6], y: [0.06, 0.5] },
          { kind: 'text', text: 'Busan', x: [2.0, 2.8], y: [0.34, 0.6], align: 'left' },
          { kind: 'rail', x: [0.24, 0.66], y: [0.61, 1.12] },
          { kind: 'blank', why: '노란 철도 그림의 안쪽은 읽을 수 없다' },
          { kind: 'text', text: '호포역', x: [0.7, 1.8], y: [0.6, 1.18] },
          { kind: 'text', text: 'Hopo Stn', x: [2.0, 3.3], y: [0.72, 1.07], align: 'left' },
          {
            kind: 'arrow',
            path: [
              [1.88, 2.8],
              [1.88, 1.15],
            ],
            width: 0.2,
            head: 0.52,
            length: 0.34,
          },
          { kind: 'national', number: '35', at: [1.88, 1.84], w: 0.75, h: 0.46 },
          {
            kind: 'arrow',
            path: [
              [1.88, 2.68],
              [1.88, 2.08],
              [3.125, 2.08],
            ],
            round: 0.6,
            width: 0.2,
            head: 0.52,
            length: 0.34,
          },
          {
            kind: 'expressway',
            number: '551',
            at: [3.9, 1.34],
            w: 0.76,
            h: 0.58,
            field: SHIELD,
            band: RED,
            digits: WHITE,
            rim: WHITE,
          },
          { kind: 'text', text: '남양산IC', x: [3.2, 4.62], y: [1.66, 2.24] },
          { kind: 'text', text: 'S.Yangsan IC', x: [3.2, 4.62], y: [2.37, 2.66] },
          { kind: 'text', text: '300m', x: [1.4, 2.4], y: [2.82, 3.16] },
        ],
      },
    ],
    plates: [],
  },
  {
    key: 'north1',
    lane: 'north1',
    way: 661085830,
    side: 1,
    at: [548.7, 531.5],
    photo: 't03r-north1-k-m',
    structure: {
      kind: 'mast',
      radius: [0.165, 0.165],
      top: 7.95,
      arms: [
        { y: 6.08, to: 1.0 },
        { y: 7.28, to: 1.0 },
      ],
    },
    panels: [
      {
        w: 4.3,
        h: 2.55,
        reach: 0.8,
        bottom: 5.4,
        fill: GREEN,
        cells: [
          {
            kind: 'expressway',
            number: '551',
            at: [1.03, 0.96],
            w: 0.77,
            h: 0.64,
            field: PAPER,
            band: RED,
            digits: SLATE,
          },
          { kind: 'text', text: '남양산IC', x: [0.2, 2.0], y: [1.35, 1.68] },
          { kind: 'text', text: 'S.Yangsan IC', x: [0.2, 2.0], y: [1.84, 2.09] },
          {
            kind: 'arrow',
            path: [
              [2.92, 1.78],
              [2.15, 1.78],
            ],
            width: 0.12,
            head: 0.32,
            length: 0.24,
          },
          {
            kind: 'arrow',
            path: [
              [3.03, 2.09],
              [3.03, 1.02],
            ],
            width: 0.12,
            head: 0.32,
            length: 0.24,
          },
          { kind: 'national', number: '35', at: [3.03, 1.34], w: 0.5, h: 0.3 },
          { kind: 'ring', at: [3.28, 1.78], r: 0.25, width: 0.12 },
          { kind: 'text', text: '경주', x: [1.94, 2.75], y: [0.33, 0.64], align: 'left' },
          { kind: 'text', text: 'Gyeongju', x: [2.8, 3.65], y: [0.42, 0.67], align: 'left' },
          { kind: 'text', text: '양산시청', x: [1.94, 2.85], y: [0.74, 1.02], align: 'left' },
          {
            kind: 'blank',
            x: [2.9, 4.2],
            y: [0.78, 1.02],
            why: "'양산시청' 옆 영어 줄은 읽을 수 없다",
          },
          { kind: 'blank', why: '거리 숫자는 읽을 수 없다' },
        ],
      },
    ],
    plates: [],
  },
  {
    key: 'west-in',
    lane: 'west-in',
    way: 170417862,
    side: 1,
    at: [458.8, -350.4],
    photo: 't03r-westin-n-a',
    structure: {
      kind: 'mast',
      radius: [0.16, 0.16],
      // not read: upper pipe + 0.3
      top: 6.95,
      pipes: { r: 0.1, y: [5.1, 6.65], from: -0.35, to: 5.1 },
      bands: [
        { y: [1.0, 1.35], color: YELLOW },
        { y: [1.13, 1.22], color: RED },
      ],
    },
    panels: [
      {
        w: 3.9,
        h: 1.35,
        reach: 1.1,
        bottom: 5.2,
        fill: BLUE,
        frame: ['left', 'right'],
        bands: [{ y: [0, 0.47], fill: BAND, dividers: [1.99] }],
        cells: [
          {
            kind: 'arrow',
            path: [
              [0.62, 0.42],
              [0.62, 0.06],
            ],
            width: 0.09,
            head: 0.24,
            length: 0.16,
          },
          { kind: 'text', text: '물금', x: [0.8, 1.8], y: [0.1, 0.38] },
          { kind: 'text', text: '양산역', x: [2.15, 3.2], y: [0.1, 0.38] },
          {
            kind: 'arrow',
            path: [
              [3.3, 0.235],
              [3.75, 0.235],
            ],
            width: 0.13,
            head: 0.3,
            length: 0.2,
          },
          { kind: 'text', text: '양산역로', x: [1.2, 2.8], y: [0.58, 0.86] },
          { kind: 'text', text: 'Yangsanyeok-ro', x: [1.0, 3.0], y: [0.95, 1.11], spacing: 0.035 },
          { kind: 'chevron', x: [3.34, 3.58], y: [0.72, 1.12], dir: 1, width: 0.09 },
        ],
      },
    ],
    plates: [
      {
        w: 1.75,
        h: 0.58,
        reach: 1.1,
        bottom: 6.9,
        posts: 6.65,
        fill: BLUE,
        cells: [
          { kind: 'text', text: '양산타워', x: [0.1, 1.15], y: [0.13, 0.45] },
          {
            kind: 'arrow',
            path: [
              [1.38, 0.5],
              [1.38, 0.34],
              [1.6, 0.22],
              [1.6, 0.08],
            ],
            width: 0.06,
            head: 0.18,
            length: 0.12,
          },
          { kind: 'blank', why: "화살표 옆 ')(' 표시는 읽을 수 없다" },
        ],
      },
      {
        w: 1.8,
        h: 0.58,
        reach: 3.0,
        bottom: 6.9,
        posts: 6.65,
        fill: BLUE,
        cells: [
          {
            kind: 'arrow',
            path: [
              [0.2, 0.5],
              [0.2, 0.08],
            ],
            width: 0.07,
            head: 0.2,
            length: 0.14,
          },
          { kind: 'text', text: '미래디자인융합센터', x: [0.38, 1.74], y: [0.07, 0.2] },
          { kind: 'text', text: '양산경찰서', x: [0.38, 1.74], y: [0.27, 0.5] },
        ],
      },
    ],
  },
  {
    key: 'sapa',
    lane: 'sapa',
    way: 170472141,
    side: 1,
    at: [320.9, -918.5],
    photo: 't03r-sapa-k-b',
    structure: {
      kind: 'mast',
      radius: [0.15, 0.15],
      // not read
      top: 7.0,
      pipes: { r: 0.1, y: [5.1, 6.7], from: -0.4, to: 6.8 },
      // yellow-black base band, ring pattern estimated
      bands: [0.2, 0.4, 0.6, 0.8, 1.0].map((y, i) => ({
        y: [y, y + 0.2] as Span,
        color: i % 2 ? BLACK : YELLOW,
      })),
    },
    panels: [
      {
        w: 5.6,
        h: 1.4,
        reach: 1.0,
        bottom: 5.2,
        fill: DEEP,
        frame: ['left'],
        bands: [{ y: [0, 0.45], fill: GREEN, dividers: [1.867, 3.733] }],
        cells: [
          {
            kind: 'arrow',
            path: [
              [0.68, 0.225],
              [0.22, 0.225],
            ],
            width: 0.09,
            head: 0.24,
            length: 0.16,
          },
          { kind: 'text', text: '양산역', x: [0.8, 1.75], y: [0.09, 0.36] },
          {
            kind: 'arrow',
            path: [
              [2.4, 0.41],
              [2.4, 0.05],
            ],
            width: 0.09,
            head: 0.24,
            length: 0.16,
          },
          { kind: 'text', text: '시청', x: [2.55, 3.3], y: [0.09, 0.36] },
          { kind: 'text', text: '삽량초등학교', x: [3.82, 5.0], y: [0.09, 0.36] },
          {
            kind: 'arrow',
            path: [
              [5.06, 0.225],
              [5.5, 0.225],
            ],
            width: 0.09,
            head: 0.24,
            length: 0.16,
          },
          { kind: 'text', text: '양산역로', x: [2.0, 3.6], y: [0.56, 0.88] },
          { kind: 'text', text: 'Yangsanyeok-ro', x: [1.9, 3.7], y: [0.97, 1.17], spacing: 0.03 },
          { kind: 'chevron', x: [0.3, 0.5], y: [0.62, 1.22], dir: -1, width: 0.045 },
          { kind: 'chevron', x: [5.1, 5.3], y: [0.62, 1.22], dir: 1, width: 0.045 },
        ],
      },
    ],
    plates: [
      {
        w: 1.85,
        h: 0.56,
        reach: 1.0,
        bottom: 7.05,
        posts: 6.7,
        fill: DEEP,
        cells: [
          { kind: 'text', text: '양산타워', x: [0.12, 1.3], y: [0.12, 0.44] },
          {
            kind: 'arrow',
            path: [
              [1.38, 0.28],
              [1.75, 0.28],
            ],
            width: 0.07,
            head: 0.2,
            length: 0.14,
          },
        ],
      },
    ],
  },
]
