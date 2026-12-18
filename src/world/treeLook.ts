import { pick, random, TAU } from './batch'

/** murmur3's 32-bit finaliser: one-to-one on 32-bit words; one flipped input bit flips each output
 * bit about half the time, so records 0.1 m apart seed the LCG in batch.ts with unrelated values. */
export function fmix32(h: number) {
  h ^= h >>> 16
  h = Math.imul(h, 0x85ebca6b)
  h ^= h >>> 13
  h = Math.imul(h, 0xc2b2ae35)
  return (h ^ (h >>> 16)) >>> 0
}
/** One stream per purpose, so the valley's fir pick never also sets the crown height. */
export const LOOK = 1,
  SEASON = 2,
  FIR = 3
/** Seed of one stream of the record at x, z (stored decimetres, int16) of a kind. No two records
 * share x, z; height and y are left out, so a tree that only grows or settles keeps its look. */
export function treeSeed(salt: number, x: number, z: number, kind: number) {
  return fmix32(fmix32(fmix32(salt) ^ ((x & 0xffff) | (z << 16))) ^ kind)
}
export const palettes = {
  broadleaf: [0x4f853c, 0x6b933b, 0x478543, 0x8ca745, 0x4c8946, 0x3d7737],
  fir: [0x327357, 0x29654a, 0x386d46],
  hedge: [0x629d45, 0x79ab3e, 0x72a137],
  spring: [0x98bf54, 0x93b756, 0x88b15a, 0x7aab51, 0xc7ce72, 0x91ad45, 0x8eb548, 0xf4cbd0, 0xfbdddd],
  autumn: [
    0xb85b32, 0xc28a39, 0xe7bf3c, 0x909338, 0xbd4826, 0xe2842e, 0x9b7836, 0xcbad3d, 0xec9f47, 0x79802b,
  ],
  gold: [0xedc137, 0xedb13f, 0xe8ce4a],
  leafless: [0xb7a088, 0xab9a80, 0x877762, 0xa3917d],
}
export interface TreeLook {
  h: number
  r: number
  turn: number
  color: number
  shade: number
}
/** Crown from the stored record alone (x, z dm; kind; height cm). Five draws in the old order:
 * height (valley trees only, they store none), width, turn, colour, brightness. */
export function treeLook(
  x: number,
  z: number,
  kind: number,
  height: number,
  ground: boolean,
): TreeLook {
  const rand = random(treeSeed(LOOK, x, z, kind))
  const u = rand()
  // Keep the smaller, maintained crowns at the station forecourt
  // within the planting beds, away from the entrance and the viaduct.
  const plaza = ground && x > 10000 && x < 11010 && z > -10600 && z < -8180
  const h = ground ? (plaza ? 4.47 + u * 2.32 : 5 + u * 9.4) : height * 0.01
  const r = h * (0.87 + rand() * 0.42)
  const turn = rand() * TAU
  const color = pick(
    kind === 1 ? palettes.fir : kind === 2 ? palettes.hedge : palettes.broadleaf,
    rand(),
  )
  return { h, r, turn, color, shade: 0.91 + rand() * 0.59 }
}
/** Broadleaf colour in spring (0), autumn (2) or winter (3) and its brightness; one stream for all
 * seasons, as before (draw 1 = palette pick, draw 2 = shade). Summer colours come from treeLook;
 * firs stay in forest(). */
export function seasonLook(x: number, z: number, kind: number, season: number) {
  if (season === 1) throw new Error('summer colours come from treeLook')
  const rand = random(treeSeed(SEASON, x, z, kind))
  let hues = palettes.leafless
  if (season === 0) hues = palettes.spring
  else if (season === 2) hues = kind === 2 ? palettes.gold : palettes.autumn
  return { color: pick(hues, rand()), shade: 0.82 + rand() * 0.42 }
}
/** Whether the valley tree at x, z (dm) is a fir: 28 % are. */
export function valleyFir(x: number, z: number) {
  return random(treeSeed(FIR, x, z, 0))() < 0.28
}
