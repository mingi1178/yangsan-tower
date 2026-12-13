import { paleBlock, volumes, stationBays } from './frontage'
import * as T from 'three'
import { apartmentBays, pitchedRoof, residentialColor } from './estate'
import { hasCustomShell } from './plantLayout'
import { Batch, ink, local, pick, random, surface } from './batch'
import type { Building, Point } from '../model'

export function canvasMap(canvas: HTMLCanvasElement, repeat = true) {
  const tex = new T.CanvasTexture(canvas)
  tex.colorSpace = T.SRGBColorSpace
  if (repeat) tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.anisotropy = 6
  return tex
}
type Style = 'highrise' | 'apartments' | 'office' | 'school' | 'factory' | 'villa'
function facade(style: Style) {
  const windowMap = document.createElement('canvas'),
    lights = document.createElement('canvas')
  windowMap.width = lights.width = 512
  windowMap.height = lights.height = 512
  const ctx = windowMap.getContext('2d')!,
    warm = lights.getContext('2d')!
  const rand = random(34493 + style.length)
  const tenant = random(24047 + style.length * 4721)
  warm.fillStyle = '#000'
  warm.fillRect(0, 0, 512, 512)
  warm.scale(0.25, 0.25)
  const rect = (x: number, y: number, w: number, h: number, c: string) => {
    ctx.fillStyle = c
    ctx.fillRect(x, y, w, h)
  }
  const highrise = style === 'highrise',
    apartment = style === 'apartments' || highrise,
    office = style === 'office',
    shed = style === 'factory'
  rect(0, 0, 512, 512, highrise ? '#fafafa' : shed ? '#dadee0' : '#faf8ee')
  const glass = ['#526e7b', '#7c959e', '#607884', '#394d5b', '#435e70', '#54636e']
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 4; j++) {
      const x = i * 128,
        y = j * 128
      const continuous = office || style === 'school'
      const balcony = apartment && (highrise ? i === 2 : i % 2 === 0)
      const w = highrise
        ? [36, 48, 88, 42][i]
        : continuous
          ? 121
          : shed
            ? 97
            : balcony
              ? 110
              : apartment
                ? 75
                : 84
      const left = x + (128 - w) / 2
      const top = y + (office ? 9 : shed ? 34 : 19)
      const h = highrise && !balcony ? 56 : office ? 102 : shed ? 49 : balcony ? 91 : 72
      if (shed) for (let k = 0; k < 8; k++) rect(x + 16 * k, y, 3, 128, '#b9bebe')
      else if (!highrise) {
        rect(x, y, 128, 5, office ? '#485b64' : '#dbdbd6')
        rect(x, y + 6, 128, 3, '#fdfefe')
      }
      rect(left - 3, top - 4, w + 6, h + 9, '#bbc0be')
      rect(left - 1, top - 1, w + 2, h + 3, '#41545d')
      const panes = highrise && !balcony ? 2 : continuous || balcony ? 4 : 3
      for (let p = 0; p < panes; p++) {
        const px = left + (p * w) / panes + 1,
          pw = w / panes - 2
        const muted = rand()
        const g = ctx.createLinearGradient(px, top, px, top + h)
        g.addColorStop(0, office ? '#8fadb9' : pick(glass, rand()))
        g.addColorStop(1, office ? '#4a6776' : muted < 0.32 ? '#9aa4a3' : '#364858')
        ctx.fillStyle = g
        ctx.fillRect(px, top + 2, pw, h - 4)
        if (muted < 0.34 && !office) rect(px, top + 2, pw, (h - 8) * rand(), '#d2d5cc')
        rect(px, top + 2, pw, 5, '#384c59')
        rect(px, top + h * 0.72, pw, 2, '#abb6b6')
        rect(px + pw, top, 1, h, office ? '#1c3744' : '#f4efe3')
      }
      // Independent occupations, lamp types and drawn curtains per dwelling.
      for (let row = 0; row < 4; row++)
        for (let block = 0; block < 4; block++) {
          if (tenant() > (office ? 0.29 : shed ? 0.23 : 0.53)) continue
          const dx = block * 512,
            dy = row * 512
          warm.fillStyle = pick(
            ['#ffe7bd', '#ffc685', '#ffe6ab', '#ffb669', '#b5d6f4', '#ffe7d9', '#f6f6d7'],
            tenant(),
          )
          const brightness = 0.31 + tenant() * 0.67
          const curtain = tenant() < 0.36 ? tenant() * (h - 15) * 0.66 : 0
          for (let p = 0; p < panes; p++) {
            warm.globalAlpha = brightness * (tenant() > 0.18 ? 0.85 + 0.15 * tenant() : 0.26)
            warm.fillRect(
              dx + left + (p * w) / panes + 1,
              dy + top + 6 + curtain,
              w / panes - 3.2,
              h - 10 - curtain,
            )
          }
        }
      rect(left - 4, top + h + 3, w + 8, 3, '#ffffff')
      if (balcony) {
        for (let k = 0; k < 12; k++) rect(left + (k * w) / 12, top + h - 25, 1.5, 27, '#c3c8c5')
        rect(left, top + h - 26, w, 3, '#edeee8')
      }
    }
  // Sixteen floors of independent apartments share the four-floor daytime glazing.
  const emissiveMap = canvasMap(lights)
  emissiveMap.repeat.set(0.25, 0.25)
  return new T.MeshPhongMaterial({
    map: canvasMap(windowMap),
    emissiveMap,
    emissive: 0xfff7ee,
    emissiveIntensity: 0,
    vertexColors: true,
    specular: office ? 0x626a70 : 0x232b2c,
    shininess: 14,
  })
}
export function buildingStyle(b: Building): Style {
  if (paleBlock(b)) return 'villa'
  return b.use === 'apartments'
    ? 'apartments'
    : b.use === 'school' || b.use === 'kindergarten'
      ? 'school'
      : b.use === 'industrial' || b.use === 'warehouse'
        ? 'factory'
        : b.use === 'house'
          ? 'villa'
          : 'office'
}
const warm = [0xf3eddf, 0xeae5d6, 0xeae8e5, 0xefe3cc, 0xf1eeea, 0xe3e5e3]
export function architecture(parent: T.Object3D, buildings: Building[]) {
  const roof = new Batch(),
    trim = new Batch(),
    side = new Batch()
  const groups: Map<Style, Batch> = new Map()
  const materials: T.MeshPhongMaterial[] = []
  for (const b of buildings.flatMap(volumes)) {
    if (hasCustomShell(b)) continue
    const style: Style = b.estate === 'eg' || b.estate === 'ubora' ? 'highrise' : buildingStyle(b),
      apart = b.use === 'apartments',
      shed = style === 'factory',
      office = style === 'office'
    if (!groups.has(style)) groups.set(style, new Batch())
    const faces = groups.get(style)!
    const rand = random(parseInt(b.id.slice(-6), 16) || 987)
    const station = paleBlock(b) || b.id === '955220105'
    const wall = station
      ? b.id === '955220105'
        ? 0x677673
        : b.id === '955220104'
          ? 0xc3c3c1
          : 0xfbf6e9
      : pick(shed ? [0xdfdfda, 0xbac8d2, 0xdbe1e0] : warm, rand())
    const points = b.rings[0].map(([x, z]) => new T.Vector2(x, z))
    const holes = b.rings.slice(1).map((r) => r.map(([x, z]) => new T.Vector2(x, z)))
    const flat = [...points, ...holes.flat()]
    const facesTop = T.ShapeUtils.triangulateShape(points, holes)
    const top = b.h,
      base = b.base
    const center = new T.Box2().setFromPoints(points).getCenter(new T.Vector2())
    const redRoof = !!b.ridge || (apart && b.levels <= 21 && center.y < -260 && center.x > 0)
    const color = redRoof
      ? b.ridge
        ? 0x833d37
        : 0x935247
      : apart
        ? pick([0xdedbce, 0xe3e5dd, 0xbfcfc6, 0xb5c4c6], rand())
        : shed
          ? pick([0xb6cacd, 0x7199a8, 0xb7c9cb, 0x6895b6, 0x9eb7bf, 0xe0e2db], rand())
          : pick([0xa0b6a3, 0x8faaa4, 0xaeada5, 0xb8b4ac, 0x789f92, 0xced0cc, 0x7a8c90], rand())
    const at = (i: number): Point => [flat[i].x, top, flat[i].y]
    if (b.ridge) pitchedRoof(b, roof, points, color)
    else for (const [a, c, d] of facesTop) roof.tri(at(a), at(d), at(c), color)
    const stripe = pick([0xb08868, 0xa79c82, 0x657e88, 0x8d979c, 0xb88062, 0xc9b08a], rand())
    for (const ring of b.rings)
      for (const [i, [x, z]] of ring.entries()) {
        const [u, v] = ring[(i + 1) % ring.length]
        const length = Math.hypot(u - x, v - z),
          angle = Math.atan2(v - z, u - x)
        const a: Point = [x, base, z],
          f: Point = [x, top, z],
          g: Point = [u, top, v],
          end: Point = [u, base, v]
        const cover = length > 3.8 && (!apart || length > 13.6 || length < 8.5)
        const facadeTone = b.estate ? residentialColor(b, i, cover) : wall
        const cols = Math.max(
          1,
          Math.round(length / (shed ? 5.5 : b.ridge ? 3.12 : b.estate ? 3.78 : apart ? 3.5 : 3.1)),
        )
        if (cover)
          faces.quad(
            a,
            f,
            g,
            end,
            facadeTone,
            b.estate ? 0.811 : 0.62,
            1.04,
            (station
              ? Math.max(1, Math.round(length / (b.id === 'namyangsan-upper' ? 2.54 : 2.16)))
              : cols) / 4,
            b.levels / 4,
            Math.floor(rand() * 16) * 0.25,
            Math.floor(rand() * 16) * 0.25,
          )
        else side.quad(a, f, g, end, facadeTone, 0.6, 1)
        if (length < 3.8) continue
        if (station) {
          stationBays(b, trim, i, angle, length)
          continue
        }
        if (b.estate) {
          apartmentBays(b, trim, i, angle, length, cover)
          continue
        }
        trim.box(
          (x + u) / 2,
          top + 0.21,
          (z + v) / 2,
          length + 0.08,
          0.5,
          0.27,
          redRoof ? 0xa55d46 : wall,
          angle,
          0.72,
        )
        if (apart) {
          const accent = !cover || (length > 19 && i % 2 === 0)
          if (accent) {
            const q = local(x, top, z, angle, cover ? 0.68 : length * 0.27, -0.08)
            const h = top - base
            trim.box(
              q[0],
              base + h * 0.47,
              q[2],
              cover ? 1.18 : 1.72,
              h * 0.94,
              0.25,
              stripe,
              angle,
              0.54,
            )
          }
          // Guide the eye along the actual footprint, including L-shaped apartment wings.
          if (length > 14) {
            const n = Math.round(length / 10.8)
            for (let k = 0; k < n; k++) {
              const [sx, , sz] = local(x, 0, z, angle, ((k + 0.5) * length) / n, 2)
              if (k % 2 === 0) {
                trim.box(sx, top + 1.48, sz, 4.85, 3, 3.45, wall, angle, 0.57)
                trim.box(sx, top + 3.04, sz, 5, 0.23, 3.62, redRoof ? 0x994932 : 0x94a4a7, angle)
              }
            }
          }
          if (length > 8)
            trim.box((x + u) / 2, top - 2.75, (z + v) / 2, length, 0.48, 0.3, stripe, angle, 0.8)
        } else if (length > 8 && length < 70) {
          if (office) {
            const px = local(x, 0, z, angle, length * 0.45, 2.2)
            trim.box(px[0], top + 1.3, px[2], 3.6, 2.7, 3.25, 0xa3aeae, angle)
          }
          if (shed) trim.box((x + u) / 2, top - 1, (z + v) / 2, length, 0.72, 0.4, 0x52798a, angle)
          if (!shed && rand() < 0.4)
            trim.box(
              (x + u) / 2,
              base + 3.67,
              (z + v) / 2,
              length * 0.85,
              0.82,
              0.42,
              ink(stripe).clone().multiplyScalar(0.7).getHex(),
              angle,
            )
        }
      }
  }
  for (const [style, batch] of groups) {
    const material = facade(style)
    batch.add(parent, material, style)
    materials.push(material)
  }
  roof.add(parent, surface(), 'roofs')
  trim.add(parent, surface(), 'cornices')
  side.add(parent, surface(), 'party-walls')
  return materials
}
