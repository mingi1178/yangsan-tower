import * as T from 'three'
import type { Building, Height, Point } from '../model'
import { Batch, wallAt, surface } from './batch'
import type { Obstacles } from './collision'
import { shopGlass } from './shopGlass'
import { masonry } from './masonry'
import { signAtlas } from './signAtlas'
import { litSurface } from './signs'
import { planFor, sheetRoof } from './roofProfile'

export const chalk = 0xe7e7df,
  steel = 0xa3b1b9,
  shade = 0x364653,
  basalt = 0x606972
export type Kit = ReturnType<typeof buildingKit>
export type Wall = ReturnType<typeof wallAt>
export type Labelling = ReturnType<ReturnType<typeof signAtlas>['panel']>

export { wallAt }
export function sides(b: Building) {
  const ring = b.rings[0]
  return ring.map(([x, z], i) => {
    const [u, v] = ring[(i + 1) % ring.length]
    return { ...wallAt([u, 0, v], [x, 0, z]), i }
  })
}
export function patch(
  batch: Batch | Labelling,
  wall: Wall,
  l: number,
  r: number,
  bottom: number,
  top: number,
  out: number,
  color = 0xffffff,
  dim = 0.82,
  bright = 1,
) {
  if (r <= l || top <= bottom) return
  const { at } = wall
  const a = at(l, bottom, out),
    p = at(l, top, out),
    q = at(r, top, out),
    z = at(r, bottom, out)
  if (typeof batch === 'function') batch(a, p, q, z)
  else batch.quad(a, p, q, z, color, dim, bright)
}

