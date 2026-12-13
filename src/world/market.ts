import type * as T from 'three'
import type { Building, Data } from '../model'
import type { Obstacles } from './collision'
import { type Kit, buildingKit } from './buildingKit'
import { neoLeaders, showroom, electricStore } from './cheongun'
import { missionCentre } from './mission'
import { commerce } from './commerce'
import { pensionOffice, pumpHouse, powerHall } from './riverWorks'

function draw(k: Kit, b: Building) {
  switch (b.finish!.style) {
    case 'mission':
      return missionCentre(k,b)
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
    if (b.group === 9 && b.finish) draw(k, b)
  }
  k.finish(parent, 'market', materials)
}
