import { towerSite, soffitLamps, slotAngle, shaftWindows } from './towerSite'
import * as T from 'three'
import { Batch, TAU, surface } from './batch'
import { label, litSurface, polar } from './signs'

/** Long panels and the two rows of inspection windows run continuously up the stack. */
type Programme = { night: { value: number }; amber: { value: number } }

function stackMaterial({ night, amber }: Programme) {
  const mat = new T.MeshPhongMaterial({ color: 0xfffef9, shininess: 16, specular: 0x282929 })
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { night, amber })
    s.vertexShader =
      'varying vec3 pShell;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\npShell=position;')
    s.fragmentShader =
      'varying vec3 pShell;uniform float night, amber;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
    #include <color_fragment>
    float theta=atan(pShell.z,pShell.x);
    float h=pShell.y;
    float collar = smoothstep(105.79,106.04,h);
    vec2 panels=vec2(theta*24./PI,mix(h/1.26,(h-106.13)/.92,collar));
    vec2 delta=abs(fract(panels+.5)-.5),pixel=max(fwidth(panels),vec2(.001));
    vec2 seam=vec2(1.)-smoothstep(vec2(.0),pixel*1.2+.009,delta);
    diffuseColor.rgb*=(1.-mix(.062,.186,collar)*max(seam.x,seam.y)*(1.-smoothstep(.16,.44,length(pixel))));
    diffuseColor.rgb*=.994+.006*sin(theta*48.)-.10*collar-.22*exp(-abs(h-33.)*.48);
    float bounce=.086+.048*max(0.,cos(theta-1.9));
    totalEmissiveRadiance+=vec3(1.,.99,.94)*(1.-night)*bounce;
    diffuseColor.rgb*=1.-.41*exp(-abs(h-111.65)*1.97);
    // The balcony hides the amber uplight itself. A short narrow beam
    // falls off into the wider spill under the roof. Above the roof
    // separate green-white beams graze the cylinder.
    float front=max(0.,cos(theta+.65759948));
    float lobby=(.091+.97*pow(front,2.5))*(1.-smoothstep(31.5,33.1,h));
    float focus=pow(front,15.)*exp(-.22*abs(h-7.9));
    float scatter=.28+.97*exp(-.079*max(0.,h-7.));
    totalEmissiveRadiance+=(vec3(1.,.294,.008)*scatter+vec3(2.4,1.34,.017)*focus)*night*lobby;
    float stripe=pow(max(0.,cos(5.*theta+1.65)),mix(2.9,.81,smoothstep(33.,84.,h)));
    float flood=(.086+.84*stripe)*(.145+1.26*exp(-max(0.,h-34.)*.052));
    float spill=(.11+.32*pow(max(0.,cos(10.*(theta+.65759948))),2.))*smoothstep(90.,112.,h);
    float cone=pow(max(0.,cos(theta*6.-1.27)),2.)*(.16+3.*exp(-max(0.,h-33.)*.073));
    float pool=exp(-abs(h-111.5)*.38)*(.28+1.1*pow(max(0.,cos(10.*(theta+.65759948))),1.6));
    vec3 green=vec3(.72,1.,.55)*flood+vec3(.83,.93,.61)*spill;
    vec3 white=vec3(.82,.97,1.)*(.049+cone+.42*flood+pool);
    totalEmissiveRadiance+=night*smoothstep(32.88,33.12,h)*mix(green,white,amber);
    totalEmissiveRadiance*=1.-.088*max(seam.x,seam.y)*(1.-smoothstep(.16,.44,length(pixel)));
   `,
      )
  }
  return mat
}

function curtainWall({ night, amber }: Programme) {
  const mat = new T.MeshPhongMaterial({ color: 0x314951, specular: 0x9eafbc, shininess: 66 })
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { night, amber })
    s.vertexShader =
      'varying vec3 pPane;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\npPane=position;')
    s.fragmentShader =
      'varying vec3 pPane;uniform float night, amber;\n' +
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
     vec3 env=mix(vec3(.004,.019,.026),vec3(.095,.283,.332),skyline);
     env+=vec3(.018,.028,.025)*smoothstep(-.49,-.16,ref.y);
     float fresnel=pow(1.-abs(dot(normal,eyeDir)),3.);
     float v=pPane.y>120.?pPane.y-120.:pPane.y-114.;
     float tint=1.-.36*smoothstep(3.64,4.58,v);
     float rooms=(.36+.64*rnd)*(.28+.7*smoothstep(.2,1.1,v))*(1.-.34*smoothstep(2.8,4.,v));
     outgoingLight=(outgoingLight*.31+env*(.59+fresnel)*(1.-night)*(.63+.37*rnd)*tint)*(pPane.y>120.?1.:.48);
     // The louvred cap shades the head of each pane. The canted lower
     // storey reflects the ground and a much smaller patch of sky.
     float mullion=abs(fract(theta*24./PI-.42)-.5);
     outgoingLight*=1.-.23*smoothstep(.37,.50,mullion);
     outgoingLight+=vec3(.008,.018,.014)*(1.-night)*step(120.,pPane.y)*smoothstep(3.06,4.45,v);
     float upper=step(120.,pPane.y);
     vec3 blueScene=mix(vec3(.045,.076,.098),vec3(.082,.21,.318),upper);
     vec3 orangeScene=mix(vec3(1.21,3.16,3.28),vec3(1.,.84,.57)*(.12+step(.54,rnd)*.71),upper);
     outgoingLight+=night*mix(blueScene,orangeScene,amber)*rooms;
     #include <opaque_fragment>
   `,
      )
  }
  return mat
}

