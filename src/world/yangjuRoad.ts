import * as T from 'three'
import site from '../../data/overrides/yangju-road.json'
import type { Height, Point, Street } from '../model'
import type { Obstacles } from './collision'
import { type Batch, clamp, ink } from './batch'
import { axis } from './boulevard'
import { label } from './signs'

export const yangju = site.way
const white = 0xfff9eb,
  yellow = 0xe6b442,
  iron = 0x41474b

// Positive t points south into the shops. The school fence and delivery
// trucks sit on opposite sides of the through lanes.
export function paintYangju(mark: Batch, asphalt: Batch, r: Street) {
  const { at, path } = axis(r)
  const color = 0x995e56
  for (const [start, end] of [
    [0, 114.7],
    [141.1, 237.5],
    [241.7, 289.3],
    [319.4, 389.7],
    [411.8, site.crossings[5] - 2.26],
    [site.crossings[6] + 2.26, path.length],
  ]) {
    for (let s = start; s < end; s += 3.2) {
      const b = Math.min(s + 3.2, end)
      for (const side of [-1, 1]) {
        if (s > 142 && b <= 289.4 && side < 0) {
          asphalt.quad(
            at(s, -5.89, 0.019),
            at(s, -0.238, 0.019),
            at(b, -0.238, 0.019),
            at(b, -5.89, 0.019),
            color,
            1,
            1,
            b - s,
            5.65,
            s,
          )
        }
        mark.line(at(s, side * 0.174), at(b, side * 0.174), 0.114, 0, yellow)
        if (s < 150 || s > 291 || side > 0 || s < 212 || s > 220)
          mark.line(at(s, side * 5.69), at(b, side * 5.69), 0.123, 0, 0xe2b652)
      }
    }
    for (let s = start; s < end; s += 8.14)
      for (const side of [-1, 1])
        mark.line(at(s, side * 3.032), at(Math.min(s + 3.94, end), side * 3.032), 0.136, 0, white)
  }
  // A yellow ground shows through between the white bars of the raised
  // school crossing. The other zebra crossings have yellow bars only.
  for (const s of site.crossings) {
    if (s === 239.6)
      asphalt.quad(
        at(s - 1.876, -5.86, 0.024),
        at(s - 1.876, 5.86, 0.024),
        at(s + 1.876, 5.86, 0.024),
        at(s + 1.876, -5.86, 0.024),
        0xd9ac58,
      )
    for (let j = -6; j <= 6; j++)
      mark.line(
        at(s - 1.883, j * 0.922, 0.084),
        at(s + 1.883, j * 0.922, 0.084),
        0.468,
        0,
        s === 239.6 || s > 800 ? white : 0xf1ca5a,
      )
  }
  for (const s of site.corners)
    for (const side of [-1, 1]) {
      for (const t of [1.631, 4.397]) {
        const dist =
          s === site.corners[2] ? 36.73 : side === 1 && s === site.corners[1] ? 59.361 : 30.53
        const arrow = (u: number, v: number) => at(s + side * (u - dist), side * (t + v), 0.082)
        mark.line(arrow(-3.54, 0), arrow(0, 0), 0.317, 0, white)
        mark.tri(arrow(1.71, 0), arrow(0.018, 0.601), arrow(0.018, -0.601), white)
        const j = t > 3 ? 1 : -1
        mark.line(arrow(-1.718, 0), arrow(-0.981, j * 0.683), 0.291, 0, white)
        mark.tri(arrow(-0.517, j * 1.092), arrow(-0.853, j * 0.221), arrow(-1.543, j * 0.866), white)
        const p = (u: number, v: number) => at(s + side * (u - 51), side * (t + v), 0.078)
        for (const a of [-1, 1])
          for (const b of [-1, 1]) mark.line(p(2.325 * a, 0), p(0, 0.71 * b), 0.197, 0, white)
      }
    }
}

// A delivery cab and a stopped car occupy only the outer kerb lane.
// Use one source for wheel placement and pedestrian collision geometry.
export function deliveries(r: Street) {
  const { path, at } = axis(r)
  return site.stops.map(([s, kind, color]) => {
    const angle = Math.atan2(path.tangent(s)[2], path.tangent(s)[0])
    const u = kind === 2 ? 3.27 : 2.39
    const q = (a: number) => at(s + a, site.stopOffset, 0.047)
    const [x, y, z] = q(0)
    const slope = Math.atan2(q(u)[1] - q(-u)[1], u * 2)
    return {
      kind,
      x,
      z,
      color: ink(color),
      matrix: new T.Matrix4()
        .makeRotationY(-angle)
        .multiply(new T.Matrix4().makeRotationZ(slope))
        .setPosition(x, y, z),
      front: q(u - 1),
      rear: q(1 - u),
    }
  })
}

