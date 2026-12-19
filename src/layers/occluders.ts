import * as T from 'three'

/** Layer bit that only the occluder depth pass sees (the ghost pass uses 7). */
export const OCCLUDER = 6
/** Layer bit of the solids that are clipped (the subway cars at a tunnel portal): a second depth draw keeps their planes. */
export const CLIPPED = 5

/**
 * What stays out of the depth pass although it is solid:
 *  - vegetation (trees, shrubs, hedges, reeds, planting): lines stay visible over the leaves;
 *  - ground cover that the lines are laid on (road and path surfaces, paint, paving, turf): a line sits
 *    0.15 m above it by design, so it must not hide it;
 *  - the water planes.
 * Noise walls are glazed panels (transparent, so not solid); their posts and low courses are part of the
 * shared `road-hardware` batch and hide lines like the lamps in it.
 */
const VEGETATION_WORDS = new Set([
  'shrub',
  'shrubs',
  'cushion',
  'hedge',
  'hedges',
  'evergreen',
  'planting',
  'reed',
  'reeds',
  'rush',
  'rushes',
  'meadow',
  'grass',
  'forest',
  'tree',
  'trees',
  'bush',
  'bushes',
  'flower',
  'flowers',
])
/** Whole names: the tree crowns (`canopy-12`), the crest cones, and the two plant groups. */
const VEGETATION_NAME = /^(canopy-((mid|near)-)?\d+|cone-\d+-\d+|crest-shrubs|waterside-green)$/
const VEGETATION_KOREAN = /갈대|모래톱|모래섬/
/**
 * True for the name of a plant or of a group of plants. Latin names match as whole words (split at every
 * character that is not a letter), so `streets` and `trunk-streets` are not trees.
 */
export function vegetation(name: string) {
  return (
    VEGETATION_NAME.test(name) ||
    VEGETATION_KOREAN.test(name) ||
    name
      .toLowerCase()
      .split(/[^a-z]+/)
      .some((w) => VEGETATION_WORDS.has(w))
  )
}
const GROUND_COVER = new Set([
  'streets',
  'trunk-streets',
  'pavement',
  'paint',
  'paths',
  'path-verges',
  'park-paths',
  'cycleways',
  'directions',
  'courts',
  'parking-lines',
  'parking-asphalt',
  'parking-kerbs-and-lines',
  'toll-paving',
  'entry-court',
  'paving',
  'service-walk',
  'residential-walks',
  'sports-park',
  'sports-and-courtyards',
  'levee-turf',
  'yangju-court',
  'portal-floor',
  'resident-plaza',
  'splash-floor',
  'music-terrace',
  'bus-road-marking',
  'school-playgrounds',
  'rivers',
  'creek',
  'reed-silt',
  'river-gravel',
])
const CLEAR = 2000

/** A mesh that writes depth in the main pass like a solid: opaque, not cut out, not a shader effect. */
function solid(m: T.Mesh): boolean {
  const list = Array.isArray(m.material) ? m.material : [m.material]
  return (
    list.length > 0 &&
    list.every(
      (x) =>
        !!x &&
        !x.transparent &&
        x.depthWrite &&
        x.alphaTest === 0 &&
        x.opacity >= 1 &&
        !(x as T.ShaderMaterial).isShaderMaterial,
    )
  )
}

const clipping = (m: T.Mesh) =>
  (Array.isArray(m.material) ? m.material : [m.material]).some((x) => !!x?.clippingPlanes?.length)

/**
 * Everything solid in the main pass hides a map line, except vegetation, the ground cover the lines lie
 * on, and the faded buildings (they have left the main pass). The meshes carry one extra layer bit (no
 * pass of the model reads it) and a depth-only pass draws just those before the lines, so the extra cost
 * is one cheap depth draw of the solids in view: one shared material, no colour, no lights, no shadows.
 * A mesh with clipping planes (a subway car cut at a tunnel portal) is drawn in a second depth draw with
 * a depth material that carries the same planes, so its clipped part does not hide anything.
 * The marks are refreshed every two seconds while a layer is on, so meshes that load later, level-of-detail
 * swaps and the faded buildings coming and going are followed.
 */
