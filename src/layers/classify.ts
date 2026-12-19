import type { RoadClass } from './style'

export type RoadGroup = 'motorway' | 'main' | 'local' | 'foot'
const KINDS: Record<string, [RoadClass, RoadGroup]> = {
  motorway: ['motorway', 'motorway'],
  motorway_link: ['motorwayLink', 'motorway'],
  trunk: ['main', 'main'],
  trunk_link: ['mainLink', 'main'],
  primary: ['main', 'main'],
  primary_link: ['mainLink', 'main'],
  secondary: ['main', 'main'],
  secondary_link: ['mainLink', 'main'],
  tertiary: ['sub', 'main'],
  tertiary_link: ['subLink', 'main'],
  residential: ['alley', 'local'],
  unclassified: ['alley', 'local'],
  living_street: ['alley', 'local'],
  service: ['service', 'local'],
  track: ['service', 'local'],
  footway: ['foot', 'foot'],
  path: ['foot', 'foot'],
  steps: ['foot', 'foot'],
  pedestrian: ['foot', 'foot'],
  cycleway: ['cycle', 'foot'],
}
/** Style class and the user's four classes for an OSM `highway` value; unknown values read as a service road. */
export function roadClass(kind: string): { cls: RoadClass; group: RoadGroup } {
  const [cls, group] = KINDS[kind] ?? KINDS.service
  return { cls, group }
}
export const knownKinds = () => Object.keys(KINDS)
