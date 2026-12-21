import { uniqueId } from "../../../editor/ids.ts";
import { idOf, isJsonObject, textOf } from "../../../editor/json.ts";
import type { JsonObject } from "../../../editor/json.ts";
import type { Collection, Field } from "../../../editor/schema.ts";

/** The collection of body families, which fighter types name. */
export const FAMILIES = "families";
/** The family of fighters drawn over the fighter type's own body, as a new fighter type starts out. */
export const HUMAN_FAMILY = "human";
/** Cloth that hangs off the body (a dress, an apron), which is settled to follow the limbs it hangs between. */
export const LOOSE_CLOTH = "loose";
export const TIGHT_CLOTH = "tight";

/** The words a family puts in what AI is told to draw, each the end of a sentence the prompts begin. */
export interface FamilyWords {
  /** How the figure stands in its concept art, after "Full-body concept art of …,". */
  readonly pose: string;
  /** What its back view shows. */
  readonly back: string;
  /** How its limbs must follow the clay body it is painted over. */
  readonly limbs: string;
  /** How its face is drawn in every picture (a human's mouth closed: drawn open, it became a hole in the model). */
  readonly face: string;
  /** What to keep out of its pictures, beside what is kept out of every fighter's. */
  readonly avoid: string;
}

/** A body family as a fighter is made from it: its rigged body (a path in the pipeline's sources, or none for the fighter type's own), how its cloth hangs, its words. */
export interface BodyFamily {
  readonly id: string;
  readonly model: string;
  readonly looseCloth: boolean;
  readonly words: FamilyWords;
}

const WORDS: Field = {
  kind: "group",
  key: "words",
  label: "What AI is told",
  advanced: true,
  fields: [
    { kind: "text", key: "pose", label: "Pose", long: true, hint: "How a fighter of the family stands in its concept art." },
    { kind: "text", key: "back", label: "Back view", long: true, hint: "What its back view shows." },
    { kind: "text", key: "limbs", label: "Limbs", long: true, hint: "How its limbs must follow the clay body its four views are painted over." },
    { kind: "text", key: "face", label: "Face", long: true, hint: "How its face is drawn in every picture, whatever its appearance says." },
    { kind: "text", key: "avoid", label: "Keep out", hint: "What to keep out of its pictures." },
  ],
};

/**
 * Body families: a rigged body with a skeleton and clips, made once, that every fighter of the family is
 * drawn over and rigged on (a human, a dog, a worm, a three-armed man). Humans are drawn over the fighter
 * type's own body; the others' bodies are files in the pipeline's sources. What each tells AI is under Advanced.
 */
export const FAMILIES_COLLECTION: Collection = {
  id: FAMILIES,
  label: "Body families",
  itemLabel: "body family",
  canAdd: true,
  schema: {
    titleKey: "name",
    fields: [
      { kind: "text", key: "name", label: "Name" },
      { kind: "text", key: "model", label: "Body", advanced: true, hint: "Its rigged body, a file in the pipeline's sources. Empty: each fighter type's own body." },
      { kind: "choice", key: "cloth", label: "Cloth", advanced: true, options: [{ id: LOOSE_CLOTH, label: "Hangs loose (dresses, aprons)" }, { id: TIGHT_CLOTH, label: "Lies tight (fur, skin)" }] },
      WORDS,
      { kind: "text", key: "id", label: "Id", readOnly: true, advanced: true },
    ],
    blank: (existing, name) => ({ id: uniqueId(name, existing.map(idOf)), name, model: "", cloth: TIGHT_CLOTH, words: { pose: "", back: "", limbs: "", face: "", avoid: "" } }),
  },
};

/** A family as its record gives it. */
export function familyOf(record: JsonObject): BodyFamily {
  const words = isJsonObject(record["words"]) ? record["words"] : {};
  return {
    id: idOf(record),
    model: textOf(record["model"]),
    looseCloth: textOf(record["cloth"]) === LOOSE_CLOTH,
    words: { pose: textOf(words["pose"]), back: textOf(words["back"]), limbs: textOf(words["limbs"]), face: textOf(words["face"]), avoid: textOf(words["avoid"]) },
  };
}
