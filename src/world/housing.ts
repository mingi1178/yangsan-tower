import * as T from 'three'
import { modernBlock, southernFacilities } from './estate'
import { parkPaving } from './parkPaving'
import { publicParks } from './publicParks'
import { nambuPark } from './nambu'
import { smallCourts } from './smallCourts'
import { districtBlock, neighbourhoodWing, homeOutline } from './slabs'
import { wolriLane } from './wolriLane'
import { wolriFence } from './wolri'
import { ivyGate } from './seoksan'
import { southGates } from './geumo'
import { honorsGate } from './honors'
import homes from '../../data/overrides/home-plans.json'
import perimeter from '../../data/overrides/outer-homes.json'
import type { Building, Data, Point, Height, XZ } from '../model'
import type { Obstacles } from './collision'
import { local, random, surface } from './batch'
import { profile } from '../phone'
import { buildingKit, patch, wallAt, type Kit, type Wall } from './buildingKit'
import { doorPair, shopfront } from './commerce'
import { dwellingGlass, type Dwellings } from './dwellingGlass'

const plaster = 0xf8f6ef,
  stone = 0xb7a491,
  bronze = 0x726156
const brick = 0x9b3b3b,
  red = 0x8d3336
type Template = { outline: (number | string)[][]; runs: number[][][] }
type At = (u: number, y: number, v: number) => Point

// A run is a row of opposite eave pairs. At a corner the two roof slopes
// meet on a shared mitre. The stair shafts are not part of the main pitch.
function gable(k: Kit, b: Building, at: At, sections: number[][], wall: number) {
  const eave = b.h + 0.23,
    ridge = b.h + 2.54
  const points = sections.map(([u, v, a, d]) => [
    at(u, eave, v),
    at((u + a) * 0.5, ridge, (v + d) * 0.5),
    at(a, eave, d),
  ])
  const tint = b.estate === 'honors' ? red : brick
  for (let j = 1; j < points.length; j++) {
    const a = points[j - 1],
      p = points[j]
    for (const side of [0, 1])
      k.solid.quad(a[side], a[side + 1], p[side + 1], p[side], tint, 0.86, 1.09)
    for (const i of [0, 2]) {
      k.solid.beam(a[i], p[i], 0.36, tint, 0.45, true)
      const lowered = (p: Point): Point => [p[0], p[1] - 0.27, p[2]]
      k.detail.beam(lowered(a[i]), lowered(p[i]), 0.31, plaster, 0.15)
    }
    k.solid.beam(a[1], p[1], 0.32, 0x773332, 0.2, true)
  }
  for (const [a, mid, p] of [points[0], points[points.length - 1]]) {
    k.solid.tri(a, mid, p, wall)
    k.solid.beam(a, mid, 0.31, tint, 0.25, true)
    k.solid.beam(mid, p, 0.31, tint, 0.25, true)
    k.solid.beam(a, p, 0.23, wall, 0.52)
  }
}

