import { createElement, Plus, Minus, X, Info, Maximize, Minimize, type IconNode } from 'lucide'
import type { Explorer } from '../view/explore'
import type { Cameras } from '../view/camera'
import credits from '../../data/credits.json'

export const el = <E extends HTMLElement = HTMLElement>(s: string) => document.querySelector<E>(s)!
export function icon(s: string | HTMLElement, node: IconNode) {
  const elem = typeof s === 'string' ? el(s) : s
  elem.replaceChildren(
    createElement(node, { 'stroke-width': 1.7, width: 21, height: 21, 'aria-hidden': 'true' }),
  )
}

const icons: Record<string, string> = {
  all: 'M2 14l10 6 10-6M2 10l10 6 10-6-10-6zM2 18l10 5 10-5',
  tower: 'M3 22h18M9 22l1-11h4l1 11M7 8l2 3h6l2-3M6 5h12v3H6zm6-4v4M4 19v-3m16 3v-5',
  station:
    'M5 14V6q0-4 7-4t7 4v8q0 3-3 3H8q-3 0-3-3M5 10h14M5 6h14m-7 0v4m-4 3.5h1m6 0h1M9 17l-4 5m10-5 4 5m-12-2h10',
  river:
    'M2 10c3 0 3-2 5-2s3 2 5 2 3-2 5-2 3 2 5 2M2 15c3 0 3-2 5-2s3 2 5 2 3-2 5-2 3 2 5 2M2 20c3 0 3-2 5-2s3 2 5 2 3-2 5-2 3 2 5 2M8 5a4 4 0 0 1 8 0',
  ic: 'M7 22V9a5 5 0 0 1 10 0v2M12 22V9a1 1 0 0 1 2 0v1M2 12h3m9 0h8M2 17h3m9 0h8M8 2l1 1m7 19v-3',
  plan: 'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6 2V5M3 13l6-3 6 2 6-3',
}
export function guide() {
  icon('#info', Info)
  icon('#close', X)
  const panel = el<HTMLDialogElement>('#guide')
  panel.onclick = (e) => {
    if (
      e.target === panel &&
      !(
        e.offsetX >= 0 &&
        e.offsetX <= panel.clientWidth &&
        e.offsetY >= 0 &&
        e.offsetY <= panel.clientHeight
      )
    )
      panel.close()
  }
  el('#info').onclick = () => panel.showModal()
  for (const [title, url, tag] of credits) {
    if (tag === 'map-layers') continue
    const link = document.createElement('a')
    link.textContent = title
    link.href = url
    link.rel = 'noopener noreferrer'
    link.target = '_blank'
    el('#credits').append(link)
  }
  el('#retry').onclick = () => location.reload()
}
export function chrome(c: Cameras, select: (id: string) => void, explorer: Explorer) {
  const nav = el('nav')
  const buttons = c.views.presets.map((p) => {
    const b = document.createElement('button')
    b.dataset.place = p.id
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
    svg.setAttribute('viewBox', '0 0 24 24')
    svg.setAttribute('aria-hidden', 'true')
    svg.innerHTML = `<path fill="none" stroke="currentColor" stroke-width="1.65" stroke-linejoin="round" stroke-linecap="round" d="${icons[p.id]}"/>`
    b.append(svg, p.label)
    b.onclick = () => select(p.id)
    nav.append(b)
    return b
  })
  icon('#zoom-in', Plus)
  icon('#zoom-out', Minus)
  el('#zoom-in').onclick = () => explorer.zoom(0.7)
  el('#zoom-out').onclick = () => explorer.zoom(1 / 0.7)
  el('#north').onclick = () => c.north()
  const expand = el('#expand')
  if (document.fullscreenEnabled) {
    icon(expand, Maximize)
    expand.onclick = () => {
      if (document.fullscreenElement) void document.exitFullscreen()
      else void document.documentElement.requestFullscreen()
    }
    document.addEventListener('fullscreenchange', () => {
      const full = Boolean(document.fullscreenElement)
      icon(expand, full ? Minimize : Maximize)
      expand.setAttribute('aria-label', (expand.title = full ? '전체 화면 종료' : '전체 화면'))
    })
  } else expand.hidden = true
  const needle = el('#needle'),
    scale = el('#scale')
  let last = NaN,
    angle = NaN,
    selected = ''
  el('.hud').hidden = false
  return () => {
    const { width } = c.state
    const yaw = explorer.angle
    if (selected !== c.preset) {
      selected = c.preset
      for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.place === selected))
    }
    if (yaw !== angle) {
      angle = yaw
      needle.style.transform = `rotate(${Math.PI - yaw}rad)`
    }
    document.body.toggleAttribute('data-detail', width < 2400 || c.custom)
    const m = width / c.w
    if (last !== m) {
      last = m
      const len = [1000, 500, 200, 100, 50, 20, 10, 5, 2, 1, 0.5, 0.2].find((n) => n / m <= 120) || 0.1
      scale.style.width = len / m + 'px'
      scale.textContent = len + ' m'
    }
  }
}
