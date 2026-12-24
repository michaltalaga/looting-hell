import { GATHERINGS } from "../../src/themes/lootingHell/camp.ts";
import type { StatDefinition } from "../../src/domain/model/stats.ts";
import type { Ruleset } from "../../src/domain/rules/ruleset.ts";
import { uniqueId } from "../editor/ids.ts";
import { asArray, idOf, isJsonObject, textOf } from "../editor/json.ts";
import type { Json, JsonObject } from "../editor/json.ts";
import type { Collection, Comparison, ContentCheck, ContentSnapshot, EditorContent, Field, RecordPanel, RecordSchema } from "../editor/schema.ts";
import { CAMP_MODELS } from "./campModels.ts";
import { CREATURES } from "./creatures.ts";
import { MENU } from "./menu.ts";
import { ART_FIELDS, BLANK_ART, CONCEPT_ART_DRAFTS } from "./art/warbandArt.ts";
import { BODIES } from "./looks/bodies.ts";
import { GARMENTS } from "./looks/garments.ts";
import { BLANK_LOOK, LOOK, lookProblems } from "./looks/look.ts";
import { PARTS } from "./looks/parts.ts";
import { PROPS } from "./terrain/props.ts";
import { TERRAINS, TERRAINS_CHECK } from "./terrain/terrains.ts";
import { UI_COMPONENTS } from "./uiKit/uiComponents.ts";
import { WARBAND_TABS } from "./warbandTabs.ts";
import { FIGURES, FIGURES_CHECK } from "./wardrobe/figures.ts";
import { UI_KIT_GRID_OF } from "./uiKit/uiKitGrid.ts";
import type { FighterDesign } from "./fighters/fighterDesign.ts";
import { fighterGrid } from "./fighters/fighterGrid.ts";
import { suggestedPrice } from "./fighterPrice.ts";

/** Generous limits for placeholder numbers: the real ones come with the rules. */
const MAX_COST = 1000;
const MAX_PLACES = 30;
const MAX_COOLDOWN = 10;

/** The ruleset's numbers the editor shows: a fighter's stats and a weapon's, and the price it suggests for a fighter. */
export type GameNumbers = Pick<Ruleset, "stats" | "weaponStats" | "pricing">;

/** An id is only for the game's files, so the editor never shows it. */
const ID: Field = { kind: "text", key: "id", label: "Id", hidden: true };
const NAME: Field = { kind: "text", key: "name", label: "Name" };
/** How often an ability can be used, after its name, where it has to wait between uses. */
const ABILITIES: Field = { kind: "refs", key: "abilities", label: "Abilities", collection: "abilities", objectKey: "id", note: cooldownNote };
/** Everything carried: each weapon as a card with its numbers, then the rest of the gear. */
const CARRIED: Field = {
  kind: "refs",
  key: "equipment",
  label: "Equipment",
  collection: "equipment",
  parts: [
    { label: "Weapons", only: { key: "weapon", has: true }, cards: "weapon" },
    { label: "Gear", only: { key: "weapon", has: false } },
  ],
};

/** Stat definitions as numbers drawn big, side by side. */
function statTiles(key: string, label: string, stats: readonly StatDefinition[], more: { readonly optional?: boolean } = {}): Field {
  return { kind: "group", key, label, tiles: true, ...more, fields: stats.map((stat) => ({ kind: "number", key: stat.id, label: stat.label, min: stat.min, max: stat.max })) };
}

function cooldownNote(ability: JsonObject): string | undefined {
  const cost = ability["cost"];
  if (!isJsonObject(cost) || cost["kind"] !== "cooldown") return undefined;
  const turns = Number(cost["turns"]);
  return turns === 1 ? "every turn" : `every ${turns} turns`;
}

const idsOf = (records: readonly JsonObject[]) => records.map(idOf);

/** The dressed figure a fighter type is, on missions and in camp. */
const FIGURE: Field = { kind: "ref", key: "figure", label: "Figure", collection: "figures", none: "None yet", opens: true };

