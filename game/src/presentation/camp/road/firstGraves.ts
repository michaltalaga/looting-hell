import { graveAmong } from "./cemetery";
import type { Graveyard } from "./graveyard";
import type { GroundPoint, Standing } from "./ground";

/** The graves side by side and the rows of them, by the furthest to the left at the back, in metres: as far apart as in the cemetery one behind the other, and side by side so far that the earth out of one never lies where whoever is brought to the next comes by. */
const ROWS = { left: 14.6, back: 50.9, columns: 3, rows: 2, across: 2.4, along: 2.95 } as const;
/** Before the front row, so far from its middle, whoever is carried there comes along, and so far to the left of the graves they turn in, in metres. */
const COMES_BY = { before: 2.15, left: 2.1 } as const;
/** They leave the road for there above the buildings that stand further down, so far up, in metres. */
const OFF_THE_ROAD = 51.7;
/** Whoever looks on stands to the left of the graves, so far from the middle of the nearest, in so many rows, and no nearer to the way there than this, in metres. */
const LOOKS_IN = { off: 2, rows: 3, clear: 2.2 } as const;

const front = ROWS.back - (ROWS.rows - 1) * ROWS.along;
const PLACES: readonly GroundPoint[] = Array.from({ length: ROWS.rows }, (_, row) => Array.from({ length: ROWS.columns }, (__, column) => ({ x: ROWS.left + column * ROWS.across, z: ROWS.back - row * ROWS.along }))).flat();

/** The middle of the ground they lie on, which is level so far from there, and back in the hill so far, in metres. */
export const FIRST_GRAVES_GROUND = { x: ROWS.left + ((ROWS.columns - 1) * ROWS.across) / 2, z: (ROWS.back + front) / 2, flat: 4, until: 6.6 } as const;

const graveOf = (index: number) => graveAmong(PLACES, index);
const rowOf = (index: number) => Math.floor(index / ROWS.columns);
const hasOwnGrave = (index: number) => index < PLACES.length;

const ENTRANCE: Standing = { x: ROWS.left - COMES_BY.left, z: front, turn: -90 };

/** The handful of graves beside the camp at the gate of Hell, where a band buries its first dead: there is no fence round them, and nothing at all before somebody dies. */
export const FIRST_GRAVES: Graveyard = {
  entrance: ENTRANCE,
  hasGate: false,
  lay: (dead) => ({
    entrance: ENTRANCE,
    hasGate: false,
    hasOwnGrave,
    graves: Array.from({ length: dead }, (_, index) => graveOf(index)),
    next: hasOwnGrave(dead) ? graveOf(dead) : null,
    fence: [],
    walls: [],
    newest: FIRST_GRAVES_GROUND,
  }),
  graveOf,
  hasOwnGrave,
  fromTheBack: (one, other) => rowOf(one) - rowOf(other) || graveOf(one).x - graveOf(other).x,
  turnsIn: () => ({ x: ROWS.left - COMES_BY.left, z: front - COMES_BY.before }),
  offTheRoadAt: () => OFF_THE_ROAD,
  lookingIn: (apart) => {
    const along = Array.from({ length: Math.floor((ROWS.back - (front - COMES_BY.before + LOOKS_IN.clear)) / apart) + 1 }, (_, nth) => ROWS.back - nth * apart);
    return Array.from({ length: LOOKS_IN.rows }, (_, row) => ROWS.left - LOOKS_IN.off - row * apart).flatMap((x) => along.map((z) => ({ x, z, turn: 90 })));
  },
};
