import type * as T from 'three'
import type { BusPlatform } from '../model'
import { signAtlas } from './signAtlas'

// Pack the stop name plates and route lists separately so equal-sized
// panels share rows. IDs and route numbers come from the city stop list.
export function busSigns() {
  const boards = signAtlas()
  const names = signAtlas()
  const print = signAtlas(256)
  const stencil = print.panel(86, 182, (c) => {
    c.fillStyle = '#eef8ff'
    c.font = 'bold 105px system-ui'
    c.fillText('버', 43, 48, 74)
    c.fillText('스', 43, 137, 74)
  })
  const plate = names.panel(78, 78, (c) => {
    c.fillStyle = '#f7fbfb'
    c.beginPath()
    c.arc(39, 39, 38, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#1664a1'
    c.beginPath()
    c.arc(39, 39, 35, 0, Math.PI * 2)
    c.fill()
    c.fillStyle = '#f6fbff'
    c.beginPath()
    c.roundRect(18, 12, 42, 48, 7)
    c.fill()
    c.fillRect(21, 55, 7, 10)
    c.fillRect(50, 55, 7, 10)
    c.fillStyle = '#186692'
    c.fillRect(24, 24, 30, 17)
    c.fillRect(30, 16, 18, 4)
    for (const x of [27, 51]) {
      c.beginPath()
      c.arc(x, 50, 3.5, 0, Math.PI * 2)
      c.fill()
    }
  })
  const bands = (p: BusPlatform) =>
    names.panel(309, 36, (c) => {
      c.fillStyle = '#203a40'
      c.fillRect(0, 0, 309, 36)
      c.fillStyle = '#1f6d98'
      c.fillRect(1, 1, 45, 34)
      c.fillStyle = '#e7fbff'
      c.font = 'bold 15px system-ui'
      c.fillText('BUS', 23, 10, 40)
      c.font = 'bold 13px system-ui'
      c.fillText(String(p.id), 23, 26, 41)
      c.font = 'bold 23px "Apple SD Gothic Neo",sans-serif'
      c.fillStyle = '#fffdf2'
      c.fillText(p.name, 177, 19, 246)
      c.fillStyle = '#dc894d'
      c.fillRect(47, 33, 261, 2.5)
    })
  const lines = (p: BusPlatform) =>
    boards.panel(117, 137, (c) => {
      c.fillStyle = '#eff3ed'
      c.fillRect(0, 0, 117, 137)
      c.fillStyle = '#20648a'
      c.fillRect(0, 0, 117, 23)
      c.fillStyle = '#fff'
      c.font = 'bold 14px system-ui'
      c.fillText('BUS   ' + p.id, 58.5, 12, 106)
      c.fillStyle = '#254753'
      c.fillText(p.name, 58.5, 35, 109)
      c.font = 'bold 10px sans-serif'
      c.fillText('경유 노선', 58.5, 50)
      const n = Math.max(3, Math.ceil(p.lines.length / 2))
      const pitch = 75 / n
      c.font = 'bold ' + Math.min(15, Math.floor(pitch * 0.96)) + 'px system-ui'
      for (const [i, text] of p.lines.entries()) {
        const x = (i % 2) * 56 + 4,
          y = Math.floor(i / 2) * pitch + 58
        c.fillStyle = text.startsWith('순환') ? '#278267' : Number(text) >= 1000 ? '#b6432f' : '#245586'
        c.fillRect(x, y, 53, pitch - 1.4)
        c.fillStyle = '#ffffff'
        c.fillText(text, x + 26.5, y + pitch / 2, 51)
      }
    })
  function finish(parent: T.Group) {
    boards.finish(parent, 'bus-route-boards', 0.241)
    names.finish(parent, 'bus-name-plates', 0.517)
    print.finish(parent, 'bus-road-marking', 0.01)
  }
  return { bands, lines, plate, stencil, finish }
}
export type BusSigns = ReturnType<typeof busSigns>
