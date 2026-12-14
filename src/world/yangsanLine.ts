import * as T from 'three'
import type { City, Point } from '../model'
import { TrialRun, AGT_PITCH } from '../sim/yangsanLine'
import { Batch, surface } from './batch'
import { move, signedYaw, strip } from './transport'
import type { Obstacles } from './collision'
import { stationApproach } from './cityStation'
import { litSurface } from './signs'

const pearl = 0xf0f1eb,
  grey = 0xaab1af,
  seam = 0x454e54,
  glass = 0x172b34,
  ink = 0x152229,
  mint = 0x00b7ac
type Site = City['yangsanLine']

function viaduct(parent: T.Object3D, site: Site, run: TrialRun, obs: Obstacles) {
  const deck = new Batch(),
    track = new Batch(),
    p = site.points.slice(site.inside[0], site.inside[1] + 1)
  const under = (q: Point, dy: number): Point => [q[0], q[1] + dy, q[2]]
  // Two tyre paths and a low lateral guide on each side of a single deck.
  strip(deck, p, 4.91, -0.116, 0, 0x9a998c)
  for (const sign of [-1, 1]) {
    strip(track, p, 0.525, 0.006, sign * 0.795, 0xc1bbb0)
    strip(track, p, 0.153, 0.012, sign * 0.795, 0x938f86)
  }
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1],
      b = p[i]
    obs.add('metro', a, b, 5.16, -2.27, 1.23)
    obs.add('catenary', a, b, 4.1, 1.23, 4.28)
    deck.line(under(a, -2.17), under(b, -2.17), 3.23, 1.865, 0xa8aba4)
    deck.line(under(a, -0.45), under(b, -0.45), 4.98, 0.318, 0xb8bcb9)
    for (const s of [-1, 1]) {
      deck.line(under(a, -0.394), under(b, -0.394), 0.236, 0.955, 0xd2d4cb, s * 2.36)
      track.line(under(a, 0.542), under(b, 0.542), 0.24, 0.075, pearl, s * 2.36)
      for (const y of [0.178, 0.387]) track.line(under(a, y), under(b, y), 0.089, 0.117, grey, s * 1.47)
      track.line(under(a, -0.123), under(b, -0.123), 0.469, 0.117, 0x696c68, s * 0.79)
      track.line(under(a, 0.93), under(b, 0.93), 0.055, 0.065, grey, s * 2.292)
      for (const x of [a, run.path.at(run.path.s[site.inside[0] + i - 1] + 1.36)]) {
        const t = move(x, signedYaw(a, b), 0, 0, s * 1.575)
        track.box(...t, 0.123, 0.932, 0.143, seam)
      }
      track.cylinder(...move(a, signedYaw(a, b), 0, 0.544, s * 2.292), 0.048, 0.43, seam, 5)
    }
  }
  for (const [x, y, z, s] of site.supports) {
    const q = run.path.at(s),
      a = signedYaw(run.path.at(s - 1), run.path.at(s + 1))
    const gap = Math.hypot(x - q[0], z - q[2])
    const h = q[1] - 3.7
    deck.cylinder(x, y - 0.34, z, 1.085, h - y + 0.54, 0xc1c1b9, 16, 0.918)
    deck.cylinder(x, h - 1.19, z, 0.929, 1.25, 0xc4c4bc, 16, 1.514)
    obs.add('pier', [x - 0.05, y, z], [x + 0.05, y, z], 2.22, -0.5, h - y + 0.24)
    deck.box(...move(q, a, 0, -3.06, -gap * 0.5), 2.64, 1.34, 4.195 + gap, 0xb9bcb7, a)
    obs.add('pier', [x, h, z], [q[0], h, q[2]], 3.63, -0.2, 1.67)
    if (gap > 2) {
      // Cantilever the cap over the arterial, leaving the lanes open.
      deck.beam([x, h - 1.642, z], move(q, a, 0, -3, -0.23), 1.931, 0xadafa8, 1.27)
    }
    for (const side of [-1, 1])
      deck.box(...move(q, a, 0, -2.28, 0.849 * side), 1.69, 0.242, 0.587, seam, a)
    for (const s0 of [-0.295, 0.295]) {
      const top = move(q, a, s0, -0.026, 1.852)
      track.box(...top, 0.125, 0.105, 0.695, grey, a)
    }
  }
  deck.add(parent, surface(), '양산선 · 단선 고가교')
  track.add(parent, surface(), '양산선 · 주행로', false)
}

