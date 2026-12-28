import { isColour } from "../../../src/presentation/picture.ts";
import { uniqueId } from "../../editor/ids.ts";
import { idOf, isJsonObject, textOf } from "../../editor/json.ts";
import type { Json } from "../../editor/json.ts";
import type { Collection, Option } from "../../editor/schema.ts";
import { MATERIALS } from "./uiLook.ts";
import type { Material } from "./uiLook.ts";

/**
 * How a piece is fitted to the size a screen wants: cut into nine parts whose corners stay and whose
 * edges and middle stretch (frames, buttons), scaled as a whole (a round token), or always drawn at its
 * own size (a cursor).
 */
export type Scaling = "nine-slice" | "whole" | "fixed";
/** A piece's outline, in its plain sketch. */
export type Shape = "rectangle" | "circle" | "arrow" | "hand" | "sword" | "crosshair";
/** The looks a piece has besides its own, each made from it, such as a button under the pointer. */
export type PieceState = "hover" | "pressed" | "disabled";

export const SCALINGS: readonly (Option & { readonly id: Scaling })[] = [
  { id: "nine-slice", label: "Nine parts: corners stay, edges and middle stretch" },
  { id: "whole", label: "Scaled as a whole" },
  { id: "fixed", label: "Always its own size" },
];

export const SHAPES: readonly (Option & { readonly id: Shape })[] = [
  { id: "rectangle", label: "Rectangle" },
  { id: "circle", label: "Circle" },
  { id: "arrow", label: "Arrow" },
  { id: "hand", label: "Hand" },
  { id: "sword", label: "Sword" },
  { id: "crosshair", label: "Crosshair" },
];

export const PIECE_STATES: readonly (Option & { readonly id: PieceState })[] = [
  { id: "hover", label: "Under the pointer" },
  { id: "pressed", label: "Pressed" },
  { id: "disabled", label: "Can't be used" },
];

/** Whether it is laid round what it points at: it points with its middle, through which that is seen. */
export const isLaidRound = ({ shape }: Pick<UiComponent, "shape">): boolean => shape === "crosshair";

/** One generic piece of the game's interface, such as a window, that every warband has made of its own materials. */
export interface UiComponent {
  readonly id: string;
  /** Its shape, as the AI is told, such as "an upright rectangle a little taller than wide". */
  readonly description: string;
  /** Which of a warband's materials it is made of. */
  readonly madeOf: Material;
  readonly scaling: Scaling;
  readonly shape: Shape;
  /** The size it is made at, in pixels, near the middle of the sizes the screens use it at, so it is never stretched far. */
  readonly width: number;
  readonly height: number;
  /** For nine parts: the size of its corners, in pixels, what is fixed in them (a nail, a rivet) whole inside. */
  readonly cornerWidth: number;
  readonly cornerHeight: number;
  /** How far it reaches past the edge of what wears it, in pixels, so a torn edge never leaves a gap. */
  readonly reach: number;
  /** The colour it is dyed, as `#rrggbb`, where its colour says something the same for every warband, as a button's does; null to keep its material's own. What points at things isn't dyed but lights up in it, in gold without one. */
  readonly dye: string | null;
  readonly states: readonly PieceState[];
}

/** The largest piece made, in pixels on a side: a window's frame is cut into parts and repeated, so it never needs more. */
const MAX_PIXELS = 1024;
const MIN_PIXELS = 16;
const MIN_CORNER = 2;
const MAX_REACH = 64;
const BLANK_SIZE = 256;
const BLANK_CORNER = 48;
const BLANK_REACH = 8;

/** The UI components collection's id. */
export const UI_COMPONENTS_ID = "ui-components";

/**
 * The catalogue of generic, unstyled pieces, such as a button or a window frame: a new one marks every
 * warband's kit as missing it. Pieces are added with the game code that uses them, not in the editor, and
 * how each is made (the shape the AI is told, its size, how it stretches) is set there too: the editor
 * shows only its name and its plain sketch.
 */
