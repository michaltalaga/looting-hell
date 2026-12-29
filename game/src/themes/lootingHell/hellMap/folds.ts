/** How the parchment is folded, in its picture's points: from its foot up, each panel over the one above it, and the rest folded away within. */
interface Fold {
  /** The free edge of what is folded up, and the fold it hangs by, how far down the sheet each lies. */
  readonly top: number;
  readonly foot: number;
}

/** How large a seal is, and how much of it lies over the free edge on the sheet itself, which is what holds the two together. */
export const SEAL = { size: 168, over: 40 } as const;
/** The first edge lies clear under the first level. */
const EDGE = 607;
/** No seal may lie across an older fold, or the wax would have had to bend. So each flap is lower than the one it lies in by what a seal needs over its edge, and the last just has room for one. */
const [LOWER, LAST] = [SEAL.over + 3, SEAL.size - SEAL.over] as const;
/** As many as there are levels to be opened. */
const FLAPS = 8;

/** From the top down, one below each level but the last. */
export const FOLDS: readonly Fold[] = Array.from({ length: FLAPS }).reduce<readonly Fold[]>((folds) => {
  const high = LAST + LOWER * (FLAPS - 1 - folds.length);
  const before = folds.at(-1);
  const foot = before ? 2 * before.foot - before.top : EDGE + high;
  return [...folds, { foot, top: foot - high }];
}, []);

const last = FOLDS.at(-1) ?? { top: 0, foot: 0 };
/** How large the whole sheet is, opened to its foot. */
export const [WIDE, HIGH] = [1536, 2 * last.foot - last.top] as const;
