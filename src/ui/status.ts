import { RotateCw } from 'lucide'
import { el, icon } from './chrome'
import type { World } from '../world'

export function status(world: World) {
  const retry = el('#issue')
  const missing = !world.traffic.lanes.size
  let failed = -1
  if (missing) el('#transport').hidden = true
  retry.onclick = () => {
    if (missing) location.reload()
    else {
      world.tiles.retry()
      el('#view').focus({ preventScroll: true })
    }
  }
  return () => {
    const n = world.tiles.failed.size
    if (n === failed) return
    failed = n
    retry.hidden = !n && !missing
    if (n || missing) {
      icon(retry, RotateCw)
      retry.append(missing ? '경로 다시 불러오기' : `상세 구역 ${n}곳 다시 시도`)
    }
  }
}
