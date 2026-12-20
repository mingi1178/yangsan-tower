import { qualityPreference } from './quality'

// Decide before creating WebGL or any atlases. The quality switch can
// change drawing detail, but should not rebuild the city's asset buffers.
export function phoneProfile(low: boolean, ua: string, memory?: number) {
  const android = low && /Android/i.test(ua)
  const budget = low && ((memory !== undefined && memory <= 4) || /SM-A32[56]/i.test(ua))
  const masked = android && /SamsungBrowser/i.test(ua) && !/SM-/i.test(ua)
  return { android, compact: budget || masked }
}

// A phone can start in landscape or have a mouse connected. A narrow
// desktop window still uses the small layout, but keeps its full assets.
export function isHandheld(ua: string, coarse: boolean, touches: number, shortSide: number) {
  return (
    /Android|iPhone|iPod|iPad|Mobile|Windows Phone/i.test(ua) ||
    coarse ||
    (touches > 0 && shortSide < 740)
  )
}
export const handheld =
  typeof window !== 'undefined' &&
  isHandheld(
    navigator.userAgent,
    matchMedia('(pointer:coarse)').matches,
    navigator.maxTouchPoints,
    Math.min(screen.width, screen.height),
  )
export const mobileView = typeof window !== 'undefined' && (innerWidth < 740 || handheld)
export const profile = mobileView
  ? phoneProfile(
      true,
      navigator.userAgent,
      (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
    )
  : phoneProfile(false, '')

// The atlas scale is fixed for this scene. Never allocate two complete
// versions of the city while the user is moving the quality slider.
export const preference = qualityPreference(mobileView, profile.compact)
export const savedQuality = typeof window !== 'undefined' ? preference.read() : null
export function artworkScale(level: number | null, compact: boolean) {
  const scale = [0.3125, 0.375, 0.5, 0.625, 0.75][(level ?? 5) - 1]
  return compact ? Math.min(0.5, scale) : scale
}
export function imageScale(width: number, height: number) {
  if ((!handheld && !profile.compact) || width * height < 512 * 512) return 1
  return artworkScale(savedQuality, profile.compact)
}

// Keep UVs unchanged. Downsample only finished artwork, never live canvases.
export function staticImage<T extends HTMLCanvasElement | HTMLImageElement>(image: T) {
  const scale = imageScale(image.width, image.height)
  if (scale === 1) return image
  const small = document.createElement('canvas')
  small.width = Math.ceil(image.width * scale)
  small.height = Math.ceil(image.height * scale)
  const context = small.getContext('2d')
  if (!context) return image
  context.drawImage(image, 0, 0, small.width, small.height)
  return small
}
