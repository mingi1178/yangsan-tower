import * as T from 'three'
import { Batch, pick, random } from './batch'
import { canvasMap } from './architecture'
import type { Wall } from './buildingKit'

const columns = 20,
  rows = 32
type Room = 'picture' | 'balcony' | 'living' | 'kitchen' | 'stairs' | 'room' | 'service'
const width = 128,
  height = 80
// Horizontal sheets hold different window types. Phase the strips vertically
// per bay so neighbours do not close blinds or switch on the same lamps.
const profiles: Record<Room, [number, number, number, number, number, number]> = {
  // column, variants, glazed width and height, panes, window head
  balcony: [0, 4, 119, 65, 4, 8],
  living: [4, 3, 109, 62, 3, 9],
  kitchen: [7, 3, 85, 36, 3, 15],
  stairs: [10, 2, 80, 42, 2, 14],
  room: [12, 3, 83, 48, 3, 12],
  service: [15, 1, 49, 36, 2, 18],
  picture: [16, 4, 108, 56, 3, 10],
}

function windows(low: boolean) {
  const day = document.createElement('canvas'),
    night = document.createElement('canvas')
  const scale = low ? 0.4 : 0.8
  day.width = width * columns * scale
  day.height = height * rows * scale
  night.width = width * columns * 0.4
  night.height = height * rows * 0.4
  const c = day.getContext('2d')!,
    l = night.getContext('2d')!
  l.fillStyle = '#000'
  l.fillRect(0, 0, night.width, night.height)
  c.scale(day.width / (width * columns), day.height / (height * rows))
  l.scale(night.width / (width * columns), night.height / (height * rows))
  const rand = random(84305)
  for (const [kind, [first, count, w, h, panes, head]] of Object.entries(profiles))
    for (let col = first; col < first + count; col++)
      for (let row = 0; row < rows; row++) {
        const tall = kind === 'balcony' || kind === 'living',
          stair = kind === 'stairs'
        const left = (width - w) * 0.5
        const x = col * width,
          y = row * height
        const rect = (u: number, v: number, r: number, t: number, color: string) => {
          c.fillStyle = color
          c.fillRect(x + u, y + v, r, t)
        }
        rect(0, 0, width, height, pick(['#fffefa', '#fbfaf8', '#f9f9f6', '#fdfdfe'], rand()))
        if (tall) {
          rect(0, 0, width, 2.8, '#cacbcb')
          rect(0, 2.8, width, 2.4, '#ececec')
        }
        rect(left - 2, head - 1.6, w + 4, h + 4.5, '#c9cdcc')
        rect(left, head, w, h, '#35424a')
        rect(left, head + h, w, 1.6, '#636b6e')
        const lit = rand() < (stair ? 0.69 : tall ? 0.518 : 0.372)
        const lamp = pick(
          ['#ffddb1', '#ffda9e', '#b2d7fd', '#fff3d3', '#fff9ed', '#fea05a', '#eeebcc'],
          rand(),
        )
        const strength = stair ? 0.197 : 0.19 + 0.8 * rand() ** 1.62
        const drawn = rand() < 0.32 ? rand() * 0.76 : 0
        const paneWidth = w / panes
        for (let i = 0; i < panes; i++) {
          const a = left + paneWidth * i + 1.25,
            b = paneWidth - 2.5
          const curtain = rand() < 0.222
          const blind = curtain ? rand() * 0.93 : drawn
          const shade = pick(['#a8b5b5', '#86979a', '#d2cfc7', '#bab9b0', '#9db1b6', '#778b8a'], rand())
          const g = c.createLinearGradient(0, y + head, 0, y + head + h)
          g.addColorStop(0, '#223139')
          g.addColorStop(
            0.2,
            pick(['#43575e', '#344b58', '#678189', '#4d7376', '#697479', '#405362'], rand()),
          )
          g.addColorStop(0.94, pick(['#223842', '#35434c', '#344953', '#495958', '#5c7179'], rand()))
          if (kind === 'picture') {
            g.addColorStop(0.28, pick(['#70979d', '#66818c', '#8ca9b3', '#527581', '#638990'], rand()))
            g.addColorStop(0.78, '#60848b')
          }
          c.clearRect(x + a, y + head + 2, b, h - 4)
          // Alpha is available as a reflection mask on this opaque material.
          c.fillStyle = g
          c.globalAlpha = 0.44
          c.fillRect(x + a, y + head + 2, b, h - 4)
          c.globalAlpha = 1
          if (blind) rect(a, head + 2, b, blind * (h - 4), shade)
          if (lit) {
            l.fillStyle = lamp
            l.globalAlpha = strength * (0.61 + rand() * 0.39)
            l.fillRect(x + a, y + head + 3 + blind * (h - 7), b, h - 6 - blind * (h - 7))
            l.globalAlpha *= 0.32
            if (blind) l.fillRect(x + a, y + head + 3, b, blind * (h - 7))
          }
          if (i) rect(a - 2.55, head + 1, 1.82, h - 2, '#ced5d4')
        }
        rect(left, head + 1, w, 2.2, '#34434d')
        if (kind === 'picture') {
          rect(left, head + h * 0.658, w, 2.24, '#b6c5c8')
          rect(left, head + 1, w, 1.07, '#d8e4e7')
          for (let j = 0; j <= panes; j++) rect(left + paneWidth * j - 1.72, head, 3.44, h, '#e2e8e6')
        }
        if (tall) {
          const sill = head + h - 22
          rect(left, sill - 1, w, 2, '#c5d0ce')
          rect(left, sill + 2, w, 2, '#384748')
          const rails = kind === 'balcony' ? 19 : 15
          l.globalAlpha = 1
          l.fillStyle = '#121416'
          l.fillRect(x + left, y + sill, w, 3)
          for (let k = 0; k < rails; k++)
            rect(left + (w * (k + 0.35)) / rails, sill + 1, 1.16, 20, '#a4b1b2')
          rect(left, head + h - 3, w, 2, '#bcc9ce')
        }
        rect(left - 1.8, head + h + 2.5, w + 3.6, 1.7, '#fff')
      }
  const mat = new T.MeshPhongMaterial({
    map: canvasMap(day),
    emissiveMap: canvasMap(night),
    emissive: 0xfff8ef,
    emissiveIntensity: 0,
    vertexColors: true,
    specular: 0x252929,
    shininess: 32,
  })
  mat.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `
      float pane = clamp(1.825 * (1.0-diffuseColor.a), 0., 1.);
      vec3 towards = isOrthographic ? vec3(0.,0.,1.) : normalize(vViewPosition);
      vec3 sight = inverseTransformDirection(reflect(-towards,normal), viewMatrix);
      float angle = 1. - max(0., dot(normal,towards));
      float sky = smoothstep(-.04,.32,sight.y);
      float daylight = 1.-clamp(totalEmissiveRadiance.r,0.,1.);
      vec3 horizon = mix(vec3(.031,.064,.065),vec3(.237,.374,.46),sky);
      diffuseColor.rgb = mix(diffuseColor.rgb, horizon, (.12+.4*angle*angle+.215*sky)*pane*daylight);
      specularStrength *= .045+.955*pane;
      #include <emissivemap_fragment>
    `,
    )
  }
  return mat
}

