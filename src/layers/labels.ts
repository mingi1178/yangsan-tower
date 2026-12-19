import * as T from 'three'
import { WATER } from '../world/batch'
import { BOARD, LABEL, isPhone } from './style'
import { place, type Box } from './place'
import type { Height } from '../model'

export type LabelKind = 'admin' | 'legal' | 'station' | 'stop'
export interface Label {
  id: string
  kind: LabelKind
  text: string
  /** Candidate anchors [x, z, r]; the first visible one is used (r = inside radius in metres). */
  anchors: number[][]
  /** Height of the anchor, or undefined to follow the ground. */
  y?: number
  color?: string
}
/** A screen box in CSS pixels: left, top, right, bottom. */
export type Rect = [number, number, number, number]
/** True when the name's box overlaps the screen box. */
const covers = (r: Rect, e: { x: number; y2: number; w: number; h: number }) =>
  e.x - e.w / 2 < r[2] && e.x + e.w / 2 > r[0] && e.y2 - e.h / 2 < r[3] && e.y2 + e.h / 2 > r[1]
interface Entry extends Label {
  el: HTMLElement
  w: number
  h: number
  x: number
  y2: number
  shown: boolean
  want: boolean
  side: 1 | -1
  anchor: number
}
const PRIORITY: Record<LabelKind, number> = { admin: 1, station: 2, legal: 3, stop: 4 }
const INK: Record<LabelKind, { day: string; night: string; halo: number }> = {
  admin: { day: '#10282c', night: '#f3f6f2', halo: LABEL.admin.halo },
  legal: { day: '#2c4a4f', night: '#c9d6d4', halo: LABEL.legal.halo },
  station: { day: '#2c4a4f', night: '#c9d6d4', halo: LABEL.legal.halo },
  stop: { day: '#1a3f8f', night: '#b9d2ff', halo: LABEL.stop.halo },
}
const FONT =
  "-apple-system,BlinkMacSystemFont,'Apple SD Gothic Neo','Malgun Gothic',system-ui,sans-serif"