function doorway(k: Kit, f: Wall, u: number, w: number, number: string, y: number, royal: boolean) {
  const width = Math.min(3.65, w + 0.51),
    half = width * 0.5
  const h = royal ? 3.05 : 2.78,
    cap = y + h
  const low = f.at(u - half, y, 1),
    high = f.at(u + half, y, 1)
  k.obstacles.add('canopy', low, high, 2.2, h - 0.18, h + 0.54)
  k.bar(f, u, y - 0.057, 1.03, width + 0.71, 0.39, 2.43, 0xa39e97)
  k.bar(f, u, y + 0.074, 1.03, width + 0.24, 0.215, 2.06, 0xc8c4bc)
  patch(k.detail, f, u - half, u + half, y, cap, 0.11, 0x514d49)
  k.windows(f, u - half + 0.2, u + half - 0.2, y + 0.19, cap - 0.24, 4, 0.208, 0xaaa89d, 0x344950)
  for (const s of [-1, 1]) {
    k.bar(f, u + s * (half - 0.17), y + h * 0.5, 1.13, 0.295, h, 1.86, royal ? 0xd1c6ae : stone)
    k.bar(f, u + s * 0.111, y + 1.2, 0.267, 0.034, 0.48, 0.056, plaster)
  }
  k.bar(f, u, cap, 1.12, width + 0.42, 0.43, 2.52, royal ? bronze : 0x98918a)
  if (royal) {
    // The two-storey projecting stair window above the glass vestibule.
    k.bar(f, u, cap + 1.21, 0.51, width, 2.42, 1.33, 0xd5b99a)
    k.windows(
      f,
      u - half + 0.24,
      u + half - 0.24,
      cap + 0.15,
      cap + 2.215,
      4,
      1.212,
      0xffedce,
      0x5c7f86,
    )
    const p = f.at(u, cap + 3.53, 1.51),
      q = f.at(u, cap + 3.53, -0.08)
    for (const sign of [-1, 1]) {
      const heel = f.at(u + sign * (half + 0.26), cap + 2.37, 1.51)
      k.solid.quad(heel, p, q, f.at(u + sign * (half + 0.26), cap + 2.37, -0.08), 0x684c3c)
      k.solid.tri(heel, p, f.at(u, cap + 2.37, 1.51), 0xffedd8)
      k.solid.beam(heel, p, 0.13, bronze)
    }
  }
  patch(
    k.name(number + '동', '#524d48', '#fff6d1', 96, 35),
    f,
    u - 0.68,
    u + 0.68,
    cap - 0.182,
    cap + 0.175,
    2.417,
  )
  k.lights.box(...f.at(u, cap - 0.235, 1.5), width * 0.75, 0.062, 0.2, 0xffedc2, f.angle)
  patch(k.detail, f, u - half + 0.059, u - half + 0.26, y + 1.17, y + 1.56, 2.128, 0x344047)
  patch(k.lights, f, u - half + 0.084, u - half + 0.24, y + 1.413, y + 1.49, 2.137, 0x86bcde)
  const side = royal ? 0.177 : 0.139
  for (const s of [-1, 1]) {
    k.detail.box(
      ...f.at(u + s * (half - side), y + 1.231, 2.079),
      0.241,
      0.062,
      0.095,
      0x928e82,
      f.angle,
    )
    k.detail.box(...f.at(u + s * 0.129, y + 0.185, 1.891), 0.222, 0.036, 0.354, 0xe0b25b, f.angle)
  }
  k.entranceGlow(f, u, 3.52)
}

function stairs(
  k: Kit,
  glass: Dwellings,
  b: Building,
  f: Wall,
  lo: number,
  dong: string,
  rand: () => number,
) {
  const { mid, w, at } = f,
    h = b.h,
    royal = b.estate === 'royal'
  const small = b.home!.key === 'h6',
    cap = h + (royal ? 3.86 : 4.22)
  const shaft = small ? 5.27 : Math.min(5.12, w)
  const u = small ? mid - 1.27 : mid
  const c = royal ? 0xe6e0d9 : 0xe4d7ca
  k.obstacles.add(
    'roof',
    at(u - shaft / 2, h, -2.32),
    at(u + shaft / 2, h, -2.32),
    4.66,
    -0.27,
    cap - h + (royal ? 1.34 : 0.21),
  )
  // The machine room is on the back wall and straddles the north roof.
  k.bar(f, u, (cap + h) / 2 - 0.02, -2.32, shaft, cap - h + 0.25, 4.57, c)
  if (royal) {
    for (const s of [-1, 1])
      for (const d of [-0.35, -4.31])
        k.bar(f, u + s * (shaft * 0.5 - 0.33), cap + 0.511, d, 0.31, 1.17, 0.31, plaster)
    k.bar(f, u, cap + 1.13, -2.32, shaft + 0.61, 0.245, 5.13, 0x934437)
  } else k.bar(f, u, cap + 0.02, -2.32, shaft + 0.26, 0.25, 4.89, red)
  for (const d of [-4.64, 0.045])
    patch(k.detail, f, u - shaft * 0.328, u + shaft * 0.328, h + 2.74, h + 3.48, d, 0x4b5356)
  for (const v of [2.89, 3.114, 3.34])
    k.detail.box(...at(u, h + v, 0.085), shaft * 0.66, 0.065, 0.12, 0xa0a19d, f.angle)
  const floor = (h - lo) / b.levels
  const count = royal ? 2 : 1
  if (w > 2.64) {
    const r = Math.min(1.56, w * 0.351)
    patch(k.detail, f, mid - r - 0.11, mid + r + 0.11, lo, h, 0.048, c)
    glass.stack(
      f,
      mid - r,
      mid + r,
      0.083,
      lo + floor * count,
      h,
      b.levels - count,
      0xf6f3ed,
      'stairs',
      rand,
    )
  }
  doorway(k, f, mid, w, dong, k.base(f), royal)
}

