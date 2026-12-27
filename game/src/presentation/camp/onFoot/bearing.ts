import type { PartFit } from "../../../domain/model/look";
import type { HeldPart } from "../../battle/fighterFigure";
import type { Marker } from "../road/cemetery";
import type { Pose } from "../road/poses";
import type { Gait } from "./rooms";
import { STROLL } from "./rooms";

/** How something that marks a grave is borne, and set up where it is to stand. */
export interface Bearing {
  readonly gait: Gait;
  /** The move it is set up with, and taken up with played backwards. */
  readonly sets: Setting;
  /** Where its model is at the hand that holds it. */
  readonly fit: PartFit;
}

/** A move that something is set up with: how long it takes, and from when to when that comes to rest in its place, in seconds. */
export interface Setting {
  readonly clip: string;
  readonly takes: number;
  readonly rests: readonly [from: number, to: number];
}

/** A way to bear things: the moves for it. */
interface Way extends Omit<Bearing, "gait"> {
  readonly stands: string;
  readonly walk: string;
}

const handAt = (x: number, y: number, z: number): PartFit => ({ turn: { x: 0, y: 0, z: 0 }, offset: { x, y, z } });

/** The moves and grips are made for each other in `pipeline/handling/markers.py`. */
const OVER_THE_SHOULDER: Way = { stands: "shoulder", walk: "shoulder-walk", sets: { clip: "shoulder-set", takes: 4.2, rests: [2.95, 3.25] }, fit: handAt(0, -0.3, 0) };
/** By hands so high over its foot, in metres: the taller it is, the higher, so that it stays under their chin. */
const inBothArms = (move: string, high: number): Way => ({ stands: move, walk: `${move}-walk`, sets: { clip: `${move}-set`, takes: 4.4, rests: [2.85, 3.1] }, fit: handAt(0.35, -high, 0) });
const STONE_IN_ARMS = inBothArms("hug", 0.66);
const BOARD_IN_ARMS = inBothArms("hug-board", 0.94);

/** The bone that whoever bears something holds it by. */
const BEARING_HAND = "socket_hand_r";
/** How far behind something whoever sets it up stands, in metres, facing the way it does. */
export const BEHIND_IT = 0.56;

const emptyHanded: Pose = { ...STROLL.stands, holds: false };
/** How somebody goes about who has left what they hold somewhere. */
export const EMPTY_HANDED: Gait = { ...STROLL, stands: emptyHanded };

const borne = (bears: Marker, { stands, walk, ...way }: Way, rounds: number): Bearing => ({ ...way, gait: { stands: { ...emptyHanded, clip: stands, bears }, walk, rounds } });

/** How everything that marks a grave is borne: the heavier it is, the slower. */
export const BEARINGS: Readonly<Record<Marker, Bearing>> = {
  cross: borne("cross", OVER_THE_SHOULDER, 1.1),
  stake: borne("stake", OVER_THE_SHOULDER, 1.1),
  board: borne("board", BOARD_IN_ARMS, 1),
  stone: borne("stone", STONE_IN_ARMS, 0.75),
  tomb: borne("tomb", OVER_THE_SHOULDER, 0.95),
};

/** How each of the things that mark graves is held by whoever bears it. */
export type Borne = Readonly<Record<Marker, HeldPart>>;

/** The same, of these models. */
export function borneAs(models: Readonly<Record<Marker, string>>): Borne {
  const held = (marker: Marker): HeldPart => ({ model: models[marker], bone: BEARING_HAND, fit: BEARINGS[marker].fit });
  return { cross: held("cross"), stake: held("stake"), board: held("board"), stone: held("stone"), tomb: held("tomb") };
}

/** The walks of those who bear such things. */
export const MARKERS_WALKS: readonly string[] = [OVER_THE_SHOULDER, STONE_IN_ARMS, BOARD_IN_ARMS].map(({ walk }) => walk);
