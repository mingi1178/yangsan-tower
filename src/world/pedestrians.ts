import * as T from 'three'
import type { cycleSurface } from './cycleway'
import { litSurface } from './signs'
import { Batch, ink, surface, TAU } from './batch'
import { axle, wheel, wheelbase, crank, bikeFrame, helmet, distantBike } from './bicycles'
import { halfWidth } from './surveyedRoad'
import { people } from '../sim/walkers'
import { Path, STEP } from '../sim/path'
import { boarding } from '../sim/bus'
import type { Traffic } from '../sim/traffic'
import type { Network, Point, Street } from '../model'

const white = 0xffffff
const tops = [0xefdcbf, 0xa54a32, 0x315479, 0xefe8df, 0x537967, 0x44434d, 0x86a2a9, 0xc4953f, 0x9b8195]
const pants = [0x222d40, 0x4d5767, 0x786655, 0x243435, 0x254574]
const hair = [0x362b23, 0x272428, 0x28252a, 0x553b31, 0x44352b]
const skin = [0xf1c499, 0xd6a782, 0xe3b587, 0xf1c199, 0xe8ba94]

// Swept cross sections in the person's local frame. X faces forward.
function shell(b: Batch, levels: number[][], color = white, n = 9) {
  let prev: Point[] = []
  for (const [y, cx, rx, rz] of levels) {
    const row: Point[] = []
    for (let i = 0; i < n; i++) {
      const a = (i * TAU) / n
      row.push([cx + Math.cos(a) * rx, y, Math.sin(a) * rz])
    }
    if (prev.length)
      for (let i = 0; i < n; i++) {
        const j = (i + 1) % n
        b.quad(prev[i], row[i], row[j], prev[j], color, 0.78, 1)
      }
    prev = row
  }
}
function torso() {
  const b = new Batch()
  shell(b, [
    [0.827, 0, 0.02, 0.05],
    [0.839, 0, 0.147, 0.186],
    [0.953, -0.006, 0.13, 0.164],
    [1.072, 0.004, 0.122, 0.156],
    [1.26, 0.009, 0.144, 0.183],
    [1.355, 0.002, 0.135, 0.207],
    [1.418, 0.009, 0.085, 0.154],
    [1.446, 0.016, 0.065, 0.096],
    [1.447, 0.02, 0, 0],
  ])
  b.box(0.138, 1.097, 0, 0.008, 0.441, 0.012, 0xb5bdc1)
  return b.geometry()
}
function face(kind: number) {
  const b = new Batch(),
    sk = skin[kind],
    h = hair[kind]
  b.cylinder(0.023, 1.389, 0, 0.065, 0.19, sk, 8, 0.067)
  shell(
    b,
    [
      [1.468, 0.084, 0.051, 0.048],
      [1.512, 0.056, 0.081, 0.077],
      [1.595, 0.048, 0.102, 0.092],
      [1.679, 0.032, 0.107, 0.091],
      [1.733, 0.027, 0.065, 0.056],
      [1.742, 0.021, 0.002, 0.002],
    ],
    sk,
  )
  shell(
    b,
    [
      [1.506, -0.044, 0.022, 0.055],
      [1.639, 0.017, 0.103, 0.105],
      [1.691, 0.039, 0.123, 0.102],
      [1.743, 0.032, 0.082, 0.08],
      [1.764, 0.02, 0.003, 0.003],
    ],
    h,
  )
  for (const sign of [-1, 1]) {
    b.box(0.146, 1.612, 0.038 * sign, 0.016, 0.011, 0.018, h)
    b.cylinder(0.021, 1.556, 0.088 * sign, 0.016, 0.044, sk, 6)
  }
  b.box(0.151, 1.587, 0, 0.017, 0.036, 0.019, sk)
  if (kind === 1 || kind === 4) {
    b.cylinder(0.033, 1.69, 0, 0.129, 0.08, kind === 1 ? 0x293e5c : 0xf0e9df, 10, 0.076)
    b.box(0.143, 1.69, 0, 0.16, 0.017, 0.186, kind === 1 ? 0x313c59 : 0xf0e8d8)
  }
  if (kind === 0 || kind === 3) {
    shell(
      b,
      [
        [1.327, -0.088, 0.03, 0.046],
        [1.486, -0.059, 0.066, 0.109],
        [1.687, -0.029, 0.05, 0.094],
      ],
      h,
    )
    const bag = kind === 3 ? 0x47423b : 0x2a313a
    shell(
      b,
      [
        [0.978, -0.171, 0.045, 0.073],
        [1.023, -0.175, 0.083, 0.133],
        [1.306, -0.168, 0.077, 0.133],
        [1.376, -0.153, 0.005, 0.062],
      ],
      bag,
    )
    b.box(-0.248, 1.129, 0, 0.036, 0.087, 0.175, 0x524d44)
    for (const k of [-1, 1])
      b.beam([0.13, 1.223, k * 0.109], [0.047, 1.437, k * 0.121], 0.023, bag, 0.04)
  }
  return b.geometry()
}
const limb = () => {
  const b = new Batch()
  shell(
    b,
    [
      [-0.59, 0, 0.05, 0.05],
      [-0.46, 0, 0.84, 0.87],
      [0.31, 0, 1, 1],
      [0.48, 0, 0.94, 0.91],
      [0.57, 0, 0.23, 0.23],
    ],
    white,
    7,
  )
  return b.geometry()
}
function shoe() {
  const b = new Batch()
  shell(b, [
    [0.009, 0.055, 0.142, 0.058],
    [0.049, 0.058, 0.143, 0.061],
    [0.081, 0.039, 0.119, 0.067],
    [0.135, -0.01, 0.074, 0.059],
    [0.141, -0.01, 0, 0],
  ])
  b.box(0.052, 0.017, 0, 0.265, 0.028, 0.102, 0xd3cebd)
  return b.geometry()
}
function simple() {
  const b = new Batch()
  b.box(0, 1.163, 0, 0.25, 0.572, 0.36, white)
  b.box(0.047, 1.604, 0, 0.192, 0.302, 0.215, 0xb3a795)
  for (const k of [-1, 1])
    b.beam([0, 0.926, k * 0.095], [k * 0.126, 0.007, k * 0.105], 0.153, 0x32313a, 0.129, true)
  return b.geometry()
}

