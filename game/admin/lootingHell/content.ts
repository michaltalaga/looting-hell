import type { StatDefinition } from "../../src/domain/model/stats.ts";
import { uniqueId } from "../editor/ids.ts";
import { asArray, idOf, isJsonObject, textOf } from "../editor/json.ts";
import type { JsonObject } from "../editor/json.ts";
import type { Collection, Comparison, ContentCheck, ContentSnapshot, EditorContent, Field, RecordPanel, RecordSchema } from "../editor/schema.ts";
import { ART_FIELDS, BLANK_ART, CONCEPT_ART_DRAFTS } from "./art/warbandArt.ts";
import { BODIES } from "./looks/bodies.ts";
import { GARMENTS } from "./looks/garments.ts";
import { BLANK_LOOK, LOOK, lookProblems } from "./looks/look.ts";
import { PARTS } from "./looks/parts.ts";
import { PROPS } from "./terrain/props.ts";
import { TERRAINS, TERRAINS_CHECK } from "./terrain/terrains.ts";
import { UI_COMPONENTS } from "./uiKit/uiComponents.ts";
import { UI_KIT_GRID_OF } from "./uiKit/uiKitGrid.ts";
import type { FighterDesign } from "./fighters/fighterDesign.ts";
import type { FactoryGrid } from "../editor/grids.ts";
import { fighterGrid } from "./fighters/fighterGrid.ts";

/** Generous limits for placeholder numbers: the real ones come with the rules. */
const MAX_COST = 1000;
const MAX_PLACES = 30;

const ID: Field = { kind: "text", key: "id", label: "Id", readOnly: true };
const NAME: Field = { kind: "text", key: "name", label: "Name" };
const ABILITIES: Field = { kind: "refs", key: "abilities", label: "Abilities", collection: "abilities", objectKey: "id" };

const idsOf = (records: readonly JsonObject[]) => records.map(idOf);

/** A fighter type: the stats come from the ruleset, so a ruleset with other stats gets other columns; the way fighters are made adds the fields it needs. */
function fighterTypeSchema(stats: readonly StatDefinition[], fighters: FighterDesign): RecordSchema {
  return {
    titleKey: "name",
    fields: [
      ID,
      NAME,
      { kind: "number", key: "cost", label: "Cost", min: 0, max: MAX_COST },
      { kind: "boolean", key: "hireable", label: "Can be hired" },
      { kind: "group", key: "stats", label: "Stats", fields: stats.map((stat) => ({ kind: "number", key: stat.id, label: stat.label, min: stat.min, max: stat.max })) },
      { kind: "refs", key: "equipment", label: "Equipment", collection: "equipment" },
      ABILITIES,
      LOOK,
      ...fighters.fighterFields,
    ],
    blank: (existing, name) => ({
      id: uniqueId(name, idsOf(existing)),
      name,
      cost: 0,
      hireable: true,
      stats: Object.fromEntries(stats.map((stat) => [stat.id, stat.min])),
      equipment: [],
      abilities: [],
      look: BLANK_LOOK,
      ...fighters.blank,
    }),
  };
}

const STARTING_FIGHTER: RecordSchema = {
  titleKey: "name",
  fields: [NAME, { kind: "siblingRef", key: "recruitId", label: "Fighter type", list: "recruits" }],
  blank: (_existing, name) => ({ recruitId: "", name }),
};

function warbands(stats: readonly StatDefinition[], fighters: FighterDesign): Collection {
  return {
    id: "warbands",
    label: "Warbands",
    itemLabel: "warband",
    // A new warband also needs its line in the theme, so it is added in code, not here.
    canAdd: false,
    drafts: CONCEPT_ART_DRAFTS,
    // Its concept art comes first, big; what is made from it follows, then the rest, folded or under Advanced.
    schema: {
      titleKey: "name",
      fields: [
        ...ART_FIELDS,
        { ...ID, advanced: true },
        { ...NAME, advanced: true },
        { kind: "text", key: "tagline", label: "Tagline", long: true, advanced: true },
        { kind: "text", key: "campLook", label: "Camp", long: true, advanced: true, hint: "What the warband's camp looks like: its camp is painted from these words, in the style of its concept art." },
        { kind: "number", key: "baseCapacity", label: "Places", min: 1, max: MAX_PLACES, advanced: true },
        { ...ABILITIES, label: "Warband abilities", advanced: true },
        { kind: "list", key: "recruits", label: "Fighter types", itemLabel: "fighter type", item: fighterTypeSchema(stats, fighters), folded: true },
        { kind: "list", key: "startingRoster", label: "Starting fighters", itemLabel: "starting fighter", item: STARTING_FIGHTER, folded: true },
        { kind: "texts", key: "namePool", label: "Names for new hires", folded: true },
      ],
      blank: (existing, name) => ({ id: uniqueId(name, idsOf(existing)), name, tagline: "", campLook: "", ...BLANK_ART, baseCapacity: 1, abilities: [], recruits: [], startingRoster: [], namePool: [] }),
    },
  };
}

const EQUIPMENT: Collection = {
  id: "equipment",
  label: "Equipment",
  itemLabel: "item",
  canAdd: true,
  schema: { titleKey: "name", fields: [ID, NAME, ABILITIES], blank: (existing, name) => ({ id: uniqueId(name, idsOf(existing)), name }) },
};

const ABILITY_TEXTS: Collection = {
  id: "abilities",
  label: "Abilities",
  itemLabel: "ability",
  canAdd: true,
  schema: {
    titleKey: "name",
    fields: [ID, NAME, { kind: "text", key: "rule", label: "Rule", long: true }],
    blank: (existing, name) => ({ id: uniqueId(name, idsOf(existing)), name, rule: "" }),
  },
};

function fighterTypesSideBySide(stats: readonly StatDefinition[]): Comparison {
  return { id: "fighter-types", label: "Fighter types side by side", collection: "warbands", list: "recruits", columns: ["name", "cost", ...stats.map((stat) => `stats.${stat.id}`), "hireable", "equipment"] };
}

/** Every fighter type's look checked against the bodies and parts there are. */
const LOOKS_CHECK: ContentCheck = {
  problems: (content: ContentSnapshot) =>
    (content.get("warbands") ?? []).flatMap((warband) =>
      asArray(warband["recruits"])
        .filter(isJsonObject)
        .flatMap((recruit) => lookProblems(recruit["look"], `${textOf(warband["name"])}: ${textOf(recruit["name"])}`, content))
    ),
};

/**
 * What Looting Hell lets the editor change: its warbands, equipment and abilities, checked by the
 * game's own theme check; the bodies and parts its fighters look like; the props and terrain types
 * its battlefields are generated from; and the generic pieces of its interface, which each warband's
 * art draws in its own style. Its fighters are made the way the design given says, its camps as the camp grids
 * given say; the panels given draw them.
 */
export function lootingHellContent(stats: readonly StatDefinition[], themeCheck: ContentCheck, fighters: FighterDesign, camps: readonly FactoryGrid[], panels: readonly RecordPanel[] = []): EditorContent {
  return {
    title: "Looting Hell · content",
    collections: [warbands(stats, fighters), EQUIPMENT, ABILITY_TEXTS, BODIES, GARMENTS, PARTS, PROPS, TERRAINS, UI_COMPONENTS],
    comparisons: [fighterTypesSideBySide(stats)],
    grids: [fighterGrid(fighters), UI_KIT_GRID_OF, ...camps],
    check: { problems: (content) => [...themeCheck.problems(content), ...LOOKS_CHECK.problems(content), ...TERRAINS_CHECK.problems(content)] },
    panels,
  };
}
