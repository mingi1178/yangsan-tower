import * as T from 'three'
import { Batch, local, pick, random, surface, TAU } from './batch'
import { canvasMap } from './architecture'
import { leaves } from './trees'

function paving() {
  const night = { value: 0 }
  const mat = surface()
  mat.onBeforeCompile = (s) => {
    s.uniforms.courtNight = night
    s.vertexShader =
      'varying vec3 yard;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n yard=position;')
    s.fragmentShader =
      'varying vec3 yard; uniform float courtNight;\n' +
      s.fragmentShader
        .replace(
          '#include <color_fragment>',
          `
        #include <color_fragment>
        vec2 p=yard.xz-vec2(30.2,26.);
        vec2 block=p/vec2(.121,.208);
        vec2 tile=floor(block);
        float texel=max(fwidth(block.x),fwidth(block.y));
        float jitter=fract(sin(dot(mod(tile,63.),vec2(11.719,7.851)))*186.49);
        vec2 feet=vec2(.5)-abs(fract(block)-.5);
        float joint=smoothstep(.013,.061,min(feet.x,feet.y));
        vec2 cell=abs(fract(p/vec2(3.63,3.744))-.5);
        float ring=max(cell.x,cell.y);
        vec3 brick=vec3(.51,.255,.153);
        if(abs(p.x)<5.45 && p.y<22.47){
          brick=(ring<.39&&ring>.17)?vec3(.294,.178,.175):vec3(.716,.57,.398);
        }else if(abs(p.x)<7.27 || abs(p.y-13.16)<.77) brick=vec3(.644,.508,.392);
        if(abs(p.x)<.167 && p.y>-.82){
          brick=vec3(.92,.624,.092);
          brick*=1.-.32*smoothstep(.88,1.,cos(p.x*96.))*(1.-smoothstep(.1,.9,texel));
        }
        float ambient=.48+.52*smoothstep(-.92,5.06,p.y);
        ambient*=.61+.39*smoothstep(.24,1.79,length(yard.xz-vec2(34.62,30.24)));
        ambient*=.69+.31*smoothstep(.18,2.21,length(yard.xz-vec2(23.25,29.6)));
        diffuseColor.rgb*=brick*ambient*mix(.54+.15*jitter+.41*joint,1.,smoothstep(.3,1.35,texel));
      `,
        )
        .replace(
          '#include <emissivemap_fragment>',
          `
        float spot=length((yard.xz-vec2(30.,27.1))*vec2(.6,.75));
        totalEmissiveRadiance+=courtNight*vec3(.92,.81,.61)*.69*diffuseColor.rgb*exp(-.029*spot*spot);
      `,
        )
  }
  return { mat, night }
}
function pylon(group: T.Group, b: Batch) {
  const x = -18.46,
    z = 33.18,
    y = -0.39,
    a = 0.85
  const p = (s: number, h: number, d = 0) => local(x, y + h, z, a, s, d)
  b.box(...p(0, -0.112), 2.9, 0.32, 2.27, 0xb5b0a1, a)
  b.box(...p(0, 0.04), 1.52, 0.21, 0.79, 0x54585a, a)
  b.box(...p(0, 2.98), 1.13, 5.87, 0.44, 0x163694, a)
  for (let i = 0; i < 8; i++)
    b.box(...p(0, 5.92 + i * 0.054), 1.13 * Math.sqrt(1 - (i / 8) ** 2), 0.065, 0.436, 0x2352ae, a)
  const canvas = document.createElement('canvas')
  canvas.width = 192
  canvas.height = 1024
  const g = canvas.getContext('2d')!
  g.fillStyle = '#123f9c'
  g.fillRect(0, 0, 192, 1024)
  g.fillStyle = '#f7faff'
  g.beginPath()
  g.arc(96, 72, 62, 0, TAU)
  g.fill()
  for (let i = 0; i < 3; i++) {
    g.save()
    g.translate(96, 72)
    g.rotate((i * TAU) / 3)
    g.fillStyle = ['#03ab60', '#1676b1', '#df354b'][i]
    g.beginPath()
    g.moveTo(-5, 1)
    g.bezierCurveTo(4, -31, -39, -24, -13, -56)
    g.bezierCurveTo(33, -53, 46, 1, -5, 1)
    g.fill()
    g.restore()
  }
  g.fillStyle = 'white'
  g.textAlign = 'center'
  g.font = '700 91px "Apple SD Gothic Neo",system-ui'
  Array.from(group.name).forEach((t, i) => g.fillText(t, 115, 233 + i * 92, 93))
  g.save()
  g.translate(17, 512)
  g.rotate(Math.PI / 2)
  g.font = '500 32px system-ui'
  g.fillText('Yangsan Citizen Convenience Institution', 0, 0, 726)
  g.restore()
  const map = canvasMap(canvas, false)
  const mat = new T.MeshLambertMaterial({
    map,
    emissiveMap: map,
    emissive: 0xffffff,
    emissiveIntensity: 0.24,
  })
  for (const dir of [-1, 1]) {
    const mesh = new T.Mesh(new T.PlaneGeometry(1.128, 5.91), mat)
    mesh.position.fromArray(p(0, 3.08, 0.233 * dir))
    mesh.rotation.y = -a + (dir < 0 ? Math.PI : 0)
    group.add(mesh)
  }
  return mat
}
// The flag is folded over the same eight spans as its neighbours.
function flag(group: T.Group, x: number, y: number, z: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 288
  canvas.height = 192
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, 288, 192)
  ctx.translate(144, 96)
  for (const [i, j, broken] of [
    [-1, -1, 0],
    [1, 1, 7],
    [-1, 1, 2],
    [1, -1, 5],
  ]) {
    ctx.save()
    ctx.rotate(Math.atan2(j * 2, i * 3))
    ctx.fillStyle = '#141421'
    for (let k = 0; k < 3; k++) {
      const u = 72 + 12 * k
      if (broken & (1 << k)) {
        ctx.fillRect(u, -24, 8, 22)
        ctx.fillRect(u, 2, 8, 22)
      } else ctx.fillRect(u, -24, 8, 48)
    }
    ctx.restore()
  }
  ctx.rotate(Math.atan2(2, 3))
  ctx.beginPath()
  ctx.arc(0, 0, 48, 0, TAU)
  ctx.fillStyle = '#0047a0'
  ctx.fill()
  ctx.beginPath()
  ctx.arc(0, 0, 48, Math.PI, TAU)
  ctx.arc(24, 0, 24, 0, Math.PI, true)
  ctx.arc(-24, 0, 24, 0, Math.PI)
  ctx.fillStyle = '#cd2e3a'
  ctx.fill()
  const geo = new T.PlaneGeometry(1.264, 0.843, 8, 1)
  const v = geo.getAttribute('position')
  for (let i = 0; i < v.count; i++) {
    const k = i % 9
    v.setXYZ(i, v.getX(i) + 0.632, v.getY(i) - 0.631 - k * 0.025, 0.15 * Math.sin(0.83 * k))
  }
  geo.computeVertexNormals()
  const flag = new T.Mesh(
    geo,
    new T.MeshLambertMaterial({ map: canvasMap(canvas, false), side: T.DoubleSide }),
  )
  flag.position.set(x, y, z)
  group.add(flag)
}
export function forecourt(
  group: T.Group,
  b: Batch,
  trim: Batch,
  glow: Batch,
  block: (u: number, v: number, w: number, d: number, base: number, h: number) => void,
) {
  const floor = new Batch(),
    green = new Batch(),
    rand = random(2641)
  const { mat, night } = paving()
  const plaque = pylon(group, b)
  // Three flag poles on the left edge of the entry plaza.
  for (const [i, color] of [0x2c725c, 0xfafaf6, 0x456c9a].entries()) {
    const x = -2.31 + i * 1.69,
      z = 29.1
    const y = i === 1 ? 10.89 : 9.91
    b.cylinder(x, 0, z, 0.096, y, 0xb6c8cc, 10, 0.047)
    b.cylinder(x, y, z, 0.085, 0.119, 0xe0bf6c, 9)
    if (i === 1) {
      flag(group, x, y, z)
      continue
    }
    for (let j = 0; j < 8; j++) {
      const xy = (k: number, h: number): [number, number, number] => [
        x + k * 0.158,
        y - 0.21 - k * 0.025 - h,
        z + 0.15 * Math.sin(0.83 * k),
      ]
      trim.quad(xy(j, 0), xy(j, 0.826), xy(j + 1, 0.826), xy(j + 1, 0), color, 0.85, 1)
    }
  }
  block(-19.02, 32.84, 1.1, 0.83, -0.52, 6.04)
  for (const [x, u, v, w, z] of [
    [-3.7, 31.6, 40.7, 48.42, 24.22],
    [31.6, 58.48, 48.42, 49.76, 24.22],
    [58.48, 84.9, 49.76, 49.51, 44.54],
    [83, 84.9, 44.54, 44.54, 14.4],
  ]) {
    floor.quad([x, 0, z], [x, 0, v], [u, 0, w], [u, 0, z], 0xffffff)
    b.line([x, -0.34, v], [u, -0.34, w], 0.19, 0.34, 0xc5bdb0)
  }
  b.box(-3.71, -0.22, 32.58, 0.158, 0.44, 16.22, 0xcac6b7)
  floor.add(group, mat, 'resident-plaza', false)
  const bush = (x: number, z: number, w: number, d: number) => {
    b.box(x, 0.055, z, w, 0.22, d, 0xaeaa9e)
    b.box(x, 0.151, z, w - 0.21, 0.055, d - 0.21, 0x573e2b)
    for (let i = 0; i < w - 0.45; i += 0.48)
      for (let j = 0; j < d - 0.42; j += 0.54) {
        const y = 0.52 + rand() * 0.33
        const px = x + i - w * 0.5 + 0.36,
          pz = z + j - d * 0.5 + 0.39
        const col = pick([0x617c29, 0x3c6921, 0x547830, 0x6c7f24], rand())
        for (const a of [0.25, 1.84, 2.69])
          green.quad(
            local(px, 0.13, pz, a, 0.53, 0),
            local(px, y + 0.34, pz, a, 0.55, 0.13),
            local(px, y + 0.34, pz, a, -0.55, 0.13),
            local(px, 0.13, pz, a, -0.53, 0),
            col,
            0.67,
            1.24,
          )
      }
    block(x - w / 2, z - d / 2, w, d, -0.21, 0.92)
  }
  bush(19.98, 39.65, 3.76, 2.8)
  bush(16.62, 41.76, 2.72, 1.86)
  bush(45.55, 41.41, 7.98, 1.86)
  bush(1.24, 34.75, 3.86, 3.98)
  bush(0.34, 38.63, 3.75, 2.26)
  bush(51.21, 41.25, 2.42, 2.82)
  green.add(group, surface({ map: leaves(), alphaTest: 0.26 }), 'resident-hedges')
  // Benches and tree braces mark the edge of the open walking area.
  for (const [x, z] of [
    [0.32, 40.2],
    [20.2, 41.66],
    [22.18, 37.43],
    [53.59, 42.42],
  ]) {
    const a = x === 22.18 ? Math.PI / 2 : 0
    const p = (s: number, y: number, v: number) => local(x, y, z, a, s, v)
    for (const k of [-0.79, 0.79]) {
      trim.box(...p(k, 0.216, 0), 0.081, 0.433, 0.49, 0x212e35, a)
      trim.box(...p(k, 0.589, -0.212), 0.072, 0.518, 0.062, 0x233134, a)
    }
    for (let i = 0; i < 5; i++)
      trim.box(...p(0, 0.461, i * 0.112 - 0.218), 2.05, 0.047, 0.094, 0xb07347, a)
    for (let i = 0; i < 3; i++)
      trim.box(...p(0, 0.574 + i * 0.109, -0.169), 2.05, 0.085, 0.056, 0x956343, a)
    block(x - (a ? 0.26 : 1), z - (a ? 1 : 0.26), a ? 0.52 : 2, a ? 2 : 0.52, -0.22, 0.94)
  }
  for (const [x, z] of [
    [-24, 30],
    [-14, 29],
    [-7, 31],
    [47.8, 41.68],
    [53.5, 40.12],
  ]) {
    for (let i = 0; i < 3; i++) {
      const a = (i * TAU) / 3
      trim.beam([x, 1.75, z], [x + Math.cos(a) * 0.94, -0.41, z + 0.94 * Math.sin(a)], 0.092, 0x8c6952)
    }
  }
  for (const [x, z] of [
    [-2.65, 34.8],
    [22.43, 34.58],
    [41.3, 40.5],
    [56, 43.75],
  ]) {
    b.cylinder(x, 0, z, 0.121, 3.63, 0x374650, 10, 0.065)
    b.cylinder(x, 3.56, z, 0.224, 0.189, 0x33424b, 10, 0.328)
    glow.cylinder(x, 3.735, z, 0.31, 0.29, 0xfff8d6, 12, 0.26)
    b.cylinder(x, 4.02, z, 0.365, 0.169, 0x34484a, 10, 0.061)
    block(x - 0.13, z - 0.14, 0.26, 0.28, -0.12, 4.15)
  }
  return (factor: number) => {
    night.value = factor
    plaque.emissiveIntensity = 0.22 + 0.39 * factor
  }
}