function car(lighting: T.Material) {
  const shell = new Batch(),
    marker = new Batch(),
    night = new Batch()
  const unit = new T.Group()
  const y0 = 0.664
  // Exposed bogie housings and two turquoise door pairs per side.
  shell.box(-0.201, 1.982, 0, 8.463, 2.65, 2.346, pearl)
  shell.box(-0.201, 3.33, 0, 8.398, 0.15, 2.1, pearl)
  shell.box(-0.21, 3.45, 0, 6.43, 0.159, 1.678, grey)
  shell.box(-0.214, 0.686, 0, 8.52, 0.226, 2.37, seam)
  shell.box(-0.355, 0.505, 0, 7.879, 0.29, 2.146, seam)
  for (const x of [-2.93, 2.93]) {
    shell.box(x, 0.331, 0, 1.152, 0.552, 2.27, 0x262e34)
    for (const z of [-1.149, 1.149]) {
      for (let i = 0; i < 12; i++) {
        const pt = (j: number, r: number): Point => [
          x + r * Math.cos((j * Math.PI) / 6),
          0.363 + r * Math.sin((j * Math.PI) / 6),
          z,
        ]
        const co = pt(0, 0)
        if (z > 0) shell.tri(co, pt(i, 0.33), pt(i + 1, 0.33), ink)
        else shell.tri(co, pt(i + 1, 0.33), pt(i, 0.33), ink)
        co[2] += 0.009 * Math.sign(z)
        const rim = (n: number): Point => [
          x + 0.199 * Math.cos((n * Math.PI) / 6),
          0.363 + 0.199 * Math.sin((n * Math.PI) / 6),
          co[2],
        ]
        if (z > 0) shell.tri(co, rim(i), rim(i + 1), grey)
        else shell.tri(co, rim(i + 1), rim(i), grey)
      }
    }
  }
  for (const s of [-1, 1]) {
    const panel = (x: number, y: number, w: number, h: number, z: number, col: number) =>
      shell.box(x, y, z * s, w, h, 0.026, col)
    panel(-0.17, 1.987, 7.74, 2.306, 1.176, ink)
    panel(-0.19, 2.13, 3.218, 1.213, 1.199, glass)
    night.box(-0.19, 2.122, 1.217 * s, 3.062, 1.072, 0.021, 0x355560)
    panel(-0.19, 2.128, 0.083, 1.111, 1.237, ink)
    panel(-0.19, 0.953, 3.776, 0.127, 1.203, 0x22414b)
    panel(3.548, 2.292, 0.485, 1.345, 1.205, glass)
    panel(3.43, 1.411, 0.331, 0.094, 1.201, mint)
    for (const x of [-2.761, 2.333]) {
      for (const e of [-1, 1]) {
        const u = x + 0.335 * e
        panel(u, 1.91, 0.642, 2.218, 1.202, mint)
        panel(u, 2.235, 0.413, 1.28, 1.221, ink)
        panel(u, 2.223, 0.332, 1.178, 1.237, 0x244553)
        panel(u, 0.951, 0.461, 0.034, 1.221, 0x0e837f)
      }
      panel(x, 0.75, 1.46, 0.088, 1.218, grey)
    }
    const v: Point = [4.588, y0, 1.168 * s],
      w: Point = [4.046, 3.284, 1.168 * s]
    const u: Point = [4.017, y0, 1.168 * s],
      t: Point = [4.017, 3.284, 1.168 * s]
    if (s > 0) shell.quad(u, v, w, t, pearl)
    else shell.quad(t, w, v, u, pearl)
  }
  const nose = (h: number, z: number, dy = 0): Point => [4.588 - 0.207 * (h - y0) + dy, h, z]
  const face = (b: Batch, y: number, t: number, l: number, r: number, off: number, col: number) =>
    b.quad(nose(y, l, off), nose(t, l, off), nose(t, r, off), nose(y, r, off), col, 0.63, 1.07)
  face(shell, y0, 3.284, -1.176, 1.176, 0, pearl)
  face(shell, 0.713, 3.281, -1.046, 1.046, 0.029, ink)
  face(shell, 1.295, 2.875, -0.944, 0.944, 0.048, 0x243b44)
  face(night, 2.939, 3.033, -0.372, 0.372, 0.054, 0x4caead)
  shell.beam(nose(1.31, -0.44, 0.076), nose(2.285, 0.353, 0.076), 0.043, ink)
  for (const s of [-1, 1]) {
    const z = 0.824 * s
    face(marker, 0.904, 1.054, z - 0.083, z + 0.083, 0.055, 0xffefc2)
  }
  shell.box(-4.509, 1.923, 0, 0.334, 2.264, 1.966, ink)
  for (let i = 0; i < 3; i++) shell.box(-4.448 - i * 0.076, 1.923, 0, 0.038, 2.344, 2.022, seam)
  shell.add(unit, surface(), '양산선 · 차량')
  marker.add(unit, new T.MeshBasicMaterial({ color: 0xfff6dc }), '양산선 · 표지등', false, false)
  night.add(unit, lighting, '양산선 · 실내등', false)
  return unit
}

