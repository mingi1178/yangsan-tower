import parks from '../../data/overrides/public-parks.json'
import { TAU, wallAt } from './batch'
import type { Kit } from './buildingKit'
import {
  shadedArc,
  roundStone,
  stoneInlay,
  twinShade,
  stoneWall,
  cascade,
  playTerrace,
  redCourt,
} from './beomeoParks'
import { exercise, type Exercise } from './fitness'
import { parkCourt, parkFrame } from './parkCourt'
import { parkSeat, pergola, bikeRack } from './parkSeats'
import { arbor, ringBed } from './parkShelter'
import { restHouse, pavilion, coolingWalk, compassPaving } from './seoksanStructures'
import { riverPlay } from './riverPlay'
import { playSet } from './playSet'

/** Conical fabric bays visible on the north side of the round plaza.
 * The rim of each membrane dips between adjacent ribs. */
function fabric(k: Kit, x: number, z: number, deg: number) {
  const { p, flat } = parkFrame(k, x, z, deg)
  const y = k.height(x, z)
  const pole = 0x97b7b9
  k.solid.cylinder(...p(0, 0, -0.136), 0.107, 4.864, pole, 9, 0.065)
  k.solid.cylinder(...p(0, 0, -0.162), 0.203, 0.437, 0x829593, 9, 0.158)
  k.obstacles.add('shade', p(-0.05, 0), p(0.05, 0), 0.211, -0.105, 4.78)
  const at = (j: number, r: number) => {
    const u = (TAU * j) / 24
    const radius = r * (2.306 + 0.159 * Math.cos(6 * u))
    const height = 3.046 + 1.443 * (1 - r) ** 1.83 + 0.147 * r * Math.cos(6 * u)
    return flat(radius * Math.cos(u), radius * Math.sin(u), y + height)
  }
  for (let j = 0; j < 24; j++) {
    if (j % 4 === 0) k.solid.beam(p(0, 0, 2.201), at(j, 1), 0.084, pole)
    k.detail.beam(at(j, 1), at(j + 1, 1), 0.047, 0xbab9a8)
    k.solid.tri(at(j, 0.34), at(0, 0), at(j + 1, 0.34), 0xece9d4)
    for (const [s, t] of [
      [0.34, 0.68],
      [0.68, 1],
    ])
      k.solid.quad(at(j, s), at(j, t), at(j + 1, t), at(j + 1, s), 0xf2edda)
  }
  k.obstacles.disc('membrane', p(0, 0), 2.32, 2.827, 4.477)
}

