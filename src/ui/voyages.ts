import {
  Droplets,
  Trees,
  Volleyball,
  ParkingSquare,
  Bike,
  Building2,
  Binoculars,
  Car,
  Camera,
  ChevronDown,
  ChevronUp,
  Compass,
  Drone,
  Footprints,
  Pause,
  Play,
  Route,
  SkipForward,
  TrainFront,
  Waves,
  X,
  type IconNode,
} from 'lucide'
import { el, icon } from './chrome'
import { reduced } from '../view/camera'
import type { Explorer, Mode } from '../view/explore'

type Choice = [Exclude<Mode, 'diorama'>, IconNode, string, string, string?]
const choices: Choice[] = [
  ['drone', Drone, '드론 비행', '자유 이동'],
  ['tour', Route, '자동 투어', '72초'],
  ['deck', Binoculars, '전망대', '6층 홍보관'],
  ['walk', Camera, '입구 광장', '하트 조형물', 'lobby'],
  ['walk', ParkingSquare, '타워 주차장', '정문 연결로', 'parking'],
  ['walk', Footprints, '강변 산책', '둑길'],
  ['walk', Waves, '보행교', '양산천', 'footbridge'],
  ['walk', Building2, '주민편익시설', '입구 광장', 'resident'],
  ['walk', Volleyball, '양주문화체육센터', '체육관 광장', 'yangju'],
  ['walk', Droplets, '음악분수공원', '원형 무대', 'fountain'],
  ['walk', Trees, '석산근린공원', '여름 바닥분수', 'seoksan'],
  ['walk', Bike, '자전거 추적', '양산천', 'bicycle'],
  ['rail', TrainFront, '도시철도 추적', '2호선'],
  ['drive', Car, '차량 추적', '차량 선택'],
]

export function voyages(
  e: Explorer,
  onSelect: (trigger: HTMLElement) => void,
  showRides: () => void,
  followRider: () => void,
) {
  const trigger = el('#modes'),
    panel = el<HTMLDialogElement>('#voyages'),
    list = el('#voyage-list')
  const controls = el('#tour-controls'),
    play = el('#tour-play'),
    skip = el('#tour-skip'),
    fill = el('.tour-line i')
  icon(trigger, Compass)
  trigger.append('탐색')
  icon('#voyage-close', X)
  icon('#rise', ChevronUp)
  icon('#sink', ChevronDown)
  icon(skip, SkipForward)
  const { tour, world } = e
  const buttons = choices.map(([mode, node, label, meta, choice]) => {
    const b = document.createElement('button')
    const desc = document.createElement('small')
    icon(b, node)
    b.append(label, desc)
    b.dataset.go = choice || mode
    b.onclick = () => {
      panel.close()
      onSelect(trigger)
      if (choice === 'bicycle') followRider()
      else if (mode === 'drive') showRides()
      else void e.enter(mode, choice)
    }
    list.append(b)
    return () => {
      const missing =
        (mode === 'walk' &&
          (choice === 'bicycle' ? !world.crowd.riders.length : !e.walker.start(choice ?? ''))) ||
        (mode === 'drive' && !world.traffic.lanes.size) ||
        (mode === 'rail' && !world.train)
      const wait = mode === 'rail' && !world.findTrain()
      const text = missing
        ? '경로 없음'
        : wait
          ? '다음 도시철도 대기 중'
          : mode === 'tour' && reduced()
            ? '세 장면'
            : meta
      if (desc.textContent !== text) {
        desc.textContent = text
        b.disabled = !!(missing || wait)
      }
    }
  })
  const update = () => buttons.forEach((fn) => fn())
  trigger.onclick = () => {
    update()
    panel.showModal()
  }
  panel.onclick = (event) => {
    if (
      event.target === panel &&
      (event.offsetX < 0 ||
        event.offsetX > panel.clientWidth ||
        event.offsetY < 0 ||
        event.offsetY > panel.clientHeight)
    )
      panel.close()
  }
  play.onclick = () => {
    tour.paused = !tour.paused
  }
  skip.onclick = () => {
    if (!tour.skip()) e.exit('투어를 마쳤습니다.')
  }
  let playing: boolean | undefined,
    progress = -1
  return () => {
    if (panel.open) update()
    if (controls.hidden !== (e.mode !== 'tour')) controls.hidden = e.mode !== 'tour'
    if (e.mode !== 'tour') return
    if (play.hidden !== tour.manual) play.hidden = tour.manual
    if (playing !== !tour.paused) {
      playing = !tour.paused
      icon(play, playing ? Pause : Play)
      play.setAttribute('aria-label', (play.title = playing ? '투어 일시정지' : '투어 재생'))
    }
    const action = tour.chapter === 2 ? '투어 마치기' : '다음 장면'
    if (skip.title !== action) skip.setAttribute('aria-label', (skip.title = action))
    const value = tour.manual ? (tour.chapter + 1) / 3 : tour.ratio
    if (value !== progress) {
      progress = value
      fill.style.transform = `scaleX(${value})`
      fill.parentElement!.setAttribute('aria-valuenow', String(Math.round(value * 100)))
    }
  }
}
