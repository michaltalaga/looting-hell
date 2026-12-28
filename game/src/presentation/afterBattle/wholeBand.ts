import type { GroundPoint } from "../camp/road/ground";
import type { Framing } from "../gate/fieldCamera";
import { FIRST_ROW } from "../gate/gateGround";
import type { Picture, Upright } from "../gate/picture";
import type { Box } from "../space/spot";
import { boxOf, outOfBalance, overlap } from "../gate/picture";

/** How the viewer sees everybody: from how high up, in radians, from how near at the nearest, in metres, and how far the middle of the picture is over the first row at most, in radians, in a wide picture and in a tall one. */
const WHOLE = { raised: 0.31, nearest: 7.6, over: { wide: 0.11, tall: 0.1 } } as const;
/** The viewer looks at the middle of the first row. */
const LOOKED_AT: GroundPoint = { x: 0, z: FIRST_ROW };
/** How much a point of the picture matters that shows somebody of the band, beside one of whatever else is seen there: the band is what all of it is about. */
const MATTERS = { band: 6, rest: 1 } as const;
/** What is told of somebody takes so much of the picture over whoever stands and under whoever lies or waits, in pixels. What stands under whoever waits is so wide. */
const TOLD = { over: 50, under: 80, wide: 150 } as const;
/** So much is left free at the sides, in pixels. */
const EDGE = 12;
/** For nobody to be behind the sheet the band comes out of balance by no more than this share of the picture's width; for the rest the viewer steps back. */
const ASTRAY = 0.08;
/** The viewer steps back by this share of the way at a time until nobody is hidden, but no further than so many times as far off, or nobody could be made out any more. */
const BACK_OFF = 1.02;
const FURTHEST = 1.6;

/** Everybody who fought, as they lie and stand there, and what is before them: whoever waits for them there, and the things for what they bring. */
export interface BandSeen {
  readonly lying: readonly Upright[];
  readonly standing: readonly Upright[];
  readonly waiting: readonly Upright[];
  readonly things: readonly Upright[];
  /** How far to each side they and all that lies beside them reach, in metres. */
  readonly halfWide: number;
}

/** The picture they are seen in: how much of it is left for them, from its top left corner, and the sheet that lies over it, if there is one. */
export interface PlaceForBand {
  readonly picture: Picture;
  readonly right: number;
  readonly bottom: number;
  readonly sheet: Box | null;
}

/**
 * How the viewer sees all of the band: from as near as shows all of them, with the picture in balance, the band weighing the
 * most in it, and nobody behind the sheet, an open card or what the player clicks at the foot of the screen.
 */
export function wholeBand(band: BandSeen, place: PlaceForBand): Framing {
  const { picture: { wide, high, halfUp }, right } = place;
  const nearest = Math.max(WHOLE.nearest, (band.halfWide * high) / (halfUp * (right - 2 * EDGE)));
  const from = (away: number): Framing => {
    const framing = balanced(away, band, place);
    const behind = behindSheet(framing, band, place);
    return behind > 0 && behind <= ASTRAY * wide ? balanced(away, band, place, behind) : framing;
  };
  let framing = from(nearest);
  while (framing.away < nearest * FURTHEST && !isClear(framing, band, place)) framing = from(framing.away * BACK_OFF);
  return framing;
}

/** Seen from so far away, with everything at rest on the middle of what is left for them or so many pixels to the right of there, as long as nobody is out of it for that. */
function balanced(away: number, band: BandSeen, { picture, right, bottom, sheet }: PlaceForBand, further = 0): Framing {
  const { wide, high, halfUp } = picture;
  const straight = { away, raised: WHOLE.raised, over: overFirstRow(away, 0, band, picture, bottom) };
  const weigh = (things: readonly Upright[], matters: number) => things.map((thing) => ({ box: boxOf(thing, LOOKED_AT, straight, picture), matters }));
  const seen = [...weigh([...band.lying, ...band.standing], MATTERS.band), ...weigh([...band.waiting, ...band.things], MATTERS.rest)];
  const halfAcross = EDGE + (band.halfWide * high) / (2 * halfUp * away);
  const toRight = Math.max(halfAcross - wide / 2, Math.min(right - halfAcross - wide / 2, further + outOfBalance(seen, sheet ? [{ box: sheet, matters: MATTERS.rest }] : [], right)));
  const aside = -Math.atan((toRight * 2 * halfUp) / high);
  // Who looks to one side has whatever is on the other nearer before them, and so lower in the picture.
  return { ...straight, over: overFirstRow(away, aside, band, picture, bottom), aside };
}

/** How far over the first row the middle of the picture is: less than usual where whatever lies nearest wouldn't be clear of the foot of the screen, with what is told of it. */
function overFirstRow(away: number, aside: number, { lying, standing, waiting, things }: BandSeen, { wide, high, halfUp }: Picture, bottom: number): number {
  const [eyeHigh, eyeBefore] = [away * Math.sin(WHOLE.raised), away * Math.cos(WHOLE.raised)];
  const ahead = ({ x, z }: GroundPoint) => (z - FIRST_ROW + eyeBefore) * Math.cos(aside) + x * Math.sin(aside);
  const clear = ({ at }: Upright, told: number) => WHOLE.raised - Math.atan2(eyeHigh, ahead(at)) + Math.atan(((bottom - told - high / 2) * 2 * halfUp) / high);
  return Math.min(wide < high ? WHOLE.over.tall : WHOLE.over.wide, ...[...lying, ...waiting].map((each) => clear(each, TOLD.under)), ...[...standing, ...things].map((each) => clear(each, 0)));
}

/** Whether everybody is seen whole, with what is told of them. */
function isClear(framing: Framing, band: BandSeen, place: PlaceForBand): boolean {
  return behindSheet(framing, band, place) === 0 && toldBoxes(framing, band, place).every(({ left, right }) => left >= 0 && right <= place.right);
}

/** How far behind the sheet anybody is, or what is told of them, in pixels; none where it lies over nobody. */
function behindSheet(framing: Framing, band: BandSeen, place: PlaceForBand): number {
  const { sheet } = place;
  return sheet ? Math.max(0, ...toldBoxes(framing, band, place).filter((box) => overlap(sheet, box)).map(({ left }) => Math.ceil(sheet.right - left))) : 0;
}

/** The parts of the picture everybody takes, with what is told over them. */
function toldBoxes(framing: Framing, { lying, standing, waiting }: BandSeen, { picture }: PlaceForBand): readonly Box[] {
  const seen = (thing: Upright) => boxOf(thing, LOOKED_AT, framing, picture);
  const withWordsOver = (box: Box): Box => ({ ...box, top: box.top - TOLD.over });
  const withWordsUnder = (box: Box): Box => {
    const middle = (box.left + box.right) / 2;
    return { ...box, left: Math.min(box.left, middle - TOLD.wide / 2), right: Math.max(box.right, middle + TOLD.wide / 2), bottom: box.bottom + TOLD.under };
  };
  return [...lying.map(seen), ...standing.map((each) => withWordsOver(seen(each))), ...waiting.map((each) => withWordsUnder(seen(each)))];
}
