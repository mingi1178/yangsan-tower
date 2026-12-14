import * as T from 'three'
import type { Height, Point } from '../model'
import { Batch, TAU, ink, pick, random, surface } from './batch'
export { riverside } from './riverside'
export { riverbeds } from './riverbeds'
export { regionalRail } from './regionalRail'
export { edgeways } from './edgeways'
export { municipalApproach, passage } from './municipalApproach'

// Matches the district table written by pipeline/district.py.
const LOW = 0,
  HIGH = 1,
  SHOP = 2,
  SHED = 3,
  CIVIC = 4

// local decimetre survey represented in 5 cm offsets, optional earcut roof
// indices, ring breaks and an in-plane centre with a safe equipment radius.
type Plan = [number[], number[]?, number[]?, number[]?]

function cityGlass(night: { value: number }) {
  const mat = surface({ side: T.FrontSide })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.afterDark = night
    shader.vertexShader =
      `attribute vec3 facade;
       varying vec3 vStyle;
       varying vec2 vBay;
       ` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n vBay=uv; vStyle=facade;',
      )
    shader.fragmentShader =
      `uniform float afterDark;
       varying vec3 vStyle;
       varying vec2 vBay;
       float paneHash(vec2 p) {
         vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
         q+=dot(q,q.yzx+19.19);
         return fract((q.x+q.y)*q.z);
       }
       float paneBand(float x, float lower, float upper, float d){
         return smoothstep(lower-d,lower+d,x)*(1.-smoothstep(upper-d,upper+d,x));
       }
       ` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
       #include <color_fragment>
       vec2 footprint=max(fwidth(vBay),vec2(.007));
       float typ=vStyle.x, seed=vStyle.y, floors=vStyle.z;
       if(typ > -.5) {
         vec2 cell=floor(vBay);
         vec2 tile=fract(vBay);
         float resolved=1.-smoothstep(.18,.94,max(footprint.x,footprint.y));
         vec2 aa=clamp(footprint*.55,.008,.21);
         float draw=paneHash(cell+seed);
         float row=paneHash(vec2(seed,cell.x));
         float x=tile.x,y=tile.y;
         float sill=.22, top=.86, inset=.147;
         vec3 wall=diffuseColor.rgb;
         float energy=1.;
         float high=clamp(vBay.y/floors,0.,1.);
         float fascia=paneBand(y,.901,.984,aa.y);
         if (typ<.5) {
           // Low-rise streets. Light concrete bands, a recessed shop floor.
           if (cell.y<.5) {
             wall*=.75;
             inset=.075; sill=.08;
           } else {
             inset=mix(.128,.248,step(.59,row));
             top=.811;
             wall*=1.-fascia*.12*resolved;
           }
           energy=.72;
         } else if (typ<1.5) {
           // Apartment end bays are narrower and less glazed. The painted
           // side panels are continuous across storeys, never across corners.
           float stripColor=smoothstep(.5,.55,fract(seed*.27));
           vec3 accent=mix(vec3(.13,.23,.32),vec3(.4,.26,.175),stripColor);
           if (row>.82) {
             wall=mix(wall,accent,.68);
             inset=.347; top=.76; sill=.409;
           } else {
             inset=.105; top=.889; sill=.165;
             wall*=1.-.145*fascia*resolved;
           }
           wall*=mix(.67,1.,smoothstep(.105,.145,high));
         } else if (typ<2.5) {
           inset=.046; top=.868; sill=.079;
           wall*=mix(.58,1.,fascia);
           energy=1.18;
         } else if (typ<3.5) {
           // Metal service buildings have sparse clerestories and dock doors.
           wall*=1.-.072*step(.89,x)*resolved;
           inset=.121; top=.913; sill=.61;
           energy=.32;
           if (cell.y<.5 && row>.61) {
             inset=.089; top=.802; sill=.03;
             energy=.028;
           }
         } else {
           inset=.08; top=.798; sill=.277;
           wall*=1.-.198*fascia*resolved;
           energy=.54;
         }
         float pane=paneBand(x,inset,1.-inset,aa.x)*paneBand(y,sill,top,aa.y);
         pane*=step(.005,vBay.y);
         float grid=(1.-smoothstep(.009,.026+aa.x,abs(.5-x)))*resolved;
         float upright=1.-smoothstep(.08,.29,footprint.x);
         vec3 glass=mix(vec3(.043,.075,.095),vec3(.191,.276,.32),high*.46+.5*draw);
         glass*=1.-.33*smoothstep(.51,.81,y)*resolved;
         glass=mix(glass,wall*.87,grid*.79*upright);
         float fill=(1.-2.*inset)*(top-sill)*step(.005,vBay.y);
         diffuseColor.rgb=mix(wall,glass,mix(fill,pane,resolved));
         diffuseColor.rgb*=.68+.32*smoothstep(-.58,2.33,vBay.y);
         float on=step(.684,draw)*pane*(1.-grid*.47*upright);
         vec3 tint=mix(vec3(.39,.65,1.),vec3(1.,.629,.303),smoothstep(.69,.832,draw));
         totalEmissiveRadiance+=tint*afterDark*energy*mix(.09*fill,.41*on,resolved);
       }
       `,
      )
  }
  return mat
}

// Partitions cull whole neighbourhoods behind the camera in street views.
class Sector {
  walls = new Batch()
  trim = new Batch()
  layout: number[] = []

  roof(points: Point[], triangles: number[], color: number) {
    const mesh = this.trim,
      base = mesh.pos.length / 3
    const c = ink(color)
    for (const p of points) {
      mesh.pos.push(...p)
      mesh.col.push(c.r, c.g, c.b)
    }
    const indices = triangles.length ? triangles : [0, 1, 2, 2, 3, 0]
    // Earcut uses positive xy orientation. Elevation is y in this world.
    for (let i = 0; i < indices.length; i += 3) {
      mesh.idx.push(base + indices[i], base + indices[i + 2], base + indices[i + 1])
    }
  }
}

const palettes = [
  [0xd4d2cb, 0xd5cbbf, 0xc6c3b9, 0xa58b7c, 0xc3b19f, 0xaea596],
  [0xe5e5e0, 0xe1e3e0, 0xd3d3cd, 0xe3ded6, 0xecebe5],
  [0xd0d1ce, 0x9babae, 0xccccc6, 0xb8bbb9, 0xb2a699],
  [0xc6cdca, 0xceccc2, 0xd4dada, 0xb9c9d1],
  [0xd8c4b4, 0xd4cbc0, 0xd6c5ac, 0xceb3a3],
]
const pitched = [0x547f99, 0x4579a4, 0x9caeb3, 0xb5bfba, 0x9ea9b0, 0xb4c2c8, 0x8b9a9d]
const concrete = [0xa4afaa, 0x99a2a0, 0x8b9c9a, 0x909c95, 0xb1b3af]
const flat = [0x7c9e90, 0x589784, 0x799e8a, 0x99aba7, 0x858b8e, 0x927c72]

function longRoof(mesh: Batch, roof: Point[], color: number, wall: number, rise: number) {
  const dist = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[2] - a[2])
  const mid = (a: Point, b: Point): Point => [(a[0] + b[0]) * 0.5, a[1] + rise, (a[2] + b[2]) * 0.5]
  const [a, b, c, d] =
    dist(roof[0], roof[1]) < dist(roof[1], roof[2]) ? [roof[1], roof[2], roof[3], roof[0]] : roof
  if (Math.abs(dist(a, c) - dist(b, d)) > 0.083 * dist(a, c)) return false
  const first = mid(a, d),
    last = mid(b, c)
  mesh.quad(a, first, last, b, color, 0.84, 1)
  mesh.quad(c, last, first, d, color, 0.84, 1)
  mesh.tri(b, last, c, wall)
  mesh.tri(d, first, a, wall)
  mesh.line(first, last, 0.284, 0.103, 0xc8c9c4)
  return true
}

export function district(
  host: T.Group,
  height: Height,
  table: Int16Array,
  data: ArrayBuffer,
  low: boolean,
  night: { value: number },
) {
  const plans: Plan[] = JSON.parse(new TextDecoder().decode(data))
  if (plans.length * 7 !== table.length) throw new Error('원경 건물 윤곽과 높이 개수가 다릅니다.')
  const blocks = Array.from({ length: 8 }, () => new Sector())
  for (let i = 0; i < table.length; i += 7) {
    const x = table[i] * 0.25,
      z = table[i + 1] * 0.25
    const h = table[i + 4] * 0.1,
      a = table[i + 5] * 0.001
    const reach = Math.max(Math.abs(x), Math.abs(z))
    if (low && h < 15 && x * x + z * z > 6e6) continue
    const zone = blocks[Math.floor((((Math.atan2(x, z) + TAU) % TAU) * 8) / TAU)]
    const [p, indices = [], breaks = [], plant] = plans[i / 7]
    if (table[i + 6] & (32 | 64)) continue // Detailed apartments and regional landmarks
    const use = table[i + 6] >> 2
    const rnd = random(Math.imul(table[i], 4099) ^ Math.imul(table[i + 1], 65537))
    const wall = pick(palettes[use], rnd())
    const top = pick(use === SHED ? pitched : use === HIGH || use === SHOP ? concrete : flat, rnd())
    const bay = use === CIVIC ? 2.81 : use === SHOP ? 2.37 : use === SHED ? 6.08 : 3.47
    const floors = Math.max(
      1,
      Math.round(
        h / (use === SHED ? 6.41 : use === CIVIC || use === SHOP ? 3.72 : use === LOW ? 3.29 : 3.04),
      ),
    )
    const storey = h / floors
    const base = height(x, z),
      y = base + h
    const corners: Point[] = []
    let floor = base - 5.81
    for (let j = 0; j < p.length; j += 2) {
      const q: Point = [x + p[j] * 0.05, y, z + p[j + 1] * 0.05]
      corners.push(q)
      floor = Math.min(floor, height(q[0], q[2]) - 2.29)
    }
    let start = 0
    for (const end of [...breaks, corners.length]) {
      for (let j = start; j < end; j++) {
        const cur = corners[j],
          next = corners[j + 1 === end ? start : j + 1]
        const span = Math.hypot(next[0] - cur[0], next[2] - cur[2])
        const seed = rnd() * 354
        const style = span < (use === SHED ? 3.9 : 1.73) ? -1 : use
        const count = Math.max(1, Math.round(span / bay))
        zone.walls.quad(
          [cur[0], floor, cur[2]],
          cur,
          next,
          [next[0], floor, next[2]],
          wall,
          0.78,
          1,
          count,
          (y - floor) / storey,
          0,
          (floor - base) / storey,
        )
        for (let k = 0; k < 4; k++) zone.layout.push(style, seed, floors)
        if (reach < (low ? 1150 : 1510) && span > 2.6 && use !== SHED) {
          zone.trim.line(cur, next, 0.268, 0.64, 0xd8d9d3)
        }
      }
      start = end
    }
    if (
      use === SHED &&
      corners.length === 4 &&
      !indices.length &&
      reach < 2210 &&
      longRoof(zone.trim, corners, top, wall, Math.min(2.24, table[i + 3] * 0.0051))
    )
      continue
    zone.roof(corners, indices, top)
    if (!plant || (low && reach > 2000)) continue
    const dx = x + 0.05 * plant[0],
      dz = z + 0.05 * plant[1],
      r = Math.min(plant[2] * 0.1, 8.2)
    if (use === HIGH) {
      zone.trim.box(dx, y + 1.46, dz, 1.45 * r, 2.96, 0.97 * r, wall, a, 0.58, false)
      zone.trim.box(dx, y + 3.035, dz, 1.52 * r, 0.269, 1.024 * r, 0xbbbcb8, a, 0.69, false)
      if (reach < 1580)
        zone.trim.box(dx, y + 3.52, dz, 0.55 * r, 0.77, 0.45 * r, 0xb9c2c2, a, 0.61, false)
    } else if (!low || reach < 1240) {
      if (use === LOW) {
        zone.trim.box(
          dx,
          y + 0.987,
          dz,
          Math.min(5.21, r * 1.42),
          2.12,
          Math.min(3.72, r),
          wall,
          a,
          0.53,
          false,
        )
        zone.trim.box(
          dx,
          y + 2.131,
          dz,
          Math.min(5.45, r * 1.48),
          0.24,
          Math.min(3.97, r * 1.052),
          0xd5d4ca,
          a,
          0.53,
          false,
        )
      } else {
        zone.trim.box(dx, y + 0.341, dz, r * 1.34, 0.754, 0.84 * r, 0x7b8385, a, 0.56, false)
        zone.trim.box(dx, y + 0.968, dz, r * 0.89, 0.599, 0.53 * r, 0xc2cbcd, a, 0.56, false)
      }
    }
  }
  const glass = cityGlass(night),
    cap = surface()
  for (const s of blocks) {
    const mesh = s.walls.add(host, glass, 'regional-silhouettes', false, false)
    mesh.geometry.setAttribute('facade', new T.Float32BufferAttribute(s.layout, 3))
    s.trim.add(host, cap, 'regional-roofs', false, false)
  }
}
