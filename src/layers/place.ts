export interface Box {
  id: string
  x: number
  y: number
  w: number
  h: number
  /** Lower wins. */
  priority: number
  /** Was shown at the last pass; wins ties so the names do not flicker. */
  was?: boolean
}
const hit = (a: Box, b: Box, m: number) =>
  Math.abs(a.x - b.x) * 2 < a.w + b.w + m * 2 && Math.abs(a.y - b.y) * 2 < a.h + b.h + m * 2
/** Greedy by priority; a box that touches a placed one (with margin `m` px) is hidden. Boxes are centred. */
export function place(boxes: Box[], m: number): Set<string> {
  const order = [...boxes].sort((a, b) => a.priority - b.priority || +!!b.was - +!!a.was)
  const kept: Box[] = []
  for (const b of order) if (!kept.some((k) => hit(k, b, m))) kept.push(b)
  return new Set(kept.map((b) => b.id))
}
