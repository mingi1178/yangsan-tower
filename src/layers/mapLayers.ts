import * as T from 'three'
import type { Data, Point } from '../model'
import type { World } from '../world'
import type { Cameras } from '../view/camera'
import './layers.css'
import { adminStrokes, boundaryCredits, loadBoundaries, regions, type Boundaries } from './admin'
import { roadClass } from './classify'
import { mix3 } from '../world/roadSurface'
import { clipLine, densify, drapeAbove, drapeGround } from './geometry'
import { Field } from './clearance'
import { medianBands, type Band } from './medians'
import { Ghost } from './ghost'
import { Ground, tintAlpha } from './ground'
import { Occluders } from './occluders'
import { Labels, type Label, type Rect } from './labels'
import { Ribbon, type Stroke } from './lines'
import {
  FADE_MS,
  isPhone,
  ROAD,
  ROAD_ORDER,
  TRANSIT,
  TUNNEL_DASH,
  TUNNEL_MIX,
  WASH_DAY,
  css,
  type RGB,
  type RoadClass,
} from './style'
import { busLanes, busStops, rail, stopNames } from './transit'

export type LayerId = 'roads' | 'admin' | 'transit'
export type LayerState = 'off' | 'loading' | 'on' | 'error'
export const LAYERS: LayerId[] = ['roads', 'admin', 'transit']
export interface LayerContext {
  renderer: T.WebGLRenderer
  world: World
  c: Cameras
  data: Data
  canvas: HTMLElement
  day: { invalidate(): void }
  reflections: { invalidate(): void }
  /** Only the mode is read: in walk mode the names keep clear of the people close to the camera. */
  explorer?: { readonly mode: string }
}

/** Thrown by set() after the frame failed once: the page has to be reloaded. */
export class LayersStopped extends Error {
  constructor() {
    super('map layers stopped after a frame error')
    this.name = 'LayersStopped'
  }
}

/** People nearer than this (metres) keep names off their outline in walk mode. */
const NEAR = 14
/** Lift of a line on a bridge or viaduct: clear of the deck surface, which lies up to 0.3 m above the way's level. */
const DECK = 0.45
/** One step toward a target without overshooting. */
const toward = (v: number, t: number, step: number) =>
  v < t ? Math.min(t, v + step) : Math.max(t, v - step)

function roadStrokes(data: Data): Stroke[] {
  const h = data.height
  const seen = new Set<string>()
  const buckets = new Map<RoadClass, Point[][]>()
  const tunnels: Point[][] = []
  for (const r of data.city.roads) {
    const key = r.points.join()
    if (seen.has(key)) continue
    seen.add(key)
    const runs = clipLine(r.points).map((run) => densify(run, 5))
    if (r.tunnel) {
      for (const run of runs) tunnels.push(drapeGround(h, 0.15)(run))
      continue
    }
    const { cls } = roadClass(r.kind)
    for (const run of runs)
      (buckets.get(cls) ?? buckets.set(cls, []).get(cls)!).push(drapeAbove(h, 0.15, DECK)(run))
  }
  const casings: Stroke[] = [],
    cores: Stroke[] = []
  for (const cls of ROAD_ORDER) {
    const runs = buckets.get(cls)
    if (!runs) continue
    const s = ROAD[cls]
    casings.push({ runs, w: s.w + 2 * s.cw, core: s.casing, coreNight: s.casingNight, dash: s.dash })
    cores.push({ runs, w: s.w, core: s.core, coreNight: s.coreNight, dash: s.dash })
  }
  const tunnel: Stroke[] = tunnels.length
    ? [
        {
          runs: tunnels,
          w: ROAD.main.w,
          core: mix3(ROAD.main.core, WASH_DAY, TUNNEL_MIX),
          coreNight: mix3(ROAD.main.coreNight, ROAD.alley.casingNight, TUNNEL_MIX),
          dash: TUNNEL_DASH,
        },
      ]
    : []
  return [...casings, ...cores, ...tunnel]
}

