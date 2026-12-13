import type { BusService, Point } from '../model'
import { Batch } from './batch'
import { canvasMap } from './architecture'

// Per-run signs share one texture. Display two known stops, never an
// invented terminus. One-stop fragments carry just that stop's name.
export function busBoards(services: BusService[]) {
  const sheet = document.createElement('canvas')
  sheet.width = 512
  sheet.height = Math.max(1, services.length) * 80
  const pen = sheet.getContext('2d')!
  pen.textAlign = 'center'
  pen.textBaseline = 'middle'
  pen.fillStyle = '#101b21'
  pen.fillRect(0, 0, 512, sheet.height)
  const rows = new Map<BusService, number>()
  services.forEach((service, i) => {
    const y = i * 80 + 40
    const { line, calls } = service
    const first = calls[0].name.split('·')[0]
    const last = calls.at(-1)!.name.split('·')[0]
    rows.set(service, 1 - y / sheet.height)
    pen.fillStyle = '#183755'
    pen.fillRect(5, y - 35, 134, 70)
    pen.fillStyle = '#fff6bf'
    pen.font = '900 62px sans-serif'
    pen.fillText(line, 72, y + 3, 123)
    pen.fillStyle = '#ffbc40'
    pen.font = 'bold 50px sans-serif'
    pen.fillText(first === last ? first : first + ' · ' + last, 326, y + 2, 352)
  })
  return { value: canvasMap(sheet, false), rows }
}

type Box = (
  x: number,
  y: number,
  z: number,
  a: number,
  h: number,
  d: number,
  color: number,
  flag?: number,
) => void
type Loft = (
  levels: number[][],
  color: number,
  id: number,
  closed?: boolean,
  omitRight?: boolean,
) => void
const black = 0x16212a,
  glass = 0x1b303c,
  white = 0xedf2f1,
  steel = 0x89989b
