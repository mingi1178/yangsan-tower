import { fittedCorners } from '../view/board'
import { reduced } from '../view/camera'

/** The opening view: the `all` preset in views.json (a test keeps them equal).
 * Copied here because views.json has not been loaded when the picture is placed. */
export const OPENING = { yaw: (225 * Math.PI) / 180, pitch: (37 * Math.PI) / 180 }

/** Start pictures: shot at w x h CSS pixels with the app's own pixel ratio. */
export const POSTERS = [
  { file: 'overview-portrait.webp', w: 400, h: 900, dsf: 3, ratio: 1.55, budget: 60e3 },
  { file: 'overview.webp', w: 1600, h: 1000, dsf: 1, ratio: 1.35, budget: 280e3 },
]
type Poster = (typeof POSTERS)[number]

const corners = (w: number, h: number) => fittedCorners(w, h, OPENING.yaw, OPENING.pitch)

/** Uniform scale and offset that bring the picture's board corners onto the
 * corners of the live first frame (closed-form least squares). */
export function posterBox(p: Pick<Poster, 'w' | 'h'>, w: number, h: number) {
  if (!w || !h) return undefined
  const a = corners(p.w, p.h),
    b = corners(w, h)
  const n = a.length
  const mean = (q: [number, number][], i: number) => q.reduce((s, v) => s + v[i], 0) / n
  const ax = mean(a, 0),
    ay = mean(a, 1),
    bx = mean(b, 0),
    by = mean(b, 1)
  let num = 0,
    den = 0
  for (let i = 0; i < n; i++) {
    num += (a[i][0] - ax) * (b[i][0] - bx) + (a[i][1] - ay) * (b[i][1] - by)
    den += (a[i][0] - ax) ** 2 + (a[i][1] - ay) ** 2
  }
  const s = num / den,
    left = bx - s * ax,
    top = by - s * ay
  let misfit = 0
  for (let i = 0; i < n; i++)
    misfit = Math.max(misfit, Math.hypot(left + s * a[i][0] - b[i][0], top + s * a[i][1] - b[i][1]))
  return { left, top, width: s * p.w, height: s * p.h, misfit }
}

const FADE = 450

/** Show the start picture over the paper until the first 3D frame is drawn,
 * lined up with where that frame will put the board. */
export function startPoster(img: HTMLImageElement) {
  const section = img.closest('section')!
  let timer: ReturnType<typeof setTimeout> | undefined
  const geometry = () => POSTERS.find((p) => img.currentSrc.endsWith('/' + p.file))
  /** Whether the picture's geometry is known, so it could be placed. */
  const place = () => {
    const g = geometry(),
      box = g && !section.hidden ? posterBox(g, innerWidth, innerHeight) : undefined
    if (!box) return false
    Object.assign(img.style, {
      left: box.left + 'px',
      top: box.top + 'px',
      width: box.width + 'px',
      height: box.height + 'px',
    })
    return true
  }
  const show = () => {
    if (!img.naturalWidth) return
    if (!geometry()) {
      img.hidden = true
      console.warn('start picture: no geometry for', img.currentSrc)
      return
    }
    img.hidden = false
    place()
    img
      .decode()
      .catch((e) => console.warn('start picture: decode failed for', img.currentSrc, e))
      .then(() => {
        img.dataset.shown = ''
        performance.mark('poster')
      })
  }
  /** Pin the chosen picture so a later rotation does not download the other one. */
  const pin = () => {
    const g = geometry()
    if (!g) return
    for (const s of img.parentElement!.querySelectorAll('source'))
      s.media = g.file.includes('portrait') ? 'all' : 'not all'
  }
  img.addEventListener('load', show)
  img.addEventListener('error', () => {
    img.hidden = true
    console.warn('start picture: failed to load', img.currentSrc)
  })
  if (img.complete) {
    if (img.naturalWidth) show()
    else img.hidden = true
  }
  addEventListener('resize', place)
  const settle = () => {
    clearTimeout(timer)
    timer = undefined
    section.removeAttribute('data-fading')
  }
  return {
    done() {
      if (section.hidden) return
      if (!section.classList.contains('loading') || reduced() || !('shown' in img.dataset)) {
        settle()
        section.hidden = true
        pin()
        return
      }
      if (timer) return
      section.dataset.fading = ''
      timer = setTimeout(() => {
        settle()
        section.hidden = true
        pin()
      }, FADE)
    },
    /** The 3D view failed: keep the picture and show the error text. */
    fail() {
      settle()
      section.classList.remove('loading')
      section.hidden = false
      place()
    },
  }
}
