import assert from 'node:assert/strict'
import test from 'node:test'
import { defaultQuality, artworkScale, isHandheld, phoneProfile } from '../src/phone'

test('phone assets do not depend on portrait orientation or a memory hint', () => {
  for (const ua of ['iPhone; CPU iPhone OS', 'Android 15; Pixel', 'Mobile Safari']) {
    assert.equal(isHandheld(ua, false, 0, 844), true)
  }
  assert.equal(isHandheld('Desktop mode', false, 5, 393), true)
  assert.equal(isHandheld('Desktop mode', true, 5, 880), true)
  assert.equal(isHandheld('Macintosh', false, 0, 640), false)
})
test('regular phones save texture memory at every quality and constrained ones keep the tighter cap', () => {
  assert.equal(artworkScale(2, false), 0.375)
  assert.equal(artworkScale(2, true), 0.375)
  for (let i = 1; i <= 5; i++) {
    const normal = artworkScale(i, false)
    assert(normal > 0 && normal < 1)
    if (i > 1) assert(normal > artworkScale(i - 1, false))
    assert(artworkScale(i, true) <= Math.min(normal, 0.5))
  }
  assert(phoneProfile(true, 'Android SamsungBrowser/26.0').compact)
  assert(phoneProfile(true, 'Android', 4).compact)
  assert(!phoneProfile(true, 'Android', 8).compact)
  assert(!phoneProfile(true, 'iPhone').compact)
})

test('phones start at level 2 while tablets and desktops keep their defaults', () => {
  assert.equal(defaultQuality('iPhone', true, 390, false), 2)
  assert.equal(defaultQuality('Android SM-A325N', true, 390, true), 2)
  assert.equal(defaultQuality('Android Fold Mobile', true, 800, false), 2)
  assert.equal(defaultQuality('Desktop mode', true, 412, false), 2)
  assert.equal(defaultQuality('iPad', true, 768, false), 5)
  assert.equal(defaultQuality('Android Tablet', true, 800, true), 3)
  assert.equal(defaultQuality('Macintosh', false, 640, false), 5)
})

test('A32 LTE and 5G follow the same memory rules as other identified phones', () => {
  for (const model of ['SM-A325N', 'SM-A326B']) {
    const ua = 'Android 13; ' + model + ' SamsungBrowser/26.0 Mobile'
    assert.equal(phoneProfile(true, ua).compact, false)
    assert.equal(phoneProfile(true, ua, 8).compact, false)
    assert.equal(phoneProfile(true, ua, 4).compact, true)
    assert.equal(defaultQuality(ua, true, 390, false), 2)
  }
})
