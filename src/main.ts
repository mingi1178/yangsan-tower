import * as T from 'three'
import { graphics } from './quality'
import {
  mobileView as low,
  profile,
  staticImage,
  preference,
  savedQuality,
  handheld,
  automaticQuality,
  startupQuality,
} from './phone'
import { playing as fountainPlaying } from './world/musicSite'
import { status } from './ui/status'
import { boardClearance } from './view/board'
import { orbitPivot } from './view/pivot'
import { followPicker } from './view/pick'
import { Repaint } from './view/repaint'
import { loadData } from './model'
import { riverReflection } from './world/reflection'
import { Environment } from './world/environment'
import { boardCache } from './world/boardCache'
import { mobileBoard } from './world/mobileBoard'
import { streetscape } from './world/detail'
import { buildWorld } from './world'
import { Cameras, reduced } from './view/camera'
import { Explorer } from './view/explore'
import { inputs } from './view/input'
import { saveView } from './ui/export'
import { climate } from './ui/climate'
import { fieldUI } from './ui/field'
import { chrome, el, guide } from './ui/chrome'
import { startPoster } from './ui/poster'
import { layersUI, mapLayers } from './ui/layers'

const canvas = el<HTMLCanvasElement>('#view')
const poster = (() => {
  try {
    return startPoster(el<HTMLImageElement>('#fallback img'))
  } catch (e) {
    console.error('start picture failed to start', e)
    const section = el('#fallback')
    return {
      done() {
        section.hidden = true
      },
      fail() {
        section.classList.remove('loading')
        section.hidden = false
      },
    }
  }
})()
const note = (s: string) => (el('#spinner span').textContent = s)
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()))
function fallback(reason: string) {
  el('#spinner').hidden = true
  el('.hud').hidden = true
  canvas.hidden = true
  poster.fail()
  document.body.removeAttribute('data-ready')
  document.body.toggleAttribute('data-failed', true)
  for (const dialog of document.querySelectorAll<HTMLDialogElement>('dialog[open]')) dialog.close()
  el('#error').textContent = reason
}
guide()
async function start() {
  const { compact } = profile
  const antialias = !compact && !(handheld && startupQuality <= 3)
  const gpu = canvas.getContext('webgl2', {
    antialias,
    alpha: true,
    powerPreference: 'high-performance',
  })
  if (!gpu) return fallback('3D 화면을 보려면 WebGL 2가 필요합니다.')
  const renderer = new T.WebGLRenderer({ canvas, context: gpu, antialias, alpha: true })
  let lost = false,
    resume: (() => void) | undefined
  const recover = () => {
    canvas.hidden = false
    document.body.removeAttribute('data-failed')
    el('.hud').hidden = false
    document.body.dataset.ready = 'true'
    poster.done()
  }
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    lost = true
    fallback('그래픽 연결이 끊겼습니다. 복구를 기다리거나 다시 시도하세요.')
  })
  canvas.addEventListener('webglcontextrestored', () => {
    lost = false
    resume?.()
  })
  const data = await loadData(note)
  note('지형과 건물 구성 중')
  await frame()
  const info = gpu.getExtension('WEBGL_debug_renderer_info')
  const software =
    info &&
    /SwiftShader|llvmpipe|software renderer/i.test(gpu.getParameter(info.UNMASKED_RENDERER_WEBGL))
  const constrained = !!software || compact
  if (handheld || compact) data.soil.image = staticImage(data.soil.image as HTMLImageElement)
  const world = buildWorld(data, low)
  const c = new Cameras(data)
  const sceneDetail = streetscape(world.scene, c)
  // Partition before building the picker's index into the static triangles.
  const boardDraw = low ? mobileBoard(world.scene) : undefined
  let cache = low ? boardCache(world) : undefined
  c.findPivot = orbitPivot(world, c)
  c.clearance = boardClearance(world.obstacles)
  let invalid = false
  renderer.debug.onShaderError = (gl, program, vertex, fragment) => {
    if (gl.isContextLost() || invalid) return
    invalid = true
    console.error(
      'WebGL',
      gl.getProgramInfoLog(program),
      gl.getShaderInfoLog(vertex),
      gl.getShaderInfoLog(fragment),
    )
  }
  renderer.localClippingEnabled = true
  world.sim.paused = reduced()
  const explorer = new Explorer(c, world)
  const day = new Environment(world, renderer, c, explorer)
  const reflections = riverReflection(renderer, world, day, explorer, low)
  const picker = followPicker(canvas, explorer)
  const controls = inputs(
    canvas,
    explorer,
    (x, y, double) => {
      if (explorer.inside) return
      if (!double) {
        if (c.preset !== 'tower' && c.pick(x, y, [world.landmark.group])) explorer.select('tower')
        return
      }
      const pivot = c.findPivot?.(x, y)
      if (pivot) c.focus(pivot)
    },
    picker.capture,
  )
  explorer.reset = controls.reset
  canvas.addEventListener('webglcontextlost', controls.reset)
  const select = (id: string) => explorer.select(id)
  const update = chrome(c, select, explorer)
  const syncUI = fieldUI(explorer)
  const syncStatus = status(world)
  const layers = layersUI({ renderer, world, c, data, canvas, explorer, day, reflections })
  const paint = new Repaint()
  const initialLevel = software && !compact ? 2 : automaticQuality
  let manual = savedQuality
  let level = manual ?? initialLevel
  let budget = graphics(level, low, compact, !!software)
  let lite = budget.lite
  let gesture = false
  let fullRatio = 1
  // Keep HUD text at native resolution. Only the WebGL buffer changes.
  const motionScale = () =>
    Math.min(
      fullRatio,
      lite ? 0.68 : 1,
      Math.sqrt((lite ? 180000 : 540000) / (innerWidth * innerHeight)),
    )
  // On memory-limited phones changing the canvas at each pointer boundary
  // can allocate new back buffers while old frames are still in flight.
  const buffer = () => {
    renderer.setDrawingBufferSize(
      innerWidth,
      innerHeight,
      gesture && !compact ? motionScale() : fullRatio,
    )
    // Three rounds setViewport but floors the actual buffer and the viewport
    // restored after a render target. Use the same pixel grid for both passes.
    if (low && lite) renderer.setRenderTarget(null)
  }
  const resize = () => {
    const w = innerWidth,
      h = innerHeight
    renderer.shadowMap.needsUpdate = true
    const { pixels, ratio } = budget
    fullRatio = Math.min(Math.max(devicePixelRatio, low ? 1 : 1.35), ratio, Math.sqrt(pixels / (w * h)))
    buffer()
    if (w !== c.w || h !== c.h) c.resize(w, h)
  }
  let slowFrames = 0
  const applyQuality = (next: number) => {
    level = next
    budget = graphics(level, low, compact, !!software)
    lite = budget.lite
    renderer.shadowMap.enabled = budget.shadow > 0
    const shadow = world.sun.shadow
    if (!budget.shadow || shadow.mapSize.x !== budget.shadow) {
      shadow.map?.dispose()
      shadow.map = null
      if (budget.shadow) shadow.mapSize.setScalar(budget.shadow)
    }
    day.invalidate()
    reflections.invalidate()
    if (lite) reflections.release()
    else cache?.release()
    resize()
    document.body.toggleAttribute('data-lite', lite)
  }
  const selectQuality = (choice: number | null) => {
    manual = choice
    preference.write(choice)
    slowFrames = 0
    const next = choice ?? initialLevel
    if (next !== level) applyQuality(next)
    syncQuality(level, manual === null)
  }
  const { sync: syncDay, syncQuality } = climate(day, selectQuality, () => {
    if (gesture) {
      gesture = false
      if (!compact) buffer()
      world.trees.update(c.detailCamera, c.state.center, c.state.width, lite, low && lite)
      day.update(0)
    }
    void saveView(renderer, explorer, day).catch((e) => {
      console.error('이미지를 저장하지 못함', e)
      explorer.notice('이미지를 저장하지 못했습니다. 다시 시도해 주세요.')
    })
  })
  applyQuality(level)
  syncQuality(level, manual === null)
  window.addEventListener('resize', () => {
    if (!compact || c.w !== innerWidth || c.h !== innerHeight) resize()
  })
  renderer.shadowMap.type = constrained ? T.BasicShadowMap : T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  let last = performance.now(),
    ready = false
  note('빛과 그림자 그리는 중')
  const resetClock = () => {
    last = 0
  }
  window.addEventListener('focus', resetClock)
  window.addEventListener('blur', resetClock)
  document.addEventListener('visibilitychange', resetClock)
  let frameID = 0
  let lastPaint = 0
  const draw = (now: number) => {
    if (lost) return
    frameID = requestAnimationFrame(draw)
    const dt = last ? Math.min(0.1, Math.max(0, now - last) / 1000) : 0
    last = now
    if (!document.hidden) {
      if (handheld && !constrained && manual === null && level > 2 && ready && !world.sim.paused) {
        // Ignore isolated stalls from loading and shader compilation.
        slowFrames = dt > 0.05 ? slowFrames + 1 : Math.max(0, slowFrames - 2)
        if (slowFrames >= 8) {
          applyQuality(2)
          syncQuality(level, true)
        }
      }
      world.sim.tick(dt)
      for (const train of world.railVehicles) train.update(world.sim.alpha)
      controls.tick(dt)
      explorer.tick(dt)
      const previousGesture = gesture
      gesture =
        !!boardDraw &&
        c.onBoard &&
        (c.drag || !!c.tween) &&
        ready &&
        (!renderer.shadowMap.enabled || !!world.sun.shadow.map)
      if (!compact && gesture !== previousGesture) buffer()
      day.update(dt, gesture)
      picker.hover(now)
      update()
      syncUI()
      syncDay()
      syncStatus()
      layers.sync()
      // Don't schedule intermediate terrain tiles on the way to the target.
      if (!gesture)
        world.tiles.update(c.detailCamera, c.state.center, c.state.width, low && lite, level)
      if (sceneDetail(lite, low && lite)) renderer.shadowMap.needsUpdate = true
      const moving =
        (!world.sim.paused && !!world.traffic.lanes.size) ||
        day.running ||
        (explorer.mode === 'tour' && !explorer.tour.paused)
      const changed = paint.test(
        c.active,
        world.tiles.revision,
        day.minute,
        previousGesture !== gesture ||
          (!gesture && renderer.shadowMap.needsUpdate) ||
          !ready ||
          layers.busy(),
      )
      const steady =
        low &&
        lite &&
        (c.onBoard || explorer.mode === 'deck') &&
        !gesture &&
        !day.running &&
        !mapLayers.runtime?.any()
      if (changed || !steady) cache?.invalidate()
      // Limit only the background animation. Input, changes to the sun,
      // streamed geometry and camera motion are never queued behind this.
      if (!changed && (!moving || (steady && now - lastPaint < 48))) return
      if (!reduced() && moving)
        world.terrain.waves.value += steady && !changed ? Math.min(0.1, (now - lastPaint) / 1000) : dt
      lastPaint = now
      world.meadow(c.active, lite)
      world.waterside(c.active, lite)
      world.trees.update(c.detailCamera, c.state.center, c.state.width, lite || gesture, low && lite)
      world.furniture.update()
      world.fountain.update(
        c.detailCamera,
        c.state.center,
        c.state.width,
        lite,
        world.sim.elapsed + world.sim.remainder,
        world.lamps.night.value,
        fountainPlaying(day.season, day.minute, explorer.mode === 'walk' && explorer.walker.fountain),
      )
      world.splash.update(
        c.detailCamera,
        c.state.center,
        c.state.width,
        lite,
        world.sim.elapsed + world.sim.remainder,
        world.lamps.night.value,
        day.season,
        day.minute,
      )
      world.crowd.update(
        world.sim.elapsed + world.sim.remainder,
        c.detailCamera,
        c.state.center,
        c.state.width,
      )
      world.fleet.update(
        world.sim.alpha,
        c.detailCamera,
        c.state.center,
        c.state.width,
        low && lite ? c.active : undefined,
      )
      reflections.update(now, lite)
      if (!renderer.shadowMap.enabled) renderer.shadowMap.needsUpdate = false
      if (cache && boardDraw && steady && !changed) {
        cache.draw(renderer, c.active, () => boardDraw(renderer, c.active, c.w, false, true))
      } else if (boardDraw && (c.onBoard || lite)) boardDraw(renderer, c.active, c.w, gesture, lite)
      else renderer.render(world.scene, c.active)
      layers.draw(renderer, c.active)
      if (gpu.isContextLost() || lost) return
      if (invalid) {
        cancelAnimationFrame(frameID)
        return fallback('그래픽 장치에서 장면을 그리지 못했습니다. 다시 시도해 주세요.')
      }
      if (!ready) {
        ready = true
        el('#spinner').hidden = true
        recover()
        performance.mark('interactive')
      }
    }
  }
  resume = () => {
    cancelAnimationFrame(frameID)
    invalid = false
    // After a driver reset stay on the default framebuffer.
    cache = undefined
    if (low && level > 2) {
      manual = null
      preference.write(null)
      applyQuality(2)
      syncQuality(level, true)
    }
    controls.reset()
    resetClock()
    day.invalidate()
    reflections.invalidate()
    renderer.shadowMap.needsUpdate = true
    world.sun.shadow.map = null
    world.terrain.mirror.reflectMap.value = null
    frameID = requestAnimationFrame((now) => {
      try {
        draw(now)
        if (!lost && !invalid && !gpu.isContextLost()) recover()
      } catch (error) {
        console.error(error)
        cancelAnimationFrame(frameID)
        fallback('3D 화면을 복구하지 못했습니다. 다시 시도해 주세요.')
      }
    })
  }
  if (import.meta.env.DEV || import.meta.env.MODE === 'test')
    Object.assign(window, {
      ys: {
        c,
        world,
        renderer,
        data,
        controls,
        select,
        explorer,
        day,
        reflections,
        setQuality: selectQuality,
        picker,
        layers,
        mapLayers,
      },
    })
  await frame()
  draw(performance.now())
}
start().catch((e) => {
  console.error(e)
  fallback('모형을 불러오지 못했습니다. 연결 상태를 확인해 주세요.')
})
