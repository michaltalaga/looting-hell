import { GATHERINGS } from "../../src/themes/lootingHell/camp.ts";
import type { AbilityCost } from "../../src/domain/model/abilities.ts";
import { SHOOTS_NOTHING } from "../../src/domain/model/missile.ts";
import type { Missile } from "../../src/domain/model/missile.ts";
import type { StatDefinition } from "../../src/domain/model/stats.ts";
import type { Ruleset } from "../../src/domain/rules/ruleset.ts";
import { uniqueId, uniqueName } from "../editor/ids.ts";
import { asArray, idOf, isJsonObject, textOf } from "../editor/json.ts";
import type { JsonObject } from "../editor/json.ts";
import { optionsOf } from "../editor/schema.ts";
import type { ChoiceField, Collection, Comparison, ContentCheck, ContentSnapshot, EditorContent, Field, ItemStarts, RecordPanel, RecordSchema } from "../editor/schema.ts";
import { CAMP_MODELS } from "./campModels.ts";
import { lastingInjuries } from "./injuries.ts";
import { LOOT } from "./loot.ts";
import { MODELS } from "./models.ts";
import { MENU } from "./menu.ts";
import { ART_FIELDS, BLANK_ART, CONCEPT_ART_DRAFTS } from "./art/warbandArt.ts";
import { BODIES } from "./looks/bodies.ts";
import { GARMENTS } from "./looks/garments.ts";
import { BLANK_LOOK, LOOK, lookProblems } from "./looks/look.ts";
import { PARTS } from "./looks/parts.ts";
import { PROPS } from "./terrain/props.ts";
import { SOUNDS, WEAPON_SOUND } from "./sounds/sounds.ts";
import { traitFields } from "./traits.ts";
import { TERRAINS } from "./terrain/terrains.ts";
import { UI_COMPONENTS } from "./uiKit/uiComponents.ts";
import { VILLAGERS } from "./villagers.ts";
import { WARBAND_TABS } from "./warbandTabs.ts";
import { BODIES as MODEL_BODIES } from "./wardrobe/bodies.ts";
import { FIGHTER_FIGURE, FIGURES, FIGURES_CHECK, copiedFigure, newFigure } from "./wardrobe/figures.ts";
import { WEAPON_LOOK } from "./wardrobe/inHands.ts";
import { EQUIPMENT_CHECK, handOf } from "./wardrobe/loadout.ts";
import { GEAR_LOOK } from "./wardrobe/wornGear.ts";
import { UI_KIT_GRID_OF } from "./uiKit/uiKitGrid.ts";
import { UI_LOOK_FIELD } from "./uiKit/uiLook.ts";
import type { FighterDesign } from "./fighters/fighterDesign.ts";
import { fighterGrid } from "./fighters/fighterGrid.ts";
import { suggestedPrice } from "./fighterPrice.ts";

/** Generous limits for placeholder numbers: the real ones come with the rules. */
const MAX_COST = 1000;
const MAX_PLACES = 30;
const MAX_COOLDOWN = 10;

/** What the editor shows of the ruleset: a fighter's stats, a weapon's and those of armour, the ordinary human a new fighter type starts as, the price it suggests for a fighter, the kinds of traits there are, and the injuries a fighter may be left with. */
export type GameNumbers = Pick<Ruleset, "stats" | "weaponStats" | "armourStats" | "ordinary" | "pricing" | "injuries" | "traits">;

/** An id is only for the game's files, so the editor never shows it. */
const ID: Field = { kind: "text", key: "id", label: "Id", hidden: true };
const NAME: Field = { kind: "text", key: "name", label: "Name" };
/** How often an ability can be used, after its name, where it has to wait between uses. */
const ABILITIES: Field = { kind: "refs", key: "abilities", label: "Abilities", collection: "abilities", objectKey: "id", note: cooldownNote };
/** Everything carried: each weapon as a card with its numbers and the hand it is in, then the rest of the gear. */
const CARRIED: Field = {
  kind: "refs",
  key: "equipment",
  label: "Equipment",
  collection: "equipment",
  parts: [
    { label: "Weapons", only: { key: "weapon", has: true }, cards: "weapon", whereabouts: handOf },
    { label: "Gear", only: { key: "weapon", has: false } },
  ],
};

/** Stat definitions as numbers drawn big, side by side. */
function statTiles(key: string, label: string, stats: readonly StatDefinition[], more: { readonly optional?: boolean } = {}): Field {
  return { kind: "group", key, label, tiles: true, ...more, fields: stats.map((stat) => ({ kind: "number", key: stat.id, label: stat.label, min: stat.min, max: stat.max, ...(stat.step ? { step: stat.step } : {}) })) };
}

