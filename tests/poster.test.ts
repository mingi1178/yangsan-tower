import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { OPENING, POSTERS, posterBox } from '../src/ui/poster'
import { BOX, fittedCorners, margins } from '../src/view/board'

const [portrait, landscape] = POSTERS
const boardWidth = (w: number, h: number) => {
  const xs = fittedCorners(w, h, OPENING.yaw, OPENING.pitch).map((p) => p[0])
  return Math.max(...xs) - Math.min(...xs)
}
const misfit = (p: (typeof POSTERS)[number], w: number, h: number) =>
  posterBox(p, w, h)!.misfit / boardWidth(w, h)
const best = (w: number, h: number) =>
  misfit(portrait, w, h) < misfit(landscape, w, h) ? portrait : landscape

test('The opening view matches the all preset in views.json', () => {
  const views = JSON.parse(readFileSync('public/scene/views.json', 'utf8'))
  const all = views.presets.find((p: { id: string }) => p.id === 'all')
  assert.equal(all.width, 0)
  assert.deepEqual(all.pivot, [0, 0, 0])
  assert.ok(Math.abs(all.bearing * (Math.PI / 180) - OPENING.yaw) < 1e-12)
  assert.ok(Math.abs(all.elevation * (Math.PI / 180) - OPENING.pitch) < 1e-12)
})

test('Margins keep their old values', () => {
  assert.deepEqual(margins(1440, 900), { header: 53, footer: 135 })
  assert.deepEqual(margins(390, 844), { header: 95, footer: 135 })
  assert.deepEqual(margins(844, 390), { header: 18, footer: 76 })
  assert.equal(BOX.length, 8)
})

test('A picture is placed as is on the screen it was shot for', () => {
  for (const p of POSTERS) {
    const box = posterBox(p, p.w, p.h)!
    assert.ok(Math.abs(box.left) < 1e-6 && Math.abs(box.top) < 1e-6)
    assert.ok(Math.abs(box.width - p.w) < 1e-6 && Math.abs(box.height - p.h) < 1e-6)
    assert.ok(box.misfit < 1e-6)
  }
  assert.equal(posterBox(landscape, 0, 800), undefined)
})

test('The right picture lines up within 1% of the board on common screens', () => {
  for (const [w, h] of [
    [360, 640],
    [390, 844],
    [430, 932],
  ])
    assert.ok(misfit(portrait, w, h) < 0.01, `${w}x${h} ${misfit(portrait, w, h)}`)
  for (const [w, h] of [
    [1280, 720],
    [1440, 900],
    [1920, 1080],
    [2560, 1440],
  ])
    assert.ok(misfit(landscape, w, h) < 0.01, `${w}x${h} ${misfit(landscape, w, h)}`)
  assert.ok(misfit(landscape, 844, 390) < 0.015)
})

test('The switch point at aspect 3:4 (index.html) picks the better picture', () => {
  for (const [w, h] of [
    [360, 640],
    [600, 1000],
    [700, 1000],
    [768, 1024],
  ])
    assert.equal(best(w, h), portrait, `${w}x${h}`)
  for (const [w, h] of [
    [850, 1000],
    [1024, 768],
    [1440, 900],
  ])
    assert.equal(best(w, h), landscape, `${w}x${h}`)
  const html = readFileSync('index.html', 'utf8')
  assert.match(html, /media="\(max-aspect-ratio: 3\/4\)"\s+srcset="\.\/scene\/overview-portrait\.webp"/)
})
