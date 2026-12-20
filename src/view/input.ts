import type { Explorer } from './explore'

export function inputs(
  canvas: HTMLCanvasElement,
  c: Explorer,
  tap: (x: number, y: number, double: boolean) => void,
  target: (ev: PointerEvent) => (() => void) | undefined,
) {
  function direction(name: string) {
    const toggle = document.querySelector<HTMLInputElement>('#flip-' + name)!
    const key = 'yangsan.flip.' + name
    try {
      toggle.checked = localStorage.getItem(key) === '1'
    } catch {
      // Browser settings may disable persistent storage.
    }
    toggle.onchange = () => {
      try {
        localStorage.setItem(key, toggle.checked ? '1' : '0')
      } catch {
        // The checkbox still applies to this tab.
      }
    }
    return () => (toggle.checked ? -1 : 1)
  }
  const board = c.c
  const orbitX = direction('orbit')
  const panX = direction('pan')
  const touches = new Map<number, { x: number; y: number }>()
  const held = new Set<string>()
  let follow: (() => void) | undefined
  let panning = false,
    dist = 0,
    prevTap = -1e6,
    lastX = 0,
    lastY = 0
  const pair = () => {
    const [a, b] = [...touches.values()]
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) }
  }
  // A two-finger pan sends one pointermove per finger. Applying each
  // independently zooms in and out around the same grip on every frame.
  let pending: ReturnType<typeof pair> | undefined
  const flushPair = () => {
    if (!pending) return
    const before = pending
    pending = undefined
    const after = pair()
    if (after.d > 2 && before.d > 2 && before.d !== after.d)
      c.zoom(before.d / after.d, before.x, before.y)
    if (after.x !== before.x || after.y !== before.y)
      c.pan((after.x - before.x) * panX(), after.y - before.y)
  }
  canvas.onpointerdown = (e) => {
    if (e.button < 0 || e.button > 2) return
    const secondary = e.button === 1 || e.button === 2 || (e.pointerType === 'mouse' && e.ctrlKey)
    // Prevent middle-button autoscroll before it can steal pointer capture.
    if (secondary) e.preventDefault()
    canvas.focus({ preventScroll: true })
    canvas.setPointerCapture(e.pointerId)
    flushPair()
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
    dist = touches.size === 1 ? 0 : 20
    panning = secondary || e.shiftKey
    if (!c.inside && (panning || touches.size === 2)) {
      const point = touches.size === 2 ? pair() : { x: e.clientX, y: e.clientY }
      board.grab(point.x, point.y)
    }
    follow = touches.size === 1 && !panning ? target(e) : undefined
    if (panning || follow) prevTap = -1e6
  }
  canvas.onpointermove = (e) => {
    const t = touches.get(e.pointerId)
    if (!t) return
    const dx = e.clientX - t.x,
      dy = e.clientY - t.y
    if (!dx && !dy) return
    dist += Math.hypot(dx, dy)
    if (touches.size === 2) pending ??= pair()
    t.x = e.clientX
    t.y = e.clientY
    if (dist < 3) return
    c.drag = true
    if (pending) {
      if (c.inside || e.pointerType !== 'touch') flushPair()
    } else if (panning && (!c.inside || c.mode === 'drone' || (c.mode === 'walk' && !c.pedestrian)))
      c.dragMove(dx * panX(), dy)
    else c.orbit(dx * orbitX(), dy, e.pointerType === 'mouse')
  }
  canvas.onpointerup = (e) => {
    if (!touches.has(e.pointerId)) return
    flushPair()
    touches.delete(e.pointerId)
    board.release()
    const run = follow
    follow = undefined
    if (!c.drag && dist < 3 && !panning) {
      if (run) return run()
      const now = performance.now(),
        double = now - prevTap < 330 && Math.hypot(e.clientX - lastX, e.clientY - lastY) < 28
      tap(e.clientX, e.clientY, double)
      lastX = e.clientX
      lastY = e.clientY
      prevTap = double ? -1e6 : now
    }
    if (!touches.size) c.drag = false
  }
  canvas.onlostpointercapture = canvas.onpointercancel = (e) => {
    if (!touches.has(e.pointerId)) return
    flushPair()
    touches.delete(e.pointerId)
    board.release()
    if (!touches.size) c.drag = false
  }
  canvas.oncontextmenu = (e) => e.preventDefault()
  canvas.addEventListener('auxclick', (e) => {
    if (e.button === 1 || e.button === 2) e.preventDefault()
  })
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault()
      c.zoom(
        Math.exp(Math.min(0.5, Math.max(-0.5, e.deltaY * (e.ctrlKey ? 0.011 : 0.00165)))),
        e.clientX,
        e.clientY,
      )
    },
    { passive: false },
  )
  const stick = document.querySelector<HTMLElement>('#joystick')!
  const knob = stick.querySelector('i')!
  const axis = { right: 0, forward: 0 }
  let owner: number | undefined
  const release = (ev?: PointerEvent) => {
    if (ev && ev.pointerId !== owner) return
    owner = undefined
    axis.right = axis.forward = 0
    knob.style.transform = ''
  }
  stick.onpointermove = (ev) => {
    if (owner !== ev.pointerId) return
    const r = stick.getBoundingClientRect(),
      dx = ev.clientX - r.x - r.width / 2,
      dy = ev.clientY - r.y - r.height / 2
    const d = Math.hypot(dx, dy),
      scale = d < 3 ? 0 : 1 / Math.max(32, d)
    axis.right = dx * scale
    axis.forward = -dy * scale
    knob.style.transform = `translate(${axis.right * 32}px,${-axis.forward * 32}px)`
  }
  stick.onpointerdown = (ev) => {
    if (owner !== undefined) return
    ev.preventDefault()
    stick.setPointerCapture(ev.pointerId)
    owner = ev.pointerId
    stick.onpointermove!(ev)
  }
  stick.onpointercancel = stick.onpointerup = stick.onlostpointercapture = release
  const lift = new Map<number, number>()
  for (const [id, v] of [
    ['#rise', 1],
    ['#sink', -1],
  ] as const) {
    const btn = document.querySelector<HTMLButtonElement>(id)!
    btn.onpointerdown = (ev) => {
      ev.preventDefault()
      btn.setPointerCapture(ev.pointerId)
      lift.set(ev.pointerId, v)
    }
    btn.onpointerup = btn.onpointercancel = btn.onlostpointercapture = (ev) => lift.delete(ev.pointerId)
    btn.onclick = (ev) => {
      if (!ev.detail) {
        c.move(0, 0, v, 0.1)
        canvas.focus()
      }
    }
  }
  const reset = () => {
    follow = undefined
    lift.clear()
    release()
    prevTap = -1e6
    held.clear()
    board.release()
    pending = undefined
    touches.clear()
    c.drag = false
  }
  document.addEventListener('focusin', (e) => {
    if ((e.target as HTMLElement)?.closest?.('dialog')) reset()
  })
  window.addEventListener('blur', reset)
  document.addEventListener('visibilitychange', reset)
  window.addEventListener('keydown', (e) => {
    if (
      e.metaKey ||
      e.ctrlKey ||
      e.altKey ||
      document.querySelector('dialog[open]') ||
      (e.target as HTMLElement).closest('button, input, a, select')
    )
      return
    if (e.key.startsWith('Arrow') || ['+', '-', '='].includes(e.key)) e.preventDefault()
    held.add(e.code)
  })
  window.addEventListener('keyup', (e) => held.delete(e.code))
  return {
    held,
    reset,
    tick: (dt: number) => {
      flushPair()
      const key = (s: string) => Number(held.has(s))
      const x = key('ArrowRight') - key('ArrowLeft'),
        y = key('ArrowUp') - key('ArrowDown')
      const z = key('Minus') - key('Equal')
      const forward = key('KeyW') - key('KeyS') + axis.forward,
        right = key('KeyD') - key('KeyA') + axis.right
      let up = key('KeyE') - key('KeyQ')
      for (const v of lift.values()) up += v
      if (forward || right || up)
        c.move(forward, right, up, dt, held.has('ShiftLeft') || held.has('ShiftRight'))
      if (x || y) {
        if (held.has('ShiftLeft') || held.has('ShiftRight')) c.pan(-x * dt * 450, y * dt * 450)
        else c.orbit(x * dt * (c.inside ? -240 : 240), y * dt * 170)
      }
      if (z) c.zoom(Math.exp(z * dt * 1.5))
    },
  }
}