// Match the two photographed colour combinations without a transparent
// shell over the glass. Keep the actual louvres, spaces and railings visible.
function addWash(mat: T.Material, programme: Programme) {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, programme)
    s.vertexShader =
      'varying vec3 part;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\npart=position;')
    s.fragmentShader =
      'varying vec3 part;uniform float night,amber;\n' +
      s.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
    float h=part.y;
    float radial=length(part.xz);
    float cap=exp(-abs(h-130.13)*1.16)*smoothstep(4.,7.,radial);
    float mast=smoothstep(134.4,136.,h)*(1.-smoothstep(2.,3.6,radial))*(1.-smoothstep(143.,159.,h));
    float rim=exp(-abs(h-119.03)*2.);
    float steel=exp(-abs(h-111.74)*.55)*(.33+.17*cos(10.*(atan(part.z,part.x)+.65759948)));
    vec3 warm=vec3(1.,.203,.016)*(cap*3.11+mast*(1.64+.52*cos(h*1.75))+rim*.38);
    vec3 cool=vec3(.83,1.,.94)*steel+vec3(.61,.72,.44)*exp(-abs(h-107.)*.59)*.12;
    totalEmissiveRadiance+=night*(cool+warm*amber+vec3(.01,.427,.67)*rim*(1.-amber));`,
      )
  }
}
function trimLighting(programme: Programme) {
  const mat = litSurface()
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, programme)
    s.vertexShader =
      'varying float level;\n' +
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nlevel=position.y;')
    s.fragmentShader =
      'varying float level;uniform float amber;\n' +
      s.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
   vec3 lamp=vColor.rgb;
   if(level<104.)lamp=vec3(.021,.082,1.)*amber;
   else if(level<107.)lamp=mix(lamp,vec3(.44,.61,.73),amber);
   else if(level<113.)lamp=mix(vec3(1.8,.93,.35),vec3(.82,1.,1.2),amber);
   else if(level>118.&&level<120.)lamp=mix(lamp,vec3(.89,.207,.045),amber);
   else if(level>129.)lamp=mix(lamp*.46,vec3(1.,.305,.057),amber);
   totalEmissiveRadiance*=lamp;`,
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
    [141.62, 151.4, 1.26, 1.03, 7],
    [151.4, 156.1, 0.51, 0.272, 4],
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
    b.cylinder(x, 135, z, 0.052, 3.54, 0x89979a, 8, 0.039)
    for (let j = 0; j < 6; j++) b.box(x, 136.25 + j * 0.45, z, 0.82, 0.05, 0.05, 0xe2e6e6, a)
    b.box(x, 136.06, z, 0.44, 1.8, 0.28, 0x9fa5a6, a)
  }
  for (const y of [141, 151.4, 154.7, 157.7]) collar(y, 0.43, 0.21, 0xd78c5a)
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
  const amber = { value: 1 }
  const programme = { night, amber }
  const panes = curtainWall(programme),
    concrete = stackMaterial(programme)
  const shell = new T.MeshPhongMaterial({ color: 0x959fa4, specular: 0x839399, shininess: 50 })
  const ledges = new Batch(),
    bars = new Batch(),
    lights = new Batch(),
    red = new Batch()
  group.position.set(towerSite.x, 0, towerSite.z)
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
  // Both rows are just tangential to the portal view. Use the near face
  // of the south-east row in the two telephoto elevations to set its bearing.
  const slot = slotAngle
  for (const a of [slot, slot + Math.PI]) {
    for (const y of shaftWindows) {
      lights.box(...polar(5.924, a, y - 2.07), 0.066, 0.171, 1.06, 0x92a3de, a)
      ledges.box(...polar(5.794, a, y), 0.106, 4.64, 1.38, 0x73808a, a)
      ledges.box(...polar(5.847, a, y), 0.042, 4.43, 1.195, 0x132c38, a)
      for (const v of [-1, 1])
        bars.box(...polar(5.877, a, y + v * 0.74), 0.025, 0.034, 1.21, 0x55666a, a)
    }
  }
  for (const y of [44.26, 60.02, 75.74, 91.48]) {
    for (let i = 0; i < 4; i++) {
      const a = slot + 0.572 + (TAU * i) / 4
      bars.box(...polar(5.967, a, y), 0.43, 0.315, 0.411, 0x667079, a)
      bars.box(...polar(6.07, a, y - 0.181), 0.55, 0.053, 0.461, 0x939798, a)
      if (y > 90) red.box(...polar(6.2, a, y + 0.073), 0.154, 0.23, 0.25, 0xff4826, a)
    }
  }
  for (const [y, r, h, c] of [
    [32.78, 6.11, 0.35, 0xb2b7b6],
    [105.71, 5.91, 0.16, 0x626b70],
    [106.15, 6.67, 0.26, 0xbdcbcc],
    [109.58, 7.11, 0.068, 0x9ba5ad],
    [110.64, 7.13, 0.079, 0xb8c0c0],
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
    [130.32, 11.65, 0.36, 0xdfe0dc],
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
        i % 4 === 0 ? 0.114 : 0.082,
        y > 120 ? 0xc8ccc1 : 0x8d9895,
        0.157,
      )
      if (y > 120) bars.beam(polar(r2, a, top), polar(10.54, a, 126.71), 0.106, 0xc1cbcf, 0.14)
    }
    for (const level of y > 120 ? [0.235, 0.529, 0.741, 0.965] : [0.243, 0.535, 0.96])
      ring(y + (top - y) * level, r + (r2 - r) * level + 0.062, 0.085, 0xa8b5b8)
    ring(y + 0.14, r + 0.109, 0.71, y > 120 ? 0x285352 : 0x1b383e, r + (r2 - r) * 0.19 + 0.05)
  }
  for (let i = 0; i < 48; i++) {
    const a = (TAU * i) / 48
    bars.beam(polar(7.46, a, 111.6), polar(10.4, a, 114.02), 0.11, 0xb7c3bf, 0.15)
    bars.beam(polar(7.66, a, 127.3), polar(6.73, a, 129.51), 0.115, 0x546574)
    if (i % 3 === 0) {
      bars.beam(polar(6.51, a, 129.12), polar(11.54, a, 130.44), 0.235, 0xdedcd3, 0.285, true)
      bars.beam(polar(5.92, a, 130.82), polar(11.56, a, 130.57), 0.142, 0xd0d5d7)
    }
  }
  // Real air gaps between the concentric sunshade blades. Use uncapped
  // tapered rings so the sky is visible between the ribs from below.
  ring(130.37, 11.64, 0.045, 0xabb2b2, 11.29)
  ring(130.61, 11.62, 0.07, 0xe0dfd8, 11.23)
  for (let j = 0; j < 7; j++) {
    const r = 6.32 + j * 0.711
    ring(130.44, r, 0.088, 0xe2e2db, r + 0.325)
    ring(130.44, r, 0.105, 0xbabeb9)
  }
  for (let i = 0; i < 9; i++) ring(131.56 + 0.265 * i, 5.92, 0.098, 0xcbd1d4)
  for (let i = 0; i < 24; i++) {
    const a = (i * TAU) / 24
    bars.beam(polar(5.78, a, 130.92), polar(5.77, a, 134.92), 0.087, 0xc9cdca)
    bars.beam(polar(6.6, a, 129.62), polar(9.11, a, 130.35), 0.14, 0x7a8c90)
  }

  // Recessed lamps below the sloping cafe windows are visible from
  // street level. The light is recessed in a separate metal collar.
  for (const [x, y, z] of soffitLamps) {
    bars.cylinder(x, y, z, 0.47, 0.45, 0x494e50, 12, 0.44)
    bars.cylinder(x, y - 0.04, z, 0.441, 0.087, 0xbfc3be, 12)
    lights.cylinder(x, y - 0.121, z, 0.373, 0.125, 0xffdfa0, 12, 0.372)
  }
  for (const [y, r, w, color] of [
    [106.18, 6.7, 0.072, 0x9fac80],
    [113.83, 10.39, 0.081, 0x264f52],
    [119.06, 12.735, 0.46, 0x00abde],
    [124.95, 12.96, 0.138, 0x955916],
    [130.69, 11.68, 0.14, 0xffbf59],
    [133.68, 5.84, 0.41, 0xffecc8],
  ])
    lights.cylinder(0, y, 0, r, w, color, 96, r, false)
  lattice(bars, red)
  const glow = trimLighting(programme),
    beacons = litSurface(0.15)
  glow.color.set(0x858f91)
  addWash(shell, programme)
  const edges = surface()
  addWash(edges, programme)
  const trim = ledges.add(group, edges, 'cladding')
  const metal = new T.MeshPhongMaterial({
    vertexColors: true,
    side: T.DoubleSide,
    shininess: 48,
    specular: 0x49515b,
  })
  addWash(metal, programme)
  bars.add(group, metal, 'radial-trusses')
  lights.add(group, glow, 'ring-lights', false)
  red.add(group, beacons, 'clearance-lights', false)
  const interior = makeInterior(group)
  parent.add(group)
  return { group, trim, panes, interior, glow, beacons, night, amber }
}
