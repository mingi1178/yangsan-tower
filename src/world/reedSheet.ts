import * as T from 'three'
import { clamp, lerp, random, TAU } from './batch'

/** Drawings on the sheet, from left to right. The last two are reeds. */
export const GRASS = 0,
  WEEDS = 1,
  REED = 2,
  SHEETS = 4

/** Stands of grass, weeds and reeds. Red holds the light on leaves and stems
 * and green marks the seed heads. The colour comes from each plant and from
 * the season. */
export function plantSheet(size: number) {
  const sheet = document.createElement('canvas')
  sheet.width = size * SHEETS
  sheet.height = size
  const g = sheet.getContext('2d', { willReadFrequently: true })!,
    rnd = random(771205)
  g.scale(size, size)
  g.lineCap = 'round'
  const tone = (light: number, head = 0) =>
    `rgb(${Math.round(clamp(light, 0, 1) * 255)} ${Math.round(head * 255)} 0)`
  // A tapered leaf from its root to its tip, hanging over by `sag`.
  const leaf = (x: number, y: number, u: number, v: number, sag: number, w: number, light: number) => {
    const mx = lerp(x, u, 0.42),
      my = lerp(y, v, 0.66) - sag
    g.fillStyle = tone(light)
    g.beginPath()
    g.moveTo(x - w, y)
    g.quadraticCurveTo(mx - w * 0.9, my, u, v)
    g.quadraticCurveTo(mx + w * 0.9, my + w, x + w, y)
    g.fill()
  }
  const draw = (column: number, stand: () => void) => {
    g.save()
    g.beginPath()
    g.rect(column + 0.012, 0, 0.976, 1)
    g.clip()
    g.translate(column, 0)
    stand()
    g.restore()
  }
  const blades = (count: number, short: number, tall: number, spread: number) => {
    for (let i = 0; i < count; i++) {
      const root = 0.12 + 0.76 * rnd(),
        h = lerp(short, tall, rnd() ** 1.3) * (1 - 0.55 * Math.abs(root - 0.5)),
        lean = (root - 0.5) * 0.4 + (rnd() - 0.5) * spread,
        light = 0.36 + (0.34 * i) / count + 0.22 * rnd()
      leaf(root, 1.01, root + lean, 1 - h, 0.04 + 0.15 * rnd() * h, 0.005 + 0.006 * rnd(), light)
    }
  }
  draw(GRASS, () => {
    blades(230, 0.36, 0.97, 0.44)
    // Thin flowering stalks stand above the leaves.
    for (let i = 0; i < 9; i++) {
      const x = 0.2 + 0.6 * rnd(),
        u = x + (rnd() - 0.5) * 0.26,
        v = 0.03 + 0.2 * rnd()
      leaf(x, 1, u, v, 0.02, 0.0025, 0.72)
      g.strokeStyle = tone(0.74, 0.8)
      g.lineWidth = 0.012
      g.beginPath()
      g.moveTo(lerp(x, u, 0.93), v + 0.07)
      g.lineTo(u, v + 0.012)
      g.stroke()
    }
  })
  draw(WEEDS, () => {
    blades(130, 0.3, 0.76, 0.5)
    for (let i = 0; i < 26; i++) {
      const x = 0.2 + 0.6 * rnd(),
        u = x + (x - 0.5) * 0.46 + (rnd() - 0.5) * 0.14,
        v = 0.06 + 0.42 * rnd(),
        light = 0.35 + 0.014 * i
      leaf(x, 1, u, v, 0.02, 0.006, light * 0.75)
      for (let k = 0.16; k < 1; k += 0.05) {
        const side = rnd() < 0.5 ? -1 : 1,
          r = (0.015 + 0.016 * rnd()) * (1.3 - 0.55 * k)
        g.fillStyle = tone(light + (rnd() - 0.5) * 0.24 + 0.1 * k)
        g.beginPath()
        g.ellipse(
          lerp(x, u, k) + side * (0.012 + 0.032 * rnd()),
          lerp(1, v, k) + 0.02 * (rnd() - 0.5),
          r * 1.45,
          r * 0.75,
          side * 0.55,
          0,
          TAU,
        )
        g.fill()
      }
    }
  })
  for (const n of [0, 1])
    draw(REED + n, () => {
      blades(90, 0.2, 0.5, 0.3)
      for (let i = 0; i < 56; i++) {
        const x = 0.08 + 0.84 * rnd(),
          u = x + 0.035 + (rnd() - 0.5) * 0.1,
          v = 0.09 + 0.36 * rnd() ** 1.3 + 0.3 * Math.abs(x - 0.5) ** 1.5,
          light = 0.32 + (0.3 * i) / 56 + 0.2 * rnd()
        leaf(x, 1.01, u, v, 0, 0.0048, light)
        // Long leaves leave the stem in turn and bend over with the wind.
        for (let k = 0.22 + 0.1 * rnd(); k < 0.95; k += 0.075 + 0.05 * rnd()) {
          const side = rnd() < 0.62 ? 1 : -1,
            a = lerp(x, u, k),
            b = lerp(1, v, k),
            reach = (0.065 + 0.085 * rnd()) * (1.15 - 0.4 * k)
          leaf(a, b, a + side * reach, b - 0.012 - 0.05 * rnd(), 0.03, 0.0074, light + 0.1 * rnd())
        }
        if (rnd() > (n ? 0.5 : 0.26)) continue
        // Seed heads nod to the same side on every stem.
        for (let j = 0; j < 21; j++) {
          const k = j / 20,
            px = u + 0.034 * k * k,
            py = v - 0.085 * k + 0.012
          g.strokeStyle = tone(0.55 + 0.3 * rnd(), 1)
          g.lineWidth = 0.0046
          g.beginPath()
          g.moveTo(px, py)
          g.lineTo(px + (0.012 + 0.022 * rnd()) * (1.1 - k), py + 0.012 + 0.018 * rnd())
          g.stroke()
        }
      }
    })
  // Bottom row first. Fill the gaps with a middle tone, so that the smaller
  // versions of the sheet do not get a dark rim around every blade.
  const { data, width, height } = g.getImageData(0, 0, sheet.width, sheet.height)
  const pixels = new Uint8Array(data.length)
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const a = 4 * (x + width * y),
        b = 4 * (x + width * (height - 1 - y))
      pixels[b] = data[a + 3] ? data[a] : 138
      pixels[b + 1] = data[a + 1]
      pixels[b + 3] = data[a + 3]
    }
  const map = new T.DataTexture(pixels, width, height)
  map.magFilter = T.LinearFilter
  map.minFilter = T.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.anisotropy = 4
  map.needsUpdate = true
  return map
}
