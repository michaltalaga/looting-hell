import { isJsonObject, textOf } from "../../editor/json.ts";
import type { Json, JsonObject } from "../../editor/json.ts";
import type { DraftsOf, Field, Option } from "../../editor/schema.ts";

/** Where a model comes from: a placeholder shape a script builds, a ready model imported, or one AI makes from a picture. */
export const MODEL_SOURCES: readonly Option[] = [
  { id: "shape", label: "Placeholder shape" },
  { id: "import", label: "Imported model" },
  { id: "ai", label: "Made by AI from a prompt" },
];

/**
 * The licences a model may be imported under: those the setting allows (`docs/design/setting-looting-hell.md`),
 * public domain or credit only. Nothing non-commercial, share-alike or GNU.
 */
export const LICENCES: readonly Option[] = [
  { id: "cc0", label: "CC0 or public domain" },
  { id: "cc-by", label: "CC BY: credit the author" },
  { id: "mit", label: "MIT" },
  { id: "own", label: "Our own work" },
];

/** The licence whose models must name their author, to credit them. */
const CREDITED = "cc-by";

/** The model files Blender imports. */
export const MODEL_FILES = [".glb", ".obj", ".fbx"] as const;
/** The pictures an image-to-3D model takes. */
export const PICTURE_FILES = [".png", ".jpg", ".jpeg", ".webp"] as const;

const shownFor = (...sources: string[]) => ({ key: "source", is: sources });

/** The fields that say where a record's model comes from, kept with the model: the source, then what that source needs. */
export function sourceFields(shapes: readonly Option[]): Field[] {
  const fields: Field[] = [
    { kind: "choice", key: "source", label: "Model from", options: MODEL_SOURCES },
    { kind: "choice", key: "shape", label: "Shape", options: shapes, shownWhen: shownFor("shape") },
    { kind: "file", key: "model", label: "Model", accept: MODEL_FILES, shownWhen: shownFor("import") },
    { kind: "choice", key: "licence", label: "Licence", options: LICENCES, shownWhen: shownFor("import") },
    { kind: "text", key: "author", label: "Author", shownWhen: shownFor("import") },
    { kind: "text", key: "origin", label: "Found at (web address)", shownWhen: shownFor("import") },
    { kind: "text", key: "prompt", label: "Prompt", long: true, shownWhen: shownFor("ai") },
    { kind: "file", key: "picture", label: "Picture", accept: PICTURE_FILES, picture: true, shownWhen: shownFor("ai") },
  ];
  return fields.map((field) => ({ ...field, beside: "made" }));
}

/** A new record's source: a shape still to be chosen. */
export const BLANK_SOURCE: JsonObject = { source: "shape", shape: "", model: null, licence: "", author: "", origin: "", prompt: "", picture: null };

/** What a record's model is made from, by its source, or why it can't be made yet. A record from before sources were chosen has a shape. */
export function sourceOf(record: JsonObject): { readonly from: JsonObject } | { readonly cannot: string } {
  const text = (key: string) => textOf(record[key]);
  switch (text("source") || "shape") {
    case "import":
      if (!text("model")) return { cannot: "Choose the model file first" };
      if (!text("licence")) return { cannot: "Say its licence first" };
      if (text("licence") === CREDITED && !text("author").trim()) return { cannot: "Name its author first: CC BY must credit them" };
      return { from: { model: text("model") } };
    case "ai":
      return text("picture") ? { from: { picture: text("picture") } } : { cannot: "Make pictures from the prompt and use one first" };
    default:
      return text("shape") ? { from: { shape: text("shape") } } : { cannot: "Choose its shape first" };
  }
}

/** Whether what a model is made from is a placeholder shape. */
export function isShape(from: Json): from is JsonObject & { readonly shape: string } {
  return isJsonObject(from) && typeof from["shape"] === "string";
}

/** Pictures made by AI from a record's prompt, of which one is kept to make its 3D model from. */
export const PICTURE_DRAFTS: DraftsOf = {
  label: "pictures",
  field: "picture",
  draftFrom: (record) => {
    const prompt = textOf(record["prompt"]).trim();
    return prompt ? { from: { prompt } } : { cannot: "Write the prompt first" };
  },
};
