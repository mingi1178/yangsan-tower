import type * as T from 'three'
import type { Point, TollSite } from '../model'
import { Plaza, split } from '../sim/toll'
import { Batch } from './batch'
import { signAtlas } from './signAtlas'

type Panel = ReturnType<ReturnType<typeof signAtlas>['panel']>
// Lanes with an electronic toll reader. The others hand out or take tickets.
const electronic = new Set([0, 2, 4, 5, 7])
const steel = 0xa9b1b3,
  orange = 0xef7d3c,
  housing = 0x1d2325

/** Signal heads, overhead boards and the words painted on the pavement, as
 * read from road-view pictures and the aerial photograph. */
export function tollSigns(
  host: T.Group,
  p: Plaza,
  site: TollSite,
  b: Batch,
  road: (u: number, v: number) => Point,
) {
  const sheet = signAtlas()
  const led = (text: string, color: string, width = 420) =>
    sheet.panel(width, 72, (c) => {
      c.fillStyle = '#141b1c'
      c.fillRect(0, 0, width, 72)
      c.fillStyle = color
      c.font = '800 50px system-ui,sans-serif'
      c.fillText(text, width / 2, 40, width - 20)
      c.fillStyle = 'rgba(20,24,23,.36)'
      for (let i = 0; i < 72; i += 4) c.fillRect(0, i, width, 1)
    })
  const head = (go: boolean) =>
    sheet.panel(76, 76, (c) => {
      c.fillStyle = '#12191a'
      c.fillRect(0, 0, 76, 76)
      c.strokeStyle = go ? '#58f59a' : '#ff5246'
      c.lineWidth = 10
      c.beginPath()
      if (go) {
        c.moveTo(38, 12)
        c.lineTo(38, 62)
        c.moveTo(16, 40)
        c.lineTo(38, 62)
        c.lineTo(60, 40)
      } else {
        c.moveTo(16, 16)
        c.lineTo(60, 60)
        c.moveTo(60, 16)
        c.lineTo(16, 60)
      }
      c.stroke()
    })
  const go = head(true),
    stop = head(false)
  const limit = (text: string, rim: string, fill: string, ink: string) =>
    sheet.panel(120, 120, (c) => {
      c.beginPath()
      c.arc(60, 60, 52, 0, Math.PI * 2)
      if (fill) {
        c.fillStyle = fill
        c.fill()
      }
      c.lineWidth = 10
      c.strokeStyle = rim
      c.stroke()
      c.font = '800 62px sans-serif'
      c.fillStyle = ink
      c.fillText(text, 60, 64)
    })
  const plates = new Map([30, 5].map((n) => [n, limit(String(n), '#ce332d', '#faf9ef', '#201b16')]))
  const painted = new Map([30, 5].map((n) => [n, limit(String(n), '#f4f2ea', '', '#f4f2ea')]))
  const pass = sheet.panel(150, 150, (c) => {
    c.fillStyle = '#2a55a8'
    c.fillRect(0, 0, 150, 150)
    c.fillStyle = '#ffffff'
    c.font = '800 34px system-ui,sans-serif'
    c.fillText('하이패스', 75, 56, 136)
    c.font = '600 19px system-ui,sans-serif'
    c.fillText('hi-pass', 75, 104)
  })
  const at = (u: number, h: number, v: number) => p.above(u, h, v)
  // Traffic to the city drives towards +u and has +v on its right.
  const board = (u: number, h: number, v: number, w: number, d: number, side: number, panel: Panel) => {
    const q = (i: number, k: number) => at(u, h + (k * d) / 2, v + (i * side * w) / 2)
    panel(q(-1, -1), q(-1, 1), q(1, 1), q(1, -1))
  }

  for (let j = 0; j < 8; j++) {
    const side = j < split ? -1 : 1
    const v = p.mid(j)
    // Signal heads hang on the footbridge and on the opposite fascia.
    const u = side > 0 ? site.passage[0] - 0.18 : 6.28
    const h = side > 0 ? 7.2 : 6.62
    b.box(...at(u, h, v), 0.22, 0.78, 0.78, housing, p.angle)
    board(u - side * 0.13, h, v, 0.68, 0.68, side, j === site.closed ? stop : go)
    if (j === site.closed) continue
    // Speed limits stand on the island to the driver's left.
    const island = site.islands[side > 0 ? j : j + 1]
    const tip = side > 0 ? island[1] + 5.4 : island[2] - 5.4
    b.cylinder(...at(tip, 0.15, island[0]), 0.05, electronic.has(j) ? 3.1 : 1.9, steel, 7)
    const limited = electronic.has(j) && j > 0
    const low = limited ? 1.95 : 1.65
    b.box(...at(tip + side * 0.03, low, island[0]), 0.04, 0.62, 0.62, steel, p.angle)
    board(tip - side * 0.06, low, island[0], 0.78, 0.78, side, plates.get(limited ? 30 : 5)!)
    if (limited) {
      b.box(...at(tip + side * 0.03, 2.83, island[0]), 0.05, 0.86, 0.8, 0x2a55a8, p.angle)
      board(tip - side * 0.06, 2.83, island[0], 0.8, 0.86, side, pass)
    }
  }

  // Tube portals carry the message boards.
  const texts: [string, string][][] = [
    [
      ['하이패스전용', '#69ff8d'],
      ['속도를 줄이시오', '#69ff8d'],
    ],
    [['하이패스 | 통행권', '#8dffa6']],
    [['추돌위험 서행!!', '#ff6a55']],
    [
      ['차로 횡단 금지', '#ffb04f'],
      ['30km/h 이하 절대감속', '#ffd35c'],
    ],
  ]
  for (const [k, [u, lane, count]] of site.gantries.entries()) {
    const side = lane < split ? -1 : 1
    const bold = k === 3
    const color = bold ? orange : steel,
      width = bold ? 0.42 : 0.2
    const legs = Array.from({ length: count + 1 }, (_, i) => p.islands[lane + i])
    const [lo, hi] = [legs[0], legs[count]]
    for (const [i, v] of legs.entries()) {
      if (bold && i === 1) continue
      b.beam(at(u, 0, v), at(u, 5.5, v), width, color)
      if (bold) b.box(...at(u, 0.4, v), 0.9, 0.8, 0.9, 0xb7b4a9, p.angle)
    }
    for (const [v, s] of [
      [lo, 1],
      [hi, -1],
    ])
      b.beam(at(u, 5.5, v), at(u, 5.9, v + s * 0.45), width, color)
    b.beam(at(u, 5.9, lo + 0.45), at(u, 5.9, hi - 0.45), width, color)
    if (bold) {
      b.beam(at(u, 6.5, lo + 0.2), at(u, 6.5, hi - 0.2), 0.16, color)
      for (let v = lo + 0.4; v < hi - 1; v += 1.2)
        b.beam(at(u, 5.95, v), at(u, 6.48, v + 0.6), 0.08, color)
    }
    for (const [i, [text, tone]] of texts[k].entries()) {
      const lanes = count > 1 ? lane + i : lane
      const v = p.mid(lanes),
        w = count > 1 ? 3.9 : 3.6
      b.box(...at(u, 6.42, v), 0.28, 0.82, w + 0.16, housing, p.angle)
      board(u - side * 0.16, 6.42, v, w, 0.68, side, led(text, tone))
      b.box(...at(u, 7.16, v), 0.24, 0.66, 0.66, housing, p.angle)
      board(u - side * 0.14, 7.16, v, 0.58, 0.58, side, go)
    }
  }

  // Paint on the pavement reads towards the gate and away from it.
  const inner = (u: number) => {
    const row =
      site.rows[Math.min(site.rows.length - 1, Math.max(0, Math.round((u - site.rows[0][0]) / 2)))]
    return (row[3] + row[4]) / 2
  }
  const flat = (u: number, v: number, w: number, l: number, panel: Panel) => {
    const side = v > inner(u) ? 1 : -1
    const q = (i: number, k: number) => road(u + (k * side * l) / 2, v + (i * side * w) / 2)
    panel(q(-1, -1), q(-1, 1), q(1, 1), q(1, -1))
  }
  const words = new Map<string, Panel>()
  for (const [u, v, text] of site.words) {
    if (!words.has(text))
      words.set(
        text,
        sheet.panel(250, 150, (c) => {
          c.fillStyle = '#f4f2ea'
          c.save()
          c.translate(125, 80)
          // Road letters are stretched along the lane.
          c.scale(1, 2.1)
          c.font = '800 60px system-ui,sans-serif'
          c.fillText(text, 0, 0, 240)
          c.restore()
        }),
      )
    flat(u, v, text.length < 3 ? 3 : 4.1, 2.6, words.get(text)!)
  }
  for (const [u, v, speed] of site.limits) flat(u, v, 2.3, 2.5, painted.get(speed)!)
  sheet.finish(host, 'toll-signs', 0.29)
}