// Positive X is forward. Windows sit below the continuous white fairing.
// Right hand doorway openings are actual gaps in the shell. Each leaf
// stores its hinge in the UV attribute for per-instance animation.
export function busBody(
  b: Batch,
  box: Box,
  loft: Loft,
  mark: (n: number) => void,
  near: boolean,
  l: number,
  w: number,
) {
  const front = 3.944,
    middle = -0.571
  const frames = [
    [middle, 0.635],
    [front, 0.514],
  ]
  box(0, 0.325, 0, l * 1.958, 0.141, w * 1.87, 0x303b40)
  loft(
    [
      [0.309, -l + 0.081, l - 0.058, w - 0.038, 0.14],
      [0.458, -l, l, w, 0.14],
      [1.364, -l, l, w, 0.14],
    ],
    0xffffff,
    1,
    false,
    near,
  )
  loft(
    [
      [1.364, -l, l, w, 0.14],
      [2.61, -l + 0.058, l - 0.156, w - 0.025, 0.14],
    ],
    glass,
    2,
    false,
    near,
  )
  loft(
    [
      [2.61, -l + 0.058, l - 0.156, w - 0.025, 0.14],
      [2.926, -l + 0.091, l - 0.21, w - 0.05, 0.183],
      [3.047, -l + 0.176, l - 0.34, w - 0.144, 0.228],
    ],
    white,
    0,
  )
  box(-0.608, 3.069, 0, 3.513, 0.082, 1.495, 0xc9d2d1)
  for (const side of [-1, 1]) {
    const s = side * (w - 0.043)
    box(-0.061, 2.746, s, 2 * l - 0.572, 0.065, 0.061, 0xffffff, 1)
    box(-0.061, 2.61, s, 2 * l - 0.415, 0.067, 0.097, black)
    if (side === -1 || !near) box(-0.041, 1.341, s, 2 * l - 0.397, 0.065, 0.121, black)
    if (!near) {
      for (let j = 0; j < 8; j++)
        box(-l + 0.27 + j * 1.23, 1.987, (w - 0.012) * side, 0.06, 1.26, 0.07, black)
      if (side === 1) for (const [x, h] of frames) box(x, 1.43, w + 0.034, h * 2, 2.126, 0.048, black)
      continue
    }
    const sidePane = (
      a: number,
      d: number,
      y: number,
      h: number,
      out: number,
      col: number,
      flag = 0,
    ) => {
      const z = side * (w + out)
      b.quad([d, y, z], [d, y + h, z], [a, y + h, z], [a, y, z], col, 0.87, 1)
      mark(flag)
    }
    const sections =
      side === 1
        ? [
            [-4.704, middle - 0.635, 3],
            [middle + 0.635, front - 0.514, 3],
            [front + 0.514, 4.65, 1],
          ]
        : [
            [-4.704, 3.39, 7],
            [3.39, 4.65, 1],
          ]
    for (const [a, d, n] of sections) {
      if (side === 1) {
        sidePane(a, d, 0.309, 1.052, 0, 0xffffff, 1)
        sidePane(a, d, 1.341, 1.265, -0.019, black)
      }
      for (let i = 0; i < n; i++) {
        const step = (d - a) / n,
          left = a + i * step
        sidePane(left, left + step, 1.318, 1.293, 0.003, black)
        if (step < 0.4) continue
        sidePane(
          left + 0.051,
          left + step - 0.053,
          1.397,
          0.769,
          0.009,
          glass,
          11 + ((n + i) % 2) * 0.25,
        )
        sidePane(left + 0.051, left + step - 0.053, 2.217, 0.273, 0.009, glass, 2)
        box(left + 0.017, 1.958, side * (w + 0.014), 0.02, 1.217, 0.019, 0x3c4952)
        if (i % 2 === 0) sidePane(left - 0.004, left + 0.004, 0.421, 0.893, 0.006, 0x1a5555)
      }
    }
    for (const axle of [-l * 0.613, l * 0.603]) {
      for (let j = 0; j < 12; j++) {
        const edge = (i: number): Point => [
          axle + 0.495 * Math.cos((i * Math.PI) / 12),
          0.423 + 0.495 * Math.sin((i * Math.PI) / 12),
          side * (w + 0.014),
        ]
        b.beam(edge(j), edge(j + 1), 0.049, 0x102028, 0.065)
        mark(0)
      }
    }
    for (const x of [-4.26, -1.51, 1.76, 3.311])
      box(x, 0.476, side * (w + 0.027), 0.109, 0.052, 0.03, 0xef9119, 5)
    for (let i = 0; i < 8; i++)
      box(-4.104, 0.66 + 0.055 * i, side * (w + 0.014), 0.655, 0.029, 0.026, 0x154747)
    // The driver side carries a larger white panel behind the mirror.
    if (side === -1) sidePane(3.486, 4.61, 0.968, 0.351, 0.008, white)
    const x = side === 1 ? 2.449 : 4.036
    const at = (u: number, h: number): Point => [x + side * u, h, side * (w + 0.029)]
    b.quad(at(0.521, 1.007), at(0.521, 1.299), at(-0.521, 1.299), at(-0.521, 1.007), 0xffffff)
    mark(8)
    box(4.789, 2.182, side * 1.354, 0.166, 0.361, 0.114, black)
    b.beam([4.654, 2.587, side * 1.094], [4.819, 2.351, side * 1.368], 0.061, black)
    mark(0)
    for (let i = 0; i < 2; i++) {
      const x = -l - 0.016
      box(x, 1.074 + i * 0.321, side * 0.986, 0.075, 0.322, 0.138, i ? 0xdf2620 : 0xca2626, 4)
      box(x, 0.7 + i * 0.137, side * 0.986, 0.075, 0.121, 0.138, i ? white : 0xff8a3f, i ? 0 : 5)
    }
    box(l + 0.019, 0.775, 0.977 * side, 0.087, 0.362, 0.246, black)
    box(l + 0.072, 0.752, 0.977 * side, 0.025, 0.123, 0.176, 0xfffcdb, 3)
    box(l + 0.066, 0.897, 0.977 * side, 0.025, 0.049, 0.179, 0xff9919, 5)
    box(-l - 0.014, 2.827, side * 0.913, 0.106, 0.049, 0.153, 0xd73328, 4)
  }

  if (near) {
    box(-1, 1.47, -0.69, 6.49, 0.125, 0.707, 0x354658)
    // Roof hatches, three condenser fans, destination-board hood.
    for (const x of [-1.716, -0.667, 0.383]) {
      b.cylinder(x, 3.108, 0, 0.376, 0.009, 0x485759, 16)
      mark(0)
      for (let i = -3; i <= 3; i++)
        box(x + 0.086 * i, 3.116, 0, 0.014, 0.019, 0.734 - 0.036 * i * i, steel)
    }
    box(2.71, 3.059, 0, 1.143, 0.048, 0.91, 0xabbabb)
    for (const [cx, h] of frames) {
      box(cx, 1.443, -0.097, h * 2.16, 2.173, 0.069, 0x29414a)
      box(cx, 0.378, 0.619, h * 2.06, 0.105, 1.224, 0x848681, 13)
      box(cx, 0.372, 1.163, h * 2, 0.057, 0.213, 0xf5bf45, 10)
      box(cx, 2.468, 0.71, h * 2.08, 0.078, 0.937, 0xdad9c8, 3)
      for (const s of [-1, 1]) {
        const hinge = cx + s * h
        box(hinge + s * 0.024, 1.44, 0.908, 0.052, 2.151, 0.671, 0x24353a)
        box(hinge + s * 0.019, 1.45, w + 0.014, 0.062, 2.182, 0.067, black)
        box(hinge - s * 0.135, 1.447, 0.461, 0.045, 2.051, 0.049, 0xeeb632, 13)
        box(hinge - s * 0.053, 1.304, 0.46, 0.151, 0.045, 0.04, 0xeeb632, 13)
        const leaf = (
          x: number,
          y: number,
          dx: number,
          dy: number,
          color: number,
          z = 0,
          glazed = false,
        ) => {
          const index = b.pos.length / 3
          box(hinge - s * x, y, w + z, dx, dy, 0.029, color, glazed ? 9.25 : 9)
          for (let i = index; i < b.pos.length / 3; i++) {
            b.uv[2 * i] = hinge
            b.uv[2 * i + 1] = s
          }
        }
        leaf(h * 0.5, 1.465, h - 0.009, 2.092, black)
        leaf(h * 0.5, 1.721, h - 0.094, 1.347, glass, 0.017, true)
        leaf(h * 0.5, 0.735, h - 0.094, 0.455, glass, 0.017, true)
        leaf(h * 0.5, 1.063, h - 0.064, 0.034, steel, 0.043)
        leaf(h - 0.057, 1.247, 0.023, 0.568, 0xe2bb61, 0.045)
      }
    }
    // Driver compartment. Use the rake of the windshield for the
    // inset and its edge trim, including the wipers on the outside.
    const screen = (t: number, y: number, a = 0.014): Point => [
      l + a - 0.125 * Math.max(0, y - 1.364),
      y,
      t,
    ]
    b.quad(screen(-1.1, 1.138), screen(-1.069, 2.214), screen(1.069, 2.214), screen(1.1, 1.138), black)
    mark(0)
    b.quad(
      screen(1.041, 1.171, 0.024),
      screen(1.023, 2.182, 0.024),
      screen(-1.023, 2.182, 0.024),
      screen(-1.041, 1.171, 0.024),
      glass,
    )
    mark(12)
    box(l + 0.016, 1.087, 0, 0.058, 0.146, 2.154, black)
    box(l + 0.042, 0.428, 0, 0.055, 0.033, 1.411, black)
    for (let i = 0; i < 4; i++) box(l + 0.012, 0.709 + 0.052 * i, 0, 0.02, 0.031, 0.771, 0x076965)
    for (const x of [-1, 1]) box(l + 0.027, 0.48, x * 0.902, 0.031, 0.061, 0.145, 0xf2dfc3, 3)
    for (const s of [-1, 1]) {
      b.beam(screen(0.306 * s, 1.179, 0.08), screen(0.716 * s, 1.38, 0.069), 0.028, black)
      b.beam(screen(0.426 * s, 1.272, 0.07), screen(0.961 * s, 1.483, 0.074), 0.031, black)
      mark(0)
      box(l + 0.026, 1.023, 0.747 * s, 0.021, 0.053, 0.48, white, 3)
    }
    box(-l - 0.023, 1.758, 0, 0.074, 0.842, 1.795, white)
    for (let i = 0; i < 7; i++) box(-l - 0.063, 1.697 + i * 0.065, 0, 0.021, 0.037, 1.662, 0x313d42)
    box(-l - 0.043, 0.574, 0, 0.034, 0.297, 0.626, 0xe6aa2e)
  }
  for (const s of [-1, 1]) {
    const fy = s === 1 ? 2.402 : 2.396
    const x = s * (l + (s === 1 ? -0.049 : 0.015))
    box(x - s * 0.036, fy, 0, 0.077, 0.42, 1.988, black)
    const corner = (a: number, h: number): Point => [x + s * 0.017, fy + h, s * a]
    b.quad(
      corner(-0.911, -0.169),
      corner(-0.911, 0.169),
      corner(0.911, 0.169),
      corner(0.911, -0.169),
      0xffffff,
    )
    mark(8)
  }
}

