import * as T from 'three'
import type { Data, Point } from '../model'
import { Batch, surface } from './batch'
import { buildingKit } from './buildingKit'
import type { Obstacles } from './collision'
import type { Lamp } from './night'
import { at, axis, back, court, lip } from './musicSite'
import { pavers } from './transport'
import { controlHouse, gazebo } from './musicHall'
import { playGarden, shadeSeats, playLamp, panel } from './musicGarden'
import { parkedCycles } from './parkedCycles'
import { fountainShow } from './fountainShow'

export function musicPark(parent: T.Scene, data: Data, obs: Obstacles, low: boolean) {
  const materials: T.MeshPhongMaterial[] = []
  const lamps: Lamp[] = []
  const k = buildingKit(data.height, obs)
  const { solid, lights } = k
  const tiles = new Batch(),
    fine = new Batch()
  const p = new T.Group()
  p.name = 'music-park'
  parent.add(p)
  const add = (u: number, v: number, h: number, w: number, d: number, c: number) => {
    tiles.box(...at(u, h - 0.287, v), w, 0.574, d, c, axis)
  }
  // Open terrace running to the white awning, separated from the pool
  // by a semicircular, three-step brick stage.
  add(-0.818, 15.736, 0, 73.384, 38.4, 0xccc3b0)
  add(-28.688, 35.734, -0.013, 16.24, 2.342, 0xbfb9a6)
  add(-37.568, -10.283, -0.039, 4.621, 20.343, 0xc8beab)
  add(37.122, -11.236, -0.051, 3.115, 17.21, 0xc2bfac)
  add(-42.41, 2, -0.045, 13.084, 13.271, 0xbd9474)
  add(-46.36, 17.93, -0.036, 13.882, 21.09, 0xc1b79a)
  add(-0.252, 37.462, -0.018, 42.16, 7.105, 0xb3ac9a)
  for (const u of [-29.54, -12.667, 12.667, 29.54]) {
    tiles.line(at(u, 0.009, 0.51), at(u, 0.009, 34.35), 0.238, 0, 0x9f9585)
  }
  for (const v of [8.42, 21.67, 28.046])
    tiles.line(at(-37, 0.007, v), at(35.44, 0.007, v), 0.203, 0, 0xb8ae9e)
  for (const [r, h, c] of [
    [11.15, 0.057, 0xc6c0af],
    [10.45, 0.114, 0xe2ddcb],
    [9.76, 0.165, 0xbbb49c],
    [court.stageRadius, 0.181, 0xbc765c],
    [8.75, 0.185, 0x9d5d49],
    [8.32, 0.19, 0xba7357],
  ]) {
    tiles.cylinder(...at(0, h - 0.084, 0), r, 0.084, c, 120)
  }
  // The bright part of the plaza is the north basin. No walking surface
  // crosses this cut. The apron between the curved coping and the stage
  // is tessellated on the same sample points as the rails.
  const width = 34.39
  const edge = (u: number, v: number, h = 0) => at(u, h, v)
  const border = (a: Point, b: Point) => {
    const down = (p: Point): Point => [p[0], p[1] - 0.946, p[2]]
    solid.line(a, b, 0.469, 0.128, 0xd5d3cb)
    solid.quad(a, b, down(b), down(a), 0xa1bfbc)
    obs.add('pool-rail', a, b, 0.162, -0.346, 1.08)
  }
  const water = new Batch()
  // Denser angular samples avoid an abrupt kink at the two tangencies.
  const xs = Array.from({ length: 15 }, (_, j) => -width + ((width - 13.116) * j) / 15)
  xs.push(...Array.from({ length: 25 }, (_, j) => -13.116 * Math.cos((j * Math.PI) / 24)))
  xs.push(
    ...xs
      .slice(0, 15)
      .reverse()
      .map((x) => -x),
  )
  for (let i = 0; i < xs.length - 1; i++) {
    const u = xs[i],
      v = xs[i + 1]
    const a = edge(u, lip(u)),
      q = edge(v, lip(v)),
      z = edge(u, back(u)),
      r = edge(v, back(v))
    const extra = (p: Point, h: number): Point => [p[0], p[1] + h, p[2]]
    tiles.quad(a, at(u, 0, -3.462), at(v, 0, -3.462), q, 0xc3b8a3, 1)
    const color = 0xc4c2b7
    tiles.quad(z, at(u, 0, back(u) - 1.527), at(v, 0, back(v) - 1.527), r, color, 1)
    for (const [p1, p2] of [
      [a, q],
      [r, z],
    ]) {
      border(p1, p2)
      panel(extra(p1, 0.127), extra(p2, 0.127), solid, fine, i)
    }
    // Narrow slit, reflected paths and visible inlets inside the basin.
    water.quad(extra(a, -0.312), extra(q, -0.312), extra(r, -0.312), extra(z, -0.312), 0x389393)
    solid.line(extra(a, -0.045), extra(q, -0.045), 0.739, 0.069, 0x7b7972)
  }
  for (const s of [-1, 1]) {
    for (let j = 0; j < 11; j++) {
      const side = (i: number, y = 0) =>
        at(width * s, y, back(width) + ((lip(width) - back(width)) * i) / 11)
      border(side(j), side(j + 1))
      panel(side(j, 0.127), side(j + 1, 0.127), solid, fine, j)
    }
    add(
      s * (width + 0.647),
      (back(width) + lip(width)) / 2,
      -0.021,
      1.687,
      lip(width) - back(width) + 2.01,
      0xb3afa0,
    )
  }
  // A low masonry and glass booth, octagonal pavilion, small playground
  // and spectator seats are distinct structures in the municipal photos.
  const office = data.city.buildings.find((b) => b.id === '893847738')!
  controlHouse(k, office)
  gazebo(solid, fine, lights)
  playGarden(solid, fine)
  shadeSeats(solid, fine, obs)
  for (const [u, v] of [
    [-35, 1.08],
    [33.18, 4.63],
    [-30.746, 30.26],
    [32.578, 25.328],
    [31.453, -24.259],
    [-28.653, -25.164],
    [0, -32.138],
    [-50.8, 4.7],
    [-61.3, -5.6],
    [-79.82, 16.74],
  ]) {
    const [x, , z] = at(u, 0, v)
    const y = data.height(x, z)
    const lamp = playLamp(x, z, Math.max(y, court.ground - 0.22), solid, lights)
    lamps.push(lamp)
    obs.add('park-lamp', at(u - 0.05, 0, v), at(u + 0.05, 0, v), 0.126, -0.243, 3.769)
  }
  k.finish(p, 'fountain', materials)
  tiles.add(p, pavers(true), 'music-terrace', false)
  const rail = fine.add(p, surface(), 'music-rail', false)
  const slots = [21.77, 23.017, 23.629, 25.592, 26.826].map((x, i) => {
    const pose = new T.Object3D()
    pose.position.set(...at(x, 0.006, 32.922))
    pose.rotation.set(0.037 * (i % 2 ? 1 : -1), -axis - Math.PI / 2 + 0.036 * Math.sin(i), 0)
    pose.updateMatrix()
    return pose.matrix
  })
  const bikes = parkedCycles(slots, low, 'park-bicycles')
  p.add(bikes)
  const show = fountainShow(p, water, low)
  const origin = new T.Vector3(...at(0, 0, -8))
  return {
    lamps,
    materials,
    show,
    update(
      camera: T.Camera,
      center: T.Vector3,
      width: number,
      lite: boolean,
      seconds: number,
      night: number,
      active: boolean,
    ) {
      const ortho = (camera as T.OrthographicCamera).isOrthographicCamera
      const dist = ortho
        ? Math.max(width, origin.distanceTo(center) * 0.68)
        : origin.distanceTo(camera.position)
      rail.visible = dist < (lite ? 152 : 284)
      bikes.visible = rail.visible
      show.update(dist, lite, seconds, night, active)
    },
  }
}
