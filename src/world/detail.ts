import type { Scene } from 'three'
import type { Cameras } from '../view/camera'

/** Reduce features smaller than a pixel before submitting a draw, including
 * shadow and reflected passes. Geometry stays resident when the viewer returns. */
export function streetscape(scene: Scene, c: Cameras) {
  const elements = (names: string[]) =>
    names.map((id) => scene.getObjectByName(id)).filter((e) => e !== undefined)
  const thin = elements([
    'catenary',
    'barrier-trim',
    'river-benches',
    'parking-lines',
    'overhead-lines',
  ])
  const fine = elements(['permanent-way', 'cornices', 'road-hardware', 'pavement'])
  const piles = scene.getObjectByName('terminal-stacks')?.children ?? []
  let previous = -1
  return (lite: boolean) => {
    const m =
      c.active === c.ortho ? c.state.width / c.w : Math.max(0, c.perspective.position.y - 155) / c.h
    const stage = m > (lite ? 0.96 : 3.1) ? 0 : m > (lite ? 0.52 : 1.75) ? 1 : 2
    let changed = false
    for (const pile of piles) {
      const d =
        c.active === c.ortho
          ? Math.max(c.state.center.distanceTo(pile.position), m * 840)
          : c.perspective.position.distanceTo(pile.position)
      const target = d < (lite ? 64 : 117) ? 2 : d < (lite ? 245 : 407) ? 1 : 0
      if (pile.children[target].visible) continue
      for (const [j, shape] of pile.children.entries()) shape.visible = j === target
      changed = true
    }
    if (previous === stage) return changed
    previous = stage
    for (const o of thin) o.visible = stage === 2
    for (const o of fine) o.visible = stage > 0
    return true
  }
}
