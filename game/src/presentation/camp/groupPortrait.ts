import { fromMiddleOut, inRows } from "./road/rows";

/** How far apart neighbours in a row stand, in metres: near enough to be a band, far enough to be told apart. */
const APART = 0.82;
/** One row behind another is this far up the picture, in metres, and drawn this much smaller. */
const BEHIND = { up: 0.42, smaller: 0.07 } as const;
/** Within a row, those further from its middle stand a little further back: so far up the picture for each metre. */
const CURVE = 0.045;
/** The room one of them takes in the front row, in metres: as wide as what they hold, and as high as a hat. */
const TAKES = { wide: 1.1, high: 1.85 } as const;
/** Rows have about so many at least, or people would stand in a file, hidden by one another's weapons. */
const FEW_IN_ROW = 3;
/** A row has at most so many for each row there is, or a band would stand in a line, not together. */
const LONG_FOR_DEPTH = 4;

/** Somebody to be in the picture. */
export interface Sitter {
  readonly id: string;
  readonly leads: boolean;
  /** Whether they are down on a knee, and so would be hidden behind others. */
  readonly low: boolean;
}

/** Where somebody stands: how far right of the picture's middle and how far up it their feet are, in metres of the front row, how large they are drawn beside those in it, and how many rows are before theirs. */
export interface Stand {
  readonly id: string;
  readonly x: number;
  readonly up: number;
  readonly scale: number;
  readonly row: number;
}

/** A band as it stands together, from the front to the back, and the room it takes, in metres of the front row. */
export interface GroupPortrait {
  readonly stands: readonly Stand[];
  readonly wide: number;
  readonly high: number;
}

/** Stands a band together as in a painter's group portrait, its leader in the middle of the front row, in as few or as many rows as still look like a band. */
export function groupPortraits(sitters: readonly Sitter[]): readonly GroupPortrait[] {
  const inOrder = sitters.toSorted((a, b) => Number(b.leads) - Number(a.leads) || Number(b.low) - Number(a.low));
  return Array.from({ length: Math.max(1, Math.round(inOrder.length / FEW_IN_ROW)) }, (_, index) => index + 1)
    .filter((rows) => Math.ceil(inOrder.length / rows) <= LONG_FOR_DEPTH * rows)
    .map((rows) => inSoManyRows(inOrder, rows));
}

/** The one of a band's portraits that shows it largest in a place this large. */
export function largestIn(portraits: readonly GroupPortrait[], placeWide: number, placeHigh: number): GroupPortrait {
  return portraits.reduce((best, portrait) => (metreIn(portrait, placeWide, placeHigh) > metreIn(best, placeWide, placeHigh) ? portrait : best));
}

/** How long a metre of the front row is where a portrait fills a place as large as it can. */
export function metreIn({ wide, high }: GroupPortrait, placeWide: number, placeHigh: number): number {
  return Math.min(placeWide / wide, placeHigh / high);
}

function inSoManyRows(sitters: readonly Sitter[], rows: number): GroupPortrait {
  let gapInMiddle: boolean | null = null;
  const stands = inRows(sitters, rows).flatMap((people, row) => {
    // Everybody looks between two of those before them: a row that would stand right behind them moves half a step.
    const evenRow = people.length % 2 === 0;
    const moved = evenRow === gapInMiddle ? APART / 2 : 0;
    gapInMiddle = moved > 0 ? !evenRow : evenRow;
    const across = fromMiddleOut(people.length, APART);
    return people.map(({ id }, index) => {
      const x = (across[index] ?? 0) + moved;
      return { id, x, up: row * BEHIND.up + Math.abs(x) * CURVE, scale: 1 - row * BEHIND.smaller, row };
    });
  });
  const left = Math.min(0, ...stands.map(({ x, scale }) => x - (TAKES.wide * scale) / 2));
  const right = Math.max(0, ...stands.map(({ x, scale }) => x + (TAKES.wide * scale) / 2));
  return {
    stands: stands.map((stand) => ({ ...stand, x: stand.x - (left + right) / 2 })),
    wide: right - left,
    high: Math.max(TAKES.high, ...stands.map(({ up, scale }) => up + TAKES.high * scale)),
  };
}
