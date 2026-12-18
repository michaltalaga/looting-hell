import { uniqueId } from "../../editor/ids.ts";
import { idOf, isJsonObject, textOf } from "../../editor/json.ts";
import type { Json, JsonObject } from "../../editor/json.ts";
import type { Collection, Field } from "../../editor/schema.ts";

/** One number of a garment's sewing pattern, as the pipeline's pattern.py takes it. */
interface PatternNumber {
  readonly key: string;
  readonly label: string;
  readonly min: number;
  readonly max: number;
  readonly step: number;
  readonly blank: number;
}

const PERCENT = 1;
const HALF_CM = 0.5;
const TWENTIETH = 0.05;

/** The numbers a dress's pattern is cut from, besides the body's own measurements, in centimetres and percent. A new one is a line here and in pattern.py. */
const PATTERN_NUMBERS: readonly PatternNumber[] = [
  { key: "easeBust", label: "Room at bust (%)", min: 0, max: 100, step: PERCENT, blank: 12 },
  { key: "easeWaist", label: "Room at waist (%)", min: 0, max: 100, step: PERCENT, blank: 18 },
  { key: "easeHip", label: "Room at hips (%)", min: 0, max: 100, step: PERCENT, blank: 14 },
  { key: "flare", label: "Hem width (× hips)", min: 1, max: 3, step: TWENTIETH, blank: 1.7 },
  { key: "hemAboveFloor", label: "Hem off floor (cm)", min: 0, max: 120, step: HALF_CM, blank: 9 },
  { key: "neckWidth", label: "Neck wider (cm)", min: 0, max: 20, step: HALF_CM, blank: 3.5 },
  { key: "neckFrontDepth", label: "Neck depth, front (cm)", min: 0, max: 30, step: HALF_CM, blank: 11 },
  { key: "neckBackDepth", label: "Neck depth, back (cm)", min: 0, max: 30, step: HALF_CM, blank: 3 },
  { key: "armholeScoop", label: "Armhole scoop (cm)", min: 0, max: 8, step: HALF_CM, blank: 3 },
  { key: "sleeveLength", label: "Sleeve (% to elbow)", min: 20, max: 120, step: PERCENT, blank: 100 },
  { key: "sleeveEase", label: "Room round arm (%)", min: 0, max: 100, step: PERCENT, blank: 35 },
];

const PATTERN: Field = {
  kind: "group",
  key: "pattern",
  label: "Sewing pattern",
  advanced: true,
  fields: PATTERN_NUMBERS.map((number): Field => ({ kind: "number", key: number.key, label: number.label, min: number.min, max: number.max, step: number.step })),
};

/**
 * Clothes sewn from a pattern: cut to each body from its measurements, sewn onto it and draped by a cloth
 * simulation when a fighter is made. A garment is written with the code that needs it, its pattern's numbers
 * by an LLM from its description, so the editor shows what it is and keeps the numbers under Advanced.
 */
export const GARMENTS: Collection = {
  id: "garments",
  label: "Garments",
  itemLabel: "garment",
  canAdd: false,
  schema: {
    titleKey: "name",
    fields: [
      { kind: "text", key: "id", label: "Id", hidden: true },
      { kind: "text", key: "name", label: "Name" },
      { kind: "text", key: "description", label: "What it is", long: true },
      PATTERN,
    ],
    blank: (existing, name) => ({ id: uniqueId(name, existing.map(idOf)), name, description: "", pattern: Object.fromEntries(PATTERN_NUMBERS.map((number) => [number.key, number.blank])) }),
  },
};

/** A garment's pattern as the pipeline takes it, checked: one that can't be cut says why. */
export function garmentPattern(record: JsonObject): JsonObject {
  const pattern = isJsonObject(record["pattern"]) ? record["pattern"] : {};
  const checked: Record<string, Json> = {};
  for (const number of PATTERN_NUMBERS) {
    const value = pattern[number.key];
    if (typeof value !== "number" || value < number.min || value > number.max) throw new RangeError(`${textOf(record["name"], idOf(record))}: "${number.label}" must be a number from ${number.min} to ${number.max}`);
    checked[number.key] = value;
  }
  return checked;
}
