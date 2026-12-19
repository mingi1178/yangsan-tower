import { createElement, BusFront, Route, SquareDashed, X, type IconNode } from 'lucide'
import { LAYERS, type LayerId, type MapLayers } from './mapLayers'
import { ADMIN, ROAD, TRANSIT, css } from './style'

const glyph = (node: IconNode) =>
  createElement(node, { 'stroke-width': 1.65, width: 22, height: 22, 'aria-hidden': 'true' })
interface Chip {
  text: string
  color: string
  w: number
  edge?: string
  /** The same colours at night: every swatch follows its line. */
  night: string
  edgeNight?: string
  dash?: boolean
  dot?: boolean
}
const road = (text: string, k: keyof typeof ROAD): Chip => ({
  text,
  color: css(ROAD[k].core),
  w: ROAD[k].w,
  edge: css(ROAD[k].casing),
  night: css(ROAD[k].coreNight),
  edgeNight: css(ROAD[k].casingNight),
  dash: !!ROAD[k].dash,
})
const ROWS: Record<LayerId, { name: string; text: string; icon: IconNode; legend: Chip[] }> = {
  roads: {
    name: '도로망',
    text: '종류별 색과 굵기',
    icon: Route,
    legend: [
      road('고속도로', 'motorway'),
      road('간선', 'main'),
      road('보조간선', 'sub'),
      road('골목', 'alley'),
      road('보행로', 'foot'),
    ],
  },
  admin: {
    name: '행정구역',
    text: '행정동 경계와 이름',
    icon: SquareDashed,
    legend: [
      {
        text: '행정동',
        color: css(ADMIN.thick.ink),
        night: css(ADMIN.thick.inkNight),
        w: ADMIN.thick.w,
        edge: css(ADMIN.thick.halo1),
        edgeNight: css(ADMIN.thick.haloNight),
      },
    ],
  },
  transit: {
    name: '대중교통',
    text: '버스 노선·정류장, 도시철도·역',
    icon: BusFront,
    legend: [
      {
        text: '버스',
        color: css(TRANSIT.bus.core),
        night: css(TRANSIT.bus.coreNight),
        w: 2.4,
        edge: css(TRANSIT.white),
        edgeNight: css(TRANSIT.night),
      },
      {
        text: '정류장',
        color: css(TRANSIT.stop.fill),
        night: css(TRANSIT.stop.fillNight),
        w: 8,
        dot: true,
        edge: css(TRANSIT.white),
        edgeNight: css(TRANSIT.night),
      },
      {
        text: '2호선',
        color: css(TRANSIT.line2.core),
        night: css(TRANSIT.line2.coreNight),
        w: 4.2,
        edge: css(TRANSIT.white),
        edgeNight: css(TRANSIT.night),
      },
      {
        text: '양산선',
        color: css(TRANSIT.yangsan.core),
        night: css(TRANSIT.yangsan.coreNight),
        w: 4.2,
        edge: css(TRANSIT.white),
        edgeNight: css(TRANSIT.night),
      },
      {
        text: '역',
        color: css(TRANSIT.white),
        night: css(TRANSIT.night),
        w: 9,
        dot: true,
        edge: css(TRANSIT.line2.core),
        edgeNight: css(TRANSIT.line2.coreNight),
      },
    ],
  },
}
const FAIL = '불러오지 못했습니다. 다시 눌러 주세요.'
/** What to tell about a failure: an old page cannot find its pieces, a bad file will not mend by retrying. */
export function failText(e: unknown) {
  const m = String((e as Error)?.message ?? e)
  if (/dynamically imported|importing a module/i.test(m))
    return '불러오지 못했습니다. 페이지를 새로 고친 뒤 다시 눌러 주세요.'
  if (e instanceof Error && e.name === 'LayersStopped')
    return '지도 레이어를 그리지 못해 껐습니다. 페이지를 새로 고쳐 주세요.'
  if (e instanceof Error && e.name === 'DataError')
    return '지도 레이어 자료가 올바르지 않아 표시할 수 없습니다.'
  return FAIL
}
function chip(c: Chip) {
  const s = document.createElement('span')
  s.className = 'ml-chip'
  const i = document.createElement('i')
  i.style.setProperty('--cd', c.color)
  i.style.setProperty('--cn', c.night)
  i.style.setProperty('--w', c.w + 'px')
  i.style.setProperty('--ed', c.edge ?? 'transparent')
  i.style.setProperty('--en', c.edgeNight ?? c.edge ?? 'transparent')
  if (c.dash) i.dataset.dash = ''
  if (c.dot) i.dataset.dot = ''
  s.append(i, c.text)
  return s
}
export class Panel {
  readonly root = document.createElement('div')
  private rows = new Map<LayerId, HTMLButtonElement>()
  private off = document.createElement('button')
  private live = document.createElement('p')
  private credit = document.createElement('p')
  private head = document.createElement('h2')
  private failure = new Map<LayerId, string>()
  constructor(
    private layers: MapLayers,
    private button: HTMLElement,
    private onOpen: (open: boolean) => void,
    private notify: (text: string) => void,
  ) {
    const r = this.root
    r.id = 'map-layers-panel'
    r.className = 'glass'
    r.hidden = true
    r.setAttribute('role', 'group')
    r.setAttribute('aria-labelledby', 'map-layers-title')
    this.head.id = 'map-layers-title'
    this.head.textContent = '지도 레이어'
    const close = document.createElement('button')
    close.className = 'ml-close'
    close.setAttribute('aria-label', '닫기')
    close.append(
      createElement(X, { 'stroke-width': 1.7, width: 21, height: 21, 'aria-hidden': 'true' }),
    )
    close.onclick = () => this.close(true)
    const top = document.createElement('div')
    top.className = 'ml-head'
    top.append(this.head, close)
    r.append(top)
    for (const id of LAYERS) {
      const def = ROWS[id]
      const b = document.createElement('button')
      b.className = 'ml-row'
      b.setAttribute('role', 'switch')
      b.setAttribute('aria-checked', 'false')
      b.dataset.layer = id
      const label = document.createElement('span')
      label.className = 'ml-label'
      const name = document.createElement('b')
      name.textContent = def.name
      const note = document.createElement('small')
      note.textContent = def.text
      const legend = document.createElement('span')
      legend.className = 'ml-legend'
      legend.append(...def.legend.map(chip))
      label.append(name, note, legend)
      b.append(glyph(def.icon), label, document.createElement('i'))
      b.onclick = () => void this.toggle(id)
      this.rows.set(id, b)
      r.append(b)
    }
    this.off.className = 'ml-off'
    this.off.textContent = '모두 끄기'
    this.off.onclick = () => void this.allOff()
    this.credit.className = 'ml-credit'
    this.credit.hidden = true
    this.live.className = 'ml-live'
    this.live.setAttribute('role', 'status')
    this.live.setAttribute('aria-live', 'polite')
    r.append(this.off, this.credit, this.live)
    r.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        e.preventDefault()
        this.close(true)
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        const list = [...this.rows.values()]
        const i = list.indexOf(document.activeElement as HTMLButtonElement)
        if (i < 0) return
        e.preventDefault()
        list[(i + (e.key === 'ArrowDown' ? 1 : list.length - 1)) % list.length].focus()
      }
    })
    ;(button.closest('.hud') ?? document.body).append(r)
    layers.watch(() => this.refresh())
    layers.watchNight((n) => r.style.setProperty('--ml-night', (n * 100).toFixed(1) + '%'))
    this.refresh()
  }
  get open() {
    return !this.root.hidden
  }
  show() {
    this.root.hidden = false
    this.place()
    this.onOpen(true)
    this.rows.get('roads')!.focus()
  }
  close(focus = false) {
    if (this.root.hidden) return
    this.root.hidden = true
    this.onOpen(false)
    if (focus) this.button.focus()
  }
  /** Beside the button on wide screens, a sheet on narrow portrait screens. */
  place() {
    const r = this.root.style
    const sheet = innerWidth <= 540 && innerHeight > innerWidth
    this.root.toggleAttribute('data-sheet', sheet)
    if (sheet) return void (r.left = r.top = r.right = '')
    const b = this.button.getBoundingClientRect()
    const w = Math.min(320, innerWidth - 16)
    const row =
      b.width > 0 && document.querySelector('.tools')!.getBoundingClientRect().height < b.height * 2
    let left = b.left - 11 - w,
      top = b.top
    if (row || left < 8) ((left = Math.min(b.right - w, innerWidth - w - 8)), (top = b.bottom + 11))
    r.left = Math.max(8, left) + 'px'
    r.right = 'auto'
    r.top = Math.max(8, Math.min(top, innerHeight - 160)) + 'px'
    r.maxHeight = innerHeight - parseFloat(r.top) - 8 + 'px'
  }
  private say(text: string) {
    this.live.textContent = ''
    queueMicrotask(() => (this.live.textContent = text))
  }
  private async toggle(id: LayerId) {
    const state = this.layers.state()[id]
    const turnOn = state === 'off' || state === 'error'
    this.failure.delete(id)
    try {
      const p = this.layers.set(id, turnOn)
      this.say(`${ROWS[id].name} ${turnOn ? '켬' : '끔'}`)
      await p
    } catch (e) {
      console.error('지도 레이어를 불러오지 못함: ' + id, e)
      // A late failure after the visitor switched it off is not news.
      if (this.layers.state()[id] !== 'error') return
      const text = failText(e)
      this.failure.set(id, text)
      this.say(`${ROWS[id].name}: ${text}`)
      if (!this.open || (e as Error)?.name === 'LayersStopped') this.notify(`${ROWS[id].name}: ${text}`)
      this.refresh()
    }
  }
  private async allOff() {
    for (const id of LAYERS) if (this.layers.state()[id] !== 'off') void this.layers.set(id, false)
    this.say('모두 끔')
  }
  refresh() {
    const st = this.layers.state()
    for (const id of LAYERS) {
      const b = this.rows.get(id)!
      const on = st[id] === 'on' || st[id] === 'loading'
      b.setAttribute('aria-checked', String(on))
      b.toggleAttribute('aria-busy', st[id] === 'loading')
      b.dataset.on = on ? '1' : '0'
      const note = b.querySelector('small')!
      const failed = st[id] === 'error'
      note.textContent = failed ? (this.failure.get(id) ?? FAIL) : ROWS[id].text
      note.toggleAttribute('data-error', failed)
    }
    this.off.style.visibility = LAYERS.some((id) => st[id] !== 'off') ? 'visible' : 'hidden'
    const b = this.layers.credit()
    const rows = this.layers.creditRows()
    const source = rows.find((r) => r[1].includes('admdongkor'))?.[1]
    this.credit.hidden = !b
    if (b) {
      this.credit.replaceChildren(
        '경계 자료: 통계청 SGIS 행정동 경계 ' + b.source.version + ' · 공공누리 제1유형 (가공 ',
        Object.assign(document.createElement('a'), {
          textContent: 'vuski/admdongkor',
          href: source ?? '',
          target: '_blank',
          rel: 'noopener noreferrer',
        }),
        ' · CC BY 4.0)',
      )
    }
    this.guide(rows)
  }
  /** The guide's 출처 list gains the boundary credits only while 행정구역 is on. */
  private guide(rows: [string, string][]) {
    const box = document.querySelector('#credits')
    if (!box) return
    const have = box.querySelectorAll('[data-layer-credit]').length
    if (have === rows.length) return
    box.querySelectorAll('[data-layer-credit]').forEach((a) => a.remove())
    rows.forEach(([title, url]) => {
      const a = document.createElement('a')
      a.textContent = title
      a.href = url
      a.rel = 'noopener noreferrer'
      a.target = '_blank'
      a.dataset.layerCredit = ''
      box.append(a)
    })
  }
}
