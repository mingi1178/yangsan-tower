import * as T from 'three'
import type { Data } from '../model'
import { makeLand } from './land'
import { forest } from './trees'
import { architecture, tower } from './architecture'
import { streets, railway, lots } from './transport'

export function buildWorld(data: Data, low: boolean) {
  const scene = new T.Scene()
  const sky = new T.HemisphereLight(0xd9eeff, 0xe6e5e3, 1.16)
  const sun = new T.DirectionalLight(0xfff0d9, 3.06)
  sun.position.set(-2080, 2030, 170)
  sun.castShadow = true
  sun.shadow.mapSize.setScalar(low ? 2048 : 4096)
  Object.assign(sun.shadow.camera, {
    near: 500,
    far: 5250,
    top: 1490,
    bottom: -1490,
    left: -1490,
    right: 1490,
  })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.normalBias = 0.2
  sun.shadow.bias = -0.00006
  sun.shadow.radius = 1.58
  scene.add(sky, sun, sun.target)
  const terrain = makeLand(scene, data)
  streets(scene, data.city, data.height)
  lots(scene, data.city, data.height)
  railway(scene, data.mobility.paths, data.height)
  const buildings = new T.Group()
  buildings.name = 'city'
  scene.add(buildings)
  const facades = architecture(buildings, data.city.buildings)
  const glass = tower(scene, data.tower)
  const trees = forest(scene, data.trees)
  return { scene, sky, sun, terrain, buildings, trees, facades, glass }
}
export type World = ReturnType<typeof buildWorld>
