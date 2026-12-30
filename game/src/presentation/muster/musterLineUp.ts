import type { GroundPoint, Standing } from "../camp/road/ground";
import { turnToward } from "../camp/road/ground";
import type { Framing } from "../gate/fieldCamera";
import { FIRST_ROW } from "../gate/gateGround";
import type { Picture } from "../gate/picture";
import type { Box } from "../space/spot";
import { boxOf, overlap } from "../gate/picture";

/** All who stay stand this far behind the line of those who go, in metres, however large the band is: so far that nobody has to wonder who is in which. */
const STEP = 4;
/** Whoever stands at an end of the line reaches so far beyond their own middle with what they hold, in metres. */
const REACH = 0.6;
/** The bench a hurt fighter sits on: how many sit on one, how far each is from its middle, how much of the line it takes, how far the first one is from whoever stands beside it, and how far behind those who stay it stands, in metres. */
const BENCH = { seats: 2, off: 0.45, wide: 1.9, clear: 0.5, behind: 0.7 } as const;
/** The viewer comes no nearer than this, in metres. */
const NEAREST = 6.4;
/** How high up the viewer may stand, in radians from the feet of those who go, best first: the higher, the more is seen of those who stay over their heads. A lower one is taken where the mission's sheet would keep the viewer much further off otherwise, this many times as far. */
const RAISED = [0.3, 0.25, 0.2] as const;
const MUCH_FURTHER = 1.08;
/** Whoever looks on and isn't of the band stands at least so far beyond the end of the line, clear of it, and so far behind those who go, in metres. */
const LOOKS_ON = { off: 0.3, behind: 1 } as const;
/** The room the tallest takes in the picture with what they hold, and whoever sits, in metres. */
const TAKES = { standing: { tall: 2.05, wide: 0.9 }, sitting: { tall: 1.4, wide: 0.9 } } as const;
/** A name takes about this much room under somebody's feet, in pixels: where they stand closer, every other one is written lower. */
const NAME_WIDE = 130;
/** So much is left free round the sheet, in pixels. */
const ROUND_SHEET = 8;
/** The viewer steps back by this share of the way at a time until everybody fits in the room there is, but not for ever: a room too low for anybody has no such place. */
const BACK_OFF = 1.04;
const TOO_FAR = 90;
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
  /** Lower where there is no room for their name beside that of whoever stands or sits next to them. */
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
  /** Where whoever looks on waits; null where nobody does. */
  readonly onlooker: Standing | null;
  /** They stand closer than their names are long. */
  readonly crowded: boolean;
}

/** How far apart these two have to stand, one right beside the other, in metres. */
export type Apart = (left: string, right: string) => number;

/**
 * Gives everybody a line of their own from the viewer's eye into the dark: they stand at its far end, and step forward along
 * it. So nobody changes places when somebody else is picked, and nobody who goes hides somebody who stays. All who go stand in
 * one line and all who stay in another, always as far behind it: in rows, the last of those who go would stand nearer to the
 * first of those who stay than to the front, and a larger band's would go ever further back. `isLookedOn`: somebody who isn't
 * of the band has a place at the end of the line.
 */
export function musterLine(band: readonly Mustered[], room: Room, apart: Apart, isLookedOn = false): MusterLine {
  const { picture: { wide, high, halfUp }, free } = room;
  /** How much of the world a pixel shows, in metres for each metre away. */
  const perPixel = (2 * halfUp) / high;
  const over = Math.atan((free.bottom - high / 2) * perPixel);
  const halfFree = Math.min(wide / 2 - free.left, free.right - wide / 2) * perPixel;
  const able = band.filter(({ hurt }) => !hurt).toSorted((a, b) => Number(b.leads) - Number(a.leads));
  const line = inOneLine(able.map(({ id }) => id), apart);
  const seated = inPairs(band.filter(({ hurt }) => hurt));
  const seenFrom = (before: number, raised: number): { readonly fits: boolean; readonly seen: () => MusterLine } => {
    const nameWide = NAME_WIDE * perPixel * before;
    // A narrow window has no room to spare beside a bench at one end only.
    const { middle, halfWide, benches, onlooker } = withBenches(line, seated, before, { ableInMiddle: wide > high, isLookedOn, nameWide });
    const crowded = closest(line) < nameWide;
    const seen = () => ({ ...placed(line, middle, { benches, onlooker }, before, crowded), crowded, away: before / Math.cos(raised), raised, over });
    return { fits: halfWide <= halfFree * before && areAllInSight(seen(), room), seen };
  };
  const [first, ...lower] = RAISED.map((raised) => {
    let before = NEAREST;
    while (before < TOO_FAR && !seenFrom(before, raised).fits) before *= BACK_OFF;
    return { before, raised };
  }) as [Sight, ...Sight[]];
  const { before, raised } = lower.reduce((best, sight) => (best.before > sight.before * MUCH_FURTHER ? sight : best), first);
  return seenFrom(before, raised).seen();
}

/** How far before those who go the viewer stands, in metres, and how high up, in radians. */
interface Sight {
  readonly before: number;
  readonly raised: number;
}

/** Somebody in the line of those who may go, and how far to the right of its first one they are seen, in metres where those who go stand. */
interface InLine {
  readonly id: string;
  readonly off: number;
}

/** A bench beside that line, as far from the same spot, and who sits on it. */
interface Bench {
  readonly off: number;
  readonly sitters: readonly Mustered[];
}