function flank(k: Kit, b: Building, f: Wall, num: string, lo: number) {
  const { mid, w } = f,
    h = b.h,
    royal = b.estate === 'royal'
  const stripe = royal ? 0xe4dbd6 : 0xe6dbd1
  if (!royal) patch(k.detail, f, mid - w * 0.087, mid + w * 0.087, lo, h - 3, 0.072, stripe)
  for (let i = 2; i < b.levels; i++)
    patch(
      k.detail,
      f,
      0.055,
      w - 0.055,
      lo + (i * (h - lo)) / b.levels - 0.067,
      lo + (i * (h - lo)) / b.levels,
      0.092,
      0xbbb7b1,
    )
  const number = k.name(num, '', '#3a4347', 87, 49)
  const name = k.name(royal ? '동 원' : '아너스빌', '', royal ? '#833734' : '#385377', 158, 53)
  const r = Math.min(3, w * 0.395)
  patch(name, f, mid - r, mid + r, h - 9.21, h - 7.18, 0.118)
  patch(number, f, mid - 1.92, mid + 1.92, h - 11.5, h - 9.38, 0.111)
  patch(number, f, mid - 1.47, mid + 1.47, lo + 6.94, lo + 8.57, 0.113)
}

function front(
  k: Kit,
  g: Dwellings,
  b: Building,
  f: Wall,
  lo: number,
  role: string,
  rand: () => number,
) {
  const { w } = f,
    h = b.h,
    flat = b.estate === 'honors'
  const n = Math.max(1, Math.round(w / (flat ? 11.3 : role === 'wide' ? 10.4 : 12.4)))
  const du = w / n
  const floor = (h - lo) / b.levels
  const wall = flat ? 0xfffaf3 : 0xfffef6
  for (let i = 0; i < n; i++) {
    const l = i * du,
      r = l + du,
      flip = i % 2 === 1
    const x = (t: number) => l + (flip ? 1 - t : t) * du
    const bay = (
      l: number,
      r: number,
      out: number,
      type: 'balcony' | 'living' | 'room' | 'service',
    ) => {
      let a = x(l),
        p = x(r)
      if (a > p) [a, p] = [p, a]
      g.stack(f, a, p, out, lo, h, b.levels, wall, type, rand)
    }
    if (du > 7.78) {
      bay(0.023, 0.312, 0.22, 'living')
      bay(0.326, 0.668, 0.145, 'balcony')
      if (!flat && role === 'balcony') bay(0.701, 0.973, 0.18, 'living')
      else bay(0.681, 0.971, 0.23, flat ? 'balcony' : 'room')
      for (const t of [0.318, 0.675]) {
        const s = x(t)
        k.bar(f, s, (h + lo) * 0.5, 0.112, t < 0.4 ? 0.152 : 0.201, h - lo, 0.455, plaster)
      }
    } else {
      bay(0.035, 0.497, 0.174, 'living')
      bay(0.502, 0.967, 0.184, 'room')
    }
    const a = i === 0 ? 0.17 : flat && i % 2 ? 0.448 : 0.29
    k.bar(f, l + a * 0.43, (h + lo) * 0.5, 0.141, a, h - lo, 0.45, wall)
    k.bar(f, l + a * 0.43, lo + floor, 0.19, a + 0.017, 2 * floor, 0.48, flat ? stone : 0xb5b3af)
    if (flat && i % 2 === 1) k.bar(f, l, lo + (h - lo) * 0.5, 0.315, 0.124, h - lo, 0.16, 0xb1a49a)
    if (i > 0 && i % 2 === 0) {
      k.bar(f, l, (h + lo) * 0.5, 0.217, 0.61, h - lo, 0.417, flat ? 0xf5f1e7 : 0xf3f3ea)
      k.bar(f, l - 0.18, (h + lo) * 0.5, 0.417, 0.069, h - lo, 0.131, 0xaaa99e)
    }
    // Deep slab noses cast a thin shadow on the face below.
    for (let t = 1; t <= b.levels; t++) {
      const y = lo + t * floor
      k.detail.box(
        ...f.at((l + r) * 0.5, y - 0.047, 0.218),
        du - 0.053,
        0.147,
        0.377,
        t <= 2 ? 0xe5d9c9 : plaster,
        f.angle,
        0.62,
        false,
      )
    }
  }
}

