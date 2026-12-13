import { local } from './batch'

// The completion aerial shows two blue stalls under the stair landing
// and three regular spaces on the same row. Counts elsewhere are approximate.
const side = -0.521
export const sportsSpots = [
  ...[-8.69, -5.09, -1.85, 0.83, 3.51].map((offset, i) => {
    const [x, , z] = local(-46.95, 0, -172.75, side, -23.636, offset)
    return { x, z, angle: side, blue: i < 2, colour: i === 2 ? 0x9ba2aa : 0 }
  }),
  ...Array.from({ length: 6 }, (_, i) => ({
    x: -108.1 + i * 2.626,
    z: -170.35 + i * 0.58,
    angle: 1.787,
    blue: false,
    colour: [0, 0xd6d9dc, 0x2c3548, 0x9c9892, 0, 0xf2f3f3][i],
  })),
  ...Array.from({ length: 4 }, (_, i) => ({
    x: -90.7 - i * 0.56,
    z: -165.88 + i * 2.6,
    angle: 0.208,
    blue: false,
    colour: [0xcfd2d1, 0, 0x232932, 0xebedeb][i],
  })),
]
