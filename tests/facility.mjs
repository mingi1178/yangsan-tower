import { launch, open, shot } from './browser.mjs'
import assert from 'node:assert/strict'

// Reference cameras use the tower axis, gallery rim, roof corners and tank
// centres. The poses are estimates. Focal lengths are in image pixels.
const offset = {
  'station-zoom': [-0.00322, 0],
  'winter-portal': [-0.01893, 65.615],
  'winter-warm': [0.0082, 113.316],
  'night-rim': [-0.01784, -53.041],
}
const relative = new Set([
  'profile-side',
  'low-portal',
  'under-disc',
  'profile-a',
  'profile-b',
  'portal',
  'oblique',
  'riverside',
  'aerial',
])
const sites = {
  'east-course': [1440, 900, 534, 2.3, -72, -2.143762, 0.046048, 654],
  'east-school': [1440, 900, 552, 3.01, -52, -2.728464, 0.09991, 685],
  'east-park': [1440, 900, 643, 25, -64, -0.132552, -0.237719, 720],
  'east-north': [1440, 900, 617, 32, 1, -2.260832, -0.145856, 802],
  'east-yard': [1440, 900, 557, 27, 9, 2.21831, -0.322, 826],
  'east-area': [1440, 1080, 242, 118, 36, 1.721308, -0.460996, 754],
  'east-halls': [1440, 900, 295, 19, 11, 2.218853, -0.146994, 865],
  'east-docks': [1440, 900, 318, 32, 192, 0.486899, -0.4228, 822],
  'east-roofs': [1440, 900, 343, 73, 38, 2.250705, -0.813998, 744],
  'east-industrial': [1440, 900, 381, 82, 327, 0.376152, -0.524365, 891],
  'east-logis': [1440, 900, 394, 63, 133, 1.147625, -0.303532, 1215],
  'east-roof': [1440, 900, 569, 94, 34, -2.340811, -0.940453, 973],
  'east-futsal': [1440, 900, 532.19, 36.42, 41.07, -2.50263, -0.0527, 868],
  'east-fashion': [1440, 900, 587, 4.09, 142, 0.13337, 0.304, 659],
  'east-post': [1440, 900, 695, 49, 98, -0.683709, -0.390419, 986],
  'east-trucks': [1440, 900, 596, 4.52, 33, 1.747505, 0.086972, 625],
  'east-scania': [1440, 900, 498, 5.3, 37, -0.937, 0.013, 728],
  'east-side': [1440, 900, 526, 72, 55, -0.844154, -0.614666, 831],
  'east-driving': [1440, 900, 575, 36, 16, -0.423439, -0.411638, 769],
  'east-freight': [1440, 900, 632, 74, 86, 0.586667, -0.294454, 1089],
  'east-kt': [1440, 900, 735, 6.22, -91, 1.988, 0.079, 691],
  'east-woods': [1440, 900, 774, 88, 300, 0.998043, -0.42746, 864],
  'east-shops': [1440, 900, 687, 69, 95, 2.172364, -0.360777, 964],
  'toll-deck': [1360, 1020, 8.4, 121.6, 8.66, 2.35, -0.255, 8300],
  'toll-near': [1440, 900, 301.81, 1.93, 304.59, 2.168, 0.054, 1145],
  'toll-city': [1440, 900, 408.08, 2.2, 370.61, -0.981, 0.031, 1649],
  'toll-air': [1440, 900, 345.97, 63, 235.25, 3.055, -0.626, 1135],
  'toll-counter': [1360, 860, 432.2, 18, 289.42, -2.08, -0.201, 1188],
  'yangju-air': [1360, 765, -149.082, 39.396, -138.857, 0.9904, -0.3643, 1325.78],
  'yangju-door': [1440, 900, -96.5, 5.53, -171.31, 0.916, 0.012, 929],
  'yangju-yard': [1440, 900, -94.8, 2.17, -174, 0.937, 0.151, 855],
  'yangju-pump': [1200, 900, -66, 22, -89, -0.978, -0.307, 793],
  'yangju-deck': [1440, 1080, -1.71, 121.6, -11.97, -0.136, -0.471, 1179],
  'yangju-rink': [1300, 860, 91, 3.2, -228, -1.897, -0.044, 825],
  'yangju-plan': [1200, 1000, -44, 147, -174, 0, -Math.PI / 2, 1012],
  'tower-amber': [816, 2224, -273.72342, 60.70565, -622.14349, 2.71089, 0.0249545, 7947.76166],
  'winter-warm': [800, 1200, 55.83114, 1.90093, 1.32627, -1.69432, 0.79932, 656.1126],
  'night-rim': [800, 1067, 49.39539, 1.65761, -42.4963, -2.5174, 0.77799, 673.81324],
  'station-zoom': [1600, 1200, -11.51, 121.6, 2.85, -1.83, -0.2496, 5913],
  'station-bank': [1440, 930, -383.8, 2.18, 144.73, -1.221, 0.184, 884],
  'station-platform': [1440, 868, -437.3, 13.68, 164.77, 0.119, -0.032, 832],
  'station-urban': [1440, 886, -476.6, 1.28, 141, 0.412, 0.167, 768],
  'station-above': [1440, 1040, -303, 148, 208, -1.124, -0.565, 1114],
  'station-door': [1440, 900, -407.34, 1.95, 139.5, -0.972, 0.113, 719],
  'station-west': [1360, 873, -497.5, 0.91, 113, 1.242, 0.233, 724],
  'station-podium': [1440, 880, -341.6, 64.92, 204.04, -1.036, -0.183, 1327],
  'station-north': [1440, 900, -450.9, 1.985, 24.71, 2.492, 0.162, 897],
  'station-mid': [1600, 1000, -214, 52, 113, -1.633, -0.108, 1589],
  'heating-near': [1392, 1044, -234.691446, 1.035351, 186.24909, 1.425568, 0.401349, 1008.57576],
  'winter-portal': [800, 1067, 54.24455, 1.87147, 1.57522, -1.64917, 0.74142, 478.986],
  'parking-aisle': [1280, 972, 49.77, 1.59, -36.76, -2.097, -0.043, 1030],
  'parking-board2': [1200, 876, 52.85, 1.84, -30.28, -2.925, 0.034, 987],
  'parking-board3': [1200, 876, 53.652, 1.91, -31.04, -2.867, 0.033, 1187],
  'parking-entry': [1280, 912, 49.46, 2.82, -24.68, -2.502, 0.091, 817],
  'parking-board': [1200, 876, 53.16, 1.875, -30.82, -2.97, 0.034, 986],
  'parking-axis': [1330, 880, 33.3, 79, -26.77, -2.228, -1.455, 892],
  'parking-plan': [1310, 1140, 33.84, 76, -20.68, 0, -1.5707, 896],
  'parking-kerb': [1320, 864, 40.3, 1.82, -27.48, -2.865, -0.19, 900],

  'recovery-south': [1360, 850, 146, 59.9, 268, -0.599, -0.206, 1226],
  'recovery-annex': [1400, 890, 53.49, 52.38, 143.43, -0.881, -0.56, 944],
  'recovery-courtyard': [1320, 854, -27.01, 21, 141.03, 0.405, -0.231, 843],
  'heating-west': [1360, 1020, -481.29, 92.197, 171.8926, 1.547, -0.071, 1528],
  'heating-court': [1450, 920, -209, 39, 143, 1.28, -0.41, 911],
  'heating-bank': [1490, 868, -316, 12.2, 207.14, 1.482, 0.143, 947],
  'heating-south': [1430, 884, -138, 129, 309, 0.03, -0.632, 904],
  'resident-aerial': [1404, 790, 221.218, 98.382, 2.618, 0.524441, -0.577853, 1123.65],
  'resident-gate': [1560, 620, 299.694, 2.94, -110.891, -0.089, 0.128, 501],
  'resident-side': [1490, 828, 252.959, 11, -98.48, 0.798, -0.063, 1040],
  'resident-steps': [1320, 840, 282.279, 8, -112.71, -0.034, -0.39, 675],
  'resident-close': [1200, 900, 296.62, 2.84, -120.58, 0.30284, 0.285, 815],
  'resident-pylon': [1350, 897, 242.88, 2.49, -108.6, 0.945, 0.126, 1162],
  'resident-rear': [1440, 900, 324.56, 26.3, -201.66, -2.631, -0.364, 763],
  'resident-plan': [1440, 850, 309.55, 126.61, -126.61, -0.30716, -1.43, 761],
  'creek-crossing': [1344, 830, -142.71, 0.141, 38.69, -0.492, -0.123, 784],
  'creek-bank': [1280, 820, -104.11, 27.94, 3.77, -1.844, -0.457, 898],
  'cycle-east': [1350, 840, -265.88, -2.34, 227.41, 0.095, -0.172, 760],
  'cycle-tower': [1350, 840, -60.54, 1.62, -7.94, 1.011, -0.171, 760],
  'cycle-track': [1350, 840, -95.83, 0.69, -41.5, 0.995, -0.176, 766],
  'cycle-west': [1350, 840, -404.7, 1.96, 71, 3.256, -0.18, 747],
  'cycle-joint': [1440, 880, -245, 44, 39, 1.89, -0.46, 819],
  'cycle-bridge': [1440, 880, -294, 24, 90, 2.93, -0.254, 829],
  'profile-side': [1360, 1050, 127.04, 37, 109.47, -0.682, 0.25, 1460],
  'low-portal': [900, 1200, 90.97732, 2.2481, -70.50768, 4.02256, 0.46944, 943.8588],
  'under-disc': [1024, 1260, 44.83, 12, 48.91, -0.742, 1.006, 2147],
  'profile-a': [702, 1086, 48.35318, 4.94699, 469.16401, -0.16675, 0.1673, 2915.01787],
  'profile-b': [716, 1024, -99.32096, 3.21475, 534.30111, 0.1866, 0.15174, 3639.24622],
  portal: [800, 1090, 94.052, 2.26, -108.11, 3.871, 0.43, 1316],
  oblique: [1200, 900, 146.73803, 79.24051, 145.14655, -0.74354, -0.04693, 747.4226],
  riverside: [1200, 1200, -396.99, 3.02, 157.66, 1.35168, 0.19525, 2136.58],
  levee: [1390, 832, -242, 3, 137, 0.919, -0.003, 982],
  aerial: [1200, 1010, 67.85, 189.87, -296.69, -2.88248, -0.20655, 1498.25],
  'deck-north': [1440, 960, 4.635, 121.6, -10.72, 0.40809, -0.15183, 1056.25],
  'deck-south': [1400, 1050, 0.404, 121.6, 11.673, 3.10702, -0.20392, 1173.58],
  'glass-north': [672, 1024, -152.1, 54, 100.6, Math.PI, 0, 679],
  'glass-east': [672, 1024, -78.1, 54, 174.6, -Math.PI / 2, 0, 679],
  'glass-west': [672, 1024, -226.1, 54, 174.6, Math.PI / 2, 0, 679],
  'glass-south': [672, 1024, -152.1, 54, 248.6, 0, 0, 679],
  'glass-day': [1600, 1200, -5.93503, 121.6, 10.53297, 3.62791, -0.1115, 1042.3],
  'glass-detail': [800, 1160, -10.40637, 121.6, 6.15431, 3.8415, -0.302, 3539],
  'neon-west': [1600, 900, -10.40637, 121.6, 6.15431, 4.22552, -0.022, 827.435],
  'neon-south': [1440, 808, -3.00666, 121.6, 11.71017, 3.38696, -0.18263, 900.385],
  works: [1440, 950, -274, 106, 24, 1.94, -0.39, 1210],
  flue: [1280, 900, -207, 38, 121, 1.65, -0.06, 1090],
  cladding: [1280, 900, 85, 38, 123, -0.935, -0.156, 1170],
}
const b = await launch()
try {
  const { page: p, errors } = await open(b, 1200, 1200, false, { reducedMotion: 'reduce' })
  await p.addStyleTag({ content: '.hud,header{display:none!important}' })
  await p.evaluate(async () => {
    const { world: w, c } = ys
    c.cancel()
    await w.beyond.prepare()
    w.beyond.toggle(true)
    w.terrain.base.visible = false
  })
  const list = process.argv.slice(2)
  for (const name of list.length ? list : Object.keys(sites)) {
    const [width, height, ...args] = sites[name]
    await p.setViewportSize({ width, height })
    await p.waitForFunction(([w, h]) => ys.c.w === w && ys.c.h === h, [width, height])
    await p.evaluate(
      ([x, y, z, yaw, tilt, f, h, hour, near, season, palette, relative, [roll, dy]]) => {
        const { day, world: w, c } = ys
        w.landmark.interior.visible = y === 121.6
        w.landmark.trim.visible = !w.landmark.interior.visible
        c.active = c.perspective
        const cam = c.active
        cam.fov = (2 * Math.atan(h / (2 * f)) * 180) / Math.PI
        cam.near = near
        cam.position.set(x, y, z)
        cam.clearViewOffset()
        if (relative || y === 121.6) cam.position.add(w.landmark.group.position)
        if (dy) cam.setViewOffset(800, h, 0, dy, 800, h)
        cam.rotation.set(tilt, -yaw, roll, 'YXZ')
        cam.updateProjectionMatrix()
        cam.updateMatrixWorld()
        w.beyond.sky.dome.position.copy(cam.position)
        day.towerLights = palette
        day.season = season
        day.minute = hour * 60
        day.invalidate()
        day.update(0)
      },
      // The historical telephoto views predate the apartments on this
      // sightline. Clip the foreground for those two elevation studies only.
      [
        ...args,
        height,
        Number(process.env.HOUR || 14),
        name === 'profile-a' ? 300 : name === 'profile-b' ? 361 : 0.15,
        Number(process.env.SEASON ?? 1),
        process.env.PALETTE || 'cyan',
        relative.has(name),
        offset[name] || [0, 0],
      ],
    )
    await p.waitForTimeout(230)
    await shot(p, name, process.env.PREFIX || '')
  }
  assert.deepEqual(errors, [])
} finally {
  await b.close()
}
