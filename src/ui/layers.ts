import { Waypoints } from 'lucide'
import type { Explorer } from '../view/explore'
import type { LayerContext, MapLayers } from '../layers/mapLayers'
import type { Panel } from '../layers/panel'
import type { WebGLRenderer, Camera } from 'three'
import { el, icon } from './chrome'

export type LayersHost = LayerContext & { explorer: Explorer }
/** The runtime appears here on first use; the PNG export reads it and paints through `draw`, the same guard as the frame. */
export const mapLayers: {
  runtime?: MapLayers
  draw?: (renderer: WebGLRenderer, camera: Camera) => void
} = {}

const KEEP_CLEAR =
  'header,#skybar,#return-bar,#transport,#actions,#modes,#deck-windows,#tour-controls,#lift,#joystick,#keys,nav,#scale,.source'
const GAP = 11
const live = (n: Element) => {
  const r = n.getBoundingClientRect()
  return r.width > 0 && r.height > 0 ? r : null
}
const hit = (a: DOMRect, x: number, y: number, s: number) =>
  x < a.right && x + s > a.left && y < a.bottom && y + s > a.top

/** The button for the map layers. It lies in `.tools` without moving any other button. */
export function layersUI(host: LayersHost) {
  const button = document.createElement('button')
  button.id = 'map-layers'
  button.className = 'glass round'
  button.title = '지도 레이어'
  button.setAttribute('aria-haspopup', 'true')
  button.setAttribute('aria-controls', 'map-layers-panel')
  button.setAttribute('aria-expanded', 'false')
  const tools = el('.tools')
  tools.append(button)
  icon(button, Waypoints)
  let panel: Panel | undefined
  let loading = false
  const label = () => {
    const n = mapLayers.runtime?.count() ?? 0
    const text = '지도 레이어' + (n ? `, ${n}개 켜짐` : '')
    button.setAttribute('aria-label', text)
    if (n) button.dataset.n = String(n)
    else delete button.dataset.n
  }
  label()
  // Put the button where it touches nothing: above the first tool, then beside it, then below the last.
  const arrange = () => {
    const kids = [...tools.children].filter((k) => k !== button && k !== panel?.root)
    const rects = kids.map(live).filter((r): r is DOMRect => !!r)
    if (!rects.length) {
      if (!button.hidden) button.hidden = true
      return
    }
    if (button.hidden) button.hidden = false
    const size = button.offsetWidth || 46
    const first = rects[0],
      last = rects.at(-1)!
    const column =
      rects.length < 2 || Math.abs(rects[1].top - first.top) > Math.abs(rects[1].left - first.left)
    const cands: [number, number][] = column
      ? [
          [first.left + (first.width - size) / 2, first.top - GAP - size],
          [first.left - GAP - size, first.top],
          [last.left + (last.width - size) / 2, last.bottom + GAP],
        ]
      : [
          [first.left - GAP - size, first.top],
          [first.left, first.top - GAP - size],
          [first.left, last.bottom + GAP],
        ]
    const others = [...document.querySelectorAll(KEEP_CLEAR)]
      .map(live)
      .concat(rects)
      .filter((r): r is DOMRect => !!r)
    const ok = (x: number, y: number) =>
      x >= 4 &&
      y >= 4 &&
      x + size <= innerWidth - 4 &&
      y + size <= innerHeight - 4 &&
      !others.some((o) => hit(o, x, y, size))
    const [x, y] = cands.find(([x, y]) => ok(x, y)) ?? cands[0]
    const t = tools.getBoundingClientRect()
    button.style.left = x - t.left + 'px'
    button.style.top = y - t.top + 'px'
    if (panel?.open) panel.place()
  }
  let queued = 0
  const schedule = () => {
    if (!queued) queued = requestAnimationFrame(() => ((queued = 0), arrange()))
  }
  addEventListener('resize', schedule)
  new MutationObserver((records) => {
    // A write of the same hidden value changes nothing: ignore it, or arrange() feeds itself.
    const real = records.some(
      (r) =>
        r.attributeName !== 'hidden' ||
        (r.oldValue !== null) !== (r.target as Element).hasAttribute('hidden'),
    )
    if (real) schedule()
  }).observe(document.body, {
    subtree: true,
    attributes: true,
    attributeOldValue: true,
    attributeFilter: ['hidden', 'data-mode', 'data-field', 'data-lite'],
  })
  schedule()
  const open = async () => {
    if (panel) return void (panel.open ? panel.close(true) : panel.show())
    if (loading) return
    loading = true
    button.setAttribute('aria-busy', 'true')
    try {
      const [m, p] = await Promise.all([import('../layers/mapLayers'), import('../layers/panel')])
      const rt = (mapLayers.runtime ??= new m.MapLayers(host))
      panel = new p.Panel(
        rt,
        button,
        (isOpen) => button.setAttribute('aria-expanded', String(isOpen)),
        (text) => host.explorer.notice(text),
      )
      rt.watch(label)
      panel.show()
    } catch (e) {
      console.error('지도 레이어를 불러오지 못함', e)
      host.explorer.notice('지도 레이어를 불러오지 못했습니다. 페이지를 새로 고친 뒤 다시 눌러 주세요.')
    } finally {
      button.removeAttribute('aria-busy')
      loading = false
    }
  }
  button.onclick = () => void open()
  // A throw inside the frame must not repeat every frame or leave the buildings out.
  let dead = false
  const guard = <A>(f: () => A, otherwise: A): A => {
    if (dead || !mapLayers.runtime) return otherwise
    try {
      return f()
    } catch (e) {
      dead = true
      console.error('지도 레이어를 그리지 못함', e)
      mapLayers.runtime.abort()
      host.explorer.notice('지도 레이어를 그리지 못해 모두 껐습니다.')
      return otherwise
    }
  }
  const draw = (renderer: WebGLRenderer, camera: Camera) =>
    guard(() => mapLayers.runtime!.draw(renderer, camera), undefined)
  mapLayers.draw = draw
  return {
    /** Per frame, before the paint test. */
    sync: () => guard(() => mapLayers.runtime!.sync(), undefined),
    /** A fade is running: paint although the view is still. */
    busy: () => guard(() => !!mapLayers.runtime!.busy(), false),
    draw,
  }
}
