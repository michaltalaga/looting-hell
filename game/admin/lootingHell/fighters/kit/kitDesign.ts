import { asArray, isJsonObject, textOf } from "../../../editor/json.ts";
import type { JsonObject } from "../../../editor/json.ts";
import type { Field, Option } from "../../../editor/schema.ts";
import { nearest, rgbOf } from "../colours.ts";
import type { Rgb } from "../colours.ts";
import { recordOf } from "../fighterDesign.ts";
import type { FighterDesign } from "../fighterDesign.ts";
import { kitBuild, kitFigureOf } from "./kitBuild.ts";
import type { CharacterKit, KitFigure, KitSlot } from "./characterKit.ts";

/** The version of making fighters from a kit: raise it when the steps change how they come out, so every fighter made before shows out of date. */
export const KIT_RECIPE_VERSION = 3;
/** The version of the clips fighters share: raise it when they change, so they are made again into a file of a new name. */
const KIT_CLIPS_VERSION = 1;

/** The recipe of fighters made from this kit, which finds the steps that make them. */
export const kitRecipe = (kit: CharacterKit) => `kit-${kit.id}/${KIT_RECIPE_VERSION}`;

/** The id a slot holds for no piece. */
export const NO_PIECE = "none";
/** A fighter type's field holding the kit pieces it wears and their colours. */
export const OUTFIT = "outfit";
const HAIR_COLOUR = "hairColour";
const BLANK_HAIR = "#4a3424";
const BLANK_SKIN = "#c89070";
/** The pixels a side of the fighter's one texture has. */
const TEXTURE_PIXELS = 1024;
/** About how many triangles a fighter has at most, close up, clothes and all: at 8,000 the cut showed (blocky shoulders, gaps at the edges of pieces), at 12,000 it looks like the kit's own models (2026-12-19). */
const FIGHTER_TRIANGLES = 12000;

/** The file of clips every fighter on one of the kit's base bodies shares, beside the fighters' warbands. */
export const kitClipsFile = (kit: CharacterKit, figure: KitFigure) => `${kit.id}-${figure}-clips-${KIT_CLIPS_VERSION}.glb`;

const colourKey = (slot: KitSlot) => `${slot.id}Colour`;

/** The fields of a fighter type's outfit: a piece and its colour for each slot, and the hair's colour. Folded under Advanced: the pieces are picked from the type's description when it is added. */
export function outfitField(kit: CharacterKit): Field {
  const slotFields = kit.slots.flatMap((slot): Field[] => {
    const options: Option[] = [...(slot.none ? [{ id: NO_PIECE, label: slot.none }] : []), ...slot.options.map((option) => ({ id: option.id, label: option.label }))];
    const piece: Field = { kind: "choice", key: slot.id, label: slot.label, options };
    return slot.hair ? [piece] : [piece, { kind: "color", key: colourKey(slot), label: `${slot.label} colour`, optional: true, hint: "Taken to the art style's nearest colour. Off keeps the piece's own." }];
  });
  return { kind: "group", key: OUTFIT, label: `Outfit (${kit.label})`, advanced: true, fields: [...slotFields, { kind: "color", key: HAIR_COLOUR, label: "Hair colour" }] };
}

/** A new fighter type's outfit: the first piece of every slot that must hold one, nothing in the others, colours as the pieces come. */
export function blankOutfit(kit: CharacterKit): JsonObject {
  return Object.fromEntries([...kit.slots.flatMap((slot) => [[slot.id, slot.none ? NO_PIECE : (slot.options[0]?.id ?? NO_PIECE)], ...(slot.hair ? [] : [[colourKey(slot), null]])]), [HAIR_COLOUR, BLANK_HAIR]]);
}

/**
 * Fighters made from a kit's ready-made pieces, as the type's outfit picks them, on the base body its body
 * record's woman-to-man slider picks, shaped by that body's other sliders. Each piece is dyed the art style's
 * colour nearest the one the outfit gives its slot, the skin the look's own. What it is made from is
 * exactly what the Blender script reads, with files as paths in the pipeline's sources.
 */
export function kitDesign(kit: CharacterKit): FighterDesign {
  const file = (name: string) => `${kit.folder}/${name}`;
  return {
    recipe: kitRecipe(kit),
    fighterFields: [outfitField(kit)],
    blank: { [OUTFIT]: blankOutfit(kit) },
    fighterFrom({ fighter, theme }, content) {
      const look = isJsonObject(fighter["look"]) ? fighter["look"] : {};
      const body = recordOf(content, "bodies", textOf(look["body"]));
      if (!body) return { cannot: "Give the fighter type a body first: its figure and build come from it." };
      const outfit = isJsonObject(fighter[OUTFIT]) ? fighter[OUTFIT] : blankOutfit(kit);
      const figure = kitFigureOf(body);
      const palette = asArray(theme["palette"]).map((colour) => rgbOf(textOf(colour))).filter((colour): colour is Rgb => colour !== null);
      const pieces: JsonObject[] = [];
      const hair: string[] = [];
      for (const slot of kit.slots) {
        const chosen = textOf(outfit[slot.id], slot.none ? NO_PIECE : "");
        if (chosen === NO_PIECE && slot.none) continue;
        const option = slot.options.find((candidate) => candidate.id === chosen);
        if (!option) return { cannot: `Choose its ${slot.label.toLowerCase()} in its outfit, under Advanced.` };
        if (slot.hair) {
          hair.push(file(option.models[figure]));
          continue;
        }
        const own = rgbOf(textOf(outfit[colourKey(slot)]));
        pieces.push({ slot: slot.id, model: file(option.models[figure]), colour: own ? [...nearest(palette, own)] : null, skin: option.skin ? [...(rgbOf(option.skin) ?? [0, 0, 0])] : null });
      }
      return {
        from: {
          kit: kit.id,
          base: { model: file(kit.bases[figure]), skin: [...(rgbOf(textOf(look["skin"])) ?? rgbOf(BLANK_SKIN) ?? [0, 0, 0])] },
          pieces,
          hair: { models: hair, colour: [...(rgbOf(textOf(outfit[HAIR_COLOUR])) ?? rgbOf(BLANK_HAIR) ?? [0, 0, 0])] },
          build: { ...kitBuild(body) },
          triangles: FIGHTER_TRIANGLES,
          texture: TEXTURE_PIXELS,
          clips: kitClipsFile(kit, figure),
        },
      };
    },
  };
}
