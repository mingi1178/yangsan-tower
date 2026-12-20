// Decide before creating WebGL or any atlases. The quality switch can
// change drawing detail, but should not rebuild the city's asset buffers.
export function phoneProfile(low: boolean, ua: string, memory?: number) {
  const android = low && /Android/i.test(ua)
  const budget = low && ((memory !== undefined && memory <= 4) || /SM-A32[56]/i.test(ua))
  const masked = android && /SamsungBrowser/i.test(ua) && !/SM-/i.test(ua)
  return { android, compact: budget || masked }
}

export const mobileView =
  typeof window !== 'undefined' && (innerWidth < 740 || matchMedia('(pointer:coarse)').matches)
export const profile = mobileView
  ? phoneProfile(
      true,
      navigator.userAgent,
      (navigator as Navigator & { deviceMemory?: number }).deviceMemory,
    )
  : phoneProfile(false, '')

// Keep UVs unchanged. Downsample only finished artwork, never live canvases.
export function staticImage<T extends HTMLCanvasElement | HTMLImageElement>(image: T) {
  if (!profile.compact || image.width * image.height < 512 * 512) return image
  const small = document.createElement('canvas')
  small.width = Math.ceil(image.width / 2)
  small.height = Math.ceil(image.height / 2)
  const context = small.getContext('2d')
  if (!context) return image
  context.drawImage(image, 0, 0, small.width, small.height)
  return small
}
