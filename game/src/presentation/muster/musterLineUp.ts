import type { GroundPoint, Standing } from "../camp/road/ground";
import { turnToward } from "../camp/road/ground";
import { fromMiddleOut } from "../camp/road/rows";
import type { Framing } from "../gate/fieldCamera";
import { FIRST_ROW } from "../gate/gateGround";
import type { Picture } from "../gate/picture";
import type { Box } from "../space/spot";
import { boxOf, overlap } from "../gate/picture";

/** How far apart two stand side by side where all are in one row and so nobody has to come through between them, and how far one row is behind another, in metres. */
const APART = 1.2;
const BEHIND = 1.5;
/** How far those who stay stand behind the last row of those who go, in metres. */
const STEP = 2.5;
/** The bench a hurt fighter sits on: how many sit on one, how far each is from its middle, how much of the line it takes, how far the first one is from whoever stands beside it, and how far behind the first row of those who stay it stands, in metres. */
const BENCH = { seats: 2, off: 0.45, wide: 1.9, clear: 0.5, behind: 0.7 } as const;
/** Everybody goes in one row while the viewer needn't stand further off than this for it, in metres; else in more, one looking out between two of another, but never in more than so many. */
const FAR_OFF = 10.5;
const MOST_ROWS = 3;
/** The viewer comes no nearer than this, in metres. */
const NEAREST = 6.4;
/** How high up the viewer stands, in radians from the first row's feet: higher the more rows there are to look over. */
const RAISED = { oneRow: 0.2, eachMore: 0.055 } as const;
/** The room the tallest takes in the picture with what they hold, and whoever sits, in metres. */
const TAKES = { standing: { tall: 2.05, wide: 0.9 }, sitting: { tall: 1.4, wide: 0.9 } } as const;
/** So much is left free round the sheet, in pixels. */
const ROUND_SHEET = 8;
/** The viewer steps back by this share of the way at a time until everybody fits in the room there is, but not for ever: a room too low for anybody has no such place. */
const BACK_OFF = 1.04;
const TOO_FAR = 60;
/** The viewer looks at the middle of the first row, so the band has the middle of the picture. */
const LOOKED_AT: GroundPoint = { x: 0, z: FIRST_ROW };

/** Somebody of the band as a team is picked: the leader takes the middle, and the hurt sit. */
export interface Mustered {
  readonly id: string;
  readonly leads: boolean;
  readonly hurt: boolean;
}

/** Where somebody stands while they stay, and where they step to when they go; null for somebody who can't. */
export interface Places {
  readonly stays: Standing;
  readonly goes: Standing | null;
  /** Shares a bench with somebody whose name is written first, so theirs goes under it. */
  readonly named: "at their feet" | "lower";
}

/** The picture the band is seen in: the part of it they may take, and the sheet that lies over it, if there is one, behind which nobody stands. */
export interface Room {
  readonly picture: Picture;
  readonly free: Box;
  readonly sheet: Box | null;
}

/** The band in its places, and how the viewer sees it. */
export interface MusterLine extends Framing {
  readonly places: ReadonlyMap<string, Places>;
  readonly benches: readonly Standing[];
  /** How many rows those who go stand in, and those who stay. */
  readonly rows: number;
}

/**
 * Gives everybody a line of their own from the viewer's eye into the dark: they stand at its far end, and step forward along
 * it. So nobody changes places when somebody else is picked, and nobody who goes hides somebody who stays. Whoever has a row
 * before them walks through between two of it, so those stand a `passage` apart, in metres: any less, and they would go all
 * the way round.
 */
export function musterLine(band: readonly Mustered[], room: Room, passage: number): MusterLine {
  const lines = Array.from({ length: MOST_ROWS }, (_, more) => lineIn(more + 1, band, room, more === 0 ? APART : passage));
  return lines.find(({ away }) => away <= FAR_OFF) ?? (lines.at(-1) as MusterLine);
}

/** The band in so many rows, those side by side in one so far `apart`, seen from as near as shows all of them. */
function lineIn(rows: number, band: readonly Mustered[], room: Room, apart: number): MusterLine {
  const { picture: { wide, high, halfUp }, free } = room;
  /** How much of the world a pixel shows, in metres for each metre away. */
  const perPixel = (2 * halfUp) / high;
  // A narrow window has no room to spare beside a bench at one end only.
  const line = across(band, rows, apart, wide > high);
  const raised = RAISED.oneRow + (rows - 1) * RAISED.eachMore;
  const over = Math.atan((free.bottom - high / 2) * perPixel);
  const seenFrom = (before: number): MusterLine => ({ ...placed(line, before), rows, away: before / Math.cos(raised), raised, over });

  let before = Math.max(NEAREST, line.halfWide / (Math.min(wide / 2 - free.left, free.right - wide / 2) * perPixel));
  while (before < TOO_FAR && !areAllInSight(seenFrom(before), room)) before *= BACK_OFF;
  return seenFrom(before);
}

/** A place in the line: how far to the right of its middle it is seen, and how far it is behind the first row, in metres. */
interface Spot {
  readonly off: number;
  readonly behind: number;
}

