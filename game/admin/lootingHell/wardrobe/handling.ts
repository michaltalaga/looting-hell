import { idOf, isJsonObject, textOf } from "../../editor/json.ts";
import type { JsonObject } from "../../editor/json.ts";
import type { ContentSnapshot, Option } from "../../editor/schema.ts";
import type { FigureMove } from "../../stage/figure.ts";

/**
 * A way something held is used, and the moves of a figure that holds it so. The clips are the wardrobe's: the library's
 * own, and those the pipeline makes for what the library has no moves for (`pipeline/handling/`).
 */
export interface Handling extends Option {
  /** It takes both hands, so it is held in the right one and the left is kept empty for it. */
  readonly bothHands: boolean;
  readonly moves: readonly FigureMove[];
}

const move = (id: string, label: string, clip: string = id): FigureMove => ({ id, label, clip });
const endingMove = (id: string, label: string, clip: string = id): FigureMove => ({ id, label, clip, ends: true });

/** What is done to it, or to get away, the same whatever a hand holds. */
const REACTIONS: readonly FigureMove[] = [endingMove("dodge", "Dodge"), endingMove("hit", "Hit"), endingMove("knockback", "Knocked down"), endingMove("get-up", "Get up"), endingMove("death", "Death")];

/** The moves of a figure with nothing in its right hand. */
export const EMPTY_HANDED: readonly FigureMove[] = [move("idle", "Idle"), move("walk", "Walk"), move("run", "Run"), endingMove("attack", "Attack", "punch"), endingMove("block", "Block"), ...REACTIONS];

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
];

/** Held in one hand: only the blow differs. */
function oneHanded(blow: string): readonly FigureMove[] {
  return [move("idle", "Idle"), move("ready", "Ready", "one-hand-ready"), move("walk", "Walk"), move("run", "Run"), endingMove("attack", "Attack", blow), endingMove("block", "Block", "one-hand-block"), ...REACTIONS];
}

/** Held in both hands: every move is its own, named after what is held. */
function twoHanded(kind: string, own: readonly FigureMove[]): readonly FigureMove[] {
  const everyones = [move("idle", "Idle"), move("walk", "Walk"), move("run", "Run"), ...own, ...REACTIONS];
  return everyones.map((each) => ({ ...each, clip: `${kind}-${each.clip}` }));
}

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
    moves: twoHanded("gun", [move("carry", "Carry"), move("ready", "Aim", "aim"), endingMove("attack", "Shoot", "shoot"), endingMove("reload", "Reload")]),
  },
];

/** The part a dressed figure's record puts in its right hand, which says what moves it makes; nothing where that is empty. */
export const inRightHand = (figure: JsonObject): string => (isJsonObject(figure["hands"]) ? textOf(figure["hands"]["right"]) : "");

/** How something held is used, by its part's id: what its record says, or nothing for a part that isn't held or isn't there. */
export type HandlingOf = (partId: string) => Handling | undefined;

/** How each part of the content is used. */
export function partHandlings(content: ContentSnapshot): HandlingOf {
  return (partId) => {
    const part = content.get("parts")?.find((record) => idOf(record) === partId);
    return HANDLINGS.find((handling) => handling.id === part?.["handling"]);
  };
}