/** What only the first fighters were made from, before the dressed figures: kept in the files, since the first skirmish still draws them, and shown nowhere. */
const hidden = (field: Field): Field => ({ ...field, hidden: true });
const putAway = (collection: Collection): Collection => ({ ...collection, putAway: true });

/**
 * A fighter type as a game's card shows it: its price, its figure, its stats big, its weapons with their
 * numbers, its other gear and its abilities. The stats come from the ruleset, so a ruleset with other
 * stats gets other tiles.
 */
function fighterTypeSchema(numbers: GameNumbers, fighters: FighterDesign): RecordSchema {
  const stats = numbers.stats;
  return {
    titleKey: "name",
    fields: [
      ID,
      NAME,
      { kind: "number", key: "cost", label: "Cost", min: 0, max: MAX_COST, suggest: (fighterType, content) => suggestedPrice(numbers.pricing, fighterType, content) },
      { kind: "boolean", key: "hireable", label: "Can be hired" },
      FIGURE,
      statTiles("stats", "Stats", stats),
      CARRIED,
      ABILITIES,
      ...[LOOK, ...fighters.fighterFields].map(hidden),
    ],
    blank: (existing, name) => {
      const lowest = Object.fromEntries(stats.map((stat) => [stat.id, stat.min]));
      return {
        id: uniqueId(name, idsOf(existing)),
        name,
        // Priced once, as it starts out; the price then stays as set until changed by hand.
        cost: numbers.pricing.price({ stats: lowest, weapons: [], abilities: [] }),
        hireable: true,
        stats: lowest,
        equipment: [],
        abilities: [],
        figure: null,
        look: BLANK_LOOK,
        ...fighters.blank,
      };
    },
  };
}

/** A fighter type on its line in the list: its price and its numbers. */
function fighterTypeBrief(stats: readonly StatDefinition[], fighterType: JsonObject): string {
  const values = fighterType["stats"];
  const numbers = isJsonObject(values) ? stats.map((stat) => `${stat.label} ${textOf(values[stat.id], "–")}`) : [];
  return [`${textOf(fighterType["cost"], "0")} gold`, ...numbers].join(" · ");
}

const STARTING_FIGHTER: RecordSchema = {
  titleKey: "name",
  fields: [NAME, { kind: "siblingRef", key: "recruitId", label: "Fighter type", list: "recruits" }],
  blank: (_existing, name) => ({ recruitId: "", name }),
};

function warbands(numbers: GameNumbers, fighters: FighterDesign): Collection {
  return {
    id: "warbands",
    label: "Warbands",
    itemLabel: "warband",
    // A new warband also needs its line in the theme, so it is added in code, not here.
    canAdd: false,
    drafts: CONCEPT_ART_DRAFTS,
    // Its concept art comes first, big; under it the warband's fighters, then what is made for it, then what is seldom changed.
    tabs: WARBAND_TABS,
    schema: {
      titleKey: "name",
      fields: [
        ...ART_FIELDS,
        ID,
        NAME,
        { kind: "text", key: "tagline", label: "Tagline", long: true },
        { kind: "choice", key: "gathersAt", label: "Gathers", options: Object.values(GATHERINGS).map(({ id, name }) => ({ id, label: name })) },
        { kind: "number", key: "baseCapacity", label: "Places", min: 1, max: MAX_PLACES },
        { ...ABILITIES, label: "Warband abilities" },
        { kind: "list", key: "recruits", label: "Fighter types", itemLabel: "fighter type", item: fighterTypeSchema(numbers, fighters), layout: "folded", previewed: true, brief: (fighterType) => fighterTypeBrief(numbers.stats, fighterType) },
        { kind: "list", key: "startingRoster", label: "Starting fighters", itemLabel: "starting fighter", item: STARTING_FIGHTER, folded: true, layout: "rows" },
        { kind: "texts", key: "namePool", label: "Names for new hires", folded: true },
      ],
      blank: (existing, name) => ({ id: uniqueId(name, idsOf(existing)), name, tagline: "", gathersAt: GATHERINGS.street.id, ...BLANK_ART, baseCapacity: 1, abilities: [], recruits: [], startingRoster: [], namePool: [] }),
    },
  };
}

