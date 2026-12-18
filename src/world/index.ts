import { eastDistrict } from './east'
import { schoolDistrict } from './schools'
import { seoksanWater } from './seoksanWater'
import { musicPark } from './musicPark'
import { stationDistrict } from './market'
import * as T from 'three'
import type { Data } from '../model'
import { reservePlaza } from './toll'
import { residentFacility } from './resident'
import { parks } from './parks'
import { overhead } from './overhead'
import { illumination } from './illumination'
import { lampField } from './night'
import { meadow } from './meadow'
import { makeLand } from './land'
import { forest } from './trees'
import { waterside } from './reeds'
import { crestShrubs } from './crestShrubs'
import { horizon } from './horizon'
import { detailTiles } from './tiles'
import { grounds } from './grounds'
import { recoveryCentre } from './plant'
import { tower } from './tower'
import { architecture } from './architecture'
import { yangsanLine } from './yangsanLine'
import { railway } from './railway'
import { residences } from './housing'
import { createTrain } from './train'
import { TrainRun } from '../sim/train'
import { Simulation } from '../sim/path'
import { Traffic } from '../sim/traffic'
import { pedestrians } from './pedestrians'
import { cars } from './vehicles'
import { streetKit } from './streetkit'
import { Obstacles } from './collision'
import { leveeWorks } from './leveeWorks'
import { streets, lots } from './transport'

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
  // A data error in the traffic model must not take the diorama down: start without traffic, as for a
  // mobility file that cannot be read, and let the retry control reload the routes.
  let traffic: Traffic
  try {
    traffic = new Traffic(data.mobility)
  } catch (e) {
    console.error('교통 모형을 만들지 못함', e)
    data.mobility = { paths: [], junctions: [], signals: [], entries: [] }
    traffic = new Traffic(data.mobility)
  }
  const terrain = makeLand(scene, data)
  const obstacles = new Obstacles(data)
  reservePlaza(data.city)
  const bikeLights = streets(scene, data.city, data.height, obstacles, terrain.ground)
  lots(scene, data.city, data.height)
  const sports = parks(scene, data.city, data.height, obstacles)
  overhead(scene, data.city.overhead, obstacles)
  const tracks = data.mobility.paths.filter((r) => r.mode === 'rail')
  const station = railway(scene, data.alignment, data.height, low, obstacles)
  const trains = station
    ? tracks.map((t) => {
        const northbound = t.id === 'track-A'
        const run = new TrainRun(t, northbound ? undefined : t.stops[0].sM - 491)
        return createTrain(scene, run, station.gates.get(northbound ? 1 : -1)!)
      })
    : []
  const train = trains[0] ?? null
  const trial = yangsanLine(scene, data.city.yangsanLine, obstacles)
  const railVehicles = [...trains, trial]
  const crowd = pedestrians(scene, data.mobility, low, bikeLights, traffic, data.city.roads)
  const fleet = cars(scene, traffic, data)
  // Place permanent structures before furniture. The lamp clearance
  // queries must see shelter roofs, gates and entrances as well as walls.
  const buildings = new T.Group()
  buildings.name = 'city'
  scene.add(buildings)
  const facades = architecture(buildings, data.city.buildings)
  eastDistrict(buildings, data, obstacles, facades)
  stationDistrict(buildings, data, obstacles, facades)
  schoolDistrict(buildings, data, obstacles, facades)
  const outerHomes = residences(buildings, data, obstacles, facades, low)
  leveeWorks(scene, data, obstacles, terrain.ground)
  const furniture = streetKit(scene, data, traffic, obstacles, low)
  crestShrubs(scene, data, terrain.seasonMix, furniture, low)
  const fountain = musicPark(scene, data, obstacles, low)
  facades.push(...fountain.materials)
  furniture.lamps.push(...sports.lamps, ...fountain.lamps)
  const splash = seoksanWater(scene, data.height, low)
  const lamps = lampField(scene, furniture.lamps, terrain.ground)
  const sim = new Simulation((dt) => {
    for (const metro of railVehicles) metro.run.tick(dt)
    traffic.tick(dt)
  })
  // Without an id the main control offers the first available service.
  // A click must keep its run id, even while detail meshes are loading.
  const findTrain = (id = '') =>
    // Only a direct selection of the test vehicle may leave Line 2.
    (id ? railVehicles : trains).find((t) => (!id || t.run.id === id) && t.run.canFollow(sim.alpha))
  const landmark = tower(scene, data.tower)
  const tiles = detailTiles(scene, data, low)
  const plant = recoveryCentre(scene, data.city.buildings, low, obstacles)
  grounds(scene, data, plant.group, plant.entry)
  const trees = forest(scene, data.trees, low)
  const beyond = horizon(
    scene,
    data.height,
    terrain,
    low,
    data.city.yangsanLine,
    trees.extend,
    outerHomes,
  )
  beyond.group.add(trial.extension)
  return {
    sports,
    fountain,
    splash,
    resident: residentFacility(buildings, obstacles),
    meadow: meadow(scene, data, terrain.seasonMix, low),
    waterside: waterside(scene, data, terrain, low),
    obstacles,
    traffic,
    fleet,
    crowd,
    furniture,
    lamps,
    illuminate: illumination(scene, data.city, lamps.resolution, lamps.night),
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
    trains,
    trial,
    railVehicles,
    findTrain,
    sim,
  }
}
export type World = ReturnType<typeof buildWorld>
