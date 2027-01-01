import type { PartFit } from "../../domain/model/look";
import campBuildings from "./content/campBuildings.json";
import cemetery from "./content/cemetery.json";
import beforeTheGate from "./content/gatherings/before-the-gate.json";
import street from "./content/gatherings/street.json";
import tavern from "./content/gatherings/tavern.json";
import roadside from "./content/roadside.json";
import waiting from "./content/waiting.json";

/** Where a warband may gather in its camp, by id; which one it does is the warband's own choice (`gathersAt`). */
export const GATHERINGS = { street, tavern } as const;
/** Where any of them stands before the gate of Hell while it has no camp yet. */
export const BEFORE_CAMP = beforeTheGate;
/** What stands along the road up to Hell's gate, whoever's camp it is. */
export const ROADSIDE = roadside;
/** Where each permit's notice hangs, at the gate of Hell, by the permit. */
export const NOTICES: Readonly<Record<string, { readonly model: string; readonly x: number; readonly z: number; readonly turn: number; readonly scale: number }>> = {
  looting: { model: "camp/permit-notice", x: -4.6, z: 53, turn: 12, scale: 1.3 },
};
/** How many of each building's levels have a model, and what goes on there. */
export const CAMP_BUILDINGS = campBuildings;
/** How whoever turned up in the camp waits on the plot of what they want built there, whoever it is. */
export const WAITING = waiting;
/** Who looks after the cemetery, which every camp has. */
export const CEMETERY_LIFE = cemetery;
/** The model of each relic that is only ever paid out, by the loot's id (`pipeline/camp/shapes.py`): what is found in battles is brought home as the prop it lies there as. Coin has none: it falls as coins. */
export const LOOT_MODELS: Readonly<Record<string, string>> = {
  "toe-of-st-servatius": "toe-reliquary",
  "arrow-of-st-sebastian": "arrow-reliquary",
  "bell-of-st-anthony": "bell-reliquary",
  "candle-of-st-gudula": "candle-reliquary",
  "tongs-of-st-dunstan": "tongs-reliquary",
  "arm-of-st-christopher": "arm-reliquary",
  "feather-of-gabriel": "feather-reliquary",
  "coals-of-st-lawrence": "coals-reliquary",
  "gilded-lead-cloak": "lead-cloak",
  "devils-ledger-page": "ledger-page",
};
/** The model of each thing that the camp's stray dog brings, by the find's id: made lying on the ground from its left to its right, as he has it across his jaws. */
export const FIND_MODELS: Readonly<Record<string, string>> = {
  "grave-boot": "find-boot",
  "grave-bone": "find-bone",
  "hell-horn": "find-horn",
  "hell-hand": "find-hand",
  "jaw-ham": "find-ham",
  "stall-candlestick": "find-candlestick",
  "forge-sausages": "find-sausages",
  "tent-leg": "find-wooden-leg",
  "saints-bone": "find-bone",
  "table-goose": "find-goose",
};
/** What may lie on an anvil while somebody beats it, by its model (`pipeline/camp/anvil_work.py`), and what each is: glowing where there is a fire, cold where there is none. */
export const ANVIL_WORK = {
  hot: { "hot-horseshoe": "Horseshoe", "hot-sword": "Sword blade", "hot-cleaver": "Cleaver blade", "hot-halberd": "Halberd's head", "hot-shackle": "Shackle" },
  cold: { "cold-sword": "Sword blade", "cold-cleaver": "Cleaver blade", "cold-shackle": "Shackle" },
} as const;
/** A thing in each hand, by the camp's model of it. */
export interface HandsFull {
  readonly right: string;
  readonly left: string;
}
/** What The Undertaker measures the living with, and has open to write them down. */
const MEASURING: HandsFull = { right: "measuring-stick", left: "ledger" };
const WRITING: HandsFull = { ...MEASURING, left: "ledger-open" };
/** What everybody takes up for a move that needs it, by the move's clip: what the figure of this id holds, or things made for the camp, one for each hand (`pipeline/camp/measuring.py`). */
export const CAMP_TOOLS: Readonly<Record<string, string | HandsFull>> = {
  hammer: "smith",
  stir: "alewife",
  saw: "bonesetter",
  "look-out": "watchman",
  "measure-stand": MEASURING,
  "measure-walk": MEASURING,
  measure: MEASURING,
  "write-down": WRITING,
  "cross-out": WRITING,
};
/** How a creature is about in the camp. */
interface CreatureInCamp {
  /** The model that holds what it does there. */
  readonly clips: string;
  /** How many rounds of steps it takes a second, as it has shorter legs than people. */
  readonly rounds: number;
  /** How high it stands, in metres. */
  readonly tall: number;
  /** How it has in its mouth what it brings, whose length lies across its jaws. */
  readonly mouth: PartFit;
}
/** Every creature that is about in a camp, by its body. */
export const CREATURES_IN_CAMP: Readonly<Record<string, CreatureInCamp>> = {
  cur: { clips: "clips-cur", rounds: 2, tall: 0.8, mouth: { turn: { x: -90, y: 0, z: 0 }, offset: { x: 0, y: 0, z: 0.03 } } },
};
