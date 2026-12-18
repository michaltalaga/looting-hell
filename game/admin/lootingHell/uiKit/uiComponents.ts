import { uniqueId } from "../../editor/ids.ts";
import { idOf, isJsonObject, textOf } from "../../editor/json.ts";
import type { Json } from "../../editor/json.ts";
import type { Collection, Option } from "../../editor/schema.ts";

/**
 * How a piece is fitted to the size a screen wants: cut into nine parts whose corners stay and whose
 * edges and middle repeat (frames, buttons), scaled as a whole (a round token), or always drawn at its
 * own size (a cursor).
 */
export type Scaling = "nine-slice" | "whole" | "fixed";
/** The outline a piece is drawn in. */
export type Shape = "rectangle" | "rounded" | "circle";
/** The looks a piece has besides its own, each made from it, such as a button under the pointer. */
export type PieceState = "hover" | "pressed" | "disabled";

export const SCALINGS: readonly (Option & { readonly id: Scaling })[] = [
  { id: "nine-slice", label: "Nine parts: corners stay, edges and middle repeat" },
  { id: "whole", label: "Scaled as a whole" },
  { id: "fixed", label: "Always its own size" },
];

export const SHAPES: readonly (Option & { readonly id: Shape })[] = [
  { id: "rectangle", label: "Rectangle" },
  { id: "rounded", label: "Rounded rectangle" },
  { id: "circle", label: "Circle" },
];

export const PIECE_STATES: readonly (Option & { readonly id: PieceState })[] = [
  { id: "hover", label: "Under the pointer" },
  { id: "pressed", label: "Pressed" },
  { id: "disabled", label: "Can't be used" },
];

/** One generic piece of the game's interface, such as a window frame, that every art theme draws in its own style. */
export interface UiComponent {
  readonly id: string;
  /** What it is, as the AI is told, such as "a window frame around a panel of text". */
  readonly description: string;
  readonly scaling: Scaling;
  readonly shape: Shape;
  /** The size it is made at, in pixels. */
  readonly width: number;
  readonly height: number;
  /** For nine parts: how far in from each side the corners and edges reach, in pixels. */
  readonly border: number;
  readonly states: readonly PieceState[];
}

/** The largest piece made, in pixels on a side: a window's frame is cut into parts and repeated, so it never needs more. */
const MAX_PIXELS = 1024;
const MIN_PIXELS = 16;
const MIN_BORDER = 2;
const BLANK_SIZE = 256;
const BLANK_BORDER = 48;

/** The UI components collection's id. */
export const UI_COMPONENTS_ID = "ui-components";

/**
 * The catalogue of generic, unstyled pieces, such as a button or a window frame: a new one marks every
 * warband's kit as missing it. Pieces are added with the game code that uses them, not in the editor, and
 * how each is made (its size, how it stretches) is set there too, so the editor folds that away.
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
      { kind: "text", key: "description", label: "What it is", long: true },
      { kind: "text", key: "id", label: "Id", readOnly: true, advanced: true },
      { kind: "choice", key: "scaling", label: "How it fits any size", options: SCALINGS, advanced: true },
      { kind: "choice", key: "shape", label: "Outline", options: SHAPES, advanced: true },
      { kind: "number", key: "width", label: "Width (pixels)", min: MIN_PIXELS, max: MAX_PIXELS, advanced: true },
      { kind: "number", key: "height", label: "Height (pixels)", min: MIN_PIXELS, max: MAX_PIXELS, advanced: true },
      { kind: "number", key: "border", label: "Corner and edge size (pixels)", min: MIN_BORDER, max: MAX_PIXELS / 2, shownWhen: { key: "scaling", is: ["nine-slice"] }, advanced: true },
      { kind: "group", key: "states", label: "Other looks", fields: PIECE_STATES.map((state) => ({ kind: "boolean", key: state.id, label: state.label })), advanced: true },
    ],
    blank: (existing, name) => ({
      id: uniqueId(name, existing.map(idOf)),
      name,
      description: "",
      scaling: "nine-slice",
      shape: "rectangle",
      width: BLANK_SIZE,
      height: BLANK_SIZE,
      border: BLANK_BORDER,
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
  const border = scaling === "nine-slice" ? whole(record["border"], MIN_BORDER, Math.floor((Math.min(width, height) - 1) / 2), "corner and edge size") : 0;
  const states = isJsonObject(record["states"]) ? record["states"] : {};
  const description = textOf(record["description"]).trim();
  if (!description) throw new Error("Say what the component is first");
  return {
    id: idOf(record),
    description,
    scaling,
    shape: optionOf(SHAPES, record["shape"], "outline"),
    width,
    height,
    border,
    states: PIECE_STATES.map((state) => state.id).filter((state) => states[state] === true),
  };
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
