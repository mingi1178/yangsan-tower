import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Batch, surface, TAU, random, pick, local } from './batch'
import type { Point } from '../model'
import { canvasMap } from './architecture'

// The paired sculptures, text and proportions were modelled from the frontal and
// oblique photographs supplied with the project. Dimensions are estimates.
export function photoSpot(parent: T.Group) {
  const group = new T.Group()
  group.name = 'visitor-photo-spot'
  group.position.set(-0.26, 0.204, 20.64)
  const red = new T.MeshPhongMaterial({ color: 0xd80c25, shininess: 58, specular: 0x7c3445 })
  const p = (x: number, y: number) => new T.Vector2((x - 441) * 0.0122, (531 - y) * 0.0122)
  const heart = new T.Shape()
  heart.moveTo(...p(342, 531).toArray())
  heart.bezierCurveTo(...p(292, 466).toArray(), ...p(242, 342).toArray(), ...p(304, 297).toArray())
  heart.bezierCurveTo(...p(337, 272).toArray(), ...p(387, 282).toArray(), ...p(435, 341).toArray())
  heart.bezierCurveTo(...p(506, 289).toArray(), ...p(565, 295).toArray(), ...p(597, 335).toArray())
  heart.bezierCurveTo(...p(647, 399).toArray(), ...p(547, 507).toArray(), ...p(504, 531).toArray())
  heart.lineTo(...p(474, 531).toArray())
  heart.bezierCurveTo(...p(536, 476).toArray(), ...p(589, 382).toArray(), ...p(553, 352).toArray())
  heart.bezierCurveTo(...p(527, 331).toArray(), ...p(480, 348).toArray(), ...p(441, 374).toArray())
  heart.quadraticCurveTo(...p(435, 380).toArray(), ...p(430, 374).toArray())
  heart.bezierCurveTo(...p(393, 333).toArray(), ...p(348, 319).toArray(), ...p(322, 347).toArray())
  heart.bezierCurveTo(...p(287, 384).toArray(), ...p(341, 494).toArray(), ...p(380, 531).toArray())
  heart.closePath()
  const m = new T.Mesh(
    new T.ExtrudeGeometry(heart, {
      depth: 0.416,
      bevelEnabled: true,
      bevelSegments: 3,
      steps: 1,
      bevelSize: 0.014,
      bevelThickness: 0.019,
      curveSegments: 24,
    }),
    red,
  )
  m.castShadow = m.receiveShadow = true
  m.position.z = -0.39
  group.add(m)
  const mount = new Batch()
  mount.box(-0.125, 0.014, -0.156, 2.32, 0.028, 0.499, 0xc8181a)
  for (const s of [-1, 1]) {
    const x = s < 0 ? -1.06 : 0.617
    mount.box(x, 0.02, -0.15, 0.608, 0.046, 0.553, 0x862323)
    for (const dx of [-0.251, 0.251])
      for (const z of [-0.38, 0.073]) mount.cylinder(x + dx, 0.035, z, 0.014, 0.022, 0x898485, 6)
  }
  mount.add(group, surface(), 'sculpture-foot')
  const sheet = document.createElement('canvas')
  sheet.width = 1024
  sheet.height = 768
  const ctx = sheet.getContext('2d')!
  ctx.scale(1024 / 350, 768 / 260)
  ctx.translate(-266, -276)
  ctx.fillStyle = '#fff0e1'
  ctx.font = 'bold 11px Georgia,serif'
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  const curve = new T.CubicBezierCurve(
    new T.Vector2(508, 328),
    new T.Vector2(549, 309),
    new T.Vector2(590, 339),
    new T.Vector2(589, 391),
  )
  ;[...'I Love Yangsan'].forEach((char, i) => {
    const f = i / 13,
      pt = curve.getPointAt(f),
      angle = curve.getTangentAt(f)
    ctx.save()
    ctx.translate(pt.x, pt.y)
    ctx.rotate(Math.atan2(angle.y, angle.x))
    ctx.fillText(char, 0, 0)
    ctx.restore()
  })
  const texture = canvasMap(sheet, false)
  const text = new T.Mesh(
    new T.PlaneGeometry(350 * 0.0122, 260 * 0.0122),
    new T.MeshLambertMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      emissiveMap: texture,
      emissive: 0x29221f,
    }),
  )
  text.position.set(0, 125 * 0.0122, 0.056)
  group.add(text)
  const pieces: T.BufferGeometry[] = []
  function lump(
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    c: number,
    color: number,
    rot = 0,
    warp?: (v: T.Vector3) => void,
  ) {
    const g = new T.SphereGeometry(1, a > 0.19 ? 24 : 12, a > 0.19 ? 16 : 8)
    const colorAttr = [],
      tint = new T.Color(color),
      pos = g.getAttribute('position')
    const v = new T.Vector3()
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i)
      const k = 0.86 + 0.14 * v.y
      colorAttr.push(tint.r * k, tint.g * k, tint.b * k)
      warp?.(v)
      pos.setXYZ(i, v.x, v.y, v.z)
    }
    g.setAttribute('color', new T.Float32BufferAttribute(colorAttr, 3))
    if (warp) g.computeVertexNormals()
    g.scale(a, b, c)
    g.rotateZ(rot)
    g.translate(x, y, z)
    pieces.push(g)
  }
  const cream = 0xffdfbc,
    honey = 0xff9309,
    lime = 0x79bd2b,
    iris = 0x442218,
    white = 0xfffaed
  for (const side of [-1, 1]) {
    const x = 0.38 * side - 0.115,
      green = side > 0,
      shirt = green ? 0x6eb525 : 0xec4a17,
      boot = green ? 0x35552b : 0x804529
    for (const l of [-1, 1]) {
      lump(x + l * 0.096, 0.095, 0.261, 0.105, 0.086, 0.161, boot)
      lump(x + l * 0.085, 0.191, 0.206, 0.076, 0.136, 0.098, green ? 0x457329 : 0x783a1c)
    }
    lump(x, 0.389, 0.24, 0.204, 0.239, 0.156, shirt, side * -0.052, (v) => {
      v.x *= 1 - 0.23 * v.y
      if (!green && v.y < -0.15) {
        v.x *= 1.06 + 0.37 * Math.abs(v.y) ** 2
        v.y = Math.max(v.y, -0.69)
      }
    })
    lump(x, 0.557, 0.256, 0.165, 0.045, 0.12, green ? 0x557e28 : 0xed9537)
    lump(x, 0.785, 0.246, 0.35, 0.31, 0.321, cream)
    for (const l of [-1, 1]) lump(x + l * 0.332, 0.757, 0.229, 0.052, 0.069, 0.039, 0xeaa16c)
    if (green) {
      lump(x, 0.988, 0.248, 0.364, 0.21, 0.358, lime, 0.064, (v) => {
        const s = v.y
        v.y += Math.max(0, s) ** 3 * 0.66
        v.x = v.x * (1 - 0.35 * s) + Math.max(0, s) ** 2 * 0.093
        v.z *= 1 - 0.4 * s
      })
      for (const a of [-1, 1]) lump(x + a * 0.301, 0.928, 0.31, 0.054, 0.127, 0.082, 0x66aa27, a * 0.33)
    } else {
      lump(x, 0.981, 0.255, 0.373, 0.255, 0.352, honey, 0.089, (v) => {
        v.y += 0.125 * Math.cos(v.x * 4) * Math.max(0, v.z)
      })
      lump(x - 0.046, 1.243, 0.237, 0.015, 0.052, 0.017, 0xd84219)
      lump(x - 0.05, 1.295, 0.237, 0.023, 0.028, 0.025, 0xf54114)
      for (const a of [-1, 1]) {
        lump(x + a * 0.305, 0.935, 0.298, 0.066, 0.147, 0.102, 0xf5780d, a * 0.32)
        lump(x + a * 0.23, 1.209, 0.2, 0.017, 0.065, 0.018, 0xe96a13, -a * 0.67)
        lump(x + a * 0.268, 1.254, 0.2, 0.033, 0.031, 0.031, 0xff7630)
      }
    }
    for (const a of [-1, 1]) {
      const eye = x + a * 0.127
      if (!green && a > 0) {
        for (const dir of [-1, 1])
          lump(eye + dir * 0.025, 0.788, 0.556, 0.033, 0.01, 0.014, iris, -dir * 0.51)
      } else {
        lump(eye, 0.793, 0.55, 0.059, 0.073, 0.022, white)
        lump(eye, 0.795, 0.566, 0.041, 0.062, 0.02, iris)
        lump(eye - 0.01, 0.826, 0.584, 0.012, 0.016, 0.008, white)
      }
      lump(eye, 0.883, 0.56, 0.057, 0.011, 0.01, 0x713f27, a * 0.18)
      lump(x + 0.206 * a, 0.721, 0.503, 0.055, 0.026, 0.014, 0xf59b78)
    }
    lump(x, 0.705, 0.554, 0.045, 0.04, 0.011, 0x992829)
    lump(x, 0.69, 0.561, 0.029, 0.019, 0.009, 0xf95e57)
    lump(x + 0.222 * side, 0.411, 0.374, 0.101, 0.152, 0.119, shirt, -side * 0.29)
    lump(x + 0.23 * side, 0.444, 0.479, 0.104, 0.105, 0.107, white)
    lump(x + 0.205 * side, 0.549, 0.55, 0.055, 0.107, 0.057, white, side * 0.29)
    for (let i = 0; i < 3; i++)
      lump(x + 0.238 * side, 0.424 + i * 0.039, 0.555, 0.067, 0.024, 0.039, 0xffebca)
    lump(x - 0.232 * side, 0.455, 0.27, 0.091, 0.116, 0.094, shirt, -side * 1.1)
    lump(x - 0.3 * side, 0.414, 0.285, 0.097, 0.081, 0.074, cream)
    lump(x - 0.337 * side, 0.405, 0.302, 0.083, 0.085, 0.08, cream)
    lump(x - 0.345 * side, 0.412, 0.342, 0.061, 0.052, 0.045, cream)
  }
  const statues = new T.Mesh(
    mergeGeometries(pieces),
    new T.MeshPhongMaterial({ vertexColors: true, shininess: 52, specular: 0x998880 }),
  )
  statues.scale.set(1, 0.929, 1)
  statues.name = 'paired-figures'
  statues.castShadow = statues.receiveShadow = true
  group.add(statues)
  for (const g of pieces) g.dispose()
  parent.add(group)
  return { group, red, statues }
}