export function pedestrians(
  scene: T.Scene,
  network: Network,
  low: boolean,
  lit: ReturnType<typeof cycleSurface>,
  traffic: Traffic,
  roads: Street[],
) {
  const platforms = roads.flatMap((rd) =>
    (rd.platforms ?? []).flatMap((p) => {
      const queue = traffic.queues.get(p.id)
      if (!queue) return []
      const path = new Path(rd.points)
      const [x, y, z] = path.at(p.sM)
      const [ax, slope, az] = path.tangent(p.sM, 1.25)
      const lip = halfWidth(rd, p.sM) + p.bay
      const a = ax * p.side,
        b = az * p.side
      return [{ queue, x: x - b * lip, y, z: z + a * lip, a, b, slope: slope * p.side }]
    }),
  )
  const all = people(network)
  const capacity = all.length + (platforms.length + traffic.crossings.length) * 2
  const walkers = all.filter((w) => !w.way.cycling)
  const riders = all.filter((w) => w.way.cycling)
  const byId = new Map(all.map((w) => [w.id, w]))
  const visible = all.map((w) => ({ walker: w, position: new T.Vector3(), shown: false, yaw: 0 }))
  const group = new T.Group()
  group.name = 'promenade'
  scene.add(group)
  const parts: T.InstancedMesh[] = []
  const material = surface()
  function batch(
    geometry: T.BufferGeometry,
    n: number,
    name: string,
    mat: T.Material = material,
    count = capacity,
  ) {
    const mesh = new T.InstancedMesh(geometry, mat, Math.max(1, count * n))
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled = false
    mesh.name = name
    mesh.receiveShadow = true
    group.add(mesh)
    parts.push(mesh)
    return mesh
  }
  const bodies = batch(torso(), 1, 'jackets'),
    heads = hair.map((_, i) => batch(face(i), 1, 'hair-' + i)),
    limbs = batch(limb(), 10, 'arms-and-legs'),
    shoes = batch(shoe(), 2, 'trainers'),
    far = batch(simple(), 1, 'people-distant')
  const frame = batch(bikeFrame(), 1, 'bike-frame', material, riders.length)
  const wheels = batch(wheel(), 2, 'bike-wheels', material, riders.length)
  const hats = batch(helmet(), 1, 'bike-helmets', material, riders.length)
  const small = batch(distantBike(), 1, 'bike-distant', material, riders.length)
  const lighting = litSurface()
  const lenses = new Batch()
  lenses.box(-0.282, 0.806, 0, 0.025, 0.046, 0.081, 0xff2011)
  lenses.box(0.502, 0.994, 0, 0.021, 0.049, 0.062, 0xfff3d5)
  lenses.box(-0.155, 1.315, 0, 0.029, 0.024, 0.208, 0x778677)
  const bulbs = batch(lenses.geometry(false), 1, 'bike-lights', lighting, riders.length)
  const lights = lit.power
  const halo = new T.MeshBasicMaterial({
    color: 0xff3019,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
  })
  halo.onBeforeCompile = (s) => {
    s.uniforms.intensity = lights
    s.vertexShader =
      'varying vec2 spot;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nspot=uv*2.-1.;')
    s.fragmentShader =
      'varying vec2 spot;uniform float intensity;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.a*=intensity*.62*pow(max(0.,1.-length(spot)),3.);',
      )
  }
  const flare = batch(
    new T.PlaneGeometry(0.488, 0.468).rotateY(-Math.PI / 2),
    1,
    'bike-tail',
    halo,
    riders.length,
  )
  const bases = new T.Matrix4(),
    rotation = new T.Matrix4()
  let riding = false
  const shade = new T.MeshBasicMaterial({
    color: 0x302327,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  })
  shade.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec2 q;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nq=uv*2.-1.;')
    s.fragmentShader =
      'varying vec2 q;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        '#include <color_fragment>\ndiffuseColor.a*=1.-smoothstep(.09,1.,dot(q,q));',
      )
  }
  const shadows = batch(
    new T.PlaneGeometry(1.12, 0.75).rotateX(-Math.PI / 2),
    1,
    'footfall',
    shade,
    capacity + riders.length,
  )
  const m = new T.Matrix4()
  let dx = 1,
    dz = 0,
    x = 0,
    y = 0,
    z = 0
  function part(
    mesh: T.InstancedMesh,
    color: number,
    u = 0,
    v = 0,
    t = 0,
    co = 1,
    si = 0,
    w = 1,
    h = 1,
    steer = 0,
  ) {
    if (riding) {
      m.set(co * w, -si * h, 0, 0, si * w, co * h, 0, 0, 0, 0, w, 0, 0, 0, 0, 1)
      if (steer) m.premultiply(rotation.makeRotationY(-steer))
      m.setPosition(u, v, t).premultiply(bases)
    } else
      m.set(
        dx * co * w,
        -dx * si * h,
        -dz * w,
        x + u * dx - t * dz,
        si * w * Math.hypot(dx, dz),
        co * h * Math.hypot(dx, dz),
        0,
        y + v * Math.hypot(dx, dz),
        dz * co * w,
        -dz * si * h,
        dx * w,
        z + u * dz + t * dx,
        0,
        0,
        0,
        1,
      )
    mesh.setMatrixAt(mesh.count, m)
    if (color !== white) mesh.setColorAt(mesh.count, ink(color))
    mesh.count++
  }
  function link(c: number, z: number, w: number, x0: number, y0: number, x1: number, y1: number) {
    const a = x1 - x0,
      b = y1 - y0,
      s = Math.hypot(a, b)
    part(limbs, c, (x0 + x1) / 2, (y0 + y1) / 2, z, -b / s, a / s, w, s)
  }
  function ride(
    pose: ReturnType<(typeof all)[number]['way']['sample']>,
    w: (typeof all)[number],
    top: number,
    trouser: number,
    near: boolean,
  ) {
    // The same per-rider transform drives frame, wheels and both kinetic chains.
    bases
      .makeRotationY(-Math.atan2(pose.dz, pose.dx))
      .multiply(rotation.makeRotationZ(pose.pitch))
      .multiply(rotation.makeRotationX(pose.lean))
      .scale(scale.setScalar(w.scale))
      .setPosition(x, y, z)
    if (!near) {
      part(small, top)
      return
    }
    const d = pose.travel / w.scale
    part(frame, white)
    part(bulbs, white)
    if (lights.value > 0.01) part(flare, white, -0.304, 0.806)
    const turn = -d / axle
    for (const side of [-1, 1]) {
      part(
        wheels,
        white,
        side * wheelbase * 0.5,
        axle,
        0,
        Math.cos(turn),
        Math.sin(turn),
        1,
        1,
        side === 1 ? pose.steer : 0,
      )
      part(shadows, white, side * 0.446, 0.027)
    }
    const phase = w.phase * TAU - d / 0.619
    const hip = 0.969 + Math.sin(2 * phase) * 0.006
    const u = -0.205
    const lean = -0.55
    part(
      bodies,
      top,
      u + 0.87 * Math.sin(lean),
      hip - 0.87 * Math.cos(lean),
      0,
      Math.cos(lean),
      Math.sin(lean),
    )
    part(heads[2], white, 0.139, -0.06)
    part(hats, white, 0.139, -0.06)
    for (const side of [-1, 1]) {
      const z = 0.113 * side
      const px = crank[0] + side * 0.165 * Math.cos(phase)
      const py = crank[1] + side * 0.165 * Math.sin(phase)
      link(0x3a4146, z, 0.018, crank[0], crank[1], px, py)
      part(shoes, 0xf5f0e4, px - 0.093, py, z)
      const reach = px - 0.093 - u,
        height = hip - py - 0.081
      const span = Math.hypot(reach, height)
      const bend = Math.sqrt(Math.max(0.0001, 0.419 ** 2 - 0.25 * span * span)) / span
      const kx = u + 0.5 * reach + height * bend,
        ky = hip - 0.5 * height + reach * bend
      link(trouser, z, 0.092, u, hip, kx, ky)
      link(trouser, z, 0.071, kx, ky, px - 0.093, py + 0.081)
      const arm = 0.205 * side
      link(top, arm, 0.073, 0.044, 1.37, 0.15, 1.108)
      link(top, arm, 0.056, 0.15, 1.108, 0.391, 1.054)
      link(0x232934, arm, 0.048, 0.393, 1.054, 0.459, 1.014)
    }
  }
  const scale = new T.Vector3()
  // Evaluate each foot separately while the other foot is still on the
  // pavement. Keep the body movement continuous across the step.
  const step = (v: number) => 0.239 * Math.min(1, Math.max(0, (0.05 - v) / 0.43))
  function pedestrian(
    top: number,
    trouser: number,
    coat: number,
    turn: number,
    stride: number,
    edge = 1,
    across = 0,
    size = 1,
  ) {
    const hip = 0.858 - 0.023 * Math.cos(turn * TAU * 2)
    const drop = hip - 0.874,
      lean = stride * 0.013 * Math.sin(TAU * turn)
    part(bodies, top, 0, drop, lean)
    part(heads[coat], white, 0, drop, lean)
    part(shadows, white, 0, 0.027)
    for (const side of [-1, 1]) {
      const phase = (turn + (side === 1 ? 0.5 : 0)) % 1
      // Linear progress on the planted foot cancels forward translation.
      // Solve a two-link leg in the sagittal plane to the swinging ankle.
      const air = Math.max(0, (phase - 0.51) / 0.49)
      const reach = stride * 0.331 * (air === 0 ? 1 - (2 * phase) / 0.51 : -Math.cos(Math.PI * air))
      const lift = across ? (step(edge + across * reach * size) - step(edge)) / size : 0
      const heel = 0.089 + stride * 0.129 * Math.sin(Math.PI * air) + lift
      const hipToFoot = Math.hypot(reach, hip - heel)
      const bend = Math.sqrt(Math.max(0.0001, 0.43 ** 2 - (hipToFoot * 0.5) ** 2)) / hipToFoot
      const kneeX = reach * 0.5 + (hip - heel) * bend,
        kneeY = (hip + heel) * 0.5 + reach * bend
      link(trouser, 0.093 * side, 0.093, 0, hip, kneeX, kneeY)
      link(trouser, 0.093 * side, 0.074, kneeX, kneeY, reach, heel)
      part(shoes, coat % 2 ? 0xedebe2 : 0x303437, reach, heel - 0.089, 0.093 * side)
      const elbow = -reach * 0.424,
        sh = 1.343 + drop
      const eh = sh + Math.sqrt(0.299 ** 2 - elbow ** 2) * -1
      const wrist = elbow * 2 + 0.104,
        hand = eh - Math.sqrt(Math.max(0.002, 0.27 ** 2 - (wrist - elbow) ** 2))
      const k = 0.212 * side + lean
      link(top, k, 0.074, 0, sh, elbow, eh)
      link(coat === 1 ? skin[coat] : top, k, 0.057, elbow, eh, wrist, hand)
      link(skin[coat], k, 0.041, wrist, hand, wrist + 0.021, hand - 0.097)
    }
  }
  function update(time: number, c: T.Camera, focus: T.Vector3, span: number) {
    const field = c instanceof T.PerspectiveCamera,
      eye = field ? c.position : focus
    lit.count.value = 0
    group.visible = field || span < 1460
    if (!group.visible) return
    for (const p of parts) p.count = 0
    for (const item of visible) {
      const w = item.walker
      item.shown = false
      const d = w.way.speed * time
      const pose = w.way.sample(w.start + d)
      x = pose.x
      y = pose.y
      z = pose.z
      const dist = (eye.x - x) ** 2 + (eye.z - z) ** 2 + (eye.y - y) ** 2
      if (dist > (field ? 440 * 440 : (span + 270) ** 2) || (field && dist < 0.71)) continue
      item.shown = true
      item.position.set(x, y, z)
      dx = pose.dx * w.scale
      dz = pose.dz * w.scale
      const top = tops[w.color],
        trouser = pants[w.coat]
      riding = w.way.cycling
      const detailed = dist <= (low ? 65 : 115) ** 2 && (field || span <= 316)
      if (riding) {
        if (lights.value > 0.01 && dist < 57 * 57 && lit.count.value < lit.beams.length) {
          lit.beams[lit.count.value++].set(x, z, pose.dx, pose.dz)
        }
        item.yaw = Math.atan2(dz, dx)
        ride(pose, w, top, trouser, detailed)
        continue
      }
      if (!detailed) {
        part(far, top)
        continue
      }
      pedestrian(top, trouser, w.coat, (w.phase + d / (1.298 * w.scale)) % 1, 1)
    }
    riding = false
    const lag = STEP - (time - traffic.time)
    for (const crossing of traffic.crossings) {
      if (eye.distanceToSquared(new T.Vector3(...crossing.at(0, 0))) > (field ? 235 : span + 53) ** 2)
        continue
      for (const j of [0, 1]) {
        const pose = crossing.pose(j, Math.max(0, Math.min(STEP, lag)))
        const scale = 0.938 + (pose.seed % 9) * 0.012
        x = pose.x
        y = pose.y
        z = pose.z
        dx = pose.dx * scale
        dz = pose.dz * scale
        const coat = pose.seed % 5,
          top = tops[pose.seed % tops.length]
        const dist = (eye.x - x) ** 2 + (eye.z - z) ** 2 + (eye.y - y) ** 2
        if (dist > (low ? 65 : 115) ** 2 || (!field && span > 316)) part(far, top)
        else pedestrian(top, pants[coat], coat, (pose.travel / (1.298 * scale)) % 1, pose.stride)
      }
    }
    for (const p of platforms) {
      const dist = (eye.x - p.x) ** 2 + (eye.z - p.z) ** 2 + (eye.y - p.y) ** 2
      if (dist > (field ? 240 * 240 : (span + 50) ** 2)) continue
      boarding(p.queue, Math.max(0, Math.min(STEP, lag)), (seed, u, v, bearing, d, stride) => {
        x = p.x + p.a * u - p.b * v
        z = p.z + p.b * u + p.a * v
        y = p.y + p.slope * u + 0.235 + step(v)
        const scale = 0.912 + (seed % 12) * 0.009
        dx = scale * (p.a * Math.cos(bearing) - p.b * Math.sin(bearing))
        dz = scale * (p.b * Math.cos(bearing) + p.a * Math.sin(bearing))
        const coat = seed % 5,
          top = tops[seed % tops.length]
        if (dist > (low ? 65 : 115) ** 2 || (!field && span > 316)) part(far, top)
        else
          pedestrian(
            top,
            pants[coat],
            coat,
            (d / (1.298 * scale)) % 1,
            stride,
            v,
            Math.sin(bearing),
            scale,
          )
      })
    }
    for (const p of parts) {
      p.visible = p.count > 0
      if (p.visible) {
        p.instanceMatrix.needsUpdate = true
        if (p.instanceColor) p.instanceColor.needsUpdate = true
      }
    }
  }
  return { walkers, riders, group, update, visible, byId, lighting, lights }
}
