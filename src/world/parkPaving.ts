import type { Group } from 'three'
import type { City, Height, Point } from '../model'
import { Batch, surface } from './batch'

/** Shared world-space joints avoid stretching a paving pattern across
 * triangulated path intersections. Rubber floors use larger squares,
 * concrete has only a thin joint between its slabs and asphalt has none. */
export function parkPaving(parent: Group, height: Height, layers: City['parkPaving'], span = 2.94) {
  const b = new Batch()
  const point = (x: number, z: number): Point => [x, height(x, z) + 0.057, z]
  const d = (p: Point, q: Point) => (p[0] - q[0]) ** 2 + (p[2] - q[2]) ** 2
  function tri(p: Point, q: Point, r: Point, c: number) {
    const a = d(p, q),
      l = d(q, r),
      m = d(r, p)
    if (Math.max(a, l, m) > span ** 2) {
      if (l > a && l >= m) [p, q, r] = [q, r, p]
      else if (m > a && m > l) [p, q, r] = [r, p, q]
      const mid = point((p[0] + q[0]) * 0.5, (p[2] + q[2]) * 0.5)
      tri(p, mid, r, c)
      tri(mid, q, r, c)
    } else b.tri(p, q, r, c)
  }
  const palette = {
    rubber: 0x5c9490,
    path: 0xbba994,
    clay: 0xaf6c52,
    square: 0xb57253,
    honeycomb: 0xba785f,
    stone: 0xc5bfb4,
    concrete: 0xa99c8c,
    brick: 0x96705f,
    asphalt: 0x83827c,
  }
  for (const [type, coords, faces, angle, tone] of layers) {
    const at = b.uv.length
    const points = coords.map(([x, z]) => point(x * 0.01, z * 0.01))
    for (let j = 0; j < faces.length; j += 3)
      tri(points[faces[j]], points[faces[j + 1]], points[faces[j + 2]], tone ?? palette[type])
    const pattern = Object.keys(palette).indexOf(type)
    for (let i = at; i < b.uv.length; i += 2) {
      b.uv[i] = (angle * Math.PI) / 180
      b.uv[i + 1] = pattern
    }
  }
  const m = surface()
  m.onBeforeCompile = (s) => {
    const prefix = 'varying vec3 parkTile;\n'
    s.vertexShader =
      prefix +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n parkTile=vec3(mat2(cos(uv.x),-sin(uv.x),sin(uv.x),cos(uv.x))*position.xz,uv.y);',
      )
    s.fragmentShader =
      prefix +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
    #include <color_fragment>
    vec2 pt = parkTile.xy;
    float paved = step(.5,parkTile.z);
    float pixelM=max(length(fwidth(pt)),.0001);
    float visible=1.-smoothstep(.14,1.4,pixelM);
    if (parkTile.z>1.5 && parkTile.z<4.5){
      vec2 cell=abs(fract(pt/3.8)-.5)*3.8;
      float d=length(cell);
      if(parkTile.z>3.5) {
        vec2 h=vec2(3.15,5.45596);
        vec2 a=abs(mod(pt+h*.5,h)-h*.5);
        vec2 b=abs(mod(pt,h)-h*.5);
        vec2 p=dot(a,a)<dot(b,b)?a:b;
        d=1.575-max(dot(p,vec2(.5,.8660254)),p.x);
      } else if(parkTile.z>2.5) d=1.9-max(cell.x,cell.y);
      float pale=1.-smoothstep(.088-pixelM*.475,.105+pixelM*.475,d);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.689,.528,.327),pale*visible*.86);
    }
    vec2 tile = pt * mix(vec2(1.9), vec2(3.125,6.25), paved);
    float lip=.481;
    if(parkTile.z>7.5) {tile=pt*.02; paved=0.; lip=1.;}
    else if(parkTile.z>6.5) tile=pt*vec2(3.125,6.25);
    else if(parkTile.z>5.5) {tile=pt*.31; paved=0.; lip=.496;}
    else if(parkTile.z>4.5) {tile=pt*1.621; paved=0.;}
    vec2 pixel = max(fwidth(tile), vec2(.001));
    float fade = 1.-smoothstep(.115,.93,max(pixel.x,pixel.y));
    tile.x+=.5*paved*mod(floor(tile.y),2.);
    vec2 edge=abs(fract(tile)-.5);
    vec2 grout=smoothstep(vec2(lip)-pixel*.5,vec2(lip)+pixel*.5,edge);
    float hash=fract(sin(dot(floor(tile),vec2(.516,1.314)))*136.32);
    float dust=fract(sin(dot(floor(pt*159.),vec2(.113,.052)))*212.1);
    diffuseColor.rgb*=1. + fade*((hash-.5)*.244-max(grout.x,grout.y)*.36 + (dust-.5)*.116);
    `,
      )
  }
  if (b.idx.length) b.add(parent, m, 'park-paths', false)
}