export function buildingKit(height: Height, obstacles: Obstacles, lightThreshold = 0.79) {
  const solid = new Batch(),
    brick = new Batch(),
    glazing = new Batch(),
    occupied = new Batch(),
    art = signAtlas(),
    display = shopGlass(),
    lights = new Batch()
  const net = new Batch(),
    panes = new Batch(),
    daylight = new Batch(),
    detail = new Batch()
  // Approximate the diffuse contribution of a pendant or a floodlight
  // without adding a shadow camera for every fixture. The same projection
  // can sample uneven asphalt or follow the flat top of a playing field.
  const glow = new Batch()
  const pool = (
    point: (u: number, v: number) => Point,
    rx: number,
    rz: number,
    color: number,
    power = 0.43,
  ) => {
    const rings = [0, 0.32, 0.61, 1]
    const weight = [power, power * 0.714, power * 0.239, 0]
    for (let i = 0; i < 16; i++) {
      const at = (j: number, r: number) =>
        point(Math.cos((j * Math.PI) / 8) * rx * r, Math.sin((j * Math.PI) / 8) * rz * r)
      for (let m = 1; m < rings.length; m++) {
        const a = rings[m - 1],
          r = rings[m]
        glow.quad(at(i, a), at(i, r), at(i + 1, r), at(i + 1, a), color, weight[m - 1], weight[m])
      }
    }
  }
  function entranceGlow(f: Wall, u: number, width = 4.5, c = 0xffd298) {
    pool(
      (l, v) => {
        const p = f.at(u + l, 0, 2.24 + v)
        p[1] = height(p[0], p[2]) + 0.157
        return p
      },
      width,
      3.114,
      c,
      0.295,
    )
  }
  let murals: ReturnType<typeof signAtlas> | undefined
  const paint = () => (murals ??= signAtlas(512))
  const lettering = new Map<string, Labelling>()
  const name = (title: string, bg: string, fg = '#fefdf1', size = 268, h = 54) => {
    const key = [title, bg, fg, size, h].join('|')
    const cached = lettering.get(key)
    if (cached) return cached
    const label = art.panel(size, h, (c) => {
      if (bg) {
        c.fillStyle = bg
        c.fillRect(0, 0, size, h)
      }
      c.font = `700 ${Math.round(h * 0.771)}px "Apple SD Gothic Neo",system-ui,sans-serif`
      c.fillStyle = fg
      c.fillText(title, size * 0.5, h * 0.531, size * 0.925)
    })
    lettering.set(key, label)
    return label
  }
  const bar = (
    wall: Wall,
    center: number,
    y: number,
    v: number,
    w: number,
    h: number,
    d: number,
    c: number,
  ) => solid.box(...wall.at(center, y, v), w, h, d, c, wall.angle)
  const base = (wall: Wall, u = wall.mid) => {
    const [x, , z] = wall.at(u, 0)
    return height(x, z)
  }
  const mass = (b: Building, color = chalk, roof = solid) => {
    const plan = planFor(b)
    const top = sheetRoof(b, plan, roof, solid, color)
    const walls = sides(b)
    const cladding = b.finish?.style === 'brick' ? brick : solid
    for (const wall of walls) patch(cladding, wall, 0, wall.w, b.base, top, 0, color, 0.66, 1.06)
    return { ...plan, walls, top }
  }
  function windows(
    wall: Wall,
    l: number,
    r: number,
    lo: number,
    hi: number,
    n: number,
    offset = 0.095,
    frame = steel,
    glass = 0x456278,
  ) {
    if (r - l < 0.16 || hi - lo < 0.15 || n < 1) return
    patch(detail, wall, l - 0.047, r + 0.047, lo - 0.081, hi + 0.052, offset - 0.028, frame)
    const step = (r - l) / n
    for (let j = 0; j < n; j++) {
      const x = l + step * j
      const f = Math.sin((wall.angle + 41.3) * 147.11 + hi * 5911.8 + x * 43.47)
      patch(
        f > lightThreshold ? occupied : glazing,
        wall,
        x + 0.038,
        x + step - 0.038,
        lo,
        hi,
        offset,
        glass,
        0.47 + 0.12 * f,
        1.47 + 0.27 * f,
      )
    }
    patch(detail, wall, l, r, hi - 0.051, hi + 0.01, offset + 0.016, shade)
  }
  function shutter(wall: Wall, u: number, bottom: number, width = 4, h = 4.31, garage = false) {
    const l = u - width * 0.5,
      r = u + width * 0.5
    patch(solid, wall, l - 0.195, r + 0.195, bottom - 0.29, bottom + h + 0.15, 0.124, 0x313f4b)
    patch(detail, wall, l, r, bottom, bottom + h, 0.151, garage ? 0x7c9199 : 0xa5b0b0, 0.72, 1.14)
    const rows = garage ? 5 : 9
    for (let i = 0; i < rows; i++) {
      const y = bottom + i * (h / rows)
      if (garage && i > 0)
        windows(wall, l + 0.13, r - 0.13, y + 0.091, y + h / rows - 0.116, 5, 0.222, 0xb3bbc6, 0x364b56)
      else patch(detail, wall, l, r, y, y + 0.044, 0.169, basalt)
    }
    bar(wall, u, bottom + h + 0.21, 0.32, width + 0.64, 0.27, 0.74, 0x87929d)
    for (const x of [l - 0.17, r + 0.17]) {
      bar(wall, x, bottom + 0.55, 0.248, 0.14, 1.24, 0.146, 0xe6a844)
      for (const y of [0.278, 0.764])
        patch(detail, wall, x - 0.065, x + 0.065, bottom + y, bottom + y + 0.142, 0.331, shade)
    }
  }
  function finish(
    parent: T.Group,
    title: string,
    materials: T.MeshPhongMaterial[],
    exterior = surface(),
  ) {
    const push = (b: Batch, mat: T.Material, key: string, cast = false) => {
      if (b.idx.length) b.add(parent, mat, title + '-' + key, cast)
    }
    const lit = litSurface(),
      normal = litSurface(0.063)
    if (title === 'market') {
      lit.onBeforeCompile = (s) => {
        s.fragmentShader = s.fragmentShader.replace(
          '#include <emissivemap_fragment>',
          `
         #include <emissivemap_fragment>
         vec3 tint=mix(vec3(0.85,0.63,0.388),vec3(0.472,0.715,0.898),smoothstep(0.151,0.29,vColor.b));
         totalEmissiveRadiance*=tint*(0.46+vColor.g);
        `,
        )
      }
    }
    normal.side = lit.side = T.DoubleSide
    // Panes sit 2.8 cm in front of the frame plate. A perspective camera
    // with a short near plane (drive 0.14 m, deck 0.29 m, drone 0.33 m)
    // has coarser depth than that a few hundred metres away, so the plate
    // flickered through the glass. A constant bias in depth-buffer steps
    // grows with distance and keeps the glass in front. No slope bias:
    // that advances the panes over the surrounds at grazing angles.
    for (const m of [normal, lit]) {
      m.polygonOffset = true
      m.polygonOffsetFactor = 0
      m.polygonOffsetUnits = -2
    }
    if (occupied.idx.length) materials.push(lit)
    push(solid, exterior, 'shells', true)
    if (brick.idx.length) push(brick, masonry(), 'brick-walls', true)
    // A negative slope bias can advance a window surround across the
    // panes at a grazing angle. Keep the authored setback behind the glass.
    push(detail, surface(), 'details')
    push(glazing, normal, 'windows')
    push(occupied, lit, 'occupied')
    if (lights.idx.length) {
      const spots = litSurface()
      spots.side = T.DoubleSide
      materials.push(spots)
      push(lights, spots, 'lights')
    }
    if (glow.idx.length) {
      const mat = litSurface()
      mat.color.setScalar(0)
      mat.specular.setScalar(0)
      mat.blending = T.AdditiveBlending
      mat.transparent = true
      mat.depthWrite = false
      mat.forceSinglePass = true
      mat.polygonOffset = true
      mat.polygonOffsetFactor = -1
      mat.polygonOffsetUnits = -1
      mat.fog = false
      materials.push(mat)
      push(glow, mat, 'pools')
    }
    if (daylight.idx.length) {
      push(daylight, new T.MeshBasicMaterial({ vertexColors: true }), 'interior-fixtures')
    }
    if (panes.idx.length) {
      push(panes, surface({ transparent: true, opacity: 0.39, depthWrite: false }), 'clear-glass')
    }
    if (net.idx.length) {
      const canvas = document.createElement('canvas')
      canvas.width = canvas.height = 128
      const ctx = canvas.getContext('2d')!
      ctx.fillStyle = '#809391'
      for (let i = 0; i < 128; i += 16) {
        ctx.fillRect(0, i, 128, 1)
        ctx.fillRect(i, 0, 1, 128)
      }
      const map = new T.CanvasTexture(canvas)
      map.wrapS = map.wrapT = T.RepeatWrapping
      map.colorSpace = T.SRGBColorSpace
      push(net, surface({ map, transparent: true, opacity: 0.68, depthWrite: false }), 'net')
    }
    display.finish(parent, title, materials)
    art.finish(parent, title + '-names', 0.33)
    murals?.finish(parent, title + '-murals', 0.008)
  }
  return {
    solid,
    brick,
    detail,
    glazing,
    occupied,
    net,
    panes,
    daylight,
    lights,
    obstacles,
    entranceGlow,
    glow,
    pool,
    art,
    paint,
    height,
    base,
    name,
    bar,
    mass,
    windows,
    shutter,
    bay: display.bay,
    finish,
  }
}
