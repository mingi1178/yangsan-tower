import type * as T from 'three'
import type { Point } from '../model'
import type { Plaza } from '../sim/toll'
import { islands, mid, split } from '../sim/toll'
import { Batch } from './batch'
import { signAtlas } from './signAtlas'

const electronic = new Set([1, 4, 5, 7])
export const hiPass = (j: number) => electronic.has(j)

export function tollSigns(host: T.Group, p: Plaza, b: Batch, road: (u: number, j: number) => Point) {
  const sheet = signAtlas()
  const speed = sheet.panel(144, 144, (c) => {
    c.beginPath()
    c.arc(72, 72, 63, 0, Math.PI * 2)
    c.fillStyle = '#faf9ef'
    c.fill()
    c.lineWidth = 11
    c.strokeStyle = '#ce332d'
    c.stroke()
    c.font = '800 76px sans-serif'
    c.fillStyle = '#201b16'
    c.fillText('30', 72, 77)
  })
  const head = (text: string, color: string) =>
    sheet.panel(320, 68, (c) => {
      c.fillStyle = '#172427'
      c.fillRect(0, 0, 320, 68)
      c.fillStyle = color
      c.font = '800 48px system-ui,sans-serif'
      c.fillText(text, 160, 38, 301)
      c.fillStyle = 'rgba(20,24,23,.36)'
      for (let i = 0; i < 68; i += 4) c.fillRect(0, i, 320, 1)
    })
  const pass = head('하이패스', '#69ff8d'),
    cash = head('일반', '#fff799')
  const words = (pass: boolean) =>
    sheet.panel(210, 576, (c) => {
      c.fillStyle = c.strokeStyle = '#fffef1'
      c.lineWidth = 8
      if (pass) {
        c.beginPath()
        c.arc(105, 76, 66, 0, Math.PI * 2)
        c.stroke()
        c.font = 'bold 77px sans-serif'
        c.fillText('30', 105, 79)
      }
      c.font = 'bold 65px system-ui,sans-serif'
      c.fillText('천천히', 105, 201, 195)
      c.fillRect(94, 334, 22, 102)
      c.beginPath()
      c.moveTo(105, 264)
      c.lineTo(37, 353)
      c.lineTo(173, 353)
      c.fill()
      c.fillText(pass ? '하이패스' : '현 금', 105, 521, 202)
    })
  const lane = [words(false), words(true)]
  const at = (u: number, h: number, v: number) => p.position(u, h + 0.32, v)
  // The fourth vertex of a panel is the lower right as seen by an approaching driver.
  const board = (
    u: number,
    h: number,
    v: number,
    w: number,
    d: number,
    side: number,
    panel: typeof pass,
  ) => {
    const q = (i: number, k: number) => at(u, h + k * d * 0.5, v + i * side * w * 0.5)
    panel(q(-1, -1), q(-1, 1), q(1, 1), q(1, -1))
  }
  for (let j = 0; j < 8; j++) {
    const side = j < split ? -1 : 1
    const ez = hiPass(j),
      v = mid(j)
    const sign = -side * 7.179
    b.box(...at(sign, 5.826, v), 0.385, 0.81, 3.662, 0x263435, p.angle)
    board(sign - side * 0.214, 5.85, v + 0.306 * side, 2.745, 0.644, side, ez ? pass : cash)
    if (ez) {
      const z = islands[j + (side === 1 ? 0 : 1)],
        u = -side * 10.857
      board(u - 0.184 * side, 2.122, z, 0.874, 0.874, side, speed)
    }
    const roadPoint = (t: number, k: number): Point => {
      const u = t * side
      const pos = road(u, j)
      const h = k * side * 1.49
      return [pos[0] - p.s * h, pos[1] + 0.076, pos[2] + p.c * h]
    }
    lane[Number(ez)](roadPoint(-31, -1), roadPoint(-16.02, -1), roadPoint(-16.02, 1), roadPoint(-31, 1))
  }
  sheet.finish(host, 'toll-signs', 0.29)
}