function courtBlock(k: Kit, g: Dwellings, b: Building) {
  const {
      key,
      origin: [x, z],
      axis,
    } = b.home!,
    royal = b.estate === 'royal'
  const num = b.name.match(/(\d+)동$/)![1]
  const { outline, runs }: Template = homes[key as keyof typeof homes]
  const at: At = (u, y, v) => local(x, y, z, axis, u, v)
  const plan = outline.map(([u, v]) => at(Number(u), 0, Number(v)))
  const c = royal ? 0xfffef7 : 0xf5f0e7
  const h = b.h,
    rand = random(Number(b.id))
  const base = plan.map((p) => k.height(p[0], p[2])).sort((a, b) => a - b)
  const lo = base[Math.floor(base.length * 0.5)] + 0.082
  const floor = (h - lo) / b.levels
  const cap = plan.map(([x, , z]) => new T.Vector2(x, z))
  const roof = (i: number): Point => [plan[i][0], h + 0.057, plan[i][2]]
  for (const [a, q, r] of T.ShapeUtils.triangulateShape(cap, []))
    k.solid.tri(roof(a), roof(r), roof(q), 0x8a453e)
  for (const sections of runs) gable(k, b, at, sections, c)
  for (const [j, p] of plan.entries()) {
    const f = wallAt(plan[(j + 1) % plan.length], p),
      { w, mid } = f
    const role = outline[j][2]
    const back = role === 'back',
      well = role === 'lift' || role === 'well'
    patch(k.solid, f, 0, w, b.base, h + 0.18, 0, well ? (royal ? plaster : 0xd7c9ba) : c, 0.73, 1.04)
    patch(k.detail, f, 0, w, b.base, lo + 2 * floor, 0.039, royal ? 0xdad6ce : 0xbba89a)
    k.bar(f, mid, h + 0.09, 0.01, w + 0.083, 0.214, 0.24, red)
    if (role === 'end') flank(k, b, f, num, lo)
    if (role === 'wide' || role === 'balcony' || role === 'recess') front(k, g, b, f, lo, role, rand)
    if (role === 'stair') stairs(k, g, b, f, lo, num, rand)
    if (role === 'stair' || role === 'lift') {
      const end = role === 'stair' ? 0.71 : w - 0.17
      k.detail.box(...f.at(end, lo + (h - lo) * 0.5, 0.123), 0.114, h - lo, 0.104, 0xa29787, f.angle)
    }
    if (!role && royal && w > 1.75 && w < 3.46) {
      const accents = [0x9aaf7d, 0xd89557, 0x68a2a2, 0xe3bc64]
      const tint = accents[(Number(num) + j) % 4]
      patch(k.detail, f, 0.02, w - 0.02, lo + floor * 2, lo + floor * (j % 2 ? 6 : 8), 0.063, tint)
    }
    if (back || role === 'small' || role === 'well') {
      const n = Math.max(1, Math.round(w / 3.51)),
        per = w / n
      for (let j = 0; j < n; j++) {
        const bay = j % 3 === 1 && back
        const a = j * per + 0.093
        g.stack(
          f,
          a,
          a + per - 0.186,
          bay ? 0.21 : 0.119,
          lo,
          h,
          b.levels,
          bay ? (royal ? 0xece5d4 : 0xe7dacf) : c,
          well ? 'stairs' : bay ? 'room' : back ? 'kitchen' : 'service',
          rand,
        )
        if (bay)
          for (const u of [a, a + per - 0.185])
            k.bar(f, u, (h + lo) * 0.5, 0.123, 0.124, h - lo, 0.27, c)
      }
    }
  }
}

