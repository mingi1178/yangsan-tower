// Each column is a slider position. Pixel budgets exclude the native-resolution HUD.
const profiles = {
  compact: {
    ratio: [0.55, 0.7, 0.85, 1, 1.15],
    kiloPixels: [100, 160, 240, 320, 420],
    shadow: [0, 0, 0, 0, 0],
    liteThrough: 5,
  },
  mobile: {
    ratio: [0.7, 1, 1.15, 1.35, 1.55],
    kiloPixels: [160, 320, 540, 900, 1500],
    shadow: [0, 0, 0, 1024, 2048],
    liteThrough: 3,
  },
  desktop: {
    ratio: [0.7, 1, 1.12, 1.25, 1.75],
    kiloPixels: [650, 1250, 2000, 3200, 5000],
    shadow: [0, 1024, 2048, 2048, 4096],
    liteThrough: 2,
  },
}

export function graphics(level: number, mobile: boolean, compact: boolean, software: boolean) {
  const profile = compact ? profiles.compact : mobile ? profiles.mobile : profiles.desktop
  const i = level - 1
  const lite = level <= profile.liteThrough
  return {
    lite,
    ratio: profile.ratio[i],
    pixels: profile.kiloPixels[i] * 1000,
    shadow: software && lite ? 0 : profile.shadow[i],
  }
}

export function qualityPreference(mobile: boolean, compact: boolean) {
  const key = 'yangsan.quality.' + (compact ? 'compact' : mobile ? 'mobile' : 'desktop')
  return {
    read() {
      try {
        const level = Number(localStorage.getItem(key))
        if (Number.isInteger(level) && level >= 1 && level <= 5) return level
      } catch {
        // Private browsing may disable storage.
      }
      return null
    },
    write(level: number | null) {
      try {
        if (level === null) localStorage.removeItem(key)
        else localStorage.setItem(key, String(level))
      } catch {
        // The choice still applies to this session.
      }
    },
  }
}
