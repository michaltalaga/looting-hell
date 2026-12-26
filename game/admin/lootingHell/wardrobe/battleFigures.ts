import { idOf } from "../../editor/json.ts";
import type { Json, JsonObject } from "../../editor/json.ts";
import type { ContentSnapshot } from "../../editor/schema.ts";
import type { Attachment } from "../../stage/figure.ts";
import { partFits } from "../looks/look.ts";
import { bodyOf, heldInUse } from "./bodies.ts";
import { dressedFigure } from "./figure.ts";
import { figuresIn } from "./figures.ts";
import { partHandlings } from "./handling.ts";
import { outfitOf } from "./outfit.ts";
import type { Outfit } from "./outfit.ts";

/** A dressed figure as its models for the game are made: what it is put together from, and what it holds, by their addresses on the site. */
export interface BattleFigure {
  readonly id: string;
  /** Whose figure it is, in words. */
  readonly owner: string;
  /** Whether it is ever seen in a battle: one that isn't gets pictures half as large, no pixel art but that sculpted for it, and nothing to show injuries by. */
  readonly fights: boolean;
  /** How it uses what it holds, which says what moves it has. */
  readonly handling: string;
  readonly outfit: Outfit;
  readonly attached: readonly Attachment[];
}

/** Whether the game has a model at an address on the site, such as `/models/parts/drum.glb`. */
export type HasModel = (address: string) => boolean;

/** Where the models made of the figures are on the site, a folder for each look. */
export const BATTLE_MODELS = "/models/trial/dressed";
/** The looks the game may draw a figure in, each with a model of its own (`src/themes/trialBattle/dressedModels.ts`). */
export const BATTLE_LOOKS = ["smooth", "pixel", "sculpted", "clear", "drawn"] as const;
export type BattleLook = (typeof BATTLE_LOOKS)[number];
/** The looks that draw what is held as another does. */
const HELD_AS_IN: Partial<Record<BattleLook, BattleLook>> = { clear: "sculpted" };

/** What `handling` says of a figure that holds nothing it fights with. */
const EMPTY_HAND = "empty-handed";

export const battleModel = (look: BattleLook, id: string): string => `${BATTLE_MODELS}/${look}/${id}.glb`;

/** Every dressed figure of the content, a fighter type's, a villager's or a ready one, by its id. A creature is none: its model is made whole. */
export function battleFigures(content: ContentSnapshot, hasModel: HasModel): readonly BattleFigure[] {
  const modelUrl = (collection: string, id: string) => {
    const address = `/models/${collection}/${id}.glb`;
    return hasModel(address) ? address : null;
  };
  const handlingOf = partHandlings(content);
  const byId = figuresIn(content).filter(({ figure }) => !bodyOf(figure).whole).toSorted((one, other) => idOf(one.figure).localeCompare(idOf(other.figure), "en"));
  return byId.map(({ figure, owner, fights }) => {
    const shown = dressedFigure(figure, modelUrl, partFits(content), handlingOf);
    const outfit = outfitOf(figure, shown);
    return { id: idOf(figure), owner, fights, handling: handlingOf(heldInUse(figure))?.id ?? EMPTY_HAND, outfit: fights ? outfit : { ...outfit, injuries: [] }, attached: shown.attached ?? [] };
  });
}

/** Which models each look draws each figure from, as the game reads it (`src/themes/trialBattle/content/dressedFigures.json`): only those there are. */
export function drawnFrom(figures: readonly BattleFigure[], hasModel: HasModel): JsonObject {
  const looksOf = ({ id, outfit, attached }: BattleFigure) => BATTLE_LOOKS.filter((look) => hasModel(battleModel(look, id))).map((look) => [look, { body: onSite(battleModel(look, id)), ...(outfit.fleshless ? { fleshless: true } : {}), held: attached.map((thing) => heldIn(look, thing, hasModel)) }]);
  return Object.fromEntries(figures.map((figure) => [figure.id, Object.fromEntries(looksOf(figure))]));
}

/** A thing held as a look draws it: from a copy of its own, where it has one. */
function heldIn(look: BattleLook, { model, bone, turn, offset }: Attachment, hasModel: HasModel): Json {
  const own = `${BATTLE_MODELS}/${HELD_AS_IN[look] ?? look}/held/${model.split("/").at(-1)}`;
  return { model: onSite(hasModel(own) ? own : model), bone, fit: { turn: inAxes(turn), offset: inAxes(offset) } };
}

const inAxes = ([x, y, z]: readonly [number, number, number] = [0, 0, 0]): Json => ({ x, y, z });
/** An address as the game's content names it, with no slash before it. */
const onSite = (address: string): string => address.replace(/^\//, "");