// Separate the one-storey community facilities from the blocks around them.
function residentsHall(k: Kit, b: Building) {
  const shop = b.finish!.style === 'store',
    honors = b.name.startsWith('아너스빌')
  const c = shop ? (honors ? 0xb49876 : 0xd4cdbe) : honors ? 0xba9984 : 0xe7e3d7
  const { walls, top, at, angle, w, d } = k.mass(b, c)
  const entry = walls.reduce((a, f) => {
    const score = (v: Wall) =>
      v.w * ((shop === honors ? -Math.cos(v.angle) : -Math.sin(v.angle)) + 0.095)
    return score(f) > score(a) ? f : a
  })
  for (const f of walls) {
    const base = k.base(f),
      unit = (top - base) / b.levels
    k.bar(f, f.mid, base + 0.246, 0.051, f.w, 0.58, 0.18, bronze)
    k.bar(f, f.mid, top - 0.119, 0.093, f.w + 0.125, 0.34, 0.28, plaster)
    if (f.w < 3.45) continue
    const main = f === entry
    if (shop && f.w > 11.2 && (main || !honors))
      shopfront(k, b, f, base, base + unit, honors ? 8 : 11, main)
    for (let t = shop && f.w > 11.2 && (main || !honors) ? 1 : 0; t < b.levels; t++) {
      const y = base + unit * t
      const n = Math.max(1, Math.round(f.w / (shop ? 4.2 : 4.81)))
      for (let m = 0; m < n; m++) {
        const step = f.w / n,
          u = (m + 0.5) * step
        if (main && t === 0 && m === Math.floor(n * 0.5)) {
          doorPair(k, f, u, base, 0.21, 2.24)
          k.bar(f, u, y + 2.757, 0.89, 3.32, 0.185, 2.11, bronze)
          const tag = b.name.split(' ').at(-1)!.split('·')[0]
          patch(k.name(tag, '#646056'), f, u - 1.52, u + 1.52, y + 2.592, y + 2.958, 1.958)
          k.entranceGlow(f, u, 2.58)
        } else {
          const size = step * (shop ? 0.45 : 0.359)
          k.windows(
            f,
            u - size,
            u + size,
            y + 0.867,
            y + unit - 0.536,
            shop ? 4 : 3,
            0.117,
            plaster,
            0x43606e,
          )
          k.bar(f, u, y + 0.799, 0.136, 2 * size + 0.24, 0.127, 0.534, plaster)
        }
      }
    }
  }
  const u = w * 0.5,
    v = d * (honors && !shop ? 0.29 : 0.5)
  k.solid.box(...at(u, top + 0.77, v), 3.33, 1.55, 2.48, c, angle)
  k.solid.box(...at(u, top + 1.597, v), 3.64, 0.169, 2.7, plaster, angle)
  for (let i = 0; i < 3; i++) {
    k.solid.box(...at(u - 2.49, top + 0.394, v + i * 1.29), 0.86, 0.816, 0.908, 0xa2a59f, angle)
    k.detail.cylinder(...at(u - 2.49, top + 0.802, v + i * 1.29), 0.317, 0.086, 0x4a585a, 12)
  }
}

export function residences(
  parent: T.Group,
  data: Data,
  obstacles: Obstacles,
  materials: T.MeshPhongMaterial[],
  low: boolean,
) {
  const k = buildingKit(data.height, obstacles),
    g = dwellingGlass()
  // Release the construction arrays between blocks. Most sections then
  // fit 16-bit indices, without cutting a building or changing its faces.
  const walls = surface()
  const trim = profile.compact ? surface() : undefined
  for (const b of data.city.buildings) {
    if (b.home) {
      if (b.group === 11) courtBlock(k, g, b)
      else if (b.group === 12) modernBlock(k, g, b)
      else districtBlock(k, g, b)
    } else if (b.group === 13 && b.finish) neighbourhoodWing(k, b.outer ? { ...b, rings: b.outer } : b)
    else if (b.group === 12 && b.finish) southernFacilities(k, b)
    else if (b.group === 11 && b.finish) residentsHall(k, b)
    if (trim) {
      if (k.solid.pos.length >= 150000) k.solid.add(parent, walls, 'housing-shells')
      if (k.detail.pos.length >= 150000) k.detail.add(parent, trim, 'housing-details', false)
    }
  }
  nambuPark(k)
  publicParks(k)
  parkPaving(parent, data.height, data.city.parkPaving)
  smallCourts(k, data.city.courts)
  honorsGate(k)
  southGates(k)
  ivyGate(k)
  wolriFence(k)
  wolriLane(k, data.city.roads)
  const skin = g.finish(parent, materials, low)
  k.finish(parent, 'housing', materials, walls)
  // The orthographic cut ends at the square. These wings are built only
  // when visiting the outer valley, with exactly the inner window atlas.
  return function outerHomes(valley: T.Group, height: Height) {
    const distant = buildingKit(height, obstacles)
    const panes = dwellingGlass()
    for (const [id, row] of Object.entries(perimeter)) {
      const home = { key: row.home, axis: (row.degrees * Math.PI) / 180, origin: row.pad as XZ }
      const corners = homeOutline(home)
      const outline = corners.map(([x, , z]): XZ => [x, z])
      const grades = outline.map(([x, z]) => height(x, z)).sort((a, b) => a - b)
      const h = grades[grades.length >> 1] + row.height,
        base = grades[0] - 3.63
      districtBlock(distant, panes, {
        id,
        h,
        base,
        home,
        levels: row.levels,
        name: row.name,
        source: row.source,
        method: 'register',
        use: 'apartments',
        rings: [outline],
      })
      if (outline.some(([x, z]) => Math.max(Math.abs(x), Math.abs(z)) < 1005)) {
        obstacles.exterior(outline, base, h + 2.54)
      }
    }
    panes.finish(valley, materials, low, skin)
    distant.finish(valley, 'outer-homes', materials)
  }
}
