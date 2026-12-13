import * as T from 'three'
import type { Data } from '../model'
import { makeLand } from './land'
import { forest } from './trees'
import { horizon } from './horizon'
import { detailTiles } from './tiles'
import { grounds } from './grounds'
import { recoveryCentre } from './plant'
import { tower } from './tower'
import { architecture } from './architecture'
import { railway } from './railway'
import { createTrain } from './train'
import { TrainRun } from '../sim/train'
import { Simulation } from '../sim/path'
import { streets, lots } from './transport'

export function buildWorld(data: Data, low: boolean) {
  const scene = new T.Scene()
  const beyond = horizon(scene, data.height, low)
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
  const tracks = data.mobility.paths.filter((r) => r.mode === 'rail')
  const station = railway(scene, tracks, data.height, low)
  const train = station ? createTrain(scene, new TrainRun(tracks[0])) : null
  const sim = new Simulation((dt) => {
    train?.run.tick(dt)
  })
  const buildings = new T.Group()
  buildings.name = 'city'
  scene.add(buildings)
  const facades = architecture(buildings, data.city.buildings)
  const landmark = tower(scene, data.tower)
  const tiles = detailTiles(scene, data, low)
  const plant = recoveryCentre(scene)
  grounds(scene, data, plant.group, plant.entry)
  const trees = forest(scene, data.trees, low)
  return {
    tiles,
    beyond,
    scene,
    sky,
    sun,
    terrain,
    buildings,
    trees,
    facades,
    landmark,
    plant,
    station,
    train,
    sim,
  }
}
export type World = ReturnType<typeof buildWorld>