export function yangjuWalk(
  curb: Batch,
  steel: Batch,
  r: Street,
  height: Height,
  obs: Obstacles,
  lamp: (p: Point, a: number, side: number, d: number, h: number) => void,
  signs: T.Group,
) {
  const { path, at } = axis(r)
  const yaw = (s: number) => Math.atan2(path.tangent(s)[2], path.tangent(s)[0])
  for (const item of deliveries(r))
    obs.add(
      'van',
      item.front,
      item.rear,
      item.kind === 2 ? 2.21 : 1.91,
      0,
      item.kind === 2 ? 3.081 : 1.75,
    )
  for (const side of [-1, 1]) {
    const edge = (s: number, d: number, v = 0): Point => {
      const q = at(s, side * d, 0)
      const delta = Math.min(...site.crossings.slice(0, 4).map((n) => Math.abs(s - n)))
      const h = q[1] + 0.127 * clamp((delta - 1.862) / 1.792, 0, 1)
      const far = side < 0 ? 8.76 : 12.183
      q[1] = h + v + (height(q[0], q[2]) + 0.087 - h) * clamp((d - 7.32) / (far - 7.32), 0, 1)
      return q
    }
    for (let s = 139.01; s < 296.1; s += 1.7) {
      if (side < 0 && s > 212.4 && s < 220.4) continue
      if (side > 0 && s < 150.2) continue
      const b = Math.min(296.1, s + 1.7)
      const band = (d: number, e: number, v: number, c: number) => {
        const a = side === 1 ? d : e,
          z = side === 1 ? e : d
        curb.quad(
          edge(s, a, v),
          edge(s, z, v),
          edge(b, z, v),
          edge(b, a, v),
          c,
          0.986,
          1,
          b - s,
          Math.abs(z - a),
          s,
        )
      }
      band(5.908, 6.117, 0.014, 0xbdbeb9)
      band(6.117, 7.32, 0, 0xaaa9a3)
      band(7.32, side < 0 ? 8.76 : 12.183, 0, side === 1 ? 0xc1b8a7 : 0xbab6ad)
      curb.quad(
        edge(s, 5.908, -0.436),
        edge(s, 5.908, 0.014),
        edge(b, 5.908, 0.014),
        edge(b, 5.908, -0.436),
        0x949898,
      )
    }
    for (const s of [239.6, 291.4]) {
      for (let j = -5; j <= 5; j++)
        steel.line(
          edge(s + 0.28 * j, 6.157, 0.034),
          edge(s + 0.28 * j, 6.74, 0.034),
          0.248,
          0,
          0xedba46,
        )
      for (const u of [-2.37, 2.37]) {
        steel.cylinder(...edge(s + u, 6.411, -0.236), 0.091, 1.094, iron, 7)
        for (const h of [0.542, 0.711])
          steel.cylinder(...edge(s + u, 6.411, h), 0.098, 0.077, 0xf5b935, 7)
        obs.add('post', edge(s + u - 0.05, 6.411), edge(s + u + 0.05, 6.411), 0.214, -0.16, 0.89)
      }
    }
    for (const s of side > 0 ? site.beds : site.school) {
      const t = site.offset,
        angle = yaw(s)
      steel.box(...edge(s, t, 0.015), 1.316, 0.058, 1.161, 0x857e73, angle)
      steel.box(...edge(s, t, 0.052), 1.179, 0.038, 1.041, 0x584635, angle)
      for (let j = -3; j <= 3; j++)
        steel.line(
          edge(s + j * 0.147, t - 0.494, 0.083),
          edge(s + j * 0.147, t + 0.494, 0.083),
          0.039,
          0,
          iron,
        )
      steel.cylinder(...edge(s, t, -0.244), 0.122, 2.592, 0x5c4834, 7, 0.084)
      obs.add('tree', edge(s - 0.079, t), edge(s + 0.079, t), 0.379, 0, 2.79)
    }
    for (const s of side > 0 ? [160.9, 193.6, 237.1, 263.1] : [153.18, 201.4, 223.554, 257.36])
      lamp(edge(s, 6.47, -0.079), yaw(s), -side, 2.79, 7.69)
  }
  // White school guard fence. Leave the kindergarten gate, driveway
  // and crossing ramps unobstructed.
  for (const [a, b] of [
    [145, 178.12],
    [192.42, 210],
    [221, 232],
    [243.31, 284.2],
  ]) {
    const n = Math.round((b - a) / 2.18)
    const pt = (u: number, h: number) => at(a + (u / n) * (b - a), -6.071, h + 0.134)
    for (let j = 0; j <= n; j++) {
      steel.box(...pt(j, 0.517), 0.093, 1.103, 0.084, 0xeae8df, yaw(a))
      if (j === n) break
      for (const h of [0.16, 0.932]) steel.beam(pt(j, h), pt(j + 1, h), 0.053, 0xe9e8df)
      for (const f of [0.186, 0.372, 0.628, 0.814])
        steel.beam(pt(j + f, 0.166), pt(j + f, 0.921), 0.034, 0xdeddd8)
      for (const s of [-1, 1])
        for (const h of [-1, 1])
          steel.beam(pt(j + 0.5, 0.55 + h * 0.282), pt(j + 0.5 + s * 0.199, 0.55), 0.052, 0xf0ecde)
    }
    obs.add('fence', pt(0, 0), pt(n, 0), 0.126, -0.12, 1.061)
  }
  // Shared road stencil. Orient each inscription with the local grade
  // and the driver's right side. Keep it outside the crossing and trees.
  const stencil = label(signs, [0, 0, 0], 2.32, 3.64, 0, '어린이', '보호구역', '', '#fff8e8', 0)
  signs.remove(stencil)
  const legends = new T.InstancedMesh(stencil.geometry, stencil.material, 4)
  legends.name = 'school-zone'
  let i = 0
  for (const s of [204.3, 192.45]) {
    const forward = new T.Vector3(...at(s - 1.82, 0)).sub(new T.Vector3(...at(s + 1.82, 0))).normalize()
    const right = new T.Vector3(-forward.z, 0, forward.x).normalize()
    const up = new T.Vector3().crossVectors(right, forward)
    for (const t of [-1.63, -4.397]) {
      const pose = new T.Matrix4().makeBasis(right, forward, up)
      legends.setMatrixAt(i++, pose.setPosition(...at(s, t, 0.069)))
    }
  }
  signs.add(legends)
  const h = 253.6
  steel.cylinder(...at(h, -6.484, -0.165), 0.059, 3.76, iron, 8)
  steel.box(...at(h, -6.484, 3.222), 0.082, 0.847, 1.637, 0x414a54, yaw(h))
  label(
    signs,
    at(h + 0.051, -6.484, 3.222),
    1.585,
    0.809,
    yaw(h) - Math.PI / 2,
    '어린이 보호구역',
    '제한속도  30',
    '#f2bb35',
    '#261f22',
    0.078,
  )
  obs.add('post', at(h - 0.05, -6.484), at(h + 0.05, -6.484), 0.17, -0.3, 3.6)
}

