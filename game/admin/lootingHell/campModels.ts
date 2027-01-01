import { ANVIL_WORK, CAMP_BUILDINGS, LOOT_MODELS } from "../../src/themes/lootingHell/camp.ts";
import { HELLMOUTH_CAMP } from "../../src/themes/lootingHell/home.ts";
import { LOOTING_HELL } from "../../src/themes/lootingHell/lootingHellTheme.ts";
import { givenModels } from "./givenModels.ts";

/** What the camp's models are for, which the menu groups them by. */
export const CAMP_KINDS = [
  { id: "building", label: "Buildings" },
  { id: "road", label: "The road" },
  { id: "gathering", label: "Where the band gathers" },
  { id: "anvil", label: "On the anvils" },
  { id: "cemetery", label: "The cemetery" },
  { id: "spoils", label: "Loot" },
  { id: "den", label: "The stray dog's" },
] as const;
type CampKind = (typeof CAMP_KINDS)[number]["id"];

/** What stands in every camp besides its buildings, by its model's name (`pipeline/camp/shapes.py`). A new one needs a line here. */
const THINGS: Readonly<Record<Exclude<CampKind, "building">, Readonly<Record<string, string>>>> = {
  road: { "gate-of-hell": "Gate of Hell", bridge: "Bridge", "empty-plot": "Empty plot", "building-site": "Building site", "tenants-cage": "Hanging cage somebody lives in", "permit-notice": "Notice of the permit", "customs-desk": "Desk of Hell's customs" },
  gathering: { "tap-house": "Tap house", "long-table": "Long table", bench: "Bench", kegs: "Kegs", "dice-barrel": "Dice barrel", plunder: "Plunder", whetstone: "Whetstone", "mission-board": "Mission board", "tally-board": "Board of missions without a death", sickbed: "Sickbed", bolster: "Straw behind a back too large for the bed", stretcher: "Stretcher" },
  anvil: { ...ANVIL_WORK.hot, ...Object.fromEntries(Object.entries(ANVIL_WORK.cold).map(([model, name]) => [model, `${name}, cold`])) },
  cemetery: { "cemetery-gate": "Cemetery gate", "cemetery-fence": "Cemetery fence", "grave-pit": "Hole of a grave", "grave-heap": "Earth beside an open grave", "grave-earth": "Earth in a grave", "gravediggers-hut": "Gravedigger's hut", rope: "Rope a stretcher goes down by", "measuring-stick": "The Undertaker's measuring stick", ledger: "The Undertaker's ledger", "ledger-open": "The Undertaker's ledger, open" },
  spoils: { peel: "Shovel for relics", "peel-board": "Board of the shovel for relics", ...Object.fromEntries(Object.entries(LOOT_MODELS).map(([lootId, model]) => [model, LOOTING_HELL.loot.find(({ id }) => id === lootId)?.name ?? lootId])) },
  den: { "dogs-den": "Den", "find-boot": "Boot", "find-bone": "Bone", "find-horn": "Devil's horn", "find-hand": "Devil's hand", "find-ham": "Ham", "find-sausages": "Sausages", "find-candlestick": "Candlestick", "find-wooden-leg": "Wooden leg", "find-goose": "Goose" },
};

/** The kinds of grave: each a page with its mound, and what The Undertaker brings to mark it, by the end of both models' names. */
const GRAVES: Readonly<Record<string, string>> = { cross: "Grave with a cross", stake: "Grave with a stake", board: "Grave with a board", stone: "Grave with a stone", leader: "Leader's tomb" };

/** A page of the camp's: one thing, and its model; a grave, and what marks it; or a building, and its model at each of its levels. */
type CampThing = {
  readonly id: string;
  readonly name: string;
  readonly kind: CampKind;
  readonly models: readonly { readonly model: string; readonly label: string | null }[];
};

const levelsOf: Readonly<Record<string, { readonly models: number } | undefined>> = CAMP_BUILDINGS;
const buildings = HELLMOUTH_CAMP.improvements.map(({ id, name }): CampThing => ({
  id,
  name,
  kind: "building",
  models: Array.from({ length: levelsOf[id]?.models ?? 0 }, (_, index) => ({ model: `${id}-${index + 1}`, label: `Level ${index + 1}` })),
}));
const things = (["road", "gathering", "anvil", "cemetery", "spoils", "den"] as const).flatMap((kind) => Object.entries(THINGS[kind]).map(([id, name]): CampThing => ({ id, name, kind, models: [{ model: id, label: null }] })));

const graves = Object.entries(GRAVES).map(([kind, name]): CampThing => ({
  id: `grave-${kind}`,
  name,
  kind: "cemetery",
  models: [{ model: `grave-${kind}`, label: "The grave" }, { model: `marker-${kind}`, label: "What marks it" }],
}));

/** What no camp has any more, by its page: the missions hang on the gate of Hell. */
const PUT_AWAY: readonly unknown[] = ["mission-board"];

/** The camp's models (`docs/design/camps.md`): each building at every level it has, what stands along the road, what the band gathers round, the graves, and what the stray dog brings to his den. */
export const CAMP_MODELS = givenModels({ id: "camp", label: "Camp", itemLabel: "thing in camp", given: [...buildings, ...things, ...graves], putAway: ({ id }) => PUT_AWAY.includes(id) });
