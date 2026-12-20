import * as T from 'three'
import type { World } from './index'
import type { Explorer } from '../view/explore'
import type { Environment } from './environment'

/**
 * Project a low resolution view of the far bank onto the river. The reflected
 * eye is never selected for controls or picking. Its draw list contains no
 * water, underground terrain, tile details, or UI. Furniture and mountains
 * are shared with the main scene. No second copy of city geometry is stored.
 */
export function riverReflection(
  r: T.WebGLRenderer,
  w: World,
  day: Environment,
  e: Explorer,
  low: boolean,
) {
  const mirror = w.terrain.mirror,
    flip = new T.Matrix4().makeScale(1, -1, 1)
  const reflect = flip.clone().setPosition(0, 2 * w.terrain.plane.position.y, 0)
  const camera = new T.PerspectiveCamera()
  camera.layers.set(2)
  camera.matrixAutoUpdate = false
  const target = new T.WebGLRenderTarget(1, 1, { depthBuffer: true })
  const include = (item?: T.Object3D) =>
    item?.traverse((o) => {
      if (!o.userData.skipMirror) o.layers.enable(2)
    })
  include(w.sky)
  include(w.sun)
  include(w.plant.lobby.downlight)
  include(w.buildings)
  include(w.landmark.group)
  include(w.plant.group)
  include(w.plant.utilities)
  for (const t of w.railVehicles) include(t.group)
  include(w.station?.station)
  for (const n of [
    'paired-viaduct',
    'bridges',
    'road-hardware',
    'road-lights',
    'streetlight-glow',
    'architectural-light',
    'river-benches',
    'waterside-green',
  ])
    include(w.scene.getObjectByName(n))
  const last = new T.Matrix4()
  let prepared = false,
    stamp = -1,
    previous = NaN,
    season = -1
  const metrics = { calls: 0, triangles: 0 }
  const update = (now: number, lite: boolean) => {
    const c = e.c.perspective
    const active =
      !lite &&
      e.c.active === c &&
      (e.mode === 'deck' ||
        (e.mode === 'drone' && e.drone.altitude < 550) ||
        e.mode === 'tour' ||
        (e.mode === 'walk' &&
          (e.pedestrian !== undefined || (!e.walker.lobby && !e.walker.resident))) ||
        e.mode === 'rail')
    mirror.reflectStrength.value = active ? 1 : 0
    metrics.calls = metrics.triangles = 0
    if (!active) {
      stamp = -1
      return
    }
    if (!prepared) {
      include(w.beyond.group)
      prepared = true
    }
    const pw = low ? 368 : 650
    const x = Math.round(pw * Math.min(1, c.aspect)),
      y = Math.round(pw * Math.min(1, 1 / c.aspect))
    const moved = !last.equals(c.matrixWorld) || camera.aspect !== c.aspect || c.fov !== camera.fov
    if (stamp >= 0 && season === day.season && Math.abs(day.minute - previous) < 1) {
      if (!moved && (w.sim.paused || now - stamp < 240)) return
      if (moved && now - stamp < (low ? 105 : 76)) return
    }
    target.setSize(x, y)
    last.copy(c.matrixWorld)
    stamp = now
    previous = day.minute
    season = day.season
    camera.matrix.multiplyMatrices(reflect, c.matrixWorld).multiply(flip)
    camera.updateMatrixWorld(true)
    camera.aspect = c.aspect
    camera.near = c.near
    camera.far = c.far
    camera.fov = c.fov
    camera.zoom = 0.89
    camera.updateProjectionMatrix()
    mirror.reflectTransform.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    mirror.reflectMap.value = target.texture
    mirror.reflectNight.value = day.lights
    const shadow = r.shadowMap.needsUpdate
    const fullHeight = w.lamps.resolution.value
    // Point size is expressed in render pixels. The reflection target
    // is deliberately smaller, particularly in portrait on a dense screen.
    w.lamps.resolution.value = y
    // The main draw owns shadow refreshes, avoiding a truncated shadow atlas.
    r.shadowMap.needsUpdate = false
    const prior = r.getRenderTarget()
    try {
      r.setRenderTarget(target)
      r.render(w.scene, camera)
      metrics.calls = r.info.render.calls
      metrics.triangles = r.info.render.triangles
    } finally {
      r.setRenderTarget(prior)
      w.lamps.resolution.value = fullHeight
      r.shadowMap.needsUpdate = shadow
    }
  }
  return {
    update,
    metrics,
    invalidate: () => (stamp = -1),
    release() {
      mirror.reflectMap.value = null
      mirror.reflectStrength.value = 0
      target.setSize(1, 1)
      stamp = -1
    },
  }
}
