import { idOf } from "../../editor/json.ts";
import type { ContentSnapshot, Option } from "../../editor/schema.ts";
import type { FigureMove } from "../../stage/figure.ts";

/**
 * A way something held is used, and the moves of a figure that holds it so. The clips are the wardrobe's: the library's
 * own, and those the pipeline makes for what the library has no moves for (`pipeline/handling/`).
 */
export interface Handling extends Option {
  /** It takes both hands, so it is held in the right one and the left is kept empty for it. */
  readonly bothHands: boolean;
  /** What it shoots, where that is seen in the hand and on the weapon: a thing of the wardrobe's, which the moves put there and take away. */
  readonly loads?: string;
  readonly moves: readonly FigureMove[];
}

const move = (id: string, label: string, clip: string = id): FigureMove => ({ id, label, clip });
const endingMove = (id: string, label: string, clip: string = id): FigureMove => ({ id, label, clip, ends: true });

/** A run at the pace of a battle, made by the pipeline: the library's own leaps too far for one. */
const RUN = move("run", "Run", "jog");

/** What it does now and then as it stands about, between breaths. */
const ABOUT = [move("idle-shift", "Rest"), move("idle-look", "Look round")];

/** Every way it falls dead: a battle picks one for each who falls. Their buttons are numbers beside the first, so that they take little room. */
const FALLS: readonly FigureMove[] = [
  endingMove("death", "Death"),
  { ...endingMove("death-front", "Death, on the face"), short: "2" },
  { ...endingMove("death-side", "Death, on the side"), short: "3" },
  { ...endingMove("death-crumpled", "Death, crumpled"), short: "4" },
];

/** What is done to it, or to get away, the same whatever a hand holds, but for the clip of a hit. */
const reactions = (hit: string): readonly FigureMove[] => [endingMove("dodge", "Dodge"), endingMove("hit", "Hit", hit), endingMove("knockback", "Knocked down"), endingMove("get-up", "Get up"), ...FALLS];
/** Those whose clips are named after them. */
const REACTIONS = reactions("hit");

/** The moves of a figure with nothing in its right hand. */
export const EMPTY_HANDED: readonly FigureMove[] = [move("idle", "Idle"), ...ABOUT, move("walk", "Walk"), RUN, endingMove("attack", "Attack", "punch"), endingMove("block", "Block"), ...REACTIONS];

/** The moves of a body made apart from the wardrobe, which has only the library's clips: a blow of one hand, whatever it is armed with. */
export function libraryMoves(armed: boolean): readonly FigureMove[] {
  return armed ? EMPTY_HANDED.map((each) => (each.id === "attack" ? { ...each, clip: "attack" } : each)) : EMPTY_HANDED;
}

/**
 * Every move a creature may have, whose clips are named after them. Its models have those that fit it: a dog barks and
 * doesn't block, a worm burrows. The first of each kind are what every creature needs, in the order a figure has them.
 */
export const CREATURE_MOVES: readonly FigureMove[] = [
  move("idle", "Idle"),
  ...ABOUT,
  move("ready", "Ready"),
  move("walk", "Walk"),
  move("run", "Run"),
  endingMove("attack", "Attack"),
  endingMove("three-blows", "Three blows"),
  endingMove("slam", "Slam"),
  endingMove("block", "Block"),
  ...REACTIONS,
  endingMove("jump", "Jump"),
  endingMove("bark", "Bark"),
  endingMove("roar", "Roar"),
  endingMove("burrow", "Burrow"),
  endingMove("emerge", "Emerge"),
  move("sit", "Sit"),
  move("read", "Read"),
  move("read-along", "Read along"),
];

/** Held in one hand: only the blow differs. */
function oneHanded(blow: string): readonly FigureMove[] {
  return [move("idle", "Idle"), ...ABOUT, move("ready", "Ready", "one-hand-ready"), move("walk", "Walk"), RUN, endingMove("attack", "Attack", blow), endingMove("block", "Block", "one-hand-block"), ...reactions("one-hand-hit")];
}

/** Held in both hands: every move is its own, named after what is held. */
function twoHanded(kind: string, own: readonly FigureMove[]): readonly FigureMove[] {
  const everyones = [move("idle", "Idle"), ...ABOUT, move("walk", "Walk"), move("run", "Run"), ...own, ...REACTIONS];
  return everyones.map((each) => ({ ...each, clip: `${kind}-${each.clip}` }));
}

/** What is done with what is shot from the shoulder. */
const FROM_THE_SHOULDER: readonly FigureMove[] = [move("carry", "Carry"), move("ready", "Aim", "aim"), endingMove("attack", "Shoot", "shoot"), endingMove("reload", "Reload")];

/** Every way of using something held. A new weapon takes one of them; a new way is a line here and its clips in the pipeline. */
export const HANDLINGS: readonly Handling[] = [
  { id: "stab", label: "Stabs", bothHands: false, moves: oneHanded("one-hand-stab") },
  { id: "chop", label: "Chops", bothHands: false, moves: oneHanded("one-hand-chop") },
  { id: "swing", label: "Swings", bothHands: false, moves: oneHanded("one-hand-swing") },
  {
    id: "greatsword",
    label: "Two-handed sword",
    bothHands: true,
    moves: twoHanded("greatsword", [move("ready", "Ready"), endingMove("attack", "Attack"), endingMove("block", "Block")]),
  },
  {
    id: "pole",
    label: "Pole weapon",
    bothHands: true,
    moves: twoHanded("pole", [move("carry", "Carry"), move("ready", "Ready"), endingMove("attack", "Attack"), endingMove("block", "Block")]),
  },
  {
    id: "gun",
    label: "Long gun",
    bothHands: true,
    moves: twoHanded("gun", FROM_THE_SHOULDER),
  },
  { id: "crossbow", label: "Crossbow", bothHands: true, loads: "bolt", moves: twoHanded("crossbow", FROM_THE_SHOULDER) },
  { id: "bow", label: "Bow", bothHands: true, loads: "arrow", moves: twoHanded("bow", [move("ready", "Aim", "aim"), endingMove("attack", "Shoot", "shoot")]) },
];

/** How something held is used, by its part's id: what its record says, or nothing for a part that isn't held or isn't there. */
export type HandlingOf = (partId: string) => Handling | undefined;

/** How each part of the content is used. */
export function partHandlings(content: ContentSnapshot): HandlingOf {
  return (partId) => {
    const part = content.get("parts")?.find((record) => idOf(record) === partId);
    return HANDLINGS.find((handling) => handling.id === part?.["handling"]);
  };
}
