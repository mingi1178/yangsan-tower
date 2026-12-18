// Driver traits and the intelligent driver model (IIDM). Every trait comes from a hash of the vehicle serial,
// so a run repeats exactly and the LCG that picks kinds, colours and branches is not touched.

/** Hash of (n, k) in [0, 1). k is a slot from SLOT. */
export function hash01(n: number, k: number) {
  let x = Math.imul((n * 16 + k) ^ 0x9e3779b9, 0x85ebca6b)
  x ^= x >>> 13
  x = Math.imul(x, 0xc2b2ae35)
  x ^= x >>> 16
  return (x >>> 0) / 4294967296
}

// Never reorder a slot or give it a new meaning. A new trait takes a reserved slot (12 to 15).
export const SLOT = {
  unused: 0,
  T: 1,
  s0: 2,
  a: 3,
  b: 4,
  tau: 5,
  J: 6,
  tauHead: 7,
  aLat: 8,
  curve: 9,
  dwell: 10,
  merge: 11,
} as const

export interface Driver {
  T: number // desired time headway, s
  s0: number // standstill gap, m
  a: number // comfortable acceleration, m/s²
  b: number // comfortable deceleration, m/s²
  tau: number // start delay behind another car, s
  J: number // largest rise of acceleration, m/s³
  tauHead: number // start delay of the first car at a bar, s
  aLat: number // comfortable lateral acceleration, m/s²
  sqrtAB: number
}

/** Speed factor of a car: FACTOR_MIN + FACTOR_SPAN * rand() (a truck's is scaled by 0.865). */
export const FACTOR_MIN = 0.9,
  FACTOR_SPAN = 0.17,
  FACTOR_MAX = FACTOR_MIN + FACTOR_SPAN

const lerp = (a: number, b: number, x: number) => a + (b - a) * x
const clamp01 = (x: number) => Math.min(1, Math.max(0, x))

/** kind: 0 car, 1 SUV, 2 truck, 3 bus. factor is the vehicle's speed factor (a truck's is scaled by 0.865). */
export function driver(serial: number, kind: number, factor: number): Driver {
  const heavy = kind >= 2,
    bus = kind === 3
  const sporty = clamp01((factor / (kind === 2 ? 0.865 : 1) - FACTOR_MIN) / FACTOR_SPAN)
  const U = (k: number) => hash01(serial, k)
  const mix = (k: number) => 0.5 * sporty + 0.5 * U(k)
  const a = bus
    ? lerp(1.0, 1.3, U(SLOT.a))
    : heavy
      ? lerp(1.0, 1.4, U(SLOT.a))
      : lerp(2.2, 3.2, mix(SLOT.a))
  const b = bus
    ? lerp(1.4, 1.8, U(SLOT.b))
    : heavy
      ? lerp(1.6, 2.2, U(SLOT.b))
      : lerp(2.0, 3.0, U(SLOT.b))
  return {
    T: heavy ? lerp(1.6, 1.2, mix(SLOT.T)) : lerp(1.1, 0.6, mix(SLOT.T)),
    s0: lerp(2.0, 2.6, U(SLOT.s0)),
    a,
    b,
    tau: lerp(0.3, 0.6, U(SLOT.tau)),
    J: lerp(3, 5, U(SLOT.J)),
    tauHead: lerp(0.7, 1.2, U(SLOT.tauHead)),
    aLat: heavy
      ? lerp(1.5, 2.0, U(SLOT.aLat))
      : lerp(2.0, 3.0, 0.5 * clamp01((factor - FACTOR_MIN) / FACTOR_SPAN) + 0.5 * U(SLOT.aLat)),
    sqrtAB: Math.sqrt(a * b),
  }
}

/**
 * Acceleration of a car at speed x with free speed v0. s is the gap to the obstacle, u its speed, s0 and T the
 * standstill gap and time headway to use against it (an obstacle that is not a car passes its own).
 */
export function iidm(x: number, v0: number, s: number, u: number, d: Driver, s0: number, T: number) {
  // A free speed of 0 (not reached today: lane speed and speed factor are checked above 0) at rest gives 0, not NaN.
  if (!(v0 > 0)) return x > 0 ? -d.b : 0
  const r = x / v0,
    r2 = r * r
  const af = x <= v0 ? d.a * (1 - r2 * r2) : -d.b * (1 - Math.pow(v0 / x, (4 * d.a) / d.b))
  if (!(s < 1e9)) return af
  const z = (s0 + Math.max(0, x * T + (x * (x - u)) / (2 * d.sqrtAB))) / Math.max(s, 1e-3)
  if (x <= v0)
    return z >= 1 ? d.a * (1 - z * z) : af > 1e-9 ? af * (1 - Math.pow(z, (2 * d.a) / af)) : af
  return z >= 1 ? af + d.a * (1 - z * z) : af
}

/** Fastest speed at which a car may appear with gap0 to a leader of speed u, without braking harder than min(b, 2). */
export function insertCapIIDM(v0: number, gap0: number, u: number, d: Driver) {
  if (!(gap0 < 1e9)) return v0
  const floor = -Math.min(d.b, 2)
  const ok = (m: number) => iidm(m, v0, gap0, u, d, d.s0, d.T) >= floor
  if (ok(v0)) return v0
  let lo = 0,
    hi = v0
  for (let k = 0; k < 20; k++) {
    const m = (lo + hi) / 2
    if (ok(m)) lo = m
    else hi = m
  }
  return lo
}
