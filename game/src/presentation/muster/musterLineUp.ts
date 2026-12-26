import type { Standing } from "../camp/road/ground";
import { turnToward } from "../camp/road/ground";
import { fromMiddleOut } from "../camp/road/rows";
import { FIRST_ROW } from "../gate/gateGround";

/** How far apart two stand side by side in one row, and how far one row is behind another, in metres: so far that whoever steps forward or back finds a way between them, whatever they carry. */
const APART = 1.15;
const BEHIND = 1.5;
/** How far those who stay stand behind the last row of those who go, in metres. */
const STEP = 2.5;
/** The bench a hurt fighter sits on: how many sit on one, how far each is from its middle, how much of the line it takes, how far the first one is from whoever stands beside it, and how far behind the first row of those who stay it stands, in metres. */
const BENCH = { seats: 2, off: 0.45, wide: 1.9, clear: 0.5, behind: 0.7 } as const;
/** Everybody goes in one row while the viewer needn't stand further off than this for it, in metres; else in more, one looking out between two of another, but never in more than so many. */
const FAR_OFF = 10.3;
const MOST_ROWS = 3;
/** The viewer comes no nearer than this, in metres. */
const NEAREST = 6.4;
/** How high up the viewer stands, in radians from the first row's feet: higher the more rows there are to look over. */
const RAISED = { oneRow: 0.2, eachMore: 0.055 } as const;
/** How tall the tallest fighter stands with what they hold, in metres. */
const TALLEST = 2.05;
/** The viewer steps back by this share of the way at a time until everybody fits in the room there is, but not for ever: a room too low for anybody has no such place. */
const BACK_OFF = 1.04;
const TOO_FAR = 60;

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

/**
 * The part of the picture the band may take, from its left and top edge: from 0 to 1. `perMetre`: how far to a side, and up or
 * down, the picture's edge is from its middle for each metre away.
 */
export interface Room {
  readonly left: number;
  readonly right: number;
  readonly top: number;
  readonly bottom: number;
  readonly perMetre: { readonly across: number; readonly up: number };
}

export interface MusterLine {
  readonly places: ReadonlyMap<string, Places>;
  readonly benches: readonly Standing[];
  /** How many rows those who go stand in, and those who stay. */
  readonly rows: number;
  /** Where the viewer looks from: how far from the first row, in metres, and how high up and how far to the side they look, in radians. */
  readonly away: number;
  readonly raised: number;
  readonly aside: number;
}

/**
 * Gives everybody a line of their own from the viewer's eye into the dark: they stand at its far end, and step forward along
 * it. So nobody changes places when somebody else is picked, and nobody who goes hides somebody who stays.
 */
export function musterLine(band: readonly Mustered[], room: Room): MusterLine {
  const able = band.filter(({ hurt }) => !hurt).toSorted((a, b) => Number(b.leads) - Number(a.leads));
  const seated = inPairs(band.filter(({ hurt }) => hurt));
  // How far to the right of the picture's middle the room's own is, and how wide it is, for each metre away.
  const middle = (edge(room.left) + edge(room.right)) / 2 * room.perMetre.across;
  const wide = (room.right - room.left) * 2 * room.perMetre.across;
  const clear = able.length > 0 && seated.length > 0 ? BENCH.clear : 0;
  const benchesIn = (rows: number) => staggered(seated.length, BENCH.wide, rows);
  const widthIn = (rows: number) => staggered(able.length, APART, rows) + clear + benchesIn(rows);
  const awayIn = (rows: number) => widthIn(rows) / wide;
  const rows = [...Array(MOST_ROWS).keys()].map((more) => more + 1).find((count) => awayIn(count) <= FAR_OFF) ?? MOST_ROWS;
  const raised = RAISED.oneRow + (rows - 1) * RAISED.eachMore;
  const firstStays = (rows - 1) * BEHIND + STEP;
  const furthest = firstStays + BENCH.behind + (rows - 1) * BEHIND;
  /** From the feet of the first row to the heads of the last, as a share of the picture's height, seen from so far away. */
  const highFrom = (away: number) => (Math.tan(raised) - (away * Math.tan(raised) - TALLEST) / (away + furthest)) / (2 * room.perMetre.up);
  let away = Math.max(NEAREST, awayIn(rows));
  while (away < TOO_FAR && highFrom(away) > room.bottom - room.top) away *= BACK_OFF;
  const aside = -Math.atan(middle);

  const eye = { x: 0, z: FIRST_ROW - away };
  /** Somebody this far across the first row, seen there but standing so far behind it: as the viewer sees it, not as the road runs. */
  const onLine = (across: number, behind: number): Standing => {
    const [right, ahead] = [(across / away + middle) * (away + behind), away + behind];
    const at = { x: right * Math.cos(aside) + ahead * Math.sin(aside), z: eye.z + ahead * Math.cos(aside) - right * Math.sin(aside) };
    return { ...at, turn: turnToward(at, eye) };
  };

  const benchesFrom = widthIn(rows) / 2 - benchesIn(rows);
  const ableMiddle = (benchesFrom - clear - widthIn(rows) / 2) / 2;
  const across = fromMiddleOut(able.length, APART / rows);
  const standing = across.map((off, index): [string, Places] => {
    const behind = rowOf(off - (across[0] as number), rows) * BEHIND;
    return [(able[index] as Mustered).id, { stays: onLine(ableMiddle + off, firstStays + behind), goes: onLine(ableMiddle + off, behind), named: "at their feet" }];
  });
  const benches = seated.map((_, index) => onLine(benchesFrom + BENCH.wide * (0.5 + index / rows), firstStays + BENCH.behind + (index % rows) * BEHIND));
  const sitting = seated.flatMap((pair, index) => pair.map(({ id }, seat): [string, Places] => [id, { stays: seatOn(benches[index] as Standing, seat, pair.length), goes: null, named: seat === 0 ? "at their feet" : "lower" }]));
  return { places: new Map([...standing, ...sitting]), benches, rows, away: away / Math.cos(raised), raised, aside };
}

/** How far from the picture's middle a place across it is, from -1 at its left edge to 1. */
const edge = (across: number) => across * 2 - 1;

/** How wide so many are, each so wide, where neighbours stand in different rows and so partly behind one another. */
const staggered = (count: number, wide: number, rows: number) => (count === 0 ? 0 : wide * (1 + (count - 1) / rows));

/** The row somebody this far to a side of the leader stands in: the leader in the first, their neighbours in the next ones. */
function rowOf(off: number, rows: number): number {
  const place = Math.round((off * rows) / APART);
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
