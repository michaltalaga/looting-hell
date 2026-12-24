import { slug } from "../../editor/ids.ts";
import { objectAt, textOf } from "../../editor/json.ts";
import type { JsonObject } from "../../editor/json.ts";
import type { Option } from "../../editor/schema.ts";
import type { FigureMove } from "../../stage/figure.ts";
import { EMPTY_HANDED } from "./handling.ts";
import { HANDS, PEOPLES_REGIONS, PEOPLES_WEAR, SKELETON } from "./people.ts";
import type { Dye, Section } from "./slots.ts";

/** Where a body holds a thing, such as a hand: the key the thing is kept under, and the bone that holds it. */
export interface Grip {
  readonly key: string;
  readonly label: string;
  readonly bone: string;
}

/**
 * A body that figures are dressed on, of any shape: all that sets it apart from the others. Its model, the moves
 * it shares (`clips`) and every piece it can wear, cut to it, are in the wardrobe's folder of its id. A new one,
 * on two legs or four, is an entry in BODIES; nothing else in the editor or the game asks which body it is.
 */
export interface Body extends Option {
  /** The model it is one build of, where that has several: a woman and a man are both Human. */
  readonly under?: string;
  /** The colour of its skin, fur or bones. */
  readonly colour: Dye;
  /** The meshes of its model that take that colour, each hidden where something worn covers it. */
  readonly regions: readonly string[];
  /** Whether it can be made stout. */
  readonly stout: boolean;
  /** What it can wear. Bodies that wear the same share these; one with other places for clothes has sections under keys of their own. */
  readonly wears: readonly Section[];
  /** What it holds things in, the one it fights with first; none for a body that holds nothing. */
  readonly grips: readonly Grip[];
  /** Its moves with nothing there. */
  readonly moves: readonly FigureMove[];
  /** What it has on where its model is shown for itself, slot by slot: as little as hides none of its shape. The first of everything where not given. */
  readonly plain?: JsonObject;
  /** All bones: struck, it loses splinters, not blood. */
  readonly fleshless?: boolean;
}

/** What a person is, of flesh or bare bones. */
const PERSON = { regions: PEOPLES_REGIONS, wears: PEOPLES_WEAR, grips: HANDS, moves: EMPTY_HANDED } satisfies Partial<Body>;
const HUMAN = { ...PERSON, under: "Human", stout: true, colour: { key: "skin", label: "Skin colour", blank: "#d9b9a0" }, plain: { clothes: { main: "tunic", legs: "trousers" } } } satisfies Partial<Body>;

/** The bodies there are, a new figure's first. */
export const BODIES: readonly Body[] = [
  { ...HUMAN, id: "woman", label: "Woman" },
  { ...HUMAN, id: "man", label: "Man" },
  { ...PERSON, id: SKELETON, label: "Skeleton", stout: false, fleshless: true, colour: { key: "bone", label: "Bone colour", blank: "#d6c69e" } },
];

/** A model figures are dressed on, as the editor lists it: every build of it, or the one body it is. */
export interface DressedModel extends Option {
  readonly bodies: readonly Body[];
}

/** The models these bodies are, in their order. */
export function modelsOf(bodies: readonly Body[]): readonly DressedModel[] {
  const labels = [...new Set(bodies.map(modelOf))];
  return labels.map((label) => ({ id: slug(label), label, bodies: bodies.filter((body) => modelOf(body) === label) }));
}

const modelOf = ({ under, label }: Body): string => under ?? label;

/** The body a figure's record names; the first where it names none there is. */
export function bodyOf(figure: JsonObject, bodies: readonly Body[] = BODIES): Body {
  const [first] = bodies;
  if (!first) throw new Error("There is no body to dress");
  return bodies.find((body) => body.id === textOf(objectAt(figure, "body")["build"])) ?? first;
}

/** What a figure holds where it fights with it, which says what moves it makes; nothing where that is empty. */
export function heldInUse(figure: JsonObject, bodies?: readonly Body[]): string {
  const [fights] = bodyOf(figure, bodies).grips;
  return fights ? textOf(objectAt(figure, "hands")[fights.key]) : "";
}

/** The same figure with nothing in its grip but this, where it fights with it. */
export function holdingOnly(figure: JsonObject, part: string | null): JsonObject {
  const [fights] = bodyOf(figure).grips;
  return { ...figure, hands: fights ? { [fights.key]: part } : {} };
}
