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
import { intercity } from './terminal'
import { commerce } from './commerce'
import { pensionOffice, pumpHouse, powerHall } from './riverWorks'

function draw(k: Kit, b: Building) {
  if (b.use === 'warehouse') return workshop(k, b)
  if (b.finish!.style in yangjuShops) return yangjuFront(k, b)
  if (b.finish!.style in geumoShops) return geumoFront(k, b)
  switch (b.finish!.style) {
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
  k.finish(parent, 'market', materials)
}
