import {
  Camera,
  Flower2,
  Leaf,
  MoonStar,
  Pause,
  Play,
  Snowflake,
  Sun,
  Sunrise,
  Sunset,
  Trees,
  X,
} from 'lucide'
import { clockText, seasons, solar } from '../sim/sun'
import { artworkScale, handheld, profile, startupQuality, automaticQuality } from '../phone'
import { el, icon } from './chrome'
import type { Environment } from '../world/environment'

export function climate(
  day: Environment,
  selectQuality: (level: number | null) => void,
  snapshot: () => void,
) {
  const panel = el<HTMLDialogElement>('#sky-panel'),
    trigger = el('#climate')
  const clock = el('#clock'),
    face = el('#climate span'),
    date = el('#date'),
    month = el('#climate small')
  const slider = el<HTMLInputElement>('#hours'),
    cycle = el('#cycle'),
    quality = el<HTMLInputElement>('#quality'),
    label = el('#quality-label'),
    auto = el('#quality-auto')
  const seasonsBox = el('#seasons')
  icon('#photo', Camera)
  icon('#sky-close', X)
  icon('#save', Camera)
  el('#save').append('PNG 저장')
  el('#photo').onclick = el('#save').onclick = snapshot
  trigger.onclick = () => panel.showModal()
  panel.onclick = (event) => {
    if (
      event.target === panel &&
      (event.offsetX < 0 ||
        event.offsetY < 0 ||
        event.offsetX > panel.clientWidth ||
        event.offsetY > panel.clientHeight)
    )
      panel.close()
  }
  const names = ['최저', '낮음', '균형', '높음', '최고']
  const preview = () => {
    const value = quality.valueAsNumber
    label.textContent = value + '단계 · ' + names[value - 1]
    quality.setAttribute('aria-valuetext', label.textContent)
    quality.style.setProperty('--fill', (value - 1) * 25 + '%')
  }
  let committed = 3
  const syncQuality = (level: number, automatic: boolean) => {
    committed = level
    auto.setAttribute('aria-pressed', String(automatic))
    el('#quality-note').hidden =
      !handheld ||
      artworkScale(automatic ? automaticQuality : level, profile.compact) ===
        artworkScale(startupQuality, profile.compact)
    if (!quality.matches(':active')) {
      quality.valueAsNumber = level
      preview()
    }
  }
  // Show the label while scrubbing. Only allocate buffers on release.
  quality.oninput = preview
  quality.onchange = () => selectQuality(quality.valueAsNumber)
  quality.onpointercancel = () => {
    quality.valueAsNumber = committed
    preview()
  }
  auto.onclick = () => selectQuality(null)
  const setTime = (value: number) => {
    day.minute = value
    day.running = false
    sync()
  }
  slider.oninput = () => setTime(slider.valueAsNumber)
  cycle.onclick = () => {
    day.running = !day.running
    sync()
  }
  const buttons = seasons.map(({ name }, i) => {
    const b = document.createElement('button')
    b.dataset.season = String(i)
    icon(b, [Flower2, Trees, Leaf, Snowflake][i])
    b.append(name)
    b.onclick = () => {
      day.season = i
      sync()
    }
    seasonsBox.append(b)
    return b
  })
  const sunset = seasons.map((_, s) => {
    let t = 960
    while (t < 1260 && solar(s, t).altitude > 1.5) t++
    return t
  })
  for (const b of panel.querySelectorAll<HTMLButtonElement>('[data-hour]')) {
    b.onclick = () =>
      setTime(b.dataset.hour === 'evening' ? sunset[day.season] : Number(b.dataset.hour) * 60)
  }
  let lastTime = -1,
    lastSeason = -1,
    lastRunning: boolean | undefined
  const sync = () => {
    const minute = Math.floor(day.minute)
    if (minute !== lastTime || lastSeason !== day.season) {
      const str = clockText(minute)
      const season = seasons[day.season]
      const altitude = solar(day.season, minute).altitude
      const id = altitude < -5 ? 0 : altitude > 9 ? 1 : minute < 720 ? 2 : 3
      const sun = el('#climate i')
      if (sun.dataset.sun !== String(id)) {
        icon(sun, [MoonStar, Sun, Sunrise, Sunset][id])
        sun.dataset.sun = String(id)
      }
      lastTime = minute
      if (lastSeason !== day.season) {
        lastSeason = day.season
        month.textContent = season.name
        date.textContent = season.date
        buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === lastSeason)))
      }
      slider.value = String(minute)
      slider.setAttribute('aria-valuetext', str)
      face.textContent = clock.textContent = str
      trigger.setAttribute('aria-label', '시간과 계절, 그래픽 품질, ' + season.name + ' ' + str)
    }
    if (lastRunning !== day.running) {
      lastRunning = day.running
      icon(cycle, day.running ? Pause : Play)
      cycle.append(day.running ? '하루 멈춤' : '하루 재생')
      cycle.setAttribute('aria-pressed', String(day.running))
      trigger.toggleAttribute('data-running', day.running)
    }
  }
  sync()
  return { sync, syncQuality }
}
