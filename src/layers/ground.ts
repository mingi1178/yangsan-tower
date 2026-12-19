import * as T from 'three'
import { BOARD, TINT, TINT_ALPHA, TINT_FALLBACK, WASH_DAY, rgb } from './style'

export interface Region {
  name: string
  rings: number[][][]
}
const SIZE = 1024
/** The board painted by unit: a texture sampled by world x and z. */
export function regionTexture(regions: Region[]) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  const g = canvas.getContext('2d')!
  g.fillStyle = '#' + TINT_FALLBACK.toString(16)
  g.fillRect(0, 0, SIZE, SIZE)
  for (const r of regions) {
    g.fillStyle = '#' + (TINT[r.name] ?? TINT_FALLBACK).toString(16).padStart(6, '0')
    for (const ring of r.rings) {
      g.beginPath()
      ring.forEach(([x, z], i) =>
        g[i ? 'lineTo' : 'moveTo'](
          (x + BOARD) * (SIZE / (2 * BOARD)),
          (z + BOARD) * (SIZE / (2 * BOARD)),
        ),
      )
      g.closePath()
      g.fill()
    }
  }
  const tex = new T.CanvasTexture(canvas)
  tex.flipY = false
  tex.colorSpace = T.NoColorSpace
  return tex
}
const NIGHT_WASH = rgb(0x0a1522)
/** Copies of the ground, water and (for depth) the opaque tower that draw a wash and the unit tints. */
export class Ground {
  readonly scene = new T.Scene()
  readonly depth = new T.Scene()
  private material: T.ShaderMaterial
  private depthMaterial = new T.MeshBasicMaterial({ colorWrite: false })
  private sources: [T.Mesh, T.Mesh][] = []
  private hasSource = new Set<T.Object3D>()
  private region = new T.Texture()
  constructor(terrain: T.Object3D[], water: T.Object3D | undefined, tower: T.Object3D | undefined) {
    this.material = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -4,
      uniforms: {
        uRegion: { value: this.region },
        uTint: { value: 0 },
        uWash: { value: 0 },
        uNight: { value: 0 },
        uWashDay: { value: new T.Vector3(...WASH_DAY) },
        uWashNight: { value: new T.Vector3(...NIGHT_WASH) },
      },
      vertexShader: `varying vec2 vXZ;
        void main() {
          vec4 w = modelMatrix * vec4(position, 1.0);
          vXZ = w.xz;
          gl_Position = projectionMatrix * viewMatrix * w;
        }`,
      fragmentShader: `uniform sampler2D uRegion; uniform float uTint, uWash, uNight; uniform vec3 uWashDay, uWashNight;
        varying vec2 vXZ;
        void main() {
          vec2 uv = (vXZ + ${BOARD.toFixed(1)}) / ${(2 * BOARD).toFixed(1)};
          bool inside = uv.x >= 0.0 && uv.x <= 1.0 && uv.y >= 0.0 && uv.y <= 1.0;
          float at = inside ? uTint : 0.0;
          float aw = inside ? uWash : 0.0;
          float a = aw + at * (1.0 - aw);
          if (a <= 0.001) discard;
          vec3 tint = texture2D(uRegion, clamp(uv, 0.0, 1.0)).rgb;
          vec3 wash = mix(uWashDay, uWashNight, uNight);
          gl_FragColor = vec4((wash * aw + tint * at * (1.0 - aw)) / a, a);
        }`,
    })
    for (const m of [...terrain, ...(water ? [water] : [])])
      this.proxy(m as T.Mesh, this.material, this.scene)
    for (const m of terrain) {
      this.proxy(m as T.Mesh, this.depthMaterial, this.depth)
      this.hasSource.add(m)
    }
    if (tower)
      tower.traverse((o) => {
        const m = o as T.Mesh
        if (!m.isMesh) return
        const mat = m.material as T.Material
        if (Array.isArray(mat) || mat.transparent || (mat as T.MeshStandardMaterial).alphaTest > 0)
          return
        const dm = new T.MeshBasicMaterial({ colorWrite: false, side: mat.side })
        this.proxy(m, dm, this.depth)
        this.hasSource.add(m)
      })
  }
  private proxy(src: T.Mesh, material: T.Material, into: T.Scene) {
    const p = new T.Mesh(src.geometry, material)
    p.matrixAutoUpdate = false
    p.frustumCulled = false
    p.renderOrder = -1
    into.add(p)
    this.sources.push([src, p])
  }
  /** True for a mesh whose depth this class already draws. */
  has(m: T.Object3D) {
    return this.hasSource.has(m)
  }
  /** Follow the real meshes (the tower and the ground never move, but keep it exact). */
  sync() {
    for (const [s, p] of this.sources) {
      s.updateWorldMatrix(true, false)
      p.matrix.copy(s.matrixWorld)
      p.matrixWorldNeedsUpdate = true
    }
  }
  setRegions(regions: Region[]) {
    this.region.dispose()
    this.region = regionTexture(regions)
    this.material.uniforms.uRegion.value = this.region
  }
  update(night: number, tint: number, wash: number) {
    const u = this.material.uniforms
    u.uNight.value = night
    u.uTint.value = tint
    u.uWash.value = wash
  }
  dispose() {
    this.region.dispose()
    this.material.dispose()
    this.depthMaterial.dispose()
  }
}
export const tintAlpha = (night: number, roads: boolean) => {
  if (night > 0.5) return roads ? TINT_ALPHA.nightRoads : TINT_ALPHA.night
  return roads ? TINT_ALPHA.dayRoads : TINT_ALPHA.day
}
