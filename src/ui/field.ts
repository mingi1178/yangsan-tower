import {
  ArrowLeft,
  Binoculars,
  TrainFront,
  Pause,
  Play,
  Layers,
  LocateFixed,
  RotateCw,
  LoaderCircle,
} from 'lucide'
import { el, icon } from './chrome'
import { reduced } from '../view/camera'
import type { Explorer } from '../view/explore'

export function fieldUI(e: Explorer) {
  const { c, world: w } = e,
    sim = w.sim
  const action = el<HTMLButtonElement>('#action'),
    actions = el('#actions'),
    back = el('#back'),
    bar = el('#return-bar')
  const fieldName = el('#field-name'),
    sub = el('#field-sub'),
    play = el('#play'),
    playState = el('#play-state')
  const notice = el('#notice'),
    home = el('#home'),
    align = el('#align'),
    north = el('#north'),
    zoom = el('#zooms')
  icon(back, ArrowLeft)
  back.append('돌아가기')
  icon(home, Layers)
  icon(align, LocateFixed)
  let timer = 0,
    paused: boolean | undefined,
    current = '',
    previous = 'diorama'
  e.notice = (msg) => {
    notice.hidden = false
    notice.textContent = msg
    clearTimeout(timer)
    timer = window.setTimeout(() => (notice.hidden = true), 3550)
  }
  const leave = () => {
    e.exit()
    if (!action.disabled && !actions.hidden) action.focus({ preventScroll: true })
    else el('#view').focus()
  }
  back.onclick = leave
  home.onclick = () => e.select('all')
  align.onclick = () => e.recenter()
  const toggle = () => {
    sim.paused = !sim.paused
  }
  play.onclick = toggle
  const refresh = () => {
    if (paused !== sim.paused) {
      paused = sim.paused
      icon(play, paused ? Play : Pause)
      play.title = paused ? '교통 재생' : '교통 일시정지'
      play.setAttribute('aria-label', play.title)
      playState.textContent = paused ? '멈춤' : '1×'
    }
    const train = w.train
    const value = e.inside
      ? ''
      : e.pending
        ? 'pending'
        : c.preset === 'tower'
          ? 'deck'
          : c.preset === 'station'
            ? !train
              ? 'retry'
              : train.run.canFollow(sim.alpha)
                ? 'rail'
                : 'wait'
            : ''
    if (value !== current) {
      current = value
      actions.hidden = !value
      action.disabled = value === 'wait'
      if (value) {
        icon(
          action,
          value === 'deck'
            ? Binoculars
            : value === 'pending'
              ? LoaderCircle
              : value === 'retry'
                ? RotateCw
                : TrainFront,
        )
        action.append(
          value === 'deck'
            ? '전망대에서 보기'
            : value === 'pending'
              ? '불러오는 중 · 취소'
              : value === 'retry'
                ? '경로 다시 불러오기'
                : value === 'wait'
                  ? '다음 열차 대기 중'
                  : '열차 따라가기',
        )
      }
    }
    if (previous !== e.mode) {
      const field = e.inside
      previous = e.mode
      document.body.dataset.mode = e.mode
      document.body.toggleAttribute('data-field', field)
      bar.hidden = !field
      north.hidden = field
      align.hidden = !field
      zoom.hidden = e.mode === 'deck'
      fieldName.textContent = e.mode === 'deck' ? '양산타워 전망대' : '2호선 열차 추적'
      sub.textContent = e.mode === 'deck' ? '6층 홍보관  ·  지상 120 m' : ''
      if (field) el('#view').focus({ preventScroll: true })
      if (!reduced() && e.mode !== 'rail')
        el('#view').animate([{ opacity: 0.1 }, { opacity: 1 }], { duration: 280, easing: 'ease-out' })
    }
    if (e.mode === 'rail' && train) {
      const str = `남양산역  ·  ${train.run.status}  ${Math.round(train.run.speed * 3.6)} km/h`
      if (sub.textContent !== str) sub.textContent = str
    }
  }
  action.onclick = () => {
    if (current === 'pending') e.exit()
    else if (current === 'retry') location.reload()
    else if (current === 'deck' || current === 'rail') void e.enter(current)
  }
  e.changed = refresh
  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey || document.querySelector('dialog[open]')) return
    if (event.key === 'Escape' && (e.inside || e.pending)) {
      event.preventDefault()
      leave()
      return
    }
    if ((event.target as HTMLElement).closest('button,input,a,select')) return
    if (event.code === 'Space') {
      event.preventDefault()
      if (!event.repeat) toggle()
    } else if (event.key === 'Home') {
      event.preventDefault()
      e.select('all')
    }
  })
  refresh()
  return refresh
}