/** Stands them side by side, the first in the middle, the others by turns at the right and the left end. */
function inOneLine(ids: readonly string[], apart: Apart): readonly InLine[] {
  const line: InLine[] = [];
  for (const [index, id] of ids.entries()) {
    const [left, right] = [line[0], line.at(-1)];
    if (!left || !right) line.push({ id, off: 0 });
    else if (index % 2 === 1) line.push({ id, off: right.off + apart(right.id, id) });
    else line.unshift({ id, off: left.off - apart(id, left.id) });
  }
  return line;
}

/** How far apart the two are who stand closest in a line. */
const closest = (line: readonly InLine[]): number => Math.min(...line.slice(1).map(({ off }, index) => off - (line[index] as InLine).off));

/** What is beside the line of those who may go: benches, and how far to its side somebody who looks on stands, if anybody does. */
interface Beside {
  readonly benches: readonly Bench[];
  readonly onlooker: number | null;
}

/** Puts benches at both ends of the line by turns, and whoever looks on at the one with fewer of them; says where the middle of it all is and how far to each side of that it reaches, in metres. `ableInMiddle`: whether those who may go keep the middle, or all of the line has it, benches too. `nameWide`: how much room a name takes, in metres. */
function withBenches(line: readonly InLine[], seated: readonly (readonly Mustered[])[], before: number, { ableInMiddle, isLookedOn, nameWide }: { readonly ableInMiddle: boolean; readonly isLookedOn: boolean; readonly nameWide: number }): Beside & { readonly middle: number; readonly halfWide: number } {
  const [first, last] = [line[0], line.at(-1)];
  const [ableLeft, ableRight] = first && last ? [first.off - REACH, last.off + REACH] : [0, 0];
  // Whatever stands further back takes less of the picture.
  const smaller = before / (before + STEP + BENCH.behind);
  const benches = seated.map((sitters, index): Bench => {
    const out = (BENCH.clear + BENCH.wide / 2 + Math.floor(index / 2) * BENCH.wide) * smaller;
    return { off: index % 2 === 0 ? ableRight + out : ableLeft - out, sitters };
  });
  const isAtLeft = benches.length % 2 === 1;
  // The name of whoever stands last lies over nobody else, but where there are benches at both ends there is no room for that.
  const off = benches.length > 1 ? LOOKS_ON.off : Math.max(LOOKS_ON.off, (nameWide + TAKES.standing.wide) / 2 - REACH);
  const onlooker = !isLookedOn ? null : isAtLeft ? ableLeft - off : ableRight + off;
  const half = (BENCH.wide / 2) * smaller;
  const right = Math.max(ableRight, ...benches.map(({ off }) => off + half), onlooker === null ? -Infinity : onlooker + REACH);
  const left = Math.min(ableLeft, ...benches.map(({ off }) => off - half), onlooker === null ? Infinity : onlooker - REACH);
  const middle = line.length > 0 && ableInMiddle ? (ableLeft + ableRight) / 2 : (left + right) / 2;
  return { middle, halfWide: Math.max(right - middle, middle - left), benches, onlooker };
}

/** Where all of them stand and sit for a viewer so far before those who go, along the ground, who looks at the middle of the line. */
function placed(line: readonly InLine[], middle: number, { benches, onlooker }: Beside, before: number, crowded: boolean): Pick<MusterLine, "places" | "benches" | "onlooker"> {
  const eye = { x: 0, z: FIRST_ROW - before };
  const standing = (off: number, behind: number): Standing => {
    const at = { x: (off - middle) * (1 + behind / before), z: FIRST_ROW + behind };
    return { ...at, turn: turnToward(at, eye) };
  };
  const stood = benches.map(({ off }) => standing(off, STEP + BENCH.behind));
  const inLine = line.map(({ id, off }, index): [string, Places] => [id, { stays: standing(off, STEP), goes: standing(off, 0), named: crowded && index % 2 === 1 ? "lower" : "at their feet" }]);
  const seats = benches.flatMap(({ sitters }, index) => sitters.map(({ id }, seat): [string, Places] => [id, { stays: seatOn(stood[index] as Standing, seat, sitters.length), goes: null, named: seat === 0 ? "at their feet" : "lower" }]));
  return { places: new Map([...inLine, ...seats]), benches: stood, onlooker: onlooker === null ? null : standing(onlooker, LOOKS_ON.behind) };
}

/** Whether everybody is seen whole, whether they go or stay: under what lies along the picture's top edge, and not behind the sheet. */
function areAllInSight(line: MusterLine, { picture, free, sheet }: Room): boolean {
  const kept = sheet && { left: sheet.left - ROUND_SHEET, right: sheet.right + ROUND_SHEET, top: sheet.top - ROUND_SHEET, bottom: sheet.bottom + ROUND_SHEET };
  const isInSight = (at: GroundPoint, takes: { readonly tall: number; readonly wide: number }) => {
    const box = boxOf({ at, ...takes }, LOOKED_AT, line, picture);
    return box.top >= free.top && !(kept && overlap(box, kept));
  };
  const { onlooker, places } = line;
  if (onlooker && !isInSight(onlooker, TAKES.standing)) return false;
  return [...places.values()].every(({ stays, goes }) => (goes ? [stays, goes] : [stays]).every((at) => isInSight(at, goes ? TAKES.standing : TAKES.sitting)));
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
