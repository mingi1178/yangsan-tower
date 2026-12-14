import type { Building, Point, XZ } from '../model'

// The survey marks the middle of a straight, unobstructed opening at street
// level. Work in its own frame so the rear wall, columns, cars and collision
// polygons remain aligned even on the skewed blocks around Beomgu 5-gil.
export function hasRecess(b: Building) {
  return !!b.finish?.pilotis || b.finish?.style === 'bg-dealer'
}

export function villaSite(b: Building) {
  const showroom = b.finish?.style === 'bg-dealer'
  const [x, z, n = 5] = b.finish!.pilotis ?? b.finish!.front!
  const ring = b.rings[0]
  let edge = 0,
    distance = Infinity,
    offset = 0,
    angle = 0
  for (const [i, [a, c]] of ring.entries()) {
    const [d, e] = ring[(i + 1) % ring.length]
    const w = Math.hypot(a - d, c - e)
    const t = Math.max(0, Math.min(1, ((x - d) * (a - d) + (z - e) * (c - e)) / (w * w)))
    const delta = Math.hypot(d + t * (a - d) - x, e + t * (c - e) - z)
    if (delta < distance) {
      edge = i
      distance = delta
      offset = t * w
      angle = Math.atan2(c - e, a - d)
    }
  }
  const [ox, oz] = ring[(edge + 1) % ring.length]
  const c = Math.cos(angle),
    s = Math.sin(angle)
  const pitch = 2.825,
    depth = 5.62,
    w = n * pitch + 1.65
  const at = (u: number, y: number, v = 0): Point => {
    const l = offset - w / 2 + u
    return [ox + c * l - s * v, y, oz + s * l + c * v]
  }
  const point = (u: number, v: number): XZ => {
    const [x, , z] = at(u, 0, v)
    return [x, z]
  }
  const soffit = b.base + (showroom ? 4.42 : 3.944)
  const ground = ring.slice()
  ground.splice(edge + 1, 0, point(w, 0), point(w, -depth), point(0, -depth), point(0, 0))
  const lower = { ...b, rings: [ground], h: soffit, levels: 1 }
  const upper = { ...b, base: soffit, levels: b.levels - 1 }
  const hash = [...b.id].reduce((a, b) => (a * 137 + b.charCodeAt(0)) >>> 0, 101)
  const stalls = Array.from({ length: n }, (_, j) => {
    const mid = pitch * (j + 0.5),
      seed = hash >>> (j * 5)
    const occupied = showroom
      ? [0, 2, 4].includes(j)
      : b.finish!.style === 'bg-stone'
        ? j === 0
        : seed % 10 < 6
    const [x, , z] = at(mid, 0, -2.81)
    return {
      mid,
      x,
      z,
      yaw: angle + (showroom ? 0.361 : 0) + ((seed % 7 < 5 ? 1 : -1) * Math.PI) / 2,
      occupied,
      kind: Number(seed % 4 === 0),
      paint: seed % 9,
    }
  })
  return { angle, w, depth, pitch, at, n, stalls, showroom, upper, lower, soffit, edge }
}