function plaza(k: Kit, x: number, z: number, r: number, kind: string) {
  const canopy = kind === 'plaza',
    garden = kind === 'garden'
  const { p, flat } = parkFrame(k, x, z, 0)
  const polar = (u: number, dist: number, h = 0) => p(dist * Math.cos(u), dist * Math.sin(u), h)
  if (canopy) {
    for (let i = 0; i < 12; i++) {
      const t = (i - 1) * 0.312 + Math.PI
      const [u, , v] = polar(t, r - 2.32)
      fabric(k, u, v, (t * 180) / Math.PI)
    }
  }
  const rings = garden ? 2 : Math.ceil(r / 2.11),
    n = garden ? 24 : canopy ? 64 : 40
  for (let j = 0; j < n; j++) {
    const point = (m: number, d: number, h = 0.054) => polar((m * TAU) / n, d, h)
    const edge = (lo: number, hi: number, h: number, c: number) =>
      k.detail.quad(point(j, lo, h), point(j, hi, h), point(j + 1, hi, h), point(j + 1, lo, h), c)
    const first = r / rings
    const colors = canopy ? [0xbdb9aa, 0xa7a49d] : garden ? [0x93775e, 0x86694d] : [0xdba65e, 0xd28148]
    k.detail.tri(point(j, 0), point(j, first), point(j + 1, first), colors[0])
    for (let i = 1; i < rings; i++) edge(i * first, (i + 1) * first, 0.054, colors[(i + 1) % 2])
    edge(r - 0.32, r + 0.057, 0.084, 0xb0ab98)
    k.detail.quad(
      point(j, r + 0.057, 0.084),
      point(j + 1, r + 0.057, 0.084),
      point(j + 1, r + 0.057, -0.19),
      point(j, r + 0.057, -0.19),
      0x8c8d87,
    )
    if (garden) {
      for (const [d, h] of [
        [r - 0.54, 0.298],
        [r - 0.947, 0.448],
      ]) {
        const [u, y, v] = point(j, d)
        k.solid.cylinder(u, y - 0.061, v, 0.587, h, j % 3 ? 0x548039 : 0x638939, 6, 0.447)
      }
      if (j % 2 === 0) {
        const [i, y, t] = point(j, r - 0.717, 0.587)
        k.detail.cylinder(i, y - 0.14, t, 0.147, 0.078, j % 3 ? 0xf4be67 : 0xe08c82, 7, 0.214)
      }
    }
  }
  if (garden) {
    k.obstacles.disc('bed', p(0, 0), r - 0.2, -0.18, 0.536)
  } else if (kind === 'swing') {
    riverPlay(k, x, z)
  } else if (!canopy) {
    const base = Math.max(...[-4, 0, 4].flatMap((i) => [-1.7, 1.7].map((v) => p(i, v)[1]))) + 0.093
    const frame = wallAt(flat(0, 0, 0), flat(9, 0, 0))
    k.solid.box(...flat(0, 0, base - 0.22), 10.11, 0.439, 4.113, 0xd19253)
    playSet(k, frame, 0, base, 0)
  }
}

export function publicParks(k: Kit) {
  for (const site of parks) {
    for (const field of site.courts) parkCourt(k, field)
    for (const unit of site.equipment as Exercise[]) exercise(k, unit, site.look)
    for (const item of site.circles) {
      const [kind, x, z, r] = item as [string, number, number, number]
      if (kind === 'roundStone') {
        const center = site.circles.find((v) => v[0] !== 'roundStone' && v[1] === x && v[2] === z)
        if (!center) throw Error('Missing circular plaza centre in ' + site.name)
        roundStone(k, x, z, r, Number(center[3]))
      } else if (kind === 'seal') stoneInlay(k, x, z, r)
      else if (kind === 'rose') compassPaving(k, x, z, r)
      else if (kind === 'tree' || kind === 'bed') ringBed(k, x, z, r, kind === 'bed')
      else if (kind === 'playset') {
        const { p, flat } = parkFrame(k, x, z, 0)
        const base = Math.max(...[-2, 2].flatMap((u) => [-0.8, 0.8].map((v) => p(u, v)[1]))) + 0.06
        playSet(k, wallAt(flat(0, 0, 0), flat(9, 0, 0)), 0, base, 0)
      } else plaza(k, x, z, r, kind)
    }
    for (const item of site.furniture) {
      const [kind, x, z, deg] = item as [string, number, number, number]
      if (kind === 'pavilion') pavilion(k, x, z, deg)
      else if (kind === 'hexagon') pavilion(k, x, z, deg, 0.71)
      else if (kind === 'arbor') arbor(k, x, z, deg)
      else if (kind === 'rest') restHouse(k, x, z, deg)
      else if (kind === 'mist') coolingWalk(k, x, z, deg)
      else if (kind === 'twin') twinShade(k, x, z, deg)
      else if (kind === 'cascade') cascade(k, x, z, deg)
      else if (kind === 'stoneWall') stoneWall(k, x, z, deg)
      else if (kind === 'playTerrace') playTerrace(k, x, z, deg)
      else if (kind === 'redCourt') redCourt(k, x, z, deg)
      else if (kind === 'pergolaArc') shadedArc(k, x, z, deg)
      else if (kind === 'seat') parkSeat(k, x, z, deg)
      else if (kind === 'pergola') pergola(k, x, z, deg)
      else if (kind === 'bike') bikeRack(k, x, z, deg)
    }
  }
}