function transitStrokes(data: Data): { strokes: Stroke[]; labels: Label[] } {
  const h = data.height
  const strokes: Stroke[] = []
  const byCount = new Map<number, Point[][]>()
  for (const lane of busLanes(data.mobility))
    for (const run of clipLine(lane.points).map((r) => drapeAbove(h, 0.15, DECK)(densify(r, 5))))
      (
        byCount.get(lane.lines.length) ?? byCount.set(lane.lines.length, []).get(lane.lines.length)!
      ).push(run)
  const counts = [...byCount.keys()].sort((a, b) => a - b)
  const busW = (n: number) => TRANSIT.bus.w0 + TRANSIT.bus.per * Math.min(n, TRANSIT.bus.max)
  for (const n of counts)
    strokes.push({
      runs: byCount.get(n)!,
      w: busW(n) + 2 * TRANSIT.bus.cw,
      core: TRANSIT.white,
      coreNight: TRANSIT.night,
    })
  for (const n of counts)
    strokes.push({
      runs: byCount.get(n)!,
      w: busW(n),
      core: TRANSIT.bus.core,
      coreNight: TRANSIT.bus.coreNight,
    })
  const r = rail(data.mobility, data.city)
  const lift = (runs: Point[][]) => runs.map((run) => drapeAbove(h, 0.3)(densify(run, 5)))
  const sets = [
    { runs: lift(r.line2), s: TRANSIT.line2 },
    { runs: lift(r.yangsan), s: TRANSIT.yangsan },
  ]
  for (const { runs, s } of sets)
    if (runs.length)
      strokes.push({ runs, w: s.w + 2 * s.cw, core: TRANSIT.white, coreNight: TRANSIT.night })
  for (const { runs, s } of sets)
    if (runs.length) strokes.push({ runs, w: s.w, core: s.core, coreNight: s.coreNight })
  for (const { runs } of sets)
    if (runs.length)
      strokes.push({
        runs,
        w: TRANSIT.ladder.w,
        core: TRANSIT.white,
        coreNight: TRANSIT.white,
        dash: TRANSIT.ladder.dash,
      })
  const stops = busStops(data.city.roads)
  const dots = drapeAbove(h, 0.3)(stops.map((s) => [s.x, s.y, s.z]))
  const dot = (w: number, core: RGB, coreNight: RGB, points: Point[]): Stroke => ({
    runs: points.map((p) => [p, p]),
    w,
    core,
    coreNight,
  })
  strokes.push(dot(2 * (TRANSIT.stop.r + TRANSIT.stop.ring), TRANSIT.white, TRANSIT.night, dots))
  strokes.push(dot(2 * TRANSIT.stop.r, TRANSIT.stop.fill, TRANSIT.stop.fillNight, dots))
  const labels: Label[] = []
  for (const st of r.stations) {
    const p = drapeAbove(h, 0.3)([[st.x, st.y, st.z]])[0]
    const rad = TRANSIT.station.r
    const s = st.color === 'line2' ? TRANSIT.line2 : TRANSIT.yangsan
    strokes.push(dot(2 * (rad + TRANSIT.station.ring), s.core, s.coreNight, [p]))
    strokes.push(dot(2 * rad, TRANSIT.white, TRANSIT.night, [p]))
    labels.push({
      id: 'st:' + st.name,
      kind: 'station',
      text: st.name,
      anchors: [[st.x, st.z, 0]],
      y: p[1] + 3,
      color: css(s.core),
    })
  }
  for (const n of stopNames(stops))
    labels.push({
      id: 'bs:' + n.name + ':' + Math.round(n.x),
      kind: 'stop',
      text: n.name,
      anchors: [[n.x, n.z, 0]],
    })
  return { strokes, labels }
}