function cooldownNote(ability: JsonObject): string | undefined {
  const cost = ability["cost"];
  if (!isJsonObject(cost) || cost["kind"] !== "cooldown") return undefined;
  const turns = Number(cost["turns"]);
  return turns === 1 ? "every turn" : `every ${turns} turns`;
}

const idsOf = (records: readonly JsonObject[]) => records.map(idOf);

/** What only the first fighters were made from, before the dressed figures: kept in the files, since a fighter type without a dressed figure is still drawn from them, and shown nowhere. */
const hidden = (field: Field): Field => ({ ...field, hidden: true });
const putAway = (collection: Collection): Collection => ({ ...collection, putAway: true });

/**
 * A fighter type as a game's card shows it: its price, its stats big, its weapons with their numbers, its
 * other gear and its abilities; and folded under them, how it looks. The stats come from the ruleset, so a ruleset with other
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
      { kind: "boolean", key: "leads", label: "Leads the band", advanced: true },
      statTiles("stats", "Stats", stats),
      CARRIED,
      ABILITIES,
      FIGHTER_FIGURE,
      ...[LOOK, ...fighters.fighterFields].map(hidden),
    ],
    blank: (existing, name, content) => {
      return {
        id: uniqueId(name, idsOf(existing)),
        name,
        // Priced once, as it starts out; the price then stays as set until changed by hand.
        cost: numbers.pricing.price({ stats: numbers.ordinary, weapons: [], abilities: [] }),
        hireable: true,
        stats: { ...numbers.ordinary },
        equipment: [],
        abilities: [],
        figure: newFigure(name, MODEL_BODIES[0]?.id ?? "", content),
        look: BLANK_LOOK,
        ...fighters.blank,
      };
    },
  };
}

const namesOf = (items: readonly JsonObject[]) => items.map((item) => textOf(item["name"]));

/** A new fighter type starts as one of the models there are, bare or plainly dressed, called after it until it gets a name. */
const onModel = (fighterType: RecordSchema): ItemStarts => ({
  pictured: true,
  from: () => MODEL_BODIES,
  item: ({ id, label }, existing, _warband, content) => {
    const name = uniqueName(label, namesOf(existing));
    return { ...fighterType.blank(existing, name, content), figure: newFigure(name, id, content) };
  },
});

/** A fighter type once more under another name: all it has comes along, whatever that is, and only what its files and saved games know it by is its own. */
function copyOfType(fighterType: JsonObject, name: string, existing: readonly JsonObject[], content: ContentSnapshot): JsonObject {
  const { figure } = fighterType;
  return { ...fighterType, id: uniqueId(name, idsOf(existing)), name, ...(isJsonObject(figure) ? { figure: copiedFigure(figure, name, content) } : {}) };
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

/** A starting fighter is one of the warband's own types, under the first of its names for hires that no other has. */
const OF_A_TYPE: ItemStarts = {
  from: (warband) => asArray(warband["recruits"]).filter(isJsonObject).map((recruit) => ({ id: idOf(recruit), label: textOf(recruit["name"], idOf(recruit)) })),
  item: ({ id, label }, existing, warband) => {
    const taken = namesOf(existing);
    const free = asArray(warband["namePool"]).map((name) => textOf(name)).find((name) => !taken.includes(name));
    return { recruitId: id, name: free ?? uniqueName(label, taken) };
  },
};

function warbands(numbers: GameNumbers, fighters: FighterDesign): Collection {
  const fighterType = fighterTypeSchema(numbers, fighters);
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
        UI_LOOK_FIELD,
        ID,
        NAME,
        { kind: "text", key: "tagline", label: "Tagline", long: true },
        { kind: "choice", key: "gathersAt", label: "Gathers", options: Object.values(GATHERINGS).map(({ id, name }) => ({ id, label: name })) },
        { kind: "number", key: "baseCapacity", label: "Places", min: 1, max: MAX_PLACES },
        { ...ABILITIES, label: "Warband abilities" },
        { kind: "list", key: "recruits", label: "Fighter types", itemLabel: "fighter type", item: fighterType, starts: onModel(fighterType), copy: copyOfType, layout: "folded", previewed: true, brief: (recruit) => fighterTypeBrief(numbers.stats, recruit) },
        { kind: "list", key: "startingRoster", label: "Starting fighters", itemLabel: "starting fighter", item: STARTING_FIGHTER, starts: OF_A_TYPE, folded: true, layout: "rows" },
        { kind: "texts", key: "namePool", label: "Names for new hires", folded: true },
      ],
      blank: (existing, name) => ({ id: uniqueId(name, idsOf(existing)), name, tagline: "", gathersAt: GATHERINGS.street.id, ...BLANK_ART, baseCapacity: 1, abilities: [], recruits: [], startingRoster: [], namePool: [] }),
    },
  };
}