// Windshield and two side bays share a small interior atlas. Keep the
// glass reflections in world space as the viewer moves past the windows.
export function busInterior() {
  const sheet = document.createElement('canvas')
  sheet.width = 1024
  sheet.height = 256
  const g = sheet.getContext('2d')!
  const rect = (x: number, y: number, w: number, h: number, col: string, r = 0) => {
    g.fillStyle = col
    g.beginPath()
    g.roundRect(x, y, w, h, r)
    g.fill()
  }
  const round = (x: number, y: number, r: number, col: string) => {
    g.fillStyle = col
    g.beginPath()
    g.arc(x, y, r, 0, Math.PI * 2)
    g.fill()
  }
  rect(0, 0, 1024, 256, '#183139')
  const window = (x: number, y: number, w: number, h: number) => {
    const sky = g.createLinearGradient(0, y, 0, y + h)
    sky.addColorStop(0, '#a6c5c6')
    sky.addColorStop(0.6, '#729794')
    sky.addColorStop(1, '#45605e')
    g.fillStyle = sky
    g.fillRect(x, y, w, h)
    rect(x - 0.2, y + h * 0.32, w + 0.4, 6, '#1b3536')
    rect(x + w * 0.11, y, 5, h, '#354845')
  }
  const hoop = (x: number, y: number) => {
    rect(x - 2, y, 5, 26, '#cfb17a')
    g.lineWidth = 5
    g.strokeStyle = '#b7b5a3'
    g.beginPath()
    g.moveTo(x, y + 23)
    g.lineTo(x + 12, y + 43)
    g.lineTo(x - 12, y + 43)
    g.closePath()
    g.stroke()
  }
  for (let i = 0; i < 2; i++) {
    const a = 512 + 256 * i
    for (let j = 0; j < 2; j++) window(a + 5 + j * 128, 7, 115, 183)
    rect(a, 9, 256, 11, '#aeb8ae')
    rect(a, 37, 256, 7, '#e9aa56')
    for (const j of [0, 1, 2]) hoop(a + 32 + j * 97, 40)
    for (let j = 0; j < 3; j++) {
      const x = a + 19 + j * 87
      rect(x, 161 + 12 * j, 64, 103, '#21414c', 15)
      rect(x + 5, 167 + 12 * j, 55, 98, '#456675', 16)
    }
    rect(a + 41 + i * 118, -5, 10, 274, '#de9c42')
    rect(a + 44 + i * 118, -5, 3, 274, '#f4dfac')
    if (i) {
      round(a + 103, 132, 28, '#18292b')
      rect(a + 58, 160, 85, 99, '#263c4c', 24)
    }
    rect(a + 44, 193, 96, 90, '#112c3e', 19)
    rect(a + 53, 199, 84, 70, '#395c70', 18)
  }
  // The driver sits on the vehicle's left, behind a partition.
  for (let i = 0; i < 4; i++) window(19 + i * 122, 30, 108, 161)
  rect(16, 0, 484, 25, '#364949')
  rect(23, 9, 218, 9, '#def5eb')
  rect(240, 22, 11, 234, '#d79c40')
  rect(21, 42, 452, 6, '#da9335')
  for (const x of [92, 168, 283]) hoop(x, 46)
  rect(314, 42, 142, 178, '#21353a', 31)
  rect(428, 48, 19, 176, '#b2beb6', 8)
  rect(329, 124, 108, 98, '#213f57', 25)
  rect(361, 94, 41, 43, '#83695a', 12)
  round(381, 87, 27, '#a58b73')
  rect(351, 49, 60, 33, '#152533', 13)
  rect(350, 72, 73, 10, '#1a2d33', 4)
  rect(0, 202, 512, 54, '#102631')
  rect(48, 165, 91, 61, '#233644', 9)
  rect(204, 185, 74, 52, '#111e22', 4)
  g.strokeStyle = '#0f2227'
  g.lineWidth = 13
  g.beginPath()
  g.ellipse(381, 199, 55, 32, 0, 0, Math.PI * 2)
  g.stroke()
  rect(286, 205, 211, 51, '#15232a', 9)
  return canvasMap(sheet, false)
}