export function yangsanLine(parent: T.Scene, site: Site, obs: Obstacles) {
  const run = new TrialRun(site),
    group = new T.Group()
  group.name = '양산선 · 시운전'
  viaduct(parent, site, run, obs)
  const lighting = litSurface(0.319)
  const first = car(lighting)
  group.add(first, first.clone())
  const lamps = group.children.map((o, i) => {
    const mesh = o.getObjectByName('양산선 · 표지등') as T.Mesh<T.BufferGeometry, T.MeshBasicMaterial>
    if (i) mesh.material = mesh.material.clone()
    return mesh.material
  })
  const plane = (s: number, k: number) =>
    new T.Plane().setFromNormalAndCoplanarPoint(
      new T.Vector3(...run.path.tangent(s)).multiplyScalar(k).normalize(),
      new T.Vector3(...run.path.at(s)),
    )
  const ends = [plane(run.first, 1), plane(run.last, -1)]
  const stationLighting = litSurface(0.23)
  const extension = stationApproach(site, run, stationLighting)
  const materials = new Set<T.Material>()
  group.traverse((o) => {
    if (o instanceof T.Mesh) materials.add(o.material)
  })
  let extended: boolean | undefined
  parent.add(group)
  function update(t: number) {
    stationLighting.emissiveIntensity = lighting.emissiveIntensity * 0.68
    const outside = !!extension.parent?.visible
    if (extended !== outside) {
      extended = outside
      for (const m of materials) {
        m.clippingPlanes = outside ? null : ends
        m.needsUpdate = true
      }
    }
    const s = run.sample(t)
    for (const [i, c] of group.children.entries()) {
      const sign = i === 0 ? 1 : -1
      lamps[i].color.setHex(run.direction === sign ? 0xfff6dc : 0xff422a)
      const centre = s + sign * AGT_PITCH * 0.5
      const a = run.path.at(centre - 2.93 * sign)
      const b = run.path.at(centre + 2.93 * sign)
      c.position.set((a[0] + b[0]) * 0.5, (a[1] + b[1]) * 0.5, (a[2] + b[2]) * 0.5)
      c.rotation.set(
        0,
        -signedYaw(a, b),
        Math.atan2(b[1] - a[1], Math.hypot(b[0] - a[0], b[2] - a[2])),
        'YXZ',
      )
      c.visible = outside || (centre > run.first - 5.12 && centre < run.last + 5.12)
    }
  }
  update(0)
  return { group, run, lighting, extension, update }
}