/** The unit of geometry is one vertical stack of rooms. Horizontal shading,
 * windows and balcony rails use the same floor datum as the entrance. */
export function dwellingGlass() {
  const group = new Batch()
  function stack(
    wall: Wall,
    l: number,
    r: number,
    out: number,
    lo: number,
    hi: number,
    floors: number,
    color: number,
    type: Room,
    rand: () => number,
  ) {
    if (r <= l || hi <= lo || floors <= 0) return
    const [first, n] = profiles[type],
      col = first + Math.floor(n * rand()),
      phase = Math.floor(rows * rand())
    const a = wall.at
    group.quad(
      a(r, lo, out),
      a(r, hi, out),
      a(l, hi, out),
      a(l, lo, out),
      color,
      0.738,
      1.02,
      0.984 / columns,
      floors / rows,
      (col + 0.008) / columns,
      phase / rows,
    )
  }
  function finish(
    parent: T.Group,
    materials: T.MeshPhongMaterial[],
    low: boolean,
    reuse?: T.MeshPhongMaterial,
  ) {
    if (!group.idx.length) return
    const skin = reuse || windows(low)
    if (!reuse) materials.push(skin)
    group.add(parent, skin, reuse ? 'outer-homes-glazing' : 'apartment-glazing', false)
    return skin
  }
  return { stack, finish }
}
export type Dwellings = ReturnType<typeof dwellingGlass>
