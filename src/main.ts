import * as T from 'three'
import { loadData } from './model'
import { buildWorld } from './world'
import { Cameras, reduced } from './view/camera'
import { Explorer } from './view/explore'
import { inputs } from './view/input'
import { fieldUI } from './ui/field'
import { chrome, el, guide } from './ui/chrome'

const canvas = el<HTMLCanvasElement>('#view')
const note = (s: string) => (el('#spinner span').textContent = s)
const frame = () => new Promise<void>((r) => requestAnimationFrame(() => r()))
function fallback(reason: string) {
  el('#spinner').hidden = true
  el('.hud').hidden = true
  canvas.hidden = true
  el('#fallback').hidden = false
  el('#error').textContent = reason
  el<HTMLImageElement>('#fallback img').src = import.meta.env.BASE_URL + 'scene/overview.webp'
}
guide()
async function start() {
  const gpu = canvas.getContext('webgl2', {
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  })
  if (!gpu) return fallback('3D 화면을 보려면 WebGL 2가 필요합니다.')
  const renderer = new T.WebGLRenderer({ canvas, context: gpu, antialias: true, alpha: true })
  let lost = false
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault()
    lost = true
    fallback('그래픽 연결이 끊겼습니다. 복구를 기다리거나 다시 시도하세요.')
  })
  canvas.addEventListener('webglcontextrestored', () => location.reload())
  const data = await loadData(note)
  note('지형과 건물 구성 중')
  await frame()
  const low = innerWidth < 740 || matchMedia('(pointer:coarse)').matches
  const world = buildWorld(data, low)
  const c = new Cameras(data)
  renderer.localClippingEnabled = true
  world.sim.paused = reduced()
  const explorer = new Explorer(c, world)
  const controls = inputs(canvas, explorer, (x, y, double) => {
    if (explorer.inside) return
    if (!double) {
      const pick = c.pick(x, y, [world.fleet.group])
      const v = world.fleet.fromHit(pick)
      explorer.picked = ''
      if (v?.canFollow) {
        const staticHit = c.pick(x, y, [world.buildings, world.landmark.group, world.plant.group])
        if (!staticHit || staticHit.distance > pick.distance) {
          explorer.picked = v.id
          explorer.changed()
          return
        }
      }
      if (c.preset !== 'station' && world.train && c.pick(x, y, [world.train.group]))
        explorer.select('station')
      else if (c.preset !== 'tower' && c.pick(x, y, [world.landmark.group])) explorer.select('tower')
      return
    }
    explorer.picked = ''
    const hit = c.pick(x, y, [
      data.tower,
      world.buildings,
      data.terrain,
      world.scene.getObjectByName('rivers')!,
    ])
    if (hit) c.focus(hit.point)
  })
  explorer.reset = controls.reset
  const select = (id: string) => explorer.select(id)
  const update = chrome(c, select, explorer)
  const syncUI = fieldUI(explorer)
  const resize = () => {
    const w = innerWidth,
      h = innerHeight
    renderer.setPixelRatio(
      Math.min(
        Math.max(devicePixelRatio, low ? 1 : 1.35),
        low ? 1.65 : 1.8,
        Math.sqrt((low ? 1.6e6 : 5e6) / (w * h)),
      ),
    )
    renderer.setSize(w, h, false)
    c.resize(w, h)
  }
  resize()
  window.addEventListener('resize', resize)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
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
  const draw = (now: number) => {
    if (lost) return
    const dt = last ? Math.min(0.1, Math.max(0, now - last) / 1000) : 0
    last = now
    if (!document.hidden) {
      world.sim.tick(dt)
      world.train?.update(world.sim.alpha)
      controls.tick(dt)
      explorer.tick(dt)
      update()
      syncUI()
      if (!reduced()) world.terrain.waves.value += dt
      world.tiles.update(c.active, c.state.center, c.state.width)
      world.trees.update(c.active, c.state.center, c.state.width)
      world.furniture.update()
      world.crowd.update(
        world.sim.elapsed + world.sim.remainder,
        c.active,
        c.state.center,
        c.state.width,
      )
      world.fleet.update(world.sim.alpha, c.active, c.state.center, c.state.width)
      renderer.render(world.scene, c.active)
      if (!ready) {
        ready = true
        el('#spinner').hidden = true
        document.body.dataset.ready = 'true'
        performance.mark('interactive')
      }
    }
    requestAnimationFrame(draw)
  }
  if (import.meta.env.DEV || import.meta.env.MODE === 'test')
    Object.assign(window, { ys: { c, world, renderer, data, controls, select, explorer } })
  await frame()
  draw(performance.now())
}
start().catch((e) => {
  console.error(e)
  fallback('모형을 불러오지 못했습니다. 연결 상태를 확인해 주세요.')
})
