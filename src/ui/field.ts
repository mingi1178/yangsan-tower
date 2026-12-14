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
  Footprints,
  Bike,
  Car,
  ListFilter,
  X,
  Camera,
  BusFront,
  Truck,
  type IconNode,
} from 'lucide'
import { el, icon } from './chrome'
import { voyages } from './voyages'
import { reduced } from '../view/camera'
import { type Explorer, type DeckWindow, windows } from '../view/explore'
import type { Vehicle } from '../sim/traffic'

const start = {
  deck: [Binoculars, '전망대에서 보기'],
  pending: [LoaderCircle, '불러오는 중 · 취소'],
  retry: [RotateCw, '경로 다시 불러오기'],
  wait: [TrainFront, '다음 도시철도 대기 중'],
  rail: [TrainFront, '도시철도 따라가기'],
  drive: [Car, '차량 따라가기'],
  walk: [Footprints, '강변 산책'],
} satisfies Record<string, [IconNode, string]>
type Action = keyof typeof start | ''
const vehicleIcon = (v: Vehicle) => (v.kind === 3 ? BusFront : v.kind === 2 ? Truck : Car)

function rides(e: Explorer) {
  const panel = el<HTMLDialogElement>('#rides')
  const list = el('#ride-list')
  icon('#ride-close', X)
  const refresh = () => {
    list.replaceChildren()
    for (const { name, car } of e.world.traffic.choices()) {
      if (!car) continue
      const b = document.createElement('button')
      icon(b, vehicleIcon(car))
      const txt = document.createElement('span')
      txt.textContent = car.bus?.next
        ? car.bus.next.name
        : car.model.type + '  ·  ' + Math.round(car.speed * 3.6) + ' km/h'
      b.append(name, txt)
      b.dataset.run = car.id
      if (car.bus) b.dataset.line = car.bus.line
      b.onclick = () => {
        panel.close()
        void e.enter('drive', car.id)
      }
      list.append(b)
    }
    if (!list.childElementCount) list.textContent = '현재 선택할 차량이 없습니다.'
  }
  el('#ride-refresh').onclick = refresh
  panel.onclick = (ev) => {
    if (
      ev.target === panel &&
      (ev.clientX < panel.offsetLeft ||
        ev.clientX > panel.offsetLeft + panel.offsetWidth ||
        ev.clientY < panel.offsetTop ||
        ev.clientY > panel.offsetTop + panel.offsetHeight)
    )
      panel.close()
  }
  return () => {
    refresh()
    panel.showModal()
  }
}
export function fieldUI(e: Explorer) {
  const { c, world: w } = e,
    sim = w.sim,
    showRides = rides(e)
  const action = el<HTMLButtonElement>('#action'),
    actions = el('#actions'),
    more = el('#more'),
    bike = el('#ride-bike'),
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
  icon(bike, Bike)
  bike.append('자전거')
  const followRider = () => {
    // Start with a real northbound rider approaching the pedestrian bridge.
    let nearest = Infinity,
      id = ''
    for (const rider of w.crowd.riders) {
      if (rider.way.id !== 'cycle-east') continue
      const pose = rider.way.sample(rider.start + rider.way.speed * (sim.elapsed + sim.remainder))
      const score = Math.hypot(pose.x + 274, pose.z - 292) + (pose.dz > 0 ? 440 : 0)
      if (score < nearest) {
        nearest = score
        id = rider.id
      }
    }
    if (id) void e.enter('walk', id)
  }
  bike.onclick = () => {
    returnTo = bike
    followRider()
  }
  icon(back, ArrowLeft)
  back.append('돌아가기')
  back.setAttribute('aria-label', '돌아가기')
  icon(home, Layers)
  const optics = el('#optics')
  icon(optics, Binoculars)
  optics.onclick = () => e.inspectWindow()
  icon(align, LocateFixed)
  let timer = 0,
    paused: boolean | undefined,
    rate = 0,
    current: Action = '',
    key = '-',
    previous = 'diorama'
  let returnTo: HTMLElement | null = null
  const flightUI = voyages(e, (trigger) => (returnTo = trigger), showRides, followRider)
  e.notice = (msg) => {
    notice.hidden = false
    notice.textContent = msg
    clearTimeout(timer)
    timer = window.setTimeout(() => (notice.hidden = true), 3550)
  }
  const leave = () => {
    e.exit()
    const target = returnTo?.getClientRects().length
      ? returnTo
      : !action.disabled && !actions.hidden
        ? action
        : el('#view')
    target.focus({ preventScroll: true })
  }
  back.onclick = leave
  home.onclick = () => e.select('all')
  align.onclick = () => e.recenter()
  const gallery = el('#deck-windows')
  const spots = (Object.keys(windows) as DeckWindow[]).map((key) => {
    const { direction, name } = windows[key]
    const button = document.createElement('button'),
      dir = document.createElement('span')
    dir.textContent = direction
    button.append(dir, name)
    button.dataset.window = key
    button.title = direction + '쪽 창가 · ' + name
    button.setAttribute('aria-label', button.title)
    button.onclick = () => e.changeWindow(key)
    gallery.append(button)
    return button
  })
  let lastWindow: DeckWindow | undefined
  const toggle = () => {
    sim.paused = !sim.paused
  }
  play.onclick = toggle
  playState.onclick = () => {
    sim.rate = sim.rate === 1 ? 2 : sim.rate === 2 ? 0.5 : 1
  }
  const available = (): Action => {
    if (e.inside) return ''
    if (e.pending) return 'pending'
    switch (c.preset) {
      case 'tower':
        return 'deck'
      case 'station':
        return !w.train ? 'retry' : w.findTrain() ? 'rail' : 'wait'
      case 'river':
        return e.walker.ways.has('walk-892174888') ? 'walk' : 'retry'
      case 'ic':
        return w.traffic.lanes.size ? 'drive' : 'retry'
      default:
        return ''
    }
  }
  const refresh = () => {
    flightUI()
    if (paused !== sim.paused) {
      paused = sim.paused
      icon(play, paused ? Play : Pause)
      play.title = paused ? '교통·분수 재생' : '교통·분수 일시정지'
      play.setAttribute('aria-label', play.title)
    }
    if (rate !== sim.rate) {
      rate = sim.rate
      playState.textContent = rate + '×'
      playState.setAttribute('aria-label', '교통·분수 배속 변경, 현재 ' + rate + '배')
    }
    const value = available()
    if (value !== key) {
      current = value
      key = value
      actions.hidden = !value
      actions.toggleAttribute('data-retry', value === 'retry')
      action.disabled = value === 'wait'
      more.hidden = true
      bike.hidden = value !== 'walk' || w.crowd.riders.length === 0
      if (value) {
        const [node, str] = start[value]
        icon(action, node)
        action.append(str)
        if (value === 'deck' || value === 'drive' || value === 'walk') {
          const deck = value === 'deck'
          more.hidden = deck && !e.walker.start('lobby')
          icon(more, deck ? Camera : value === 'walk' ? Footprints : ListFilter)
          more.append(deck ? '입구 광장' : value === 'walk' ? '보행교' : '차량 선택')
        }
      }
    }
    const active =
      e.mode === 'walk'
        ? e.mode + (e.tracking || e.walker.on.id)
        : e.mode === 'drive'
          ? e.mode + e.tracking
          : e.mode
    if (previous !== active) {
      const field = e.inside
      previous = active
      document.body.dataset.mode = e.mode
      document.body.toggleAttribute('data-stroll', !!e.pedestrian)
      document.body.toggleAttribute('data-field', field)
      bar.hidden = !field
      north.hidden = field
      align.hidden = !field || e.mode === 'tour'
      gallery.hidden = optics.hidden = e.mode !== 'deck'
      zoom.hidden = (e.mode === 'walk' && !e.pedestrian) || e.mode === 'tour'
      sub.textContent = ''
      if (e.mode === 'deck') {
        fieldName.textContent = '전망대'
        const place = document.createElement('span')
        place.className = 'deck-wide'
        place.textContent = '양산타워 '
        fieldName.prepend(place)
        sub.textContent = '6층 홍보관  ·  지상 120 m'
      } else if (e.pedestrian) {
        fieldName.textContent = e.pedestrian.way.cycling ? '자전거 추적' : '보행자 추적'
        sub.textContent =
          (e.pedestrian.way.id === 'walk-1381404489' ? '양산천 보행교' : '산책로') +
          '  ·  ' +
          (e.pedestrian.way.speed * 3.6).toFixed(1) +
          ' km/h'
      } else if (e.mode === 'walk' && ['walk-landing', 'walk-stairs'].includes(e.walker.on.id)) {
        fieldName.textContent = e.walker.on.id === 'walk-landing' ? '정문 출입구' : '정문 계단'
        sub.textContent = '양산타워'
      } else if (e.mode === 'walk' && (e.walker.parking || e.walker.ramp)) {
        fieldName.textContent = e.walker.parking ? '타워 주차장' : '정문 경사로'
        sub.textContent = e.walker.parking ? '다방천 쪽 통로' : '양산타워 입구'
      } else if (e.mode === 'walk' && e.walker.fountain) {
        fieldName.textContent = '양산음악분수공원'
        sub.textContent = e.world.fountain.show.spray.visible
          ? '분수 공연 미리보기'
          : '여름·가을 분수 공연'
      } else if (e.mode === 'walk' && e.walker.seoksan) {
        fieldName.textContent = '석산근린공원'
      } else if (e.mode === 'walk' && e.walker.yangju) {
        fieldName.textContent = '양주문화체육센터'
        sub.textContent = '남부유수지체육공원'
      } else if (e.mode === 'walk' && e.walker.resident) {
        fieldName.textContent = '양산주민편익시설'
        sub.textContent = '동면 강변로 264-1'
      } else if (e.mode === 'walk') {
        fieldName.textContent = e.walker.lobby ? '입구 광장' : '양산천 산책'
        sub.textContent = e.walker.lobby ? '양산타워 정문' : '강변 둑길'
      } else if (e.mode === 'drive')
        fieldName.textContent = e.car!.bus ? e.car!.bus.label + ' 버스' : e.car!.model.type + ' 추적'
      else if (e.mode === 'rail')
        fieldName.textContent =
          e.tracking === w.trial.run.id ? '도시철도 양산선 시운전' : '도시철도 2호선 추적'
      else if (e.mode === 'drone') fieldName.textContent = '드론 비행'
      else if (e.mode === 'tour') fieldName.textContent = '자동 투어'
      if (field) el('#view').focus({ preventScroll: true })
      if (!reduced() && e.mode !== 'rail' && e.mode !== 'drive')
        el('#view').animate([{ opacity: 0.1 }, { opacity: 1 }], { duration: 280, easing: 'ease-out' })
    }
    if (e.mode !== 'deck') lastWindow = undefined
    if (e.mode === 'deck' && e.deckWindow !== lastWindow) {
      sub.textContent = windows[e.deckWindow].name
      const bearing = document.createElement('span')
      bearing.className = 'deck-wide'
      bearing.textContent = '6층  ·  ' + windows[e.deckWindow].direction + '쪽 '
      sub.prepend(bearing)
      optics.title = windows[e.deckWindow].name + ' 망원경으로 보기'
      optics.setAttribute('aria-label', optics.title)
      lastWindow = e.deckWindow
      for (const b of spots) b.setAttribute('aria-pressed', String(b.dataset.window === lastWindow))
    }
    const train = e.mode === 'rail' ? w.findTrain(e.tracking) : undefined
    if (e.mode === 'drone' || e.mode === 'tour') {
      const str =
        e.mode === 'drone'
          ? `지표 위 ${Math.round(e.drone.altitude)} m`
          : `${e.tour.chapter + 1} / 3  ·  ${e.tour.name}`
      if (sub.textContent !== str) sub.textContent = str
    }
    if (e.pedestrian?.way.cycling) {
      const { way, start } = e.pedestrian
      const speed = way.sample(start + way.speed * (sim.elapsed + sim.remainder)).pace
      const str = way.name + '  ·  ' + (speed * 3.6).toFixed(1) + ' km/h'
      if (sub.textContent !== str) sub.textContent = str
    }
    if (e.mode === 'walk' && !e.pedestrian && e.walker.seoksan) {
      const label =
        e.walker.on.id === 'walk-cooling'
          ? '쿨링포그 산책로'
          : w.splash.core.visible
            ? '바닥분수 가동 중'
            : '바닥분수 광장'
      if (sub.textContent !== label) sub.textContent = label
    } else if (
      e.mode === 'walk' &&
      !e.pedestrian &&
      !e.walker.lobby &&
      !e.walker.resident &&
      !e.walker.yangju &&
      !e.walker.fountain
    ) {
      const place = e.walker.footbridge ? '양산천 보행교' : '강변 둑길'
      if (sub.textContent !== place) sub.textContent = place
    }
    if (e.mode === 'rail' && train) {
      const str = `${train.run.destination}행  ·  ${train.run.status}  ${Math.round(train.run.speed * 3.6)} km/h`
      if (sub.textContent !== str) sub.textContent = str
    }
    if (e.mode === 'drive' && e.car) {
      const car = e.car
      const call = car.bus?.next
      const str =
        call && car.bus
          ? (car.bus.boarding ? (car.bus.door > 0.02 ? '승하차' : '정차') : '다음') + ' · ' + call.name
          : `${car.lane.source.name}  ·  ${Math.round(car.speed * 3.6)} km/h`
      if (sub.textContent !== str) sub.textContent = str
    }
  }
  action.onclick = () => {
    if (current === 'pending') {
      leave()
      return
    }
    returnTo = action
    if (current === 'retry') location.reload()
    else if (current && current !== 'wait') void e.enter(current)
  }
  more.onclick = () => {
    returnTo = more
    if (current === 'deck') {
      if (e.walker.ways.has('walk-lobby')) void e.enter('walk', 'lobby')
      else location.reload()
    } else if (current === 'walk') void e.enter('walk', 'footbridge')
    else if (current === 'drive') showRides()
  }
  e.changed = refresh
  window.addEventListener('keydown', (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey || document.querySelector('dialog[open]')) return
    if (event.key === 'Escape' && (e.inside || e.pending)) {
      event.preventDefault()
      leave()
      return
    }
    if (event.key === 'Home') {
      event.preventDefault()
      e.select('all')
      return
    }
    if ((event.target as HTMLElement).closest('button,input,a,select')) return
    if (event.code === 'Space') {
      event.preventDefault()
      if (!event.repeat) toggle()
    }
  })
  refresh()
  return refresh
}
