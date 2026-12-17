/** Stretches of a surveyed street where the survey reads the kerb as open but the pavement runs on in reality (street
 * view and aerial, 2026-01): the corner pavement and the landing at a mouth, never the mouth itself. Dev drew a pavement
 * there, so these are put back; the kerb rows and the lanes are not touched, and the open middle of every mouth stays open.
 * Each range ends at the corner shown in the aerial strip along the kerb: where the strip shows junction or entrance
 * asphalt, a zebra or a mapped crossing footway 0-2.6 m behind the kerb, the range is not here and the kerb stays open
 * (docs/street-review.md lists them). The test refuses a range that crosses a mapped crossing footway.
 * `side` is -1 for the left and 1 for the right kerb; `from` and `to` are way stations (m), about +-1.5 m. A listed range
 * counts as walk with a closed kerb, whatever the survey reads there. The test `tests/lowered-kerb.test.ts` keeps every
 * range off the zebras, stop rows, bus platforms and sim lanes. Where a stretch of the old pavement is not here, a zebra
 * row or a bus platform lies on it (see docs/street-review.md). `seen` is false where the photo shows the pavement
 * but the exact end cannot be read: the dev pavement is kept (rule R5) and marked unconfirmed. */
export type Lowered = { side: number; from: number; to: number; seen: boolean; why: string }

const corner = 'corner pavement beside the mouth'
export const loweredKerb: Record<number, Lowered[]> = {
  // 범어로
  672601505: [
    {
      side: -1,
      from: 62.2,
      to: 63.6,
      seen: true,
      why: 'corner pavement with tactile paving before the zebra',
    },
    {
      side: 1,
      from: 62.2,
      to: 63.6,
      seen: true,
      why: 'corner pavement with tactile paving before the zebra',
    },
    { side: -1, from: 139.2, to: 140.1, seen: true, why: `${corner}: apartment entrance, west flank` },
    { side: 1, from: 132.8, to: 134.4, seen: true, why: `${corner}: side street 범어1길, far flank` },
    { side: -1, from: 341.6, to: 345.6, seen: true, why: `${corner}: apartment entrance, far flank` },
    { side: -1, from: 393.7, to: 394.2, seen: true, why: 'corner pavement of the 삽량로 junction' },
    { side: 1, from: 394.2, to: 400.7, seen: true, why: 'corner pavement of the 삽량로 junction' },
    { side: -1, from: 435.7, to: 437, seen: true, why: 'corner pavement of the 삽량로 junction' },
    { side: 1, from: 435.7, to: 437.6, seen: true, why: 'corner pavement of the 삽량로 junction' },
    { side: -1, from: 661.4, to: 663.3, seen: true, why: `${corner}: side street, far flank` },
    { side: 1, from: 657, to: 659.3, seen: false, why: `${corner}: shop corner at the side street` },
  ],
  // 금오15길
  255562453: [
    {
      side: -1,
      from: 95.5,
      to: 97.2,
      seen: true,
      why: `${corner}: apartment gate, west flank, behind the zebra end`,
    },
    { side: -1, from: 107.5, to: 111, seen: true, why: `${corner}: apartment gate, east flank` },
    { side: 1, from: 91, to: 92.9, seen: false, why: `${corner}: apartment gate, west flank` },
    { side: 1, from: 117.3, to: 118, seen: false, why: `${corner}: apartment gate, east flank` },
    { side: 1, from: 298.5, to: 311.6, seen: false, why: `${corner}: apartment gate, west flank` },
    { side: 1, from: 319.5, to: 329.6, seen: false, why: `${corner}: apartment gate, east flank` },
    { side: -1, from: 379.1, to: 391.5, seen: true, why: 'corner pavement of the 금오16길 junction' },
  ],
}

/** The lowered stretches of one street and side, in order of `from`. */
export function loweredOf(id: number, side: number) {
  return (loweredKerb[id] ?? []).filter((x) => x.side === side).sort((a, b) => a.from - b.from)
}