/** What a weapon shoots, which is seen on its way in a battle. */
const SHOOTS: ChoiceField = {
  kind: "choice",
  key: "shoots",
  label: "Shoots",
  options: optionsOf<Missile | typeof SHOOTS_NOTHING>({ [SHOOTS_NOTHING]: "Nothing", ball: "Bullets", arrow: "Arrows", bolt: "Bolts" }),
  unset: SHOOTS_NOTHING,
  shownWhen: { key: "weapon" },
};

/** A piece of gear: a weapon has its numbers, and so has armour, each turned on by the box in their title; any item may bring abilities, and says how it looks on whoever carries it. */
function equipment(numbers: GameNumbers): Collection {
  return {
    id: "equipment",
    label: "Equipment",
    itemLabel: "item",
    canAdd: true,
    schema: { titleKey: "name", fields: [NAME, statTiles("weapon", "Weapon", numbers.weaponStats, { optional: true }), WEAPON_LOOK, SHOOTS, statTiles("armour", "Armour", numbers.armourStats, { optional: true }), GEAR_LOOK, WEAPON_SOUND, ABILITIES, ID], blank: (existing, name) => ({ id: uniqueId(name, idsOf(existing)), name }) },
  };
}

/** What an ability costs: nothing, or turns of waiting before it is used again. */
const COST: Field = {
  kind: "group",
  key: "cost",
  label: "Cost",
  fields: [
    { kind: "choice", key: "kind", label: "Kind", options: optionsOf<AbilityCost["kind"]>({ none: "Nothing, always works", cooldown: "Cooldown" }) },
    { kind: "number", key: "turns", label: "Turns", min: 1, max: MAX_COOLDOWN, shownWhen: { key: "kind", is: ["cooldown"] } },
  ],
};

/** What a weapon or a fighter has of its own: what the cards say of it, and what it does in battle. */
function abilities({ traits }: GameNumbers): Collection {
  return {
    id: "abilities",
    label: "Abilities",
    itemLabel: "ability",
    canAdd: true,
    schema: {
      titleKey: "name",
      fields: [NAME, { kind: "text", key: "rule", label: "Rule", long: true, hint: "A number of it is written by its name in braces, as in {points}." }, traitFields(traits), COST, ID],
      blank: (existing, name) => ({ id: uniqueId(name, idsOf(existing)), name, rule: "", cost: { kind: "none" } }),
    },
  };
}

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
 * What Looting Hell lets the editor change: its warbands, whose fighter types are dressed from its
 * wardrobe, as the villagers of their camps are, equipment and abilities, and what they carry home, checked by the game's own theme check; the weapons and tools they
 * hold; the props and terrain types its battlefields are generated from; and the generic pieces of its
 * interface, which each warband's art draws in its own style. The models fighters and foes are made of,
 * what their lasting injuries leave to be seen and its camp's are there to be looked at, and its sounds to be listened to. What the first fighters were made from, the way the design given says, is put away. The
 * panels given draw what has a 3D model.
 */
export function lootingHellContent(numbers: GameNumbers, themeCheck: ContentCheck, fighters: FighterDesign, panels: readonly RecordPanel[] = []): EditorContent {
  return {
    title: "Looting Hell · content",
    collections: [warbands(numbers, fighters), VILLAGERS, MODELS, lastingInjuries(numbers.injuries), equipment(numbers), abilities(numbers), LOOT, PARTS, PROPS, TERRAINS, CAMP_MODELS, SOUNDS, UI_COMPONENTS, FIGURES, ...[BODIES, ...(fighters.collections ?? []), GARMENTS].map(putAway)],
    comparisons: [fighterTypesSideBySide(numbers.stats)],
    menu: MENU,
    grids: [UI_KIT_GRID_OF, { ...fighterGrid(fighters), putAway: true }],
    check: { problems: (content) => [...themeCheck.problems(content), ...LOOKS_CHECK.problems(content), ...EQUIPMENT_CHECK.problems(content), ...FIGURES_CHECK.problems(content)] },
    panels,
  };
}
