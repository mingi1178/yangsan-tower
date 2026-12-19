import * as T from 'three'
import { rgb } from './style'

/** Layer bit that only the ghost pass sees. */
export const GHOST = 7
const BITS = (1 << 0) | (1 << 2)
const DAY = new T.Color(...rgb(0xe6ecea))
const NIGHT = new T.Color(...rgb(0x223449))
const EMBER = new T.Color(0xffc98a)
type Faded = T.Object3D & { material?: T.Material | T.Material[] }
const plain = (m: T.Material) =>
  !m.transparent &&
  (m as T.MeshStandardMaterial).alphaTest === 0 &&
  m.blending === T.NormalBlending &&
  ((m as T.MeshLambertMaterial).isMeshLambertMaterial ||
    (m as T.MeshPhongMaterial).isMeshPhongMaterial ||
    (m as T.MeshStandardMaterial).isMeshStandardMaterial)

/**
 * Buildings turn into pale ghosts while a map layer is on. The real meshes leave the main pass and the
 * shadow and reflection passes (layer bits), and a second pass draws the opaque ones as one translucent
 * material. Turning it off writes the saved layer masks back, so nothing is left behind.
 */
export class Ghost {
  private saved = new Map<T.Object3D, number>()
  private material = new T.MeshLambertMaterial({
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    opacity: 0,
  })
  private active = false
  constructor(
    private roots: () => (T.Object3D | undefined)[],
    lit: T.Object3D[],
    private after: () => void,
  ) {
    for (const o of lit) o.layers.enable(GHOST)
  }
  get on() {
    return this.active
  }
  /** Take the buildings out of the main passes. */
  engage() {
    if (this.active) return
    this.active = true
    for (const root of this.roots())
      root?.traverse((o) => {
        const f = o as Faded
        if (!(f as T.Mesh).isMesh && !(f as T.Line).isLine && !(f as T.Points).isPoints) return
        this.saved.set(o, o.layers.mask)
        o.layers.mask &= ~BITS
        const m = f.material
        const list = Array.isArray(m) ? m : m ? [m] : []
        if (list.length && list.every(plain) && (f as T.Mesh).isMesh) o.layers.enable(GHOST)
      })
    this.after()
  }
  /** Put every layer mask back exactly as it was. */
  release() {
    if (!this.active) return
    this.active = false
    for (const [o, mask] of this.saved) o.layers.mask = mask
    this.saved.clear()
    this.after()
  }
  /** Draw the ghosts; `value` is the fade (0..1) and `night` the lamp level. */
  draw(renderer: T.WebGLRenderer, scene: T.Scene, cam: T.Camera, value: number, night: number) {
    if (!this.active || value <= 0.002) return
    const m = this.material
    m.color.copy(DAY).lerp(NIGHT, night)
    m.opacity = (0.16 + 0.01 * night) * value
    m.emissive.copy(EMBER).multiplyScalar(0.12 * night)
    const mask = cam.layers.mask,
      shadow = renderer.shadowMap.needsUpdate,
      auto = scene.matrixWorldAutoUpdate
    cam.layers.mask = 1 << GHOST
    scene.overrideMaterial = m
    scene.matrixWorldAutoUpdate = false
    renderer.shadowMap.needsUpdate = false
    try {
      renderer.render(scene, cam)
    } finally {
      cam.layers.mask = mask
      scene.overrideMaterial = null
      scene.matrixWorldAutoUpdate = auto
      renderer.shadowMap.needsUpdate = shadow
    }
  }
  dispose() {
    this.release()
    this.material.dispose()
  }
}
