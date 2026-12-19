import type { WebGLRenderer } from 'three'
import type { Explorer } from '../view/explore'
import type { Environment } from '../world/environment'
import { clockText, seasons } from '../sim/sun'
import { mapLayers } from './layers'

export const copyright = '© OpenStreetMap contributors  ·  www.openstreetmap.org/copyright'

// A standard, uncompressed PNG iTXt block preserves full, selectable credit
// URLs in addition to the human-readable attribution on the image itself.
async function creditPNG(original: Blob, sources: [string, string][]) {
  const data = new TextEncoder().encode(
    'Description\0\0\0\0\0' + sources.map((row) => row.join('  ')).join('\n'),
  )
  const chunk = new Uint8Array(data.length + 12)
  const view = new DataView(chunk.buffer)
  view.setUint32(0, data.length)
  chunk.set([105, 84, 88, 116], 4)
  chunk.set(data, 8)
  let crc = 0xffffffff
  for (let i = 4; i < chunk.length - 4; i++) {
    crc ^= chunk[i]
    for (let j = 0; j < 8; j++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0)
  }
  view.setUint32(chunk.length - 4, ~crc)
  return new Blob([original.slice(0, -12), chunk, original.slice(-12)], { type: 'image/png' })
}

/** The OpenStreetMap credit in a dark pill at the bottom right. */
export function drawCredit(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  font: number,
  pad = font * 0.68,
  text = copyright,
) {
  ctx.font = `500 ${font}px -apple-system,system-ui,sans-serif`
  const x = width - pad,
    y = height - pad
  ctx.fillStyle = 'rgba(7,24,33,.72)'
  const len = Math.min(width - 2 * pad, ctx.measureText(text).width + 2 * pad)
  ctx.beginPath()
  ctx.roundRect(x - len, y - font * 1.93, len, font * 1.93, font * 0.41)
  ctx.fill()
  ctx.fillStyle = '#fff'
  ctx.textAlign = 'right'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x - pad, y - font * 0.91, len - 2 * pad)
}

export async function saveView(renderer: WebGLRenderer, e: Explorer, day: Environment) {
  const { c, world: w } = e
  if (renderer.getContext().isContextLost()) throw new Error('lost')
  const copy = document.createElement('canvas')
  const ctx = copy.getContext('2d', { alpha: false })!
  const width = (copy.width = renderer.domElement.width)
  const height = (copy.height = renderer.domElement.height)
  const dx = Math.sin(Math.PI / 9),
    dy = Math.cos(Math.PI / 9),
    span = (width * dx + height * dy) / 2
  const bg = ctx.createLinearGradient(
    width * 0.5 - dx * span,
    height * 0.5 - dy * span,
    width * 0.5 + dx * span,
    height * 0.5 + dy * span,
  )
  for (const [i, stop] of [0, 0.78, 1].entries()) bg.addColorStop(stop, day.paper[i])
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, width, height)
  // Capture in the same task as the draw. No preserveDrawingBuffer overhead.
  renderer.render(w.scene, c.active)
  const layers = mapLayers.runtime
  mapLayers.draw?.(renderer, c.active)
  ctx.drawImage(renderer.domElement, 0, 0)
  layers?.paint(ctx, width / innerWidth)
  const font = Math.max(10, Math.min(width / 38, Math.min(width, height) * 0.013))
  const extra = layers?.creditRows() ?? []
  const line = layers?.creditLine()
  drawCredit(ctx, width, height, font, undefined, line ? `${copyright}  ·  ${line}` : copyright)
  const name = `양산타워-${seasons[day.season].name}-${clockText(day.minute).replace(':', '')}-${e.inside ? e.mode : c.preset}.png`
  const raw = await new Promise<Blob>((resolve, reject) =>
    copy.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG'))), 'image/png'),
  )
  const a = document.createElement('a')
  const file = await creditPNG(raw, [...c.data.credits, ...extra])
  a.href = URL.createObjectURL(file)
  a.download = name
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 60000)
}