// Object-space brick bond with antialiased mortar joints, colour variation,
// fine aggregate and contact shading around the sculpture and stairs.
export function brickMaterial() {
  const mat = new T.MeshLambertMaterial({ side: T.DoubleSide })
  mat.onBeforeCompile = (s) => {
    s.vertexShader =
      'varying vec3 courtXYZ;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ncourtXYZ=position;')
    s.fragmentShader =
      'varying vec3 courtXYZ;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
    #include <color_fragment>
    vec2 xy=courtXYZ.xz;
    vec2 bond=xy*vec2(5.0,9.6);
    bond.x+=mod(floor(bond.y),2.)*.5;
    vec2 p=floor(bond);
    vec3 v=fract(p.xyx*vec3(.1031,.11369,.13787));
    v+=dot(v,v.yzx+19.19);
    float k=fract((v.x+v.y)*v.z);
    float lane=abs(fract(xy.x*.127+.5)-.5);
    float tone=clamp(.28+k*.52-(lane<.19?.08:.27)+.18*sin(xy.x*.68)+.19*step(.76,k),0.,1.);
    vec3 albedo=mix(vec3(.417,.159,.084),vec3(.92,.71,.442),tone);
    vec2 gx=abs(fract(bond)-.5);
    vec2 df=clamp(fwidth(xy)*vec2(5.,9.6),vec2(.001),vec2(.45));
    vec2 grooves=smoothstep(vec2(.48,.46)-df*.53,vec2(.48,.46)+df*.5,gx);
    albedo=mix(albedo,vec3(.14,.094,.068),max(grooves.x,grooves.y)*.72);
    albedo*=.93+.078*fract(sin(dot(floor(xy*200.),vec2(12.9898,78.233)))*47312.);
    vec2 delta=(xy-vec2(-.26,20.79))*vec2(.68,2.95);
    float ao=.68*exp(-dot(delta,delta))+.34*exp(-abs(xy.y-15.9)*2.);
    ao+= .42*smoothstep(5.3,7.45,abs(xy.x))*(1.-smoothstep(16.,24.,xy.y));
    ao+= .14*exp(-abs(xy.x+6.6)*2.)*step(17.,xy.y)*step(xy.y,23.);
    diffuseColor.rgb*=albedo*(1.-ao);
    `,
      )
  }
  return mat
}

// Outboard steel hoops with bicycles set diagonally towards the stair.
export function cycleRacks(entry: T.Group) {
  const b = new Batch(),
    steel = 0x979d9f,
    shadow = 0x393939
  const r = random(162)
  for (const x of [-7.395, -7.04]) b.box(x, 0.228, 19.54, 0.063, 0.054, 6.02, steel)
  for (let i = 0; i < 9; i++) {
    const z = 16.82 + i * 0.676
    for (const dx of [-0.054, 0.054]) {
      const x = -7.22 + dx
      const pt = (j: number): Point => [
        x + 0.185 * Math.cos((j * Math.PI) / 12),
        0.275 + 0.437 * Math.sin((j * Math.PI) / 12),
        z + 0.024,
      ]
      for (let j = 0; j < 12; j++) b.beam(pt(j), pt(j + 1), 0.026, steel)
      for (const s of [-1, 1]) b.cylinder(x + s * 0.185, 0.222, z + 0.024, 0.015, 0.054, steel, 6)
    }
    if ([0, 3, 4, 7].includes(i)) continue
    const a = 0.16 + r() * 0.24,
      frame = pick([0x516779, 0x262b2c, 0x883235, 0x4c535c, 0x447496], r())
    const p = (x: number, h: number, y = 0) => local(-7.202, 0.204 + h, z, a, x, y)
    const rod = (x: number, h: number, X: number, H: number, w: number, c = frame) =>
      b.beam(p(x, h), p(X, H), w, c)
    for (const x of [0, 1.044]) {
      const pt = (i: number, d: number) =>
        p(x + d * Math.cos((i * TAU) / 30), 0.33 + d * Math.sin((i * TAU) / 30))
      for (let j = 0; j < 30; j++) {
        b.beam(pt(j, 0.312), pt(j + 1, 0.312), 0.043, 0x292825)
        b.beam(pt(j, 0.283), pt(j + 1, 0.283), 0.024, steel, 0.013)
        if (j % 2 === 0) b.beam(p(x, 0.33), pt(j, 0.281), 0.006, steel)
      }
      b.beam(p(x, 0.33, -0.088), p(x, 0.33, 0.088), 0.052, shadow)
    }
    rod(0, 0.33, 0.202, 1.01, 0.045)
    rod(0.164, 0.85, 0.635, 0.805, 0.043)
    rod(0.151, 0.75, 0.526, 0.324, 0.058)
    rod(0.526, 0.324, 0.639, 0.905, 0.043)
    rod(0.64, 0.795, 1.044, 0.33, 0.031)
    rod(0.522, 0.314, 1.044, 0.33, 0.034)
    b.box(...p(0.67, 0.91), 0.259, 0.074, 0.138, 0x24282c, a)
    b.box(...p(0.715, 0.866), 0.111, 0.042, 0.074, 0xcb4735, a)
    b.beam(p(0.207, 1, -0.27), p(0.207, 1, 0.27), 0.027, steel)
    for (const side of [-1, 1]) {
      b.beam(p(0.214, 1, side * 0.25), p(0.33, 1.03, side * 0.26), 0.047, shadow)
      b.beam(p(0.54, 0.32, side * 0.101), p(0.54, 0.32 + side * 0.158, side * 0.101), 0.03, steel)
      b.box(...p(0.54, 0.32 + side * 0.158, side * 0.168), 0.102, 0.031, 0.154, shadow, a)
      b.beam(p(0.547, 0.312, side * 0.088), p(1.044, 0.33, side * 0.055), 0.022, steel)
    }
    b.beam(p(0.54, 0.32, -0.105), p(0.54, 0.32, 0.099), 0.145, shadow)
  }
  const rack = b.add(
    entry,
    new T.MeshPhongMaterial({
      vertexColors: true,
      shininess: 34,
      specular: 0x515659,
      side: T.DoubleSide,
    }),
    'cycle-racks',
  )
  return rack
}
