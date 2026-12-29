/** One row of the screen on which a bent panel is seen: which of its sides, how far from its fold, how much nearer than the sheet, and how it is turned. */
export interface SeenRow {
  /** Down from the fold. */
  readonly row: number;
  readonly side: "outer" | "inner";
  /** How far along the panel from the fold it hangs by. */
  readonly along: number;
  /** So many times as large as what lies on the sheet. */
  readonly nearer: number;
  readonly turned: number;
}

/** A panel as it is seen at one moment. */
export interface SeenPanel {
  readonly rows: readonly SeenRow[];
  /** Where its free edge is: how far down the sheet from the fold, and how far off the sheet. */
  readonly edge: { readonly down: number; readonly out: number };
}

/** How far off whoever looks at it is, for each point of the panel's height, and how far above the fold their eye is. */
const EYE = { far: 9.5, above: 1.6 } as const;
/** So finely the panel is gone along, in rows. */
const STEP = 0.4;

/**
 * What is seen of a panel that swings round the fold it hangs by, so high in rows of the screen.
 * `turned(share)`: how far it is turned, so far from the fold: 0 lies on the sheet above, half a turn hangs straight below it.
 */
export function seenPanel(high: number, turned: (share: number) => number): SeenPanel {
  const seen = new Map<number, SeenRow>();
  let [down, out, last] = [0, 0, 0];
  for (let along = 0; along < high; along += STEP) {
    const angle = turned(along / high);
    down -= Math.cos(angle) * STEP;
    out += Math.sin(angle) * STEP;
    const nearer = (EYE.far * high) / (EYE.far * high - out);
    const at = (down + EYE.above * high) * nearer - EYE.above * high;
    const [from, to] = at < last ? [at, last] : [last, at];
    // What is further along covers what is nearer to the fold.
    for (let row = Math.ceil(from - 0.5); row + 0.5 <= to; row += 1) seen.set(row, { row, side: at < last ? "outer" : "inner", along, nearer, turned: angle });
    last = at;
  }
  return { rows: [...seen.values()], edge: { down, out } };
}