interface Slot {
  state: LayerState
  value: number
  target: number
  token: number
  ribbon?: Ribbon
  labels?: Label[]
  /** The strokes as built, and the samples that lift them over the furniture of their own ways. */
  base?: Stroke[]
  field?: Field
}
const tick = () => new Promise<void>((r) => setTimeout(r, 0))
/** Milliseconds of the clearance scan per slice: while loading, and in the frame afterwards. */
const SLICE = { load: 8, frame: 3 }
export class MapLayers {
  private stepped = false
  /** True when this frame has swapped the lines of a layer already. */
  private swapped = false
  private pending: Partial<Record<LayerId, Promise<void>>> = {}
  private slot: Record<LayerId, Slot> = {
    roads: { state: 'off', value: 0, target: 0, token: 0 },
    admin: { state: 'off', value: 0, target: 0, token: 0 },
    transit: { state: 'off', value: 0, target: 0, token: 0 },
  }
  private lines = new T.Scene()
  private ground: Ground
  private labels: Labels
  private ghost: Ghost
  private occluders: Occluders
  private ghostValue = 0
  /** Set by abort(): the frame threw once, so the layers stay off until the page is reloaded. */
  private broken = false
  /** The log of a failed layer shader: the layers stay in error until the page is reloaded. */
  private shaderLog = ''
  boundaries?: Boundaries
  /** The footprints of the guard-rail medians, for the clearance of every layer. */
  private bands?: Band[]
  private res = new T.Vector2()
  private point = new T.Vector3()
  private last = performance.now()
  private onChange: (() => void)[] = []
  private onNight: ((night: number) => void)[] = []
  private nightSent = -1
  private dirty = true
  private size = new T.Vector2()
  constructor(private ctx: LayerContext) {
    const land: T.Object3D[] = []
    ctx.data.terrain.traverse((o) => (o as T.Mesh).isMesh && land.push(o))
    this.ground = new Ground(land, ctx.world.terrain.plane, ctx.world.landmark.group)
    this.labels = new Labels(ctx.canvas, ctx.data.height)
    const { world, renderer } = ctx
    const faded = () => [world.buildings, world.plant.group, world.station?.station]
    // Everything that moves is left out of the clearance of the lines: it hides them where it is.
    const moving = () => [
      world.crowd.group,
      world.fleet.group,
      ...world.railVehicles.map((t) => t.group),
    ]
    this.occluders = new Occluders(world.scene, (m) => this.ground.has(m), moving, faded)
    this.ghost = new Ghost(faded, [world.sky, world.sun, world.plant.lobby.downlight], () => {
      renderer.shadowMap.needsUpdate = true
      ctx.day.invalidate()
      ctx.reflections.invalidate()
    })
  }
  state(): Record<LayerId, LayerState> {
    return {
      roads: this.slot.roads.state,
      admin: this.slot.admin.state,
      transit: this.slot.transit.state,
    }
  }
  /** Call back when a state changes (the panel). */
  watch(f: () => void) {
    this.onChange.push(f)
  }
  /** Call back with the night mix (0 day, 1 night) of the lines whenever it has moved: the legend follows it. */
  watchNight(f: (night: number) => void) {
    this.onNight.push(f)
    f(this.ctx.world.lamps.night.value)
  }
  private emit() {
    this.dirty = true
    for (const f of this.onChange) f()
  }
  /** Anything on, loading, or still fading out. */
  any() {
    return this.ghost.on || LAYERS.some((id) => this.slot[id].target > 0 || this.slot[id].value > 0.002)
  }
  count() {
    return LAYERS.filter((id) => this.slot[id].state === 'on').length
  }
  /** True when this frame's step moved a fade (the last step too): paint although the view is still. */
  busy() {
    return this.dirty || this.stepped
  }
  /** After an exception in the frame: every layer off at once, the buildings back. */
  abort() {
    this.broken = true
    for (const id of LAYERS) {
      const s = this.slot[id]
      s.token++
      s.state = 'off'
      s.target = s.value = 0
    }
    this.ghostValue = 0
    this.ghost.release()
    this.labels.set([])
    this.labels.opacity(0)
    this.emit()
  }
  credit() {
    return this.slot.admin.state === 'on' ? this.boundaries : undefined
  }
  /** Credit rows for the export while 행정구역 is on. */
  creditRows(): [string, string][] {
    return this.credit() ? boundaryCredits() : []
  }
  /** The short credit for the export strip: only while 행정구역 is on. */
  creditLine() {
    return this.credit() ? '경계 © 통계청 SGIS (vuski/admdongkor, CC BY 4.0)' : ''
  }
  async set(id: LayerId, on: boolean) {
    const s = this.slot[id]
    const token = ++s.token
    if (on && this.broken) {
      // After a frame exception the layers do not come back: no fade, no hidden buildings.
      s.state = 'error'
      this.emit()
      throw new LayersStopped()
    }
    if (!on) {
      s.state = 'off'
      s.target = 0
      this.emit()
      return
    }
    if (!s.ribbon) {
      s.state = 'loading'
      this.emit()
      try {
        await (this.pending[id] ??= this.build(id).finally(() => delete this.pending[id]))
      } catch (e) {
        if (token === s.token) {
          s.state = 'error'
          this.emit()
        }
        throw e
      }
      if (token !== s.token) return
      const mesh = (s as Slot).ribbon?.mesh
      if (!mesh) return
      try {
        await this.compile(mesh)
      } catch (e) {
        // A ribbon that does not compile must not stay for the next press.
        this.drop(s)
        if (token === s.token) {
          s.state = 'error'
          this.emit()
        }
        throw e
      }
      if (token !== s.token) return
    }
    // The lines are lifted over the furniture of their own ways before they show (the buildings are not
    // part of that: they fade out). Anything that fails here belongs to the layer: it turns to error,
    // and the press that started it hears of it.
    if (s.state !== 'loading') {
      s.state = 'loading'
      this.emit()
    }
    try {
      this.occluders.mark(performance.now(), true)
      while (!this.clear(s)) {
        await tick()
        // Switched off, pressed again or aborted meanwhile: the scan is not wanted any more.
        if (token !== s.token || this.broken) return
      }
      if (token !== s.token) return
      this.ghost.engage()
      this.occluders.mark(performance.now(), true)
    } catch (e) {
      if (token === s.token) {
        s.state = 'error'
        s.target = 0
        this.emit()
      }
      throw e
    }
    s.state = 'on'
    s.target = 1
    this.refreshLabels()
    this.emit()
  }
  /**
   * Compile the layer shaders now. A failure then belongs to the layer (it turns to error) and does not
   * reach the global shader handler, which would replace the whole screen with the fallback.
   * three reports a shader error on the first draw that uses the program, not in compileAsync, so the
   * temporary handler is set only around the synchronous 1 px draw, with no await in between: two
   * layers turned on together can never see each other's handler or lose the global one.
   */
  private async compile(mesh: T.Object3D) {
    const { renderer, c } = this.ctx
    const stopped = () => new Error('지도 레이어 셰이더를 만들지 못함: ' + this.shaderLog)
    if (this.shaderLog) throw stopped()
    await renderer.compileAsync(this.lines, c.active)
    await renderer.compileAsync(this.ground.scene, c.active)
    // A failed program stays in three's cache and is not reported again: once it failed, every later
    // press fails the same way until the page is reloaded.
    if (this.shaderLog) throw stopped()
    const debug = renderer.debug
    const handler = debug.onShaderError
    let log = ''
    debug.onShaderError = (gl, program, vertex, fragment) => {
      log = [gl.getProgramInfoLog(program), gl.getShaderInfoLog(vertex), gl.getShaderInfoLog(fragment)]
        .filter(Boolean)
        .join('\n')
      if (!log) log = 'shader'
    }
    // Ribbons stay hidden until their fade starts, and a shader is checked at its first draw: show them
    // and draw once into a 1 px target, so a failure comes out here.
    const shown = mesh.visible
    const target = new T.WebGLRenderTarget(1, 1)
    const prev = {
      target: renderer.getRenderTarget(),
      auto: renderer.autoClear,
      reset: renderer.info.autoReset,
    }
    try {
      mesh.visible = true
      renderer.autoClear = false
      renderer.info.autoReset = false
      renderer.setRenderTarget(target)
      renderer.render(this.ground.scene, c.active)
      renderer.render(this.lines, c.active)
    } finally {
      debug.onShaderError = handler
      renderer.setRenderTarget(prev.target)
      renderer.autoClear = prev.auto
      renderer.info.autoReset = prev.reset
      mesh.visible = shown
      target.dispose()
    }
    if (log) {
      this.shaderLog = log
      throw stopped()
    }
  }
  /**
   * Scan a slice of the static solids for the lines of a layer; true when the layer's lines are final.
   * The swap of the lines takes a frame of its own (`swap` false: not in this frame), and sets `dirty`:
   * a still view with the sim paused is painted again.
   */
  private clear(s: Slot, ms = SLICE.load, swap = true) {
    const { field, base, ribbon } = s
    if (!field || !base || !ribbon) return true
    const done = field.step(this.occluders.statics(), ms)
    if (field.dirty && done) {
      if (!swap) return false
      ribbon.replace(field.lifted(base))
      this.swapped = true
      this.dirty = true
    }
    return done
  }
  private drop(s: Slot) {
    s.field = s.base = undefined
    if (!s.ribbon) return
    this.lines.remove(s.ribbon.mesh)
    s.ribbon.dispose()
    s.ribbon = undefined
  }
  private async build(id: LayerId) {
    const { data } = this.ctx
    let strokes: Stroke[] = [],
      labels: Label[] = []
    if (id === 'roads') strokes = roadStrokes(data)
    else if (id === 'transit') ({ strokes, labels } = transitStrokes(data))
    else {
      const b = (this.boundaries ??= await loadBoundaries())
      strokes = adminStrokes(b, data.height)
      this.ground.setRegions(regions(b))
      labels = b.admin.map((u) => ({
        id: 'ad:' + u.code,
        kind: 'admin',
        text: u.name,
        anchors: u.labels,
      }))
      labels.push(
        ...b.legal.map((u) => ({
          id: 'lg:' + u.code,
          kind: 'legal' as const,
          text: u.name,
          anchors: u.labels,
        })),
      )
    }
    const s = this.slot[id]
    this.drop(s)
    s.base = strokes
    s.field = new Field(strokes, (this.bands ??= medianBands(data)))
    s.ribbon = new Ribbon(strokes)
    s.ribbon.mesh.renderOrder = LAYERS.indexOf(id)
    s.labels = labels
    this.lines.add(s.ribbon.mesh)
  }
  private refreshLabels() {
    const list: Label[] = []
    for (const id of LAYERS) {
      const s = this.slot[id]
      if (s.ribbon && s.target > 0 && s.labels) list.push(...s.labels)
    }
    this.labels.set(list)
  }
  /** Fades and names, once per frame before the paint test. */
  sync() {
    const now = performance.now()
    const dt = now - this.last
    this.last = now
    this.stepped = false
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
    for (const id of LAYERS) {
      const s = this.slot[id]
      if (s.value === s.target) continue
      const ms = s.target > s.value ? FADE_MS.on : FADE_MS.off
      const step = reduce ? 1 : dt / ms
      s.value = toward(s.value, s.target, step)
      this.stepped = true
      if (s.value === s.target && s.target === 0) this.refreshLabels()
    }
    // Solids that load later: the mark brings them in (a still view paints again when it changed), and the
    // lines are lifted over them in slices, one swap of lines per frame.
    const night = this.ctx.world.lamps.night.value
    if (
      Math.abs(night - this.nightSent) >= 0.004 ||
      (night !== this.nightSent && (night === 0 || night === 1))
    ) {
      this.nightSent = night
      for (const f of this.onNight) f(night)
    }
    this.swapped = false
    if (LAYERS.some((id) => this.slot[id].target > 0) && this.occluders.mark(now)) this.dirty = true
    for (const id of LAYERS)
      if (this.slot[id].target > 0 && !this.clear(this.slot[id], SLICE.frame, !this.swapped)) break
    const want = LAYERS.some((id) => this.slot[id].target > 0) ? 1 : 0
    const gstep = reduce ? 1 : dt / FADE_MS.ghost
    const g = toward(this.ghostValue, want, gstep)
    if (g !== this.ghostValue) this.stepped = true
    this.ghostValue = g
    if (!want && this.ghostValue === 0) this.ghost.release()
    const any = this.any()
    this.labels.opacity(any ? 1 : 0)
    if (any) {
      const { c } = this.ctx
      this.ctx.renderer.getSize(this.size)
      this.labels.update(c.active, this.size.x, this.size.y, now, this.figures())
    }
  }
  /** Screen boxes of the people close to the camera while walking: no name may sit on a figure. */
  private figures(): Rect[] {
    const { c, world, explorer } = this.ctx
    if (explorer?.mode !== 'walk') return []
    c.active.updateMatrixWorld()
    const cam = c.active.position
    const out: Rect[] = []
    for (const v of world.crowd.visible) {
      if (!v.shown || v.position.distanceToSquared(cam) > NEAR * NEAR) continue
      const { x, y, z } = v.position
      const head = this.point.set(x, y + 1.9 * v.walker.scale, z).project(c.active)
      if (head.z > 1) continue
      const tx = (head.x * 0.5 + 0.5) * this.size.x
      const ty = (-head.y * 0.5 + 0.5) * this.size.y
      const foot = this.point.set(x, y, z).project(c.active)
      if (foot.z > 1) continue
      const fy = (-foot.y * 0.5 + 0.5) * this.size.y
      const half = Math.abs(fy - ty) * 0.3 + 4
      out.push([tx - half, Math.min(ty, fy) - 4, tx + half, Math.max(ty, fy) + 4])
    }
    return out
  }
  /** Paint the layers over the model; call right after the main render. */
  draw(renderer: T.WebGLRenderer, cam: T.Camera) {
    this.dirty = false
    if (!this.any()) return
    const night = this.ctx.world.lamps.night.value
    const roads = this.slot.roads.target > 0
    const admin = this.slot.admin
    const dpr = renderer.getPixelRatio()
    renderer.getDrawingBufferSize(this.res)
    const phone = isPhone() ? 0.85 : 1
    for (const id of LAYERS) this.slot[id].ribbon?.set(this.res, dpr, phone, night, this.slot[id].value)
    const prev = { auto: renderer.autoClear, reset: renderer.info.autoReset }
    renderer.autoClear = false
    renderer.info.autoReset = false
    try {
      this.ground.sync()
      const wash = this.ghostValue * (0.3 + 0.05 * night)
      this.ground.update(night, admin.value * tintAlpha(night, roads), wash)
      if (admin.value > 0.002 || wash > 0.002) renderer.render(this.ground.scene, cam)
      this.ghost.draw(renderer, this.ctx.world.scene, cam, this.ghostValue, night)
      // Lines stay over vegetation at every height; the terrain, the tower and every other solid mesh
      // of the main pass (`Occluders`) hide them.
      renderer.clearDepth()
      renderer.render(this.ground.depth, cam)
      this.occluders.draw(renderer, this.ctx.world.scene, cam, performance.now())
      renderer.render(this.lines, cam)
    } finally {
      renderer.autoClear = prev.auto
      renderer.info.autoReset = prev.reset
    }
  }
  /** Names for the PNG export. */
  paint(ctx: CanvasRenderingContext2D, k: number) {
    if (!this.any()) return
    this.labels.paint(ctx, k)
  }
}
