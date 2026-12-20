import assert from 'node:assert/strict'
import test from 'node:test'
import { artworkScale, isHandheld, phoneProfile } from '../src/phone'

test('phone assets do not depend on portrait orientation or a memory hint', () => {
  for (const ua of ['iPhone; CPU iPhone OS', 'Android 15; Pixel', 'Mobile Safari']) {
    assert.equal(isHandheld(ua, false, 0, 844), true)
  }
  assert.equal(isHandheld('Desktop mode', false, 5, 393), true)
  assert.equal(isHandheld('Desktop mode', true, 5, 880), true)
  assert.equal(isHandheld('Macintosh', false, 0, 640), false)
})
test('regular phones save texture memory at every quality and constrained ones keep the tighter cap', () => {
  assert.equal(artworkScale(null, false), 0.75)
  assert.equal(artworkScale(null, true), 0.5)
  for (let i = 1; i <= 5; i++) {
    const normal = artworkScale(i, false)
    assert(normal > 0 && normal < 1)
    if (i > 1) assert(normal > artworkScale(i - 1, false))
    assert(artworkScale(i, true) <= Math.min(normal, 0.5))
  }
  assert(phoneProfile(true, 'Android SM-A325N', 8).compact)
  assert(phoneProfile(true, 'Android SamsungBrowser/26.0').compact)
  assert(phoneProfile(true, 'Android', 4).compact)
  assert(!phoneProfile(true, 'Android', 8).compact)
  assert(!phoneProfile(true, 'iPhone').compact)
})
