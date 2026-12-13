import * as T from 'three'
import { Batch, TAU, surface } from './batch'
import { label, litSurface, polar } from './signs'

/** Long panels and the two rows of inspection windows run continuously up the stack. */
function stackMaterial(night: { value: number }) {
  const mat = new T.MeshPhongMaterial({ color: 0xecece7, shininess: 19, specular: 0x272824 })
  mat.onBeforeCompile = (s) => {
    s.uniforms.night = night
    s.vertexShader =
      'varying vec3 pShell;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\npShell=position;')
    s.fragmentShader =
      'varying vec3 pShell;uniform float night;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
    #include <color_fragment>
    float theta=atan(pShell.z,pShell.x);
    float h=pShell.y;
    vec2 panels=vec2(theta*24./PI,h/1.26);
    vec2 delta=abs(fract(panels+.5)-.5),pixel=max(fwidth(panels),vec2(.001));
    vec2 seam=vec2(1.)-smoothstep(vec2(.0),pixel*1.2+.009,delta);
    diffuseColor.rgb*=(1.-.148*max(seam.x,seam.y)*(1.-smoothstep(.16,.44,length(pixel))));
    diffuseColor.rgb*=.986+.014*sin(theta*48.)-.21*smoothstep(103.,107.,h)-.12*exp(-abs(h-33.)*.42);
    float lobby=pow(max(0.,cos(theta+.65759948)),4.)*(1.-smoothstep(29.,36.,h));
    totalEmissiveRadiance+=vec3(1.,.38,.018)*night*lobby*1.56;
    float flood=(.41+.51*pow(abs(cos(theta*4.)),5.))*(.27+.73*exp(-abs(h-34.)*.02));
    totalEmissiveRadiance+=vec3(.84,.92,1.)*night*(1.-lobby)*(flood+.53*smoothstep(92.,108.,h));
   `,
      )
  }
  return mat
}

function curtainWall(night: { value: number }) {
  const mat = new T.MeshPhongMaterial({ color: 0x314951, specular: 0x9eafbc, shininess: 66 })
  mat.onBeforeCompile = (s) => {
    s.uniforms.night = night
    s.vertexShader =
      'varying vec3 pPane;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\npPane=position;')
    s.fragmentShader =
      'varying vec3 pPane;uniform float night;\n' +
      s.fragmentShader.replace(
        '#include <opaque_fragment>',
        `
     vec3 eyeDir=isOrthographic?vec3(0.,0.,1.):normalize(vViewPosition);
     vec3 ref=normalize((vec4(reflect(-eyeDir,normal),0.)*viewMatrix).xyz);
     float theta=atan(pPane.z,pPane.x);
     float pane=floor(theta*24./PI);
     float rnd=fract(sin(pane*425.2)*857.12);
     float mountain=.083+.06*sin(ref.x*10.+ref.z*3.)+.025*cos(ref.x*34.);
     float skyline=smoothstep(mountain-.04,mountain+.01,ref.y+.08*(rnd-.5));
     vec3 env=mix(vec3(.012,.038,.049),vec3(.21,.44,.62),skyline);
     env+=vec3(.04,.06,.07)*smoothstep(-.75,-.5,ref.y);
     float fresnel=pow(1.-abs(dot(normal,eyeDir)),3.);
     float v=pPane.y>120.?pPane.y-120.:pPane.y-114.;
     float tint=1.-.36*smoothstep(3.64,4.58,v);
     float rooms=(.36+.64*rnd)*(.28+.7*smoothstep(.2,1.1,v))*(1.-.34*smoothstep(2.8,4.,v));
     outgoingLight=outgoingLight*.57+env*(.52+fresnel)*(1.-night)*(.77+.23*rnd)*tint;
     outgoingLight+=night*mix(vec3(1.,.67,.31),vec3(.41,.77,1.),step(120.,pPane.y))*rooms;
     #include <opaque_fragment>
   `,
      )
  }
  return mat
}

function lattice(b: Batch, light: Batch) {
  const metal = 0xa7b5bd,
    shade = 0x637681
  const collar = (y: number, r: number, h: number, c: number) =>
    b.cylinder(0, y, 0, r, h, c, 64, r, false)
  // A short metal shroud at roof level carries the narrow upper lattice.
  b.cylinder(0, 135, 0, 1.93, 6.65, 0x948474, 32, 1.71)
  for (let i = 0; i < 16; i++) {
    const a = (TAU * i) / 16
    b.beam(polar(1.94, a, 135.12), polar(1.73, a, 141.68), 0.066, 0xb5ad9f)
  }
  for (const y of [135.19, 136.1, 139.8, 141.27]) collar(y, 1.99 - (y - 135) * 0.03, 0.099, 0x9d978e)
  // Two tapered open truss sections and a central broadcast mast.
  for (const [lo, hi, r0, r1, count] of [
    [141.62, 151.4, 1.35, 0.949, 7],
    [151.4, 157.8, 0.63, 0.282, 5],
  ]) {
    const pt = (i: number, j: number) =>
      polar(r0 + ((r1 - r0) * i) / count, (TAU * (j + 0.5)) / 4, lo + ((hi - lo) * i) / count)
    for (let j = 0; j < 4; j++) {
      b.beam(pt(0, j), pt(count, j), 0.18, metal)
      for (let i = 0; i < count; i++) {
        b.beam(pt(i, j), pt(i, j + 1), 0.115, metal)
        b.beam(pt(i, j), pt(i + 1, j + 1), 0.082, shade)
        b.beam(pt(i + 1, j), pt(i, j + 1), 0.082, metal)
      }
    }
    b.box(0, hi, 0, r1 * 1.62, 0.23, r1 * 1.62, metal)
  }
  for (let i = 0; i < 40; i++) b.box(0.4, 135.4 + i * 0.535, 0, 0.38, 0.06, 0.08, 0xf3f4f4)
  for (const a of [0.23, 2.58, 4.3]) {
    const [x, , z] = polar(4.66, a, 0)
    b.cylinder(x, 135, z, 0.07, 4.35, 0x89979a, 8, 0.05)
    for (let j = 0; j < 6; j++) b.box(x, 136.25 + j * 0.45, z, 0.82, 0.05, 0.05, 0xe2e6e6, a)
    b.box(x, 136.06, z, 0.44, 1.8, 0.28, 0x9fa5a6, a)
  }
  for (const y of [141, 151, 157.7]) collar(y, 0.43, 0.21, 0xd78c5a)
  light.cylinder(0, 159.53, 0, 0.19, 0.36, 0xff4d28, 8)
  for (let j = 0; j < 24; j++) {
    const a = (j * TAU) / 24
    b.beam(polar(5.43, a, 134.94), polar(5.43, a, 136.08), 0.068, shade)
    if (j % 4 === 0) light.box(...polar(5.47, a, 135.87), 0.2, 0.27, 0.26, 0xff6847, a)
  }
  for (const h of [135.48, 136.05]) collar(h, 5.45, 0.052, metal)
}

function makeInterior(parent: T.Group) {
  const inside = new T.Group()
  inside.name = '6F-observation-gallery'
  const deck = new Batch(),
    chrome = new Batch(),
    lamps = new Batch()
  deck.cylinder(0, 119.94, 0, 12.73, 0.06, 0xbdb7a6, 96)
  deck.cylinder(0, 124.18, 0, 12.94, 0.35, 0xe8e5dc, 96)
  deck.cylinder(0, 120, 0, 5.92, 4.2, 0xc0a38b, 72)
  deck.cylinder(0, 120, 0, 11.96, 0.1, 0xe7e0ce, 96)
  for (const r of [6.35, 7.45, 8.55, 9.65, 10.75, 11.85]) {
    deck.cylinder(0, 120.099, 0, r, 0.009, 0xa3a092, 96, r + 0.019, false)
  }
  for (let i = 0; i < 48; i++) {
    const a = (TAU * (i + 0.42)) / 48
    deck.beam(polar(6, a, 120.103), polar(11.9, a, 120.103), 0.012, 0x99988e, 0.006)
    if (i % 2 === 0) {
      chrome.beam(polar(11.89, a, 120.09), polar(11.89, a, 120.91), 0.066, 0x6f7c7d)
      lamps.box(...polar(10.91, a, 124.144), 0.24, 0.09, 0.24, 0xffebc5, a)
    }
    if (i % 6 === 0) {
      deck.box(...polar(6.03, a, 122.26), 0.29, 3.81, 2.91, 0x493f39, a)
      deck.box(...polar(6.21, a, 122.29), 0.11, 2.16, 2.72, 0x253f47, a)
    }
  }
  const rail = (y: number, r: number, h: number, c: number) =>
    chrome.cylinder(0, y, 0, r, h, c, 96, r, false)
  rail(120.07, 12.35, 0.36, 0x658080)
  rail(120.44, 12.35, 0.075, 0xc5cdca)
  rail(120.08, 11.89, 0.12, 0x566168)
  rail(120.85, 11.89, 0.069, 0x938979)
  rail(124.08, 12.64, 0.13, 0x51616b)
  for (let i = 0; i < 8; i++) {
    const a = ((i + 0.07) * TAU) / 8
    label(
      inside,
      polar(6.3, a, 122.25),
      2.51,
      0.88,
      a - Math.PI / 2,
      ['양산의 오늘', 'YANGSAN', '양산천', '낙동강', '물금읍', '천성산', '양산의 어제', '양산의 내일'][
        i
      ],
      'YANGSAN  ·  6F',
      '#234452',
      '#dfefed',
      0.55,
    )
  }
  deck.add(inside, surface({ emissive: 0x27211a }), 'gallery-inside', false, false)
  chrome.add(inside, surface(), 'sill', false, false)
  lamps.add(inside, litSurface(1.28), 'gallery-lamps', false, false)
  inside.visible = false
  parent.add(inside)
  return inside
}

export function tower(parent: T.Object3D, group: T.Group) {
  const night = { value: 0 }
  const panes = curtainWall(night),
    concrete = stackMaterial(night)
  const shell = new T.MeshPhongMaterial({ color: 0x959fa4, specular: 0x839399, shininess: 50 })
  const ledges = new Batch(),
    bars = new Batch(),
    lights = new Batch(),
    red = new Batch()
  group.name = 'Yangsan Tower · 659270446'
  group.traverse((m) => {
    if (m instanceof T.Mesh) {
      m.material = ['gallery', 'cafe'].includes(m.name) ? panes : m.name === 'shaft' ? concrete : shell
      m.geometry.computeVertexNormals()
      m.castShadow = true
      m.receiveShadow = true
    }
  })
  const ring = (y: number, r: number, h: number, c: number, r2 = r) =>
    ledges.cylinder(0, y, 0, r, h, c, 96, r2, false)
  // The two narrow, dark rows are staggered with the seams of the outer skin.
  for (const a of [2.48399317 - Math.PI / 2, 2.48399317 + Math.PI / 2]) {
    for (let i = 0; i < 12; i++) {
      const y = 44.8 + i * 5.07
      ledges.box(...polar(5.819, a, y), 0.105, 4.45, 1.42, 0x909a9e, a)
      ledges.box(...polar(5.88, a, y), 0.05, 4.19, 1.18, 0x264653, a)
      for (const v of [-1, 1])
        bars.box(...polar(5.921, a, y + v * 0.67), 0.04, 0.064, 1.18, 0x7a919b, a)
    }
  }
  for (const y of [40, 72, 92, 104]) {
    for (let i = 0; i < 6; i++) {
      const a = (TAU * (i + 0.5)) / 6
      bars.box(...polar(5.96, a, y), 0.42, 0.37, 0.39, 0x465156, a)
      red.box(...polar(6.18, a, y + 0.08), 0.12, 0.22, 0.27, 0xff4826, a)
    }
  }
  for (const [y, r, h, c] of [
    [32.78, 6.11, 0.35, 0xb2b7b6],
    [105.71, 5.91, 0.16, 0x626b70],
    [106.15, 6.67, 0.26, 0xbdcbcc],
    [109.58, 7.13, 0.13, 0x7e8b8f],
    [110.64, 7.19, 0.14, 0x8a9296],
    [111.74, 7.75, 0.21, 0xb8c2c6],
    [112.36, 8.63, 0.22, 0xcad3d5],
    [113.89, 10.44, 0.12, 0xe4e8e8],
    [114.14, 10.47, 0.28, 0x6d9795],
    [118.53, 12.26, 0.18, 0xaabcb8],
    [118.78, 12.39, 0.24, 0x5a686b],
    [119.48, 12.62, 0.17, 0xd4d9da],
    [120.01, 12.63, 0.22, 0x414d52],
    [124.48, 13.16, 0.27, 0x596369],
    [124.76, 13.09, 0.12, 0xd3dce1],
    [126.58, 10.75, 0.19, 0x56636d],
    [127.07, 9.88, 0.26, 0xe1e2df],
    [127.47, 7.95, 0.34, 0x4e6572],
    [129.11, 6.99, 0.28, 0x414d55],
    [129.87, 7.32, 0.22, 0xdfdfdb],
    [130.45, 11.65, 0.23, 0xacb5ba],
    [131.01, 5.94, 0.5, 0xe5e7e4],
    [131.59, 5.81, 2.1, 0x879397],
    [134.18, 5.83, 0.78, 0xdee1dd],
  ])
    ring(y, r, h, c)
  // Glazing follows the profile instead of an upright cylinder.
  for (const [y, top, r, r2, n] of [
    [114, 118.65, 10.31, 12.1, 48],
    [120.04, 124.62, 12.55, 12.98, 48],
  ]) {
    for (let i = 0; i < n; i++) {
      const a = ((i + 0.42) * TAU) / n
      bars.beam(
        polar(r + 0.026, a, y),
        polar(r2 + 0.026, a, top),
        i % 4 === 0 ? 0.162 : 0.104,
        0xc9d2d0,
        0.22,
      )
      if (y > 120) bars.beam(polar(r2, a, top), polar(10.54, a, 126.71), 0.106, 0xc1cbcf, 0.14)
    }
    for (const level of [0.22, 0.52, 0.95])
      ring(y + (top - y) * level, r + (r2 - r) * level + 0.062, 0.085, 0xa8b5b8)
    ring(y + 0.14, r + 0.128, 0.73, 0x478080, r + (r2 - r) * 0.19 + 0.05)
  }
  for (let i = 0; i < 48; i++) {
    const a = (TAU * i) / 48
    bars.beam(polar(7.46, a, 111.6), polar(10.4, a, 114.02), 0.11, 0xb7c3bf, 0.15)
    bars.beam(polar(7.66, a, 127.3), polar(6.73, a, 129.51), 0.115, 0x546574)
    if (i % 2 === 0) {
      bars.beam(polar(6.89, a, 129.58), polar(11.56, a, 130.49), 0.167, 0xdee1e3, 0.17)
      bars.beam(polar(5.92, a, 131.19), polar(11.56, a, 130.59), 0.12, 0xc3cacc)
    }
  }
  ring(130.53, 11.53, 0.31, 0xced3d3, 6.1)
  for (let i = 0; i < 9; i++) ring(131.56 + 0.265 * i, 5.92, 0.098, 0xcbd1d4)
  for (let i = 0; i < 24; i++) {
    const a = (i * TAU) / 24
    bars.beam(polar(5.78, a, 130.92), polar(5.77, a, 134.92), 0.087, 0xc9cdca)
    bars.beam(polar(6.6, a, 129.62), polar(9.11, a, 130.35), 0.14, 0x7a8c90)
  }

  for (const [y, r, w, color] of [
    [106.18, 6.7, 0.08, 0xbce7ff],
    [113.83, 10.39, 0.14, 0x75feee],
    [119.06, 12.64, 0.41, 0x93b8bf],
    [124.95, 12.96, 0.14, 0xfeecac],
    [130.69, 11.68, 0.14, 0xffbf59],
    [133.68, 5.84, 0.41, 0xffecc8],
  ])
    lights.cylinder(0, y, 0, r, w, color, 96, r, false)
  lattice(bars, red)
  const glow = litSurface(),
    beacons = litSurface(0.15)
  glow.color.set(0x858f91)
  const trim = ledges.add(group, surface(), 'cladding')
  bars.add(
    group,
    new T.MeshPhongMaterial({
      vertexColors: true,
      side: T.DoubleSide,
      shininess: 48,
      specular: 0x49515b,
    }),
    'radial-trusses',
  )
  lights.add(group, glow, 'ring-lights', false)
  red.add(group, beacons, 'clearance-lights', false)
  const interior = makeInterior(group)
  parent.add(group)
  return { group, trim, panes, interior, glow, beacons, night }
}