export const UI_COMPONENTS: Collection = {
  id: UI_COMPONENTS_ID,
  label: "UI components",
  itemLabel: "UI component",
  canAdd: false,
  schema: {
    titleKey: "name",
    fields: [
      { kind: "text", key: "name", label: "Name" },
      { kind: "text", key: "id", label: "Id", hidden: true },
      { kind: "text", key: "description", label: "The shape the AI is told", hidden: true },
      { kind: "choice", key: "madeOf", label: "Made of", options: MATERIALS, hidden: true },
      { kind: "choice", key: "scaling", label: "How it fits any size", options: SCALINGS, hidden: true },
      { kind: "choice", key: "shape", label: "Outline", options: SHAPES, hidden: true },
      { kind: "number", key: "width", label: "Width (pixels)", min: MIN_PIXELS, max: MAX_PIXELS, hidden: true },
      { kind: "number", key: "height", label: "Height (pixels)", min: MIN_PIXELS, max: MAX_PIXELS, hidden: true },
      { kind: "number", key: "cornerWidth", label: "Corner width (pixels)", min: MIN_CORNER, max: MAX_PIXELS / 2, hidden: true },
      { kind: "number", key: "cornerHeight", label: "Corner height (pixels)", min: MIN_CORNER, max: MAX_PIXELS / 2, hidden: true },
      { kind: "number", key: "reach", label: "Reaches past the edge (pixels)", min: 0, max: MAX_REACH, hidden: true },
      { kind: "text", key: "dye", label: "Dyed (as #rrggbb)", hidden: true },
      { kind: "group", key: "states", label: "Other looks", fields: PIECE_STATES.map((state) => ({ kind: "boolean", key: state.id, label: state.label })), hidden: true },
    ],
    blank: (existing, name) => ({
      id: uniqueId(name, existing.map(idOf)),
      name,
      description: "",
      madeOf: "sheet",
      scaling: "nine-slice",
      shape: "rectangle",
      width: BLANK_SIZE,
      height: BLANK_SIZE,
      cornerWidth: BLANK_CORNER,
      cornerHeight: BLANK_CORNER,
      reach: BLANK_REACH,
      states: Object.fromEntries(PIECE_STATES.map((state) => [state.id, false])),
    }),
  },
};

/** A component as its record holds it, checked: a record that can't be made says why. */
export function uiComponentOf(record: Json): UiComponent {
  if (!isJsonObject(record)) throw new Error("A UI component must be an object");
  const scaling = optionOf(SCALINGS, record["scaling"], "how it fits any size");
  const width = whole(record["width"], MIN_PIXELS, MAX_PIXELS, "width");
  const height = whole(record["height"], MIN_PIXELS, MAX_PIXELS, "height");
  const corner = (key: "cornerWidth" | "cornerHeight", side: number) => (scaling === "nine-slice" ? whole(record[key], MIN_CORNER, Math.floor((side - 1) / 2), "corner size") : 0);
  const states = isJsonObject(record["states"]) ? record["states"] : {};
  const description = textOf(record["description"]).trim();
  if (!description) throw new Error("Say what the component is first");
  return {
    id: idOf(record),
    description,
    madeOf: optionOf(MATERIALS, record["madeOf"], "material"),
    scaling,
    shape: optionOf(SHAPES, record["shape"], "outline"),
    width,
    height,
    cornerWidth: corner("cornerWidth", width),
    cornerHeight: corner("cornerHeight", height),
    reach: whole(record["reach"], 0, MAX_REACH, "reach"),
    dye: dyeOf(record["dye"]),
    states: PIECE_STATES.map((state) => state.id).filter((state) => states[state] === true),
  };
}

function dyeOf(value: Json | undefined): string | null {
  const dye = textOf(value).trim();
  if (!dye) return null;
  if (!isColour(dye)) throw new Error("The component's dye must be a colour as #rrggbb");
  return dye;
}

function optionOf<T extends string>(options: readonly (Option & { readonly id: T })[], value: Json | undefined, what: string): T {
  const option = options.find((candidate) => candidate.id === value);
  if (!option) throw new Error(`Choose the component's ${what} first`);
  return option.id;
}

function whole(value: Json | undefined, min: number, max: number, what: string): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < min || value > max) throw new Error(`The component's ${what} must be a whole number from ${min} to ${max}`);
  return value;
}
