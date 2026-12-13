import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { canvasMap } from './architecture'

// The paired sculptures, text and proportions were modelled from the two
// frontal photographs supplied with the project. Dimensions are estimates.
export function photoSpot(parent: T.Group) {
  const group = new T.Group()
  group.name = 'visitor-photo-spot'
  group.position.set(-0.26, 0.204, 20.64)
  const red = new T.MeshPhongMaterial({ color: 0xce171c, shininess: 47, specular: 0x672d29 })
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
      depth: 0.253,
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
  m.position.z = -0.227
  group.add(m)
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
      const k = 0.79 + 0.21 * v.y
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
  const cream = 0xffdeaf,
    honey = 0xff9309,
    lime = 0x8cc93a,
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
    })
    lump(x, 0.557, 0.256, 0.165, 0.045, 0.12, green ? 0x557e28 : 0xed9537)
    lump(x, 0.785, 0.246, 0.35, 0.31, 0.321, cream)
    for (const l of [-1, 1]) lump(x + l * 0.332, 0.757, 0.229, 0.052, 0.069, 0.039, 0xeaa16c)
    if (green) {
      lump(x, 1.015, 0.228, 0.348, 0.206, 0.334, lime, -0.038, (v) => {
        const s = v.y
        v.y += Math.max(0, s) ** 3 * 0.86
        v.x = v.x * (1 - 0.35 * s) + Math.max(0, s) ** 2 * 0.22
        v.z *= 1 - 0.4 * s
      })
      for (const a of [-1, 1]) lump(x + a * 0.301, 0.928, 0.31, 0.054, 0.127, 0.082, 0x66aa27, a * 0.33)
    } else {
      lump(x, 1.012, 0.23, 0.369, 0.223, 0.339, honey, 0.074, (v) => {
        v.y += 0.11 * Math.cos(v.x * 4) * Math.max(0, v.z)
      })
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
          lump(eye, 0.794 + dir * 0.016, 0.555, 0.052, 0.011, 0.014, iris, dir * 0.39)
      } else {
        lump(eye, 0.804, 0.546, 0.039, 0.06, 0.021, iris)
        lump(eye - 0.01, 0.826, 0.568, 0.012, 0.016, 0.008, white)
      }
      lump(eye, 0.886, 0.537, 0.051, 0.011, 0.01, 0x9d5931, -a * 0.21)
      lump(x + 0.208 * a, 0.727, 0.505, 0.055, 0.026, 0.014, 0xf59b78)
    }
    lump(x, 0.705, 0.554, 0.045, 0.04, 0.011, 0x992829)
    lump(x, 0.69, 0.561, 0.029, 0.019, 0.009, 0xf95e57)
    lump(x + 0.222 * side, 0.45, 0.316, 0.082, 0.143, 0.095, shirt, -side * 0.29)
    lump(x + 0.23 * side, 0.453, 0.45, 0.092, 0.095, 0.1, white)
    lump(x + 0.205 * side, 0.54, 0.463, 0.044, 0.089, 0.048, white, side * 0.29)
    for (let i = 0; i < 3; i++)
      lump(x + 0.238 * side, 0.424 + i * 0.039, 0.526, 0.055, 0.024, 0.035, 0xffebca)
    lump(x - 0.229 * side, 0.461, 0.27, 0.081, 0.178, 0.088, shirt, side * 1.12)
    lump(x - 0.337 * side, 0.395, 0.294, 0.081, 0.086, 0.08, cream)
    lump(x - 0.345 * side, 0.412, 0.342, 0.061, 0.052, 0.045, cream)
  }
  const statues = new T.Mesh(
    mergeGeometries(pieces),
    new T.MeshPhongMaterial({ vertexColors: true, shininess: 42, specular: 0x645148 }),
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
    float tone=clamp(.36+k*.4-(lane<.19?.12:.36)+.21*sin(xy.x*.68),0.,1.);
    vec3 albedo=mix(vec3(.45,.184,.116),vec3(.87,.66,.39),tone);
    vec2 gx=abs(fract(bond)-.5);
    vec2 df=clamp(fwidth(xy)*vec2(5.,9.6),vec2(.001),vec2(.45));
    vec2 grooves=smoothstep(vec2(.48,.46)-df*.53,vec2(.48,.46)+df*.5,gx);
    albedo=mix(albedo,vec3(.14,.094,.068),max(grooves.x,grooves.y)*.72);
    albedo*=.93+.078*fract(sin(dot(floor(xy*200.),vec2(12.9898,78.233)))*47312.);
    vec2 delta=(xy-vec2(-.26,20.79))*vec2(.68,2.95);
    float ao=.59*exp(-dot(delta,delta))+.34*exp(-abs(xy.y-15.9)*2.);
    diffuseColor.rgb*=albedo*(1.-ao);
    `,
      )
  }
  return mat
}