/** The band along the line. */
interface Across {
  readonly able: readonly { readonly id: string; readonly stays: Spot; readonly goes: Spot }[];
  readonly benches: readonly { readonly at: Spot; readonly sitters: readonly Mustered[] }[];
  /** How far to each side they reach, in metres. */
  readonly halfWide: number;
}

/** `ableInMiddle`: whether those who may go keep the middle, or all of the line has it, benches too. */
function across(band: readonly Mustered[], rows: number, apart: number, ableInMiddle: boolean): Across {
  const firstStays = (rows - 1) * BEHIND + STEP;
  const able = band.filter(({ hurt }) => !hurt).toSorted((a, b) => Number(b.leads) - Number(a.leads));
  const offs = fromMiddleOut(able.length, apart / rows);
  const ableWide = staggered(able.length, apart, rows);
  const seated = inPairs(band.filter(({ hurt }) => hurt));
  const spots = benchesBeside(ableWide, seated.length, rows);
  const right = Math.max(ableWide / 2, ...spots.map(({ off }) => off + BENCH.wide / 2));
  const left = Math.min(-ableWide / 2, ...spots.map(({ off }) => off - BENCH.wide / 2));
  const middle = ableInMiddle && able.length > 0 ? 0 : (left + right) / 2;
  return {
    able: able.map(({ id }, index) => {
      const off = offs[index] as number;
      const behind = rowOf(off - (offs[0] as number), rows, apart) * BEHIND;
      return { id, stays: { off: off - middle, behind: firstStays + behind }, goes: { off: off - middle, behind } };
    }),
    benches: spots.map(({ off, row }, index) => ({ at: { off: off - middle, behind: firstStays + BENCH.behind + row * BEHIND }, sitters: seated[index] as readonly Mustered[] })),
    halfWide: Math.max(right - middle, middle - left),
  };
}

/** Where all of them stand and sit for a viewer so far before the first row, along the ground. */
function placed({ able, benches }: Across, before: number): Pick<MusterLine, "places" | "benches"> {
  const eye = { x: 0, z: FIRST_ROW - before };
  const standing = ({ off, behind }: Spot): Standing => {
    const at = { x: off * (1 + behind / before), z: FIRST_ROW + behind };
    return { ...at, turn: turnToward(at, eye) };
  };
  const stood = benches.map(({ at }) => standing(at));
  const seats = benches.flatMap(({ sitters }, index) => sitters.map(({ id }, seat): [string, Places] => [id, { stays: seatOn(stood[index] as Standing, seat, sitters.length), goes: null, named: seat === 0 ? "at their feet" : "lower" }]));
  return { places: new Map([...able.map(({ id, stays, goes }): [string, Places] => [id, { stays: standing(stays), goes: standing(goes), named: "at their feet" }]), ...seats]), benches: stood };
}

/** Whether everybody is seen whole, whether they go or stay: under what lies along the picture's top edge, and not behind the sheet. */
function areAllInSight(line: MusterLine, { picture, free, sheet }: Room): boolean {
  const kept = sheet && { left: sheet.left - ROUND_SHEET, right: sheet.right + ROUND_SHEET, top: sheet.top - ROUND_SHEET, bottom: sheet.bottom + ROUND_SHEET };
  return [...line.places.values()].every(({ stays, goes }) =>
    (goes ? [stays, goes] : [stays]).every((at) => {
      const box = boxOf({ at, ...(goes ? TAKES.standing : TAKES.sitting) }, LOOKED_AT, line, picture);
      return box.top >= free.top && !(kept && overlap(box, kept));
    })
  );
}

/** How far to the right of the middle of those who may go each bench stands, and in which row: by turns at their right and their left end. */
function benchesBeside(ableWide: number, count: number, rows: number): readonly { readonly off: number; readonly row: number }[] {
  return Array.from({ length: count }, (_, index) => {
    const further = Math.floor(index / 2);
    return { off: (index % 2 === 0 ? 1 : -1) * (ableWide / 2 + BENCH.clear + BENCH.wide / 2 + (further * BENCH.wide) / rows), row: further % rows };
  });
}

/** How wide so many are, each so wide, where neighbours stand in different rows and so partly behind one another. */
const staggered = (count: number, wide: number, rows: number) => (count === 0 ? 0 : wide * (1 + (count - 1) / rows));

/** The row somebody this far to a side of the leader stands in: the leader in the first, their neighbours in the next ones. */
function rowOf(off: number, rows: number, apart: number): number {
  const place = Math.round((off * rows) / apart);
  return ((place % rows) + rows) % rows;
}

function inPairs<T>(people: readonly T[]): readonly (readonly T[])[] {
  return Array.from({ length: Math.ceil(people.length / BENCH.seats) }, (_, index) => people.slice(index * BENCH.seats, (index + 1) * BENCH.seats));
}

/** A seat on a bench; whoever is alone on one sits in its middle. */
function seatOn(bench: Standing, seat: number, sitters: number): Standing {
  const off = sitters === 1 ? 0 : seat === 0 ? -BENCH.off : BENCH.off;
  const turn = (bench.turn * Math.PI) / 180;
  return { x: bench.x + off * Math.cos(turn), z: bench.z + off * Math.sin(turn), turn: bench.turn };
}
