import { Box3, Matrix4, Ray, Raycaster, Vector2, Vector3 } from 'three'
import { vehicles } from '../sim/traffic'
import type { Explorer } from './explore'

type Hit = {
  mode: 'drive' | 'walk' | 'rail'
  id: string
  label: string
  x: number
  y: number
  score: number
  point: Vector3
}

/** Pick the body that was rendered when the button went down. Instance indices
 * are unstable across frames, so only the run ID survives pointer capture. */
export function followPicker(canvas: HTMLCanvasElement, e: Explorer) {
  const { c, world: w } = e
  const caster = new Raycaster(),
    mouse = new Vector2()
  const localRay = new Ray(),
    inverse = new Matrix4(),
    upright = new Matrix4()
  const box = new Box3(),
    hit = new Vector3(),
    mid = new Vector3(),
    screen = new Vector3(),
    limit = new Vector3()
  const candidates: Hit[] = []
  let x = 0,
    y = 0,
    padding = 0
  function body(
    mode: Hit['mode'],
    id: string,
    label: string,
    m: Matrix4,
    length: number,
    h: number,
    width: number,
  ) {
    mid.set(0, h * 0.52, 0).applyMatrix4(m)
    screen.copy(mid).project(c.active)
    if (screen.z < -1 || screen.z > 1) return
    const u = (screen.x + 1) * c.w * 0.5,
      v = (1 - screen.y) * c.h * 0.5
    const scale =
      c.active === c.ortho
        ? c.w / c.state.width
        : (c.h * 0.5 * c.active.projectionMatrix.elements[5]) /
          Math.max(0.01, -limit.copy(mid).applyMatrix4(c.active.matrixWorldInverse).z)
    const radius = Math.hypot(length, width, h) * 0.6 * scale
    const dist = Math.hypot(u - x, v - y)
    if (dist > radius * 1.8 + padding) return
    inverse.copy(m).invert()
    localRay.copy(caster.ray).applyMatrix4(inverse)
    box.min.set(-length / 2, 0, -width / 2)
    box.max.set(length / 2, h, width / 2)
    const exact = localRay.intersectBox(box, hit)
    if (!exact && (dist > padding || radius > padding * 2.3)) return
    const point = exact ? hit.clone().applyMatrix4(m) : mid.clone()
    const depth = caster.ray.origin.distanceTo(point)
    if (depth < c.active.near) return
    candidates.push({
      mode,
      id,
      label,
      x: exact ? x : u,
      y: exact ? y : v,
      point,
      score: exact ? depth : 30000 + dist * 1000 + depth * 0.01,
    })
  }
  function car(id: string, m: Matrix4, kind: number) {
    const a = vehicles[kind]
    body('drive', id, a.type, m, a.length, a.height, a.width)
  }
  function pick(px: number, py: number, touch = false) {
    if (e.mode === 'tour' || e.switching || c.drag || document.querySelector('dialog[open]')) return
    x = px
    y = py
    padding = touch ? 10 : 4.6
    caster.setFromCamera(mouse.set((x * 2) / c.w - 1, 1 - (y * 2) / c.h), c.active)
    candidates.length = 0
    w.fleet.visitBodies(car)
    for (const train of w.railVehicles) {
      const trial = train === w.trial
      for (const coach of train.group.children) {
        if (coach.visible && Math.abs(coach.position.z) < 1000)
          body(
            'rail',
            train.run.id,
            trial ? '도시철도 양산선 · 시운전' : '도시철도 2호선 · ' + train.run.destination + '행',
            coach.matrixWorld,
            trial ? 9.18 : 17.2,
            trial ? 3.49 : 4.08,
            trial ? 2.42 : 2.75,
          )
      }
    }
    if (w.crowd.group.visible)
      for (const { walker, position, shown, yaw } of w.crowd.visible) {
        if (shown)
          body(
            'walk',
            walker.id,
            walker.way.cycling ? '자전거' : '보행자',
            upright.makeRotationY(-yaw).setPosition(position),
            (walker.way.cycling ? 1.72 : 0.58) * walker.scale,
            1.79 * walker.scale,
            0.58 * walker.scale,
          )
      }
    candidates.sort((a, b) => a.score - b.score)
    for (const h of candidates) {
      if (h.id === e.tracking) return
      if (h.mode === 'drive' && !w.traffic.find(h.id)?.canFollow) continue
      if (h.mode === 'rail' && !w.findTrain(h.id)) continue
      const a = h.point
      // Cut the segment off above the highest solid. Near a plan view
      // the perspective eye can be kilometres outside the scene as well.
      if (c.active === c.ortho)
        limit
          .copy(a)
          .addScaledVector(
            caster.ray.direction,
            -Math.max(0, 210 - a.y) / Math.max(0.05, -caster.ray.direction.y),
          )
      else if (c.active.position.y > 210 && a.y < 210)
        limit.lerpVectors(a, c.active.position, (210 - a.y) / (c.active.position.y - a.y))
      else limit.copy(c.active.position)
      if (w.obstacles.sweep(a, limit, 0.01, true) < 0.9999) continue
      return h
    }
  }
  const marker = document.querySelector<HTMLElement>('#follow-target')!
  const label = marker.querySelector('span')!
  let pointer: PointerEvent | undefined,
    last = -Infinity
  const clear = () => {
    pointer = undefined
    marker.hidden = true
    canvas.style.cursor = ''
  }
  canvas.addEventListener('pointermove', (ev) => {
    if (ev.pointerType === 'mouse' && !ev.buttons) pointer = ev
    else clear()
  })
  canvas.addEventListener('pointerleave', clear)
  window.addEventListener('blur', clear)
  const hover = (now: number) => {
    if (!pointer || now - last < 55) return
    last = now
    const aim = pick(pointer.clientX, pointer.clientY)
    if (!aim) {
      marker.hidden = true
      canvas.style.cursor = ''
      return
    }
    canvas.style.cursor = 'pointer'
    marker.hidden = false
    marker.style.transform = `translate(${Math.round(aim.x)}px,${Math.round(aim.y)}px)`
    const title = aim.label + ' 따라가기'
    if (label.textContent !== title) label.textContent = title
    label.style.left = Math.max(70 - aim.x, Math.min(c.w - aim.x - 70, 0)) + 'px'
    label.style.top = aim.y > 62 ? '-48px' : '16px'
  }
  const capture = (ev: PointerEvent) => {
    clear()
    const aim = pick(ev.clientX, ev.clientY, ev.pointerType !== 'mouse')
    if (aim)
      return () => {
        void e.enter(aim.mode, aim.id)
      }
  }
  return { capture, hover, pick }
}