/** A piece of gear: a weapon has its numbers, turned on by the box in their title; any item may bring abilities. */
function equipment(numbers: GameNumbers): Collection {
  return {
    id: "equipment",
    label: "Equipment",
    itemLabel: "item",
    canAdd: true,
    schema: { titleKey: "name", fields: [NAME, statTiles("weapon", "Weapon", numbers.weaponStats, { optional: true }), ABILITIES, ID], blank: (existing, name) => ({ id: uniqueId(name, idsOf(existing)), name }) },
  };
}

/** What an ability costs: nothing, or turns of waiting before it is used again. */
const COST: Field = {
  kind: "group",
  key: "cost",
  label: "Cost",
  fields: [
    { kind: "choice", key: "kind", label: "Kind", options: [{ id: "none", label: "Nothing, always works" }, { id: "cooldown", label: "Cooldown" }] },
    { kind: "number", key: "turns", label: "Turns", min: 1, max: MAX_COOLDOWN, shownWhen: { key: "kind", is: ["cooldown"] } },
  ],
};

const ABILITY_TEXTS: Collection = {
  id: "abilities",
  label: "Abilities",
  itemLabel: "ability",
  canAdd: true,
  schema: {
    titleKey: "name",
    fields: [NAME, { kind: "text", key: "rule", label: "Rule", long: true }, COST, ID],
    blank: (existing, name) => ({ id: uniqueId(name, idsOf(existing)), name, rule: "", cost: { kind: "none" } }),
  },
};

function fighterTypesSideBySide(stats: readonly StatDefinition[]): Comparison {
  return { id: "fighter-types", label: "Fighter types side by side", collection: "warbands", list: "recruits", columns: ["name", "cost", ...stats.map((stat) => `stats.${stat.id}`), "hireable", "equipment"] };
}

/** Every fighter type's look and dressed figure checked against the bodies, parts and figures there are. */
const LOOKS_CHECK: ContentCheck = {
  problems: (content: ContentSnapshot) =>
    (content.get("warbands") ?? []).flatMap((warband) =>
      asArray(warband["recruits"])
        .filter(isJsonObject)
        .flatMap((recruit) => {
          const owner = `${textOf(warband["name"])}: ${textOf(recruit["name"])}`;
          return [...lookProblems(recruit["look"], owner, content), ...figureProblems(recruit["figure"], owner, content)];
        })
    ),
};

function figureProblems(figure: Json | undefined, owner: string, content: ContentSnapshot): string[] {
  if (typeof figure !== "string" || (content.get("figures") ?? []).some((record) => record["id"] === figure)) return [];
  return [`${owner}'s dressed figure "${figure}" doesn't exist`];
}

/**
 * What Looting Hell lets the editor change: its warbands, equipment and abilities, checked by the
 * game's own theme check; the figures dressed from its wardrobe, and the weapons and tools they hold; the
 * props and terrain types its battlefields are generated from; and the generic pieces of its interface,
 * which each warband's art draws in its own style. Its creatures and its camp's models are there to be
 * looked at. What the first fighters were made from, the way the design given says, is put away. The
 * panels given draw what has a 3D model.
 */
export function lootingHellContent(numbers: GameNumbers, themeCheck: ContentCheck, fighters: FighterDesign, panels: readonly RecordPanel[] = []): EditorContent {
  return {
    title: "Looting Hell · content",
    collections: [warbands(numbers, fighters), FIGURES, CREATURES, equipment(numbers), ABILITY_TEXTS, PARTS, PROPS, TERRAINS, CAMP_MODELS, UI_COMPONENTS, ...[BODIES, ...(fighters.collections ?? []), GARMENTS].map(putAway)],
    comparisons: [fighterTypesSideBySide(numbers.stats)],
    menu: MENU,
    grids: [UI_KIT_GRID_OF, { ...fighterGrid(fighters), putAway: true }],
    check: { problems: (content) => [...themeCheck.problems(content), ...LOOKS_CHECK.problems(content), ...FIGURES_CHECK.problems(content), ...TERRAINS_CHECK.problems(content)] },
    panels,
  };
}