/** DOM names over the model. Positions follow the camera; hiding is decided every 100 ms while moving. */
export class Labels {
  readonly root = document.createElement('div')
  private entries: Entry[] = []
  private measure = document.createElement('canvas').getContext('2d')!
  private view = new T.Matrix4()
  private last = new T.Matrix4()
  private lastProj = new T.Matrix4()
  private lastDecide = 0
  private hadAvoid = false
  private lastMove = 0
  private pending = true
  private v = new T.Vector3()
  constructor(
    canvas: HTMLElement,
    private height: Height,
  ) {
    this.root.id = 'map-labels'
    this.root.setAttribute('aria-hidden', 'true')
    canvas.after(this.root)
  }
  private px(k: LabelKind) {
    const size: { px: number; phone?: number } = LABEL[k]
    return isPhone() ? (size.phone ?? size.px) : size.px
  }
  private weight = (k: LabelKind) => LABEL[k].weight
  private widthOf(text: string, k: LabelKind) {
    this.measure.font = `${this.weight(k)} ${this.px(k)}px ${FONT}`
    const extra = k === 'admin' ? this.px(k) * 0.04 * text.length : 0
    return this.measure.measureText(text).width + extra + (k === 'station' ? 14 + 4 : 0)
  }
  set(labels: Label[]) {
    this.clear()
    for (const l of labels) {
      const el = document.createElement('span')
      el.className = 'ml'
      el.dataset.k = l.kind
      el.textContent = l.text
      if (l.color) el.style.setProperty('--line', l.color)
      this.root.append(el)
      this.entries.push({
        ...l,
        el,
        w: 0,
        h: 0,
        x: 0,
        y2: 0,
        shown: false,
        want: false,
        side: 1,
        anchor: 0,
      })
    }
    this.pending = true
  }
  private clear() {
    this.root.replaceChildren()
    this.entries = []
  }
  /** Show or hide the container as a whole (fade). */
  opacity(o: number) {
    this.root.style.opacity = String(o)
    const hide = o <= 0.002
    if (this.root.hidden !== hide) this.root.hidden = hide
  }
  private groundY(e: Entry, x: number, z: number) {
    return e.y ?? Math.max(this.height(x, z), WATER) + 3
  }
  private occluded(cam: T.Camera, x: number, y: number, z: number) {
    if ((cam as T.OrthographicCamera).isOrthographicCamera) return false
    const o = cam.position
    const n = 48
    for (let i = 1; i < n; i++) {
      const t = i / n
      const px = o.x + (x - o.x) * t,
        pz = o.z + (z - o.z) * t
      if (Math.abs(px) > BOARD || Math.abs(pz) > BOARD) continue
      if (this.height(px, pz) > o.y + (y - o.y) * t + 0.5) return true
    }
    return false
  }
  /** Scale of the board at a point, in CSS pixels per metre. */
  private scale(cam: T.Camera, h: number, x: number, y: number, z: number) {
    const p = cam.projectionMatrix.elements[5]
    if ((cam as T.OrthographicCamera).isOrthographicCamera) return (p * 0.5 * h) / 1
    return (p * 0.5 * h) / Math.max(cam.position.distanceTo(this.v.set(x, y, z)), 1)
  }
  /** Move every name to its place; recompute which are shown when due. */
  update(cam: T.Camera, w: number, h: number, now: number, avoid: Rect[] = []) {
    if (!this.entries.length || this.root.hidden) return
    cam.updateMatrixWorld()
    const moved = !this.last.equals(cam.matrixWorld) || !this.lastProj.equals(cam.projectionMatrix)
    if (moved) {
      this.last.copy(cam.matrixWorld)
      this.lastProj.copy(cam.projectionMatrix)
      this.lastMove = now
      this.pending = true
    }
    // When the last person leaves, one more check follows: a name hidden over that person comes back.
    if (this.hadAvoid && !avoid.length) this.pending = true
    this.hadAvoid = avoid.length > 0
    // People move by themselves: while some are close, a still view is re-checked now and then.
    if (!moved && !this.pending && !(avoid.length && now - this.lastDecide >= 120)) return
    this.view.copy(cam.matrixWorld).invert()
    const decide = moved ? now - this.lastDecide >= 100 : now - this.lastMove >= 120
    const margin = 8
    for (const e of this.entries) {
      if (!e.w) {
        e.w = this.widthOf(e.text, e.kind)
        e.h = this.px(e.kind) * 1.4
      }
      let best = -1,
        sx = 0,
        sy = 0
      const visible = (a: number[]) => {
        const y = this.groundY(e, a[0], a[1])
        this.v.set(a[0], y, a[1]).applyMatrix4(this.view)
        if (this.v.z >= -0.1) return null
        this.v.applyMatrix4(cam.projectionMatrix)
        const x = (this.v.x * 0.5 + 0.5) * w,
          yy = (-this.v.y * 0.5 + 0.5) * h
        if (x < -margin || x > w + margin || yy < -margin || yy > h + margin) return null
        return [x, yy, y]
      }
      const keep = e.shown ? e.anchor : -1
      const order = e.anchors.map((_, i) => i).sort((a, b) => (a === keep ? -1 : b === keep ? 1 : 0))
      for (const i of order) {
        const s = visible(e.anchors[i])
        if (s) {
          best = i
          sx = s[0]
          sy = s[1]
          break
        }
      }
      if (best < 0) {
        e.want = false
        continue
      }
      const a = e.anchors[best]
      e.anchor = best
      let x = sx
      if (e.kind === 'station' || e.kind === 'stop') {
        e.side = sx + 9 + e.w < w ? 1 : -1
        x = sx + e.side * (9 + e.w / 2)
      }
      e.x = x
      e.y2 = sy
      e.el.style.transform = `translate(${x.toFixed(1)}px,${sy.toFixed(1)}px) translate(-50%,-50%)`
      if (decide) {
        const sc = this.scale(cam, h, a[0], this.groundY(e, a[0], a[1]), a[1])
        let want = true
        if (e.kind === 'stop') want = sc >= LABEL.stopScale
        else if (e.kind === 'legal') want = 2 * a[2] * sc >= LABEL.legalRatio * e.w
        if (want && this.occluded(cam, a[0], this.groundY(e, a[0], a[1]), a[1])) want = false
        e.want = want
      }
    }
    if (decide) {
      const boxes: Box[] = this.entries
        .filter((e) => e.want && !avoid.some((r) => covers(r, e)))
        .map((e) => ({
          id: e.id,
          x: e.x,
          y: e.y2,
          w: e.w,
          h: e.h,
          priority: PRIORITY[e.kind],
          was: e.shown,
        }))
      const kept = place(boxes, LABEL.margin)
      for (const e of this.entries) {
        const on = kept.has(e.id)
        if (on !== e.shown) e.el.classList.toggle('on', on)
        e.shown = on
      }
      this.lastDecide = now
      this.pending = false
    }
  }
  paint(ctx: CanvasRenderingContext2D, k: number) {
    const night = document.documentElement.hasAttribute('data-night')
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineJoin = 'round'
    for (const e of this.entries.filter((e) => e.shown)) {
      const px = this.px(e.kind) * k
      ctx.font = `${this.weight(e.kind)} ${px}px ${FONT}`
      const ink = INK[e.kind]
      ctx.lineWidth = ink.halo * k
      ctx.strokeStyle = night ? 'rgba(11,22,36,.92)' : 'rgba(255,255,255,.92)'
      ctx.fillStyle = night ? ink.night : ink.day
      ctx.strokeText(e.text, e.x * k, e.y2 * k)
      ctx.fillText(e.text, e.x * k, e.y2 * k)
    }
  }
  dispose() {
    this.root.remove()
    this.entries = []
  }
}