// The bicycle enclosure is on Yangsanyeok-ro, in front of the pharmacy.
// Share the near/far bicycle batch with the adjoining residential courts.
export function pharmacyBikes(
  r: Street,
  height: Height,
  rack: Batch,
  obs: Obstacles,
  slots: T.Matrix4[],
) {
  const { at, path } = axis(r)
  const s = 461.74,
    d = 8.673
  const anchor = at(s, d, 0),
    yaw = Math.atan2(path.tangent(s)[2], path.tangent(s)[0])
  const pt = (u: number, t: number, h: number) => {
    const a = at(s + u, d + t, 0)
    a[1] = anchor[1] + h + 0.096
    return a
  }
  const base = Math.min(height(anchor[0], anchor[2]), anchor[1]) - anchor[1] - 0.148
  bicycleBay(pt, yaw, base, rack, obs, slots)
}

export function bicycleBay(
  pt: (u: number, t: number, h: number) => Point,
  yaw: number,
  base: number,
  rack: Batch,
  obs: Obstacles,
  slots: T.Matrix4[],
) {
  rack.box(...pt(0, 0, base * 0.5), 5.414, -base, 2.117, 0xb1ab9d, yaw)
  for (const t of [-0.916, 0.916]) {
    for (const u of [-2.524, 0, 2.524]) rack.box(...pt(u, t, 0.456), 0.079, 0.992, 0.074, 0x6f7a7d, yaw)
    for (const h of [0.215, 0.924]) rack.beam(pt(-2.555, t, h), pt(2.555, t, h), 0.052, 0x767f81)
    if (t > 0) continue
    for (let u = -2.226; u < 2.5; u += 0.743) {
      for (const j of [-1, 1])
        rack.beam(pt(u + j * 0.325, t, 0.222), pt(u - j * 0.325, t, 0.892), 0.037, 0x92979a)
    }
  }
  for (const u of [-2.53, 2.53])
    for (const h of [0.215, 0.927]) rack.beam(pt(u, -0.93, h), pt(u, 0.93, h), 0.052, 0x838789)
  for (const u of [-1.93, -1.28, -0.37, 0.37, 1.766]) {
    const pose = new T.Matrix4().makeRotationY(-yaw + Math.PI * 0.482)
    pose.setPosition(...pt(u, 0, 0.006))
    slots.push(pose)
  }
  obs.add('bike-rack', pt(-1.55, 0, 0), pt(1.55, 0, 0), 2.015, -0.212, 1.085)
}
