import type * as T from 'three'
import type { Point } from '../model'
import { imageScale } from '../phone'
import { canvasMap } from './architecture'
import { Batch, surface } from './batch'

type DrawPanel = (a: Point, q: Point, r: Point, s: Point) => void
type Atlas = {
  panel: (width: number, height: number, paint: (ctx: CanvasRenderingContext2D) => void) => DrawPanel
  finish: (host: T.Object3D, name: string, brightness?: number) => void
}

/** Keep lettering legible on small screens without one texture per shop.
 * Spill additional labels onto a fresh sheet instead of raising texture size. */
export function signAtlas(size = 1024, tall = size): Atlas {
  let next: Atlas | undefined
  const b = new Batch()
  const sheet = document.createElement('canvas')
  // Paint in logical pixels directly onto the smaller backing store.
  const scale = imageScale(size, tall)
  sheet.width = Math.ceil(size * scale)
  sheet.height = Math.ceil(tall * scale)
  const ctx = sheet.getContext('2d')!
  ctx.scale(sheet.width / size, sheet.height / tall)
  let left = 0,
    top = 0,
    bottom = 0
  function panel(width: number, height: number, paint: (ctx: CanvasRenderingContext2D) => void) {
    if (left + width + 8 > size) {
      top = bottom
      left = 0
    }
    if (height + 8 > tall || width + 8 > size) throw new Error('안내판 크기 초과')
    if (top + height + 8 > tall) {
      next ??= signAtlas(size, tall)
      return next.panel(width, height, paint)
    }
    const x = left + 4,
      y = top + 4
    ctx.save()
    ctx.translate(x, y)
    ctx.beginPath()
    ctx.rect(0, 0, width, height)
    ctx.clip()
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    paint(ctx)
    ctx.restore()
    left += width + 8
    bottom = Math.max(bottom, top + height + 8)
    return (a: Point, q: Point, r: Point, s: Point) =>
      b.quad(
        a,
        q,
        r,
        s,
        0xffffff,
        1,
        1,
        (width - 1) / size,
        (height - 1) / tall,
        (x + 0.5) / size,
        1 - (y + height - 0.5) / tall,
      )
  }
  function finish(host: T.Object3D, name: string, brightness = 0.19) {
    next?.finish(host, name + '-more', brightness)
    if (!b.idx.length) return
    const map = canvasMap(sheet, false, true)
    const material = surface({
      map,
      emissiveMap: map,
      emissive: 0xffffff,
      emissiveIntensity: brightness,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
      alphaTest: 0.26,
    })
    b.add(host, material, name, false)
  }
  return { panel, finish }
}
