import type { PartFit } from "../../../domain/model/look";
import { SOCKETS } from "../../../domain/model/look";
import type { HeldPart } from "../../battle/fighterFigure";
import type { CampFigure, CampLook } from "../road/campLook";
import type { Marker } from "../road/cemetery";
import type { Burden, Pose } from "../road/poses";
import { PEEL } from "./home/peel";
import type { Gait } from "./rooms";
import { STROLL } from "./rooms";

/** How something is borne that takes both hands, and set up where it is to stand. */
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
const STONE_IN_ARMS = inBothArms("hug", 0.72);
const BOARD_IN_ARMS = inBothArms("hug-board", 0.94);
/** Upright in both hands; made in `pipeline/handling/peel.py`. */
const ALOFT: Way = { stands: "aloft", walk: "aloft-walk", sets: { clip: "aloft-plant", takes: 1.9, rests: [0.75, 1.15] }, fit: handAt(0, -PEEL.heldAt, 0) };

/** How far behind something whoever sets it up stands, in metres, facing the way it does. */
export const BEHIND_IT = 0.56;

const emptyHanded: Pose = { ...STROLL.stands, holds: false };
/** How somebody goes about who has left what they hold somewhere. */
export const EMPTY_HANDED: Gait = { ...STROLL, stands: emptyHanded };

const borne = (bears: Burden, { stands, walk, ...way }: Way, rounds: number): Bearing => ({ ...way, gait: { stands: { ...emptyHanded, clip: stands, bears }, walk, rounds } });

/** How everything is borne that marks a grave, the heavier the slower, and the long shovel, with nothing on it. */
export const BEARINGS: Readonly<Record<Burden, Bearing>> = {
  cross: borne("cross", OVER_THE_SHOULDER, 1.1),
  stake: borne("stake", OVER_THE_SHOULDER, 1.1),
  board: borne("board", BOARD_IN_ARMS, 1),
  stone: borne("stone", STONE_IN_ARMS, 0.75),
  tomb: borne("tomb", OVER_THE_SHOULDER, 0.95),
  peel: borne("peel", ALOFT, 1),
};

const { stands: bare, ...bareGait } = BEARINGS.peel.gait;
/** How somebody goes about with a relic on the long shovel, whatever they hold otherwise on their back. */
export const LADEN_ALOFT: Gait = { ...bareGait, stands: { ...bare, holds: true, loaded: true } };
/** The same once it is off it. */
export const UNLADEN_ALOFT: Gait = { ...bareGait, stands: { ...bare, holds: true } };

/** How each of these things is held by whoever bears it, and the board on the long shovel's end. */
export interface Borne extends Readonly<Record<Burden | "peelBoard", HeldPart>> {
  /** What a creature has in its mouth that brings something of this kind; null for what has no model, and for a creature that brings nothing. */
  readonly inMouth: (kind: string, figure: Pick<CampFigure, "creature">) => HeldPart | null;
}

/** The same, of this camp's models. */
export function borneAs({ markers, models: { peel, peelBoard }, lootModel }: Pick<CampLook, "markers" | "models" | "lootModel">): Borne {
  const held = (burden: Burden, model: string): HeldPart => ({ model, bone: SOCKETS.rightHand, fit: BEARINGS[burden].fit });
  const marking = (marker: Marker) => held(marker, markers[marker]);
  return {
    cross: marking("cross"),
    stake: marking("stake"),
    board: marking("board"),
    stone: marking("stone"),
    tomb: marking("tomb"),
    peel: held("peel", peel),
    peelBoard: { model: peelBoard, bone: SOCKETS.rightHand, fit: null, fitted: "aloft" },
    inMouth: inMouths(lootModel),
  };
}

/** What creatures have in their mouths, each such thing worked out once. */
function inMouths(lootModel: CampLook["lootModel"]): Borne["inMouth"] {
  const known = new Map<PartFit, Map<string, HeldPart>>();
  return (kind, { creature }) => {
    const model = creature && lootModel(kind);
    if (!model) return null;
    const { mouth } = creature;
    const held = known.get(mouth) ?? new Map<string, HeldPart>();
    known.set(mouth, held);
    const part = held.get(kind) ?? { model, bone: SOCKETS.rightHand, fit: mouth, fitted: "bitten" };
    held.set(kind, part);
    return part;
  };
}

/** The walks of those who bear such things. */
export const MARKERS_WALKS: readonly string[] = [OVER_THE_SHOULDER, STONE_IN_ARMS, BOARD_IN_ARMS].map(({ walk }) => walk);
