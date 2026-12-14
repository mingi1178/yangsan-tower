import type * as T from 'three'
import type { Building, Data } from '../model'
import type { Obstacles } from './collision'
import { type Kit, buildingKit } from './buildingKit'
import { neoLeaders, showroom, electricStore } from './cheongun'
import { workshop } from './workshops'
import { dealer, garage } from './autoShops'
import { coffeeShop, restaurant, orderPoint } from './driveThrough'
import { missionCentre } from './mission'
import { geumoFront, geumoShops } from './geumoro'
import { yangjuShops, yangjuFront } from './yangjuMarket'
import { sapnyang, sapnyangShop, retailStore } from './sapnyang'
import { busStops } from './busStops'
import { tankYard } from './tankYard'
import { depot } from './icd'
import { beomeoBall } from './beomeoBall'
import { pnu } from './pnu'
import { beomgu } from './beomgu'
import { graceClub } from './graceClub'
import { spurFront, spurYards } from './daeroSpur'
import { icAccess } from './icAccess'
import { icShops } from './icShops'
import { village } from './village'
import { gongni } from './gongni'
import { geumo16 } from './geumo16'
import { onnuri } from './onnuri'
import { daero, daeroWalk } from './daero'
import { fuel } from './fuel'
import { intercity } from './terminal'
import { sinjuShops } from './sinjuShops'
import { commerce } from './commerce'
import { pensionOffice, pumpHouse, powerHall } from './riverWorks'

function draw(k: Kit, b: Building) {
  if (b.finish!.style.startsWith('icd-')) return depot(k, b)
  if (b.finish!.style.startsWith('pnu-')) return pnu(k, b)
  if (b.finish!.style.startsWith('bg-')) return beomgu(k, b)
  if (b.finish!.style.startsWith('lane-')) return village(k, b)
  if (b.finish!.style.startsWith('gok-')) return gongni(k, b)
  if (b.finish!.style.startsWith('spur-')) return spurFront(k, b)
  if (b.finish!.style.startsWith('ic-')) return icShops(k, b)
  if (b.finish!.style.startsWith('g16-')) return geumo16(k, b)
  if (b.finish!.style.startsWith('east-')) return daero(k, b)
  if (b.finish!.style.startsWith('hs-')) return sinjuShops(k, b)
  if (b.use === 'warehouse') return workshop(k, b)
  if (b.finish!.style in yangjuShops) return yangjuFront(k, b)
  if (b.finish!.style in geumoShops) return geumoFront(k, b)
  if (b.finish!.style in sapnyang) return sapnyangShop(k, b)
  switch (b.finish!.style) {
    case 'range':
      return graceClub(k, b)
    case 'onnuri':
      return onnuri(k, b)
    case 'appliance':
      return retailStore(k, b)
    case 'oil':
    case 'oil-office':
    case 'oil-wash':
      return fuel(k, b)
    case 'terminal':
      return intercity(k, b)
    case 'wash-rear':
    case 'truckmart':
    case 'haul':
      return dealer(k, b)
    case 'service-wing':
    case 'garage-row':
    case 'tower-wash':
    case 'inspection':
      return garage(k, b)
    case 'angel':
      return coffeeShop(k, b)
    case 'mac':
      return restaurant(k, b)
    case 'ordering':
      return orderPoint(k, b)
    case 'mission':
      return missionCentre(k, b)
    case 'leaders':
      return neoLeaders(k, b)
    case 'best':
      return electricStore(k, b)
    case 'showroom':
      return showroom(k, b)
    case 'pension':
      return pensionOffice(k, b)
    case 'power':
      return powerHall(k, b)
    case 'water':
      return pumpHouse(k, b)
    default:
      return commerce(k, b)
  }
}

export function stationDistrict(
  parent: T.Group,
  data: Data,
  obstacles: Obstacles,
  materials: T.MeshPhongMaterial[],
) {
  const k = buildingKit(data.height, obstacles)
  for (const b of data.city.buildings) {
    if (b.finish && (b.group === 9 || b.group === 14 || b.group === 15))
      draw(k, b.outer ? { ...b, rings: b.outer } : b)
  }
  daeroWalk(k)
  icAccess(k)
  spurYards(k)
  beomeoBall(k)
  tankYard(parent, k)
  busStops(parent, k, data.city.roads)
  k.finish(parent, 'market', materials)
}
