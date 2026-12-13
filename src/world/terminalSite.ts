import site from '../../data/overrides/terminal.json'
import type { Building, XZ } from '../model'
import { local, pick, random } from './batch'

// Local origin at the northwest corner. +u towards the main street,
// +v along the long wall towards Sapnyang-ro.
export const axis = (site.origin[2] * Math.PI) / 180
export const at = (u: number, y: number, v: number) =>
  local(site.origin[0], y, site.origin[1], axis, u - 20.7, v - 50.05)
export function ring(uv: number[][]): XZ[] {
  return uv.map(([u, v]) => {
    const [x, , z] = at(u, 0, v)
    return [x, z]
  })
}
export function deckLevel(b: Building) {
  return b.h - site.upperHeight
}

export function terminalWings(b: Building): Building[] {
  return site.wings.map((uv) => ({ ...b, levels: 1, base: deckLevel(b) - 0.03, rings: [ring(uv)] }))
}
export function terminalVolumes(b: Building) {
  // For walking, keep the imported outline clipped at the district edge.
  // The upper hall only occupies the street and south sides of the deck.
  const south = terminalWings(b)[1]
  const points = south.rings[0],
    clipped: XZ[] = []
  for (const [i, a] of points.entries()) {
    const p = points[(i + 1) % points.length]
    if (a[1] >= -1000) clipped.push(a)
    if (a[1] < -1000 !== p[1] < -1000)
      clipped.push([a[0] + ((p[0] - a[0]) * (-1000 - a[1])) / (p[1] - a[1]), -1000])
  }
  return [
    { ...b, levels: 1, h: deckLevel(b) },
    { ...south, rings: [clipped] },
  ]
}

export function* terminalSpots(b: Building) {
  const rand = random(488854705)
  const paints = [0xf4f2eb, 0xc4cac9, 0x38495a, 0x232930, 0xe5e6e2, 0xe8e7e3, 0x818c90, 0xc5c4bb]
  for (const [u, v, n, degrees] of site.lines) {
    const cross = Math.abs(degrees) === 90
    for (let i = 0; i < n; i++) {
      const [x, y, z] = at(
        u + (cross ? i * site.step : 0),
        deckLevel(b),
        v + (cross ? 0 : i * site.step),
      )
      const angle = axis + (degrees * Math.PI) / 180
      yield { x, y, z, angle, colour: rand() < 0.65 ? pick(paints, rand()) : 0 }
    }
  }
}
