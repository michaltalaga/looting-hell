import { fractionOf } from "../../battle/fraction";
import { LID } from "./tallyBoard";

/** A place on the board's room for strokes, from its top left corner, in metres. */
type Spot = readonly [right: number, down: number];

/** One stroke of chalk. */
export interface ChalkStroke {
  readonly from: Spot;
  readonly to: Spot;
  readonly thick: number;
}

/** So many stand beside each other, and one more goes across all of them. */
const UPRIGHT = 4;
const IN_A_BUNDLE = UPRIGHT + 1;
/** So many bundles are under each other while there is but one in a row, and so many more for each that comes beside it. */
const UNDER_EACH_OTHER = { first: 4, more: 3 } as const;
/** Where in its bundle's share of the room a stroke is, as shares of that: the first upright one, how far apart they are, how tall and how thick. */
const BUNDLE = { first: 0.17, apart: 0.22, top: 0.08, bottom: 0.84, thick: 0.04 } as const;
/** The one across goes down to the right, over all of them. */
const ACROSS = { from: [0.03, 0.2], to: [0.97, 0.7] } as const;
/** No two strokes are alike: each end is off its place by up to this share of the bundle's. */
const UNEVEN = 0.03;

/** The strokes that count so many, in bundles of five, row under row from the top left, as large as all of them have room. Those there already stay where they are until the board is full: then all of them are drawn anew, smaller. */
export function tallyStrokes(count: number): readonly ChalkStroke[] {
  const { across, under } = roomFor(count);
  const [wide, high] = [LID.wide / across, LID.high / under];
  return Array.from({ length: count }, (_, nth) => {
    const bundle = Math.floor(nth / IN_A_BUNDLE);
    const { from, to } = inBundle(nth % IN_A_BUNDLE);
    const place = ([right, down]: Spot, end: string): Spot => [
      ((bundle % across) + right + uneven(`${end} right ${nth}`)) * wide,
      (Math.floor(bundle / across) + down + uneven(`${end} down ${nth}`)) * high,
    ];
    return { from: place(from, "from"), to: place(to, "to"), thick: BUNDLE.thick * wide };
  });
}

/** The fewest bundles side by side that so many have room in, and how many are under each other then. */
function roomFor(count: number): { readonly across: number; readonly under: number } {
  let across = 1;
  const under = () => UNDER_EACH_OTHER.first + (across - 1) * UNDER_EACH_OTHER.more;
  while (across * under() * IN_A_BUNDLE < count) across += 1;
  return { across, under: under() };
}

function inBundle(nth: number): Pick<ChalkStroke, "from" | "to"> {
  if (nth === UPRIGHT) return ACROSS;
  const right = BUNDLE.first + nth * BUNDLE.apart;
  return { from: [right, BUNDLE.top], to: [right, BUNDLE.bottom] };
}

const uneven = (key: string): number => (2 * fractionOf(key) - 1) * UNEVEN;
