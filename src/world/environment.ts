import * as T from 'three'
import { Day, solar } from '../sim/sun'
import type { Cameras } from '../view/camera'
import type { Explorer } from '../view/explore'
import type { World } from './index'
import { clamp, ink, lerp } from './batch'

const ease = T.MathUtils.smoothstep
const moon = new T.Vector3(0.48, 0.79, -0.36).normalize()
const direction = new T.Vector3()
function gradient(
  out: T.Color,
  dark: number,
  twilight: number,
  afternoon: number,
  dawn: number,
  day: number,
) {
  out.copy(ink(dark)).lerp(ink(twilight), dawn).lerp(ink(afternoon), day)
}

/** Earth, daylight, traffic and show playback each have their own clock. */
export class Environment extends Day {
  private seasonApplied = -1
  private when = NaN
  private shadowTime = NaN
  private radius = 0
  private focus = new T.Vector3()
  private dusk = 0.0
  private copy = new T.Color()
  private gradientElement = document.documentElement
  paper = ['#d9e7eb', '#edf0eb', '#e2e8e7']
  lights = 0
  private palette: 'amber' | 'cyan' = 'amber'
  set towerLights(value: 'amber' | 'cyan') {
    this.palette = value
    this.invalidate()
  }
  get towerLights() {
    return this.palette
  }
  sun = solar(this.season, this.minute)
  constructor(
    private w: World,
    private r: T.WebGLRenderer,
    private c: Cameras,
    private e: Explorer,
  ) {
    super()
  }
  invalidate() {
    this.when = this.shadowTime = NaN
  }
  private sceneLight() {
    const {
      sky,
      sun,
      beyond,
      landmark,
      plant,
      fleet,
      facades,
      railVehicles,
      station,
      furniture,
      lamps,
    } = this.w
    const u = beyond.sky.u
    const a = (this.sun = solar(this.season, this.minute))
    const h = a.altitude
    const dawn = ease(h, -12, -1),
      day = ease(h, -1, 20)
    const night = 1 - ease(h, -4, 3.8)
    const dusk = 1 - ease(h, -11, -1.5)
    this.lights = night
    this.dusk = dusk
    u.sunDirection.value.set(a.x, a.y, a.z)
    u.darkness.value = dusk
    beyond.night.value = night
    beyond.setTime(this.season, this.minute)
    gradient(u.skyTop.value, 0x091224, 0x345997, 0x4386c4, dawn, day)
    gradient(u.haze.value, 0x2f3548, 0xf6ae86, 0xd7e7f2, dawn, day)
    gradient(u.sunColor.value, 0x62789f, 0xffbc79, 0xfff9ea, dawn, day)
    gradient(beyond.fog.color, 0x232938, 0xf2ac87, 0xc6dadd, dawn, day)
    gradient(sky.color, 0x92a5c9, 0xc7d8f4, 0xd9eeff, dawn, day)
    gradient(sky.groundColor, 0x93939f, 0xe8bbb2, 0xe6e5e3, dawn, day)
    sky.intensity = 0.27 + 0.482 * dawn + 0.484 * day
    gradient(sun.color, 0x94b0ed, 0xff9557, 0xfff1dc, dawn, day)
    sun.intensity = 0.46 * dusk + (2 + 0.99 * Math.sqrt(clamp(a.y, 0, 1))) * ease(h, -1.5, 10)
    landmark.night.value = night
    landmark.amber.value = this.palette === 'amber' ? 1 : 0
    landmark.glow.emissiveIntensity = night * 1.83
    landmark.beacons.emissiveIntensity = 0.15 + night * 2.5
    plant.sign.emissiveIntensity = 0.08 + night * 2.12
    plant.wash.value = night
    plant.lobby.revealLight.emissiveIntensity = night * 1.34
    plant.lobby.brand.emissiveIntensity = 0.31 + night * 3.55
    const { glow, downlight, under, panes } = plant.lobby
    glow.emissiveIntensity = 0.1 + night * 3.9
    panes.emissiveIntensity = 0.12 + night * 2.86
    under.emissiveIntensity = 0.075 + night * 0.815
    downlight.intensity = night * 89
    if (station) {
      station.signs.emissiveIntensity = 0.75 + night * 1.28
      station.indoor.emissiveIntensity = 0.19 + night * 0.155
      station.windows.emissiveIntensity = 0.085 + night * 0.94
    }
    for (const train of railVehicles) train.lighting.emissiveIntensity = 0.27 + night * 2.16
    fleet.night.value = night
    this.w.crowd.lighting.emissiveIntensity = 0.075 + 3.35 * night
    this.w.crowd.lights.value = night
    furniture.light.emissiveIntensity = 0.04 + night * 2.28
    lamps.night.value = night
    this.w.illuminate(night)
    this.w.resident(night)
    this.w.sports.glass.emissiveIntensity = 0.132 + night * 0.953
    lamps.glow.visible = night > 0.01
    for (const f of facades) f.emissiveIntensity = night * 1.03
    const sheet = [
      [0x122038, 0xb5bbc9, 0xd9e7eb],
      [0x293c54, 0xead1bd, 0xedf0eb],
      [0x182940, 0xe5c0a3, 0xe2e8e7],
    ]
    for (const [i, [bg, mid, light]] of sheet.entries()) {
      gradient(this.copy, bg, mid, light, dawn, day)
      const value = '#' + this.copy.getHexString()
      if (this.paper[i] !== value) {
        this.paper[i] = value
        this.gradientElement.style.setProperty('--paper-' + i, value)
      }
    }
    this.gradientElement.toggleAttribute('data-night', dawn < 0.65)
  }
  private shadow() {
    const { c, e, w } = this
    const observer = c.active === c.perspective
    const target = observer ? c.perspective.position : c.state.center
    const span = c.state.width
    const radius = observer
      ? e.mode === 'walk'
        ? !e.pedestrian && (e.walker.lobby || e.walker.resident || e.walker.yangju || e.walker.fountain)
          ? 95
          : 204
        : e.mode === 'drive' || e.mode === 'rail'
          ? 285
          : e.mode === 'drone'
            ? clamp(195 + Math.floor(e.drone.altitude / 70) * 135, 195, 1490)
            : e.mode === 'tour'
              ? 545
              : 1050
      : span < 300
        ? 218
        : span < 650
          ? 500
          : span < 1050
            ? 830
            : 1490
    const focus = this.focus
    if (radius === 1490) focus.set(0, 45, 0)
    else focus.set(target.x, clamp(target.y, 10, 96), target.z)
    const { sun } = w
    if (
      Number.isFinite(this.shadowTime) &&
      radius === this.radius &&
      focus.distanceToSquared(sun.target.position) < (radius * 0.23) ** 2 &&
      (Math.abs(this.minute - this.shadowTime) < 1.4 || (this.dusk === 1 && this.shadowTime < 0))
    )
      return
    this.radius = radius
    this.shadowTime = this.dusk === 1 ? -1 : this.minute
    const { x, y, z } = this.sun
    // The artificial fill takes over below the horizon, while direct sunlight
    // fades out. Use a small positive altitude at the horizon to avoid acne.
    direction.set(x, Math.max(0.068, y), z).normalize().lerp(moon, this.dusk).normalize()
    sun.target.position.copy(focus)
    sun.position.copy(focus).addScaledVector(direction, 2810)
    const sh = sun.shadow
    sh.camera.left = sh.camera.bottom = -radius
    sh.camera.right = sh.camera.top = radius
    sh.camera.updateProjectionMatrix()
    const scale = clamp((radius - 95) / (1490 - 95), 0, 1)
    sh.normalBias = lerp(0.025, 0.197, scale)
    sh.bias = -lerp(0.000005, 0.00006, scale)
    sh.radius = lerp(1.92, 1.58, scale)
    this.r.shadowMap.needsUpdate = true
  }
  update(dt: number) {
    this.tick(dt)
    if (this.season !== this.seasonApplied) {
      const s = (this.seasonApplied = this.season)
      this.w.trees.setSeason(s)
      this.w.beyond.dry.value = s === 2 ? 0.45 : s === 3 ? 1 : 0
      this.w.terrain.seasonMix.value.set(s === 2 ? 0.59 : s === 3 ? 1 : 0, s === 0 ? 0.93 : 0)
      this.invalidate()
    }
    if (this.when !== this.minute) {
      this.when = this.minute
      this.sceneLight()
    }
    this.w.lamps.resolution.value = this.r.domElement.height
    this.shadow()
  }
}
