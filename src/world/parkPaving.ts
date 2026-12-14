import type { Group } from 'three'
import type { City, Height, Point } from '../model'
import { Batch, surface } from './batch'

/** Shared world-space joints avoid stretching a paving pattern across
 * triangulated path intersections. The gym pads use larger rubber squares. */
export function parkPaving(parent: Group, height: Height, layers: City['parkPaving']) {
  const b = new Batch()
  const point = (x: number, z: number): Point => [x, height(x, z) + 0.057, z]
  const d = (p: Point, q: Point) => (p[0] - q[0]) ** 2 + (p[2] - q[2]) ** 2
  function tri(p: Point, q: Point, r: Point, c: number) {
    const a = d(p, q),
      l = d(q, r),
      m = d(r, p)
    if (Math.max(a, l, m) > 2.94 ** 2) {
      if (l > a && l >= m) [p, q, r] = [q, r, p]
      else if (m > a && m > l) [p, q, r] = [r, p, q]
      const mid = point((p[0] + q[0]) * 0.5, (p[2] + q[2]) * 0.5)
      tri(p, mid, r, c)
      tri(mid, q, r, c)
    } else b.tri(p, q, r, c)
  }
  for (const [type, coords, faces] of layers) {
    const points = coords.map(([x, z]) => point(x * 0.01, z * 0.01))
    for (let j = 0; j < faces.length; j += 3)
      tri(
        points[faces[j]],
        points[faces[j + 1]],
        points[faces[j + 2]],
        type === 'gym' ? 0xb08158 : 0xbba994,
      )
  }
  const m = surface()
  m.onBeforeCompile = (s) => {
    const prefix = 'varying vec2 parkXZ;\n'
    s.vertexShader =
      prefix +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n parkXZ=position.xz;')
    s.fragmentShader =
      prefix +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
    #include <color_fragment>
    vec2 pt = mat2(.995,-.099,.099,.995)*parkXZ;
    float paved = step(.19,vColor.b);
    vec2 tile = pt * mix(vec2(1.9), vec2(3.125,6.25), paved);
    vec2 pixel = max(fwidth(tile), vec2(.001));
    float fade = 1.-smoothstep(.115,.93,max(pixel.x,pixel.y));
    tile.x+=.5*paved*mod(floor(tile.y),2.);
    vec2 edge=abs(fract(tile)-.5);
    vec2 grout=smoothstep(vec2(.481)-pixel*.5,vec2(.481)+pixel*.5,edge);
    float hash=fract(sin(dot(floor(tile),vec2(.516,1.314)))*136.32);
    float dust=fract(sin(dot(floor(pt*159.),vec2(.113,.052)))*212.1);
    diffuseColor.rgb*=1. + fade*((hash-.5)*.244-max(grout.x,grout.y)*.36 + (dust-.5)*.116);
    `,
      )
  }
  if (b.idx.length) b.add(parent, m, 'park-paths', false)
}