export class Occluders {
  private material = new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide })
  private clipMaterials = new Map<T.Material, T.MeshBasicMaterial>()
  private marked = -Infinity
  private clipped: T.Mesh[] = []
  /** The solids that stand still and are not faded: what a line has to be lifted over (see `Field`). */
  private fixed: T.Mesh[] = []
  /**
   * `skip` answers true for meshes another depth pass already draws (the terrain and the tower).
   * `moving` lists the roots of what moves (traffic, people, trains), `faded` the roots of what the
   * ghost pass takes out of the main pass (the buildings).
   */
  constructor(
    private root: T.Object3D,
    private skip: (m: T.Mesh) => boolean,
    private moving: () => (T.Object3D | undefined)[] = () => [],
    private faded: () => (T.Object3D | undefined)[] = () => [],
  ) {}
  /** Meshes that hide lines and neither move nor fade: updated by `mark`. */
  statics(): readonly T.Mesh[] {
    return this.fixed
  }
  /**
   * Set the layer bit on the meshes that hide lines and clear it elsewhere. True when a bit or one of the
   * two lists changed (a view that stands still has to be painted again then).
   */
  mark(now: number, force = false) {
    if (!force && now - this.marked < CLEAR) return false
    this.marked = now
    let changed = false
    const moving = new Set(this.moving()),
      faded = new Set(this.faded())
    const clipped: T.Mesh[] = [],
      fixed: T.Mesh[] = []
    const visit = (o: T.Object3D, plant: boolean, still: boolean) => {
      plant ||= vegetation(o.name) || GROUND_COVER.has(o.name)
      still &&= !moving.has(o) && !faded.has(o)
      const m = o as T.Mesh
      if (m.isMesh) {
        const hide = !plant && (m.layers.mask & 1) !== 0 && solid(m) && !this.skip(m)
        const cut = hide && clipping(m)
        const bits = (1 << OCCLUDER) | (1 << CLIPPED)
        const before = m.layers.mask & bits
        if (hide && !cut) m.layers.enable(OCCLUDER)
        else m.layers.disable(OCCLUDER)
        if (cut) m.layers.enable(CLIPPED)
        else m.layers.disable(CLIPPED)
        if ((m.layers.mask & bits) !== before) changed = true
        if (cut) clipped.push(m)
        else if (hide && still) fixed.push(m)
      }
      for (const c of o.children) visit(c, plant, still)
    }
    visit(this.root, false, true)
    const same = (a: readonly T.Mesh[], b: readonly T.Mesh[]) =>
      a.length === b.length && a.every((m, i) => m === b[i])
    if (!same(clipped, this.clipped) || !same(fixed, this.fixed)) changed = true
    this.clipped = clipped
    this.fixed = fixed
    return changed
  }
  draw(renderer: T.WebGLRenderer, scene: T.Scene, cam: T.Camera, now: number) {
    this.mark(now)
    const mask = cam.layers.mask,
      shadow = renderer.shadowMap.needsUpdate,
      auto = scene.matrixWorldAutoUpdate
    cam.layers.mask = 1 << OCCLUDER
    scene.overrideMaterial = this.material
    scene.matrixWorldAutoUpdate = false
    renderer.shadowMap.needsUpdate = false
    const swapped: [T.Mesh, T.Material | T.Material[]][] = []
    try {
      renderer.render(scene, cam)
      if (this.clipped.length) {
        cam.layers.mask = 1 << CLIPPED
        scene.overrideMaterial = null
        for (const m of this.clipped) {
          swapped.push([m, m.material])
          m.material = Array.isArray(m.material)
            ? m.material.map((x) => this.clipMaterial(x))
            : this.clipMaterial(m.material)
        }
        renderer.render(scene, cam)
      }
    } finally {
      for (const [m, material] of swapped) m.material = material
      cam.layers.mask = mask
      scene.overrideMaterial = null
      scene.matrixWorldAutoUpdate = auto
      renderer.shadowMap.needsUpdate = shadow
    }
  }
  /** The depth-only material of a clipped material: same planes, nothing else. */
  private clipMaterial(source: T.Material) {
    let m = this.clipMaterials.get(source)
    if (!m) {
      m = new T.MeshBasicMaterial({ colorWrite: false, side: T.DoubleSide })
      this.clipMaterials.set(source, m)
    }
    m.clippingPlanes = source.clippingPlanes
    m.clipIntersection = source.clipIntersection
    return m
  }
  dispose() {
    this.material.dispose()
    for (const m of this.clipMaterials.values()) m.dispose()
  }
}
