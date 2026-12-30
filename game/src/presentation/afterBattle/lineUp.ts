import { turnToward } from "../camp/road/ground";
import type { GroundPoint, Standing } from "../camp/road/ground";
import { fromMiddleOut, inRows } from "../camp/road/rows";
import { FIRST_ROW } from "../gate/gateGround";

/** How far before the first row the chest stands that the band's gold goes into, on the viewer's side, in metres; how far to its left the finds are thrown on a pile, and how far to its right and behind it whoever had the mission done waits, who looks across behind the chest and a little toward the viewer. */
const CHEST_BEFORE = 2.7;
const PILE_BESIDE = 1.75;
const CLIENT = { beside: 2.3, behind: 1.05, looks: { left: 1, before: 0.3 } } as const;
/** How far to the chest's left and behind it Hell's customs sit, who look across at whoever comes to the desk and a little toward the viewer: clear of the pile and of whoever throws something onto it. */
const CUSTOMS = { beside: 4.5, behind: 0.9, looks: { right: 1, before: 0.45 } } as const;
/** The fallen lie across, side by side: how far apart, how far one row is behind another, and how far each is turned from the viewer, in degrees. */
const FALLEN = { apart: 2.3, behind: 1.5, turned: 58 } as const;
/** Those on their feet stand behind them: how far behind the last who fell, how far apart at least, and how far one row is behind another. */
const ON_FEET = { after: 1.9, apart: 1.3, behind: 1.35 } as const;
/** How many go in a row in a picture as wide as high, and the fewest and most that do in any. */
const IN_A_ROW = { fallen: { square: 3, fewest: 2, most: 5 }, onFeet: { square: 4, fewest: 4, most: 7 } } as const;
/** What those on their feet look at: this far before the first row, in metres. */
const LOOKED_AT = 5;

/** Who is lined up: the leader takes the middle. */
export interface LinedUp {
  readonly id: string;
  readonly fell: boolean;
  readonly leads: boolean;
}

/** Where everybody lies or stands, where the chest for the gold stands, the pile for the finds is, whoever had the mission done waits and Hell's customs sit, and how far to each side of the road's middle they reach, in metres. */
export interface LineUp {
  readonly spots: ReadonlyMap<string, Standing>;
  readonly chest: Standing;
  readonly pile: Standing;
  readonly client: Standing;
  readonly customs: Standing;
  readonly halfWide: number;
}

/**
 * Lines everybody up before the gate: the fallen in front, those on their feet behind them, in as many rows as a picture of
 * this shape asks for, each row looking out between those of the one before. `passage`: how far apart two of them must
 * stand for any of them to walk through between, in metres.
 */
export function lineUp(fighters: readonly LinedUp[], aspect: number, passage = 0): LineUp {
  const fallen = fighters.filter(({ fell }) => fell);
  const onFeet = fighters.filter(({ fell }) => !fell).toSorted((a, b) => Number(b.leads) - Number(a.leads));
  const fallenRows = inFewRows(fallen, mostInRow(IN_A_ROW.fallen, aspect));
  const behindFallen = fallenRows.length > 0 ? FIRST_ROW + (fallenRows.length - 1) * FALLEN.behind + ON_FEET.after : FIRST_ROW;
  const lying = placed(fallenRows, FALLEN, FIRST_ROW).map(({ id, at }, index) => ({ id, ...at, turn: index % 2 === 0 ? FALLEN.turned : -FALLEN.turned }));
  const apart = Math.max(ON_FEET.apart, passage);
  const standing = placed(inFewRows(onFeet, mostInRow(IN_A_ROW.onFeet, aspect)), { ...ON_FEET, apart }, behindFallen).map(({ id, at }) => ({ id, ...at, turn: turnToward(at, { x: 0, z: FIRST_ROW - LOOKED_AT }) }));
  const everyone = [...lying, ...standing];
  // Where one lies in the middle it stands before the gap beside them, so that it hides nobody.
  const chest = { x: (fallenRows[0]?.length ?? 0) % 2 === 0 ? 0 : FALLEN.apart / 2, z: FIRST_ROW - CHEST_BEFORE, turn: 0 };
  const client = { x: chest.x + CLIENT.beside, z: chest.z + CLIENT.behind };
  const customs = { x: chest.x - CUSTOMS.beside, z: chest.z + CUSTOMS.behind };
  return {
    spots: new Map(everyone.map(({ id, x, z, turn }) => [id, { x, z, turn }])),
    chest,
    pile: { ...chest, x: chest.x - PILE_BESIDE },
    client: { ...client, turn: turnToward(client, { x: client.x - CLIENT.looks.left, z: client.z - CLIENT.looks.before }) },
    customs: { ...customs, turn: turnToward(customs, { x: customs.x + CUSTOMS.looks.right, z: customs.z - CUSTOMS.looks.before }) },
    halfWide: Math.max(0, ...lying.map(({ x }) => Math.abs(x) + FALLEN.apart / 2), ...standing.map(({ x }) => Math.abs(x) + apart / 2)),
  };
}

function mostInRow({ square, fewest, most }: { readonly square: number; readonly fewest: number; readonly most: number }, aspect: number): number {
  return Math.max(fewest, Math.min(most, Math.round(square * aspect)));
}

/** Shares people out among as few rows as will do. */
const inFewRows = <T>(people: readonly T[], most: number) => inRows(people, Math.ceil(people.length / most));

/** Puts each row's people side by side, the first of them in its middle. */
function placed(rows: readonly (readonly LinedUp[])[], { apart, behind }: { readonly apart: number; readonly behind: number }, from: number): readonly { readonly id: string; readonly at: GroundPoint }[] {
  // Rows of as many would stand right behind each other: every other one of those steps half a place aside.
  let aside = 0;
  return rows.flatMap((row, back) => {
    const isBehind = (row.length - (rows[back - 1]?.length ?? row.length + 1)) % 2 === 0;
    if (isBehind) aside = aside === 0 ? apart / 2 : 0;
    const across = fromMiddleOut(row.length, apart);
    return row.map(({ id }, index) => ({ id, at: { x: (across[index] ?? 0) + aside, z: from + back * behind } }));
  });
}
