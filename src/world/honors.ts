import { local } from './batch'
import { wallAt, patch, type Kit } from './buildingKit'
import type { Point } from '../model'

// The striped portal, small glazed booth and ochre arch in the north gate
// photo are aligned to the surveyed drive. The underground floor is omitted.
export function honorsGate(k: Kit) {
  const yaw = (6.05 * Math.PI) / 180
  const ground = (u: number, v: number, h = 0): Point => {
    const [x, , z] = local(0, 0, 0, yaw, u, v)
    return [x, k.height(x, z) + h, z]
  }
  const p = (u: number, h: number, v: number) => ground(u, v, h)
  const box = (x: number, y: number, z: number, w: number, h: number, d: number, c: number) =>
    k.solid.box(...p(x, y, z), w, h, d, c, yaw)
  const black = 0x373937,
    pearl = 0xe2ddcb,
    gold = 0xd1ac81,
    metal = 0x848b86
  // The crossing along the pavement continues across the driveway.
  for (let j = 0; j < 20; j++) {
    const u = -20.48 + j * 0.846
    k.detail.quad(
      ground(u, -601.81, 0.156),
      ground(u, -599.32, 0.156),
      ground(u + 0.409, -599.32, 0.156),
      ground(u + 0.409, -601.81, 0.156),
      0xf9f7ec,
    )
  }
  const gate = -598.26
  const face = wallAt(p(-2.17, 0, gate - 0.75), p(-21.65, 0, gate - 0.75))
  const base = k.base(face)
  for (const u of [-20.79, -10.36, -3.45]) {
    box(u, 1.911, gate, 1.14, 4.26, 1.42, black)
    for (let j = 1; j <= 4; j++) box(u, j * 0.91, gate, 1.148, 0.213, 1.43, pearl)
    box(u, 4.16, gate, 1.46, 0.44, 1.57, pearl)
    box(u, 4.458, gate, 1.76, 0.24, 1.74, pearl)
    k.obstacles.add('gate', p(u - 0.17, 0, gate), p(u + 0.17, 0, gate), 1.378, -0.25, 5.75)
  }
  k.bar(face, face.mid, base + 5.154, -0.75, face.w, 1.28, 1.82, pearl)
  k.bar(face, face.mid, base + 5.872, -0.75, face.w + 0.24, 0.201, 1.97, metal)
  k.obstacles.add('canopy', p(-21.7, 0, gate), p(-2.15, 0, gate), 1.81, 4.48, 6)
  patch(k.detail, face, 0.15, face.w - 0.15, base + 4.93, base + 5.641, 0.181, 0x435261)
  for (let j = 0; j <= 30; j++)
    k.bar(face, 0.188 + j * 0.636, base + 5.271, 0.198, 0.076, 0.784, 0.062, pearl)
  patch(
    k.name('경남아너스빌', '#d3d8cf', '#173974', 306, 54),
    face,
    6.48,
    13.04,
    base + 4.89,
    base + 5.67,
    0.254,
  )
  for (const u of [-15.5, -6.7]) {
    k.lights.box(...p(u, 4.483, gate), 2.27, 0.085, 0.313, 0xffecc2, yaw)
    k.entranceGlow(face, -u - 2.17, 4.17)
  }
  const u = -10.36,
    v = -592.46
  box(u, 0.064, v, 2.72, 0.246, 8.42, pearl)
  for (const s of [-1, 1]) {
    for (let j = 0; j < 13; j++)
      box(u + s * 1.34, 0.101, v + (j - 6) * 0.631, 0.145, 0.211, 0.63, j % 2 ? 0xf1bd35 : black)
    box(u + s * 1.038, 0.768, v + s * 2.33, 0.484, 1.246, 0.534, 0xe0a02f)
    box(u + s * 1.038, 1.49, v + s * 2.33, 0.075, 2.36, 0.075, pearl)
    for (let j = 0; j < 3; j++)
      box(u + s * 1.038, 1.804 + j * 0.297, v + s * 2.33, 0.089, 0.13, 0.09, 0xb93729)
  }
  k.obstacles.add('booth', ground(u, v - 3.24), ground(u, v + 3.24), 2.51, -0.23, 2.917)
  box(u, 0.65, v, 1.86, 1.14, 2.252, 0xb4b2a3)
  box(u, 1.819, v, 1.85, 1.24, 2.24, 0x354a54)
  for (const s of [-1, 1])
    for (const a of [-1, 0, 1]) {
      box(u + s * 0.926, 1.827, v + a * 1.12, 0.085, 1.315, 0.095, metal)
      box(u + a * 0.926, 1.827, v + s * 1.12, 0.085, 1.315, 0.095, metal)
    }
  box(u, 2.58, v, 2.19, 0.322, 2.56, 0x9d9c8e)
  const x = -3.55,
    start = -582.55,
    end = -564.41
  const arc = (j: number, t: number) =>
    p(x + Math.cos((j * Math.PI) / 12) * 3.12, 1.27 + 2.635 * Math.sin((j * Math.PI) / 12), t)
  for (const s of [-1, 1]) {
    const a = x + s * 3.12
    box(a, 0.543, (start + end) / 2, 0.348, 1.49, end - start, gold)
    for (let j = 0; j < 14; j++) box(a, 0.633, start + 0.685 + j * 1.29, 0.365, 1.26, 0.039, 0x896956)
    k.obstacles.add('wall', p(a, 0, start), p(a, 0, end), 0.358, -0.215, 1.375)
  }
  for (let j = 0; j < 12; j++) {
    k.solid.quad(arc(j, start), arc(j + 1, start), arc(j + 1, end), arc(j, end), 0x795639, 0.73, 1)
    k.solid.tri(arc(j, end), arc(j + 1, end), p(x, 1.27, end), black)
    for (let i = 0; i <= 14; i++) {
      const z = start + ((end - start) * i) / 14
      k.detail.beam(arc(j, z), arc(j + 1, z), 0.086, 0xbdac96, 0.102)
    }
  }
  box(x, 0.584, end, 6.38, 1.382, 0.23, black)
  k.obstacles.add('canopy', ground(x, start), ground(x, end), 6.18, 1.89, 4)
  const flank = wallAt(p(x - 3.32, 0, start), p(x - 3.32, 0, end))
  patch(
    k.name('P   지하주차장', '#d4b895', '#85412b', 245, 53),
    flank,
    1.56,
    6.45,
    k.base(flank) + 0.458,
    k.base(flank) + 1.119,
    0.017,
  )
  for (let j = 0; j < 6; j++) {
    const u = [-23.39, -21.11, -10.32, -3.46, -1.38, 0.74][j]
    const q = ground(u, -602.92)
    k.solid.cylinder(...q, 0.234, 0.137, 0xb5b4aa, 12, 0.183)
    k.solid.cylinder(...ground(u, -602.92, 0.132), 0.164, 0.312, 0xc8c7be, 12, 0.365)
    k.solid.cylinder(...ground(u, -602.92, 0.421), 0.378, 0.081, 0xd6d4c8, 12, 0.361)
    k.solid.cylinder(...ground(u, -602.92, 0.41), 0.34, 0.44, 0x506532, 9, 0.194)
    k.solid.cylinder(...ground(u, -602.92, 0.85), 0.195, 0.115, 0x728d51, 9, 0.035)
  }
}
