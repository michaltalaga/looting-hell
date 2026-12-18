import { uniqueId } from "../../editor/ids.ts";
import { idOf, textOf } from "../../editor/json.ts";
import type { Collection, ContentCheck, ContentSnapshot } from "../../editor/schema.ts";
import { PICTURE_FILES } from "../sources/modelSource.ts";

/** The highest seed a picture model takes. */
const MAX_SEED = 2 ** 31 - 1;

/** The art themes collection's id: a warband points at one of them by it. */
export const ART_THEMES = "art-themes";

/**
 * An art theme: a warband's concept art, the prompt and seed it was made with, the palette taken from
 * it, and words for its style (materials, motifs, shapes). Everything made for a warband in bulk, its
 * fighters and its UI pieces, is made from the theme it points at, so two warbands may share one, and
 * changing a warband's look is pointing it at another.
 */
export const ART_THEMES_COLLECTION: Collection = {
  id: ART_THEMES,
  label: "Art styles",
  itemLabel: "art style",
  canAdd: true,
  schema: {
    titleKey: "name",
    fields: [
      { kind: "text", key: "id", label: "Id", readOnly: true },
      { kind: "text", key: "name", label: "Name" },
      { kind: "file", key: "conceptArt", label: "Concept art", accept: PICTURE_FILES, picture: true },
      { kind: "text", key: "prompt", label: "Prompt", long: true },
      { kind: "number", key: "seed", label: "Seed", min: 0, max: MAX_SEED },
      { kind: "colors", key: "palette", label: "Palette" },
      { kind: "texts", key: "styleWords", label: "Style words" },
    ],
    blank: (existing, name) => ({ id: uniqueId(name, existing.map(idOf)), name, conceptArt: null, prompt: "", seed: 0, palette: [], styleWords: [] }),
  },
};

/** Every warband's art theme must be one there is. */
export const ART_THEMES_CHECK: ContentCheck = {
  problems(content: ContentSnapshot) {
    const themes = new Set((content.get(ART_THEMES) ?? []).map(idOf));
    return (content.get("warbands") ?? [])
      .filter((warband) => typeof warband["artTheme"] === "string" && !themes.has(warband["artTheme"]))
      .map((warband) => `${textOf(warband["name"], idOf(warband))}: there is no art style ${textOf(warband["artTheme"])}`);
  },
};
