import { uniqueId } from "../../editor/ids.ts";
import { idOf } from "../../editor/json.ts";
import type { Json, JsonObject } from "../../editor/json.ts";
import type { Collection, Field } from "../../editor/schema.ts";

/**
 * A slider of a body, as the editor shows it, and how it turns into MPFB's settings: a macro (0 to 100
 * gives MPFB's 0 to 1), or a pair of targets (-100 to 100 gives the decreasing one's weight below 0 and
 * the increasing one's above it).
 */
interface BodySlider {
  readonly id: string;
  readonly label: string;
  readonly macro?: string;
  readonly targets?: { readonly decrease: readonly string[]; readonly increase: readonly string[] };
}

const PERCENT = 100;

/** The sliders a body has. A new one is a line here, with MPFB's macro or targets it moves. */
const SLIDERS: readonly BodySlider[] = [
  { id: "gender", label: "Woman · man", macro: "gender" },
  { id: "age", label: "Age", macro: "age" },
  { id: "muscle", label: "Muscle", macro: "muscle" },
  { id: "weight", label: "Weight", macro: "weight" },
  { id: "height", label: "Height", macro: "height" },
  { id: "legs", label: "Leg length", targets: { decrease: ["legs/upperlegs-height-decr.target.gz", "legs/lowerlegs-height-decr.target.gz"], increase: ["legs/upperlegs-height-incr.target.gz", "legs/lowerlegs-height-incr.target.gz"] } },
  { id: "shoulders", label: "Shoulder width", targets: { decrease: ["torso/measure-shoulder-dist-decr.target.gz"], increase: ["torso/measure-shoulder-dist-incr.target.gz"] } },
  { id: "neck", label: "Neck length", targets: { decrease: ["neck/measure-neck-height-decr.target.gz"], increase: ["neck/measure-neck-height-incr.target.gz"] } },
  { id: "forearms", label: "Forearm length", targets: { decrease: ["arms/measure-lowerarm-length-decr.target.gz"], increase: ["arms/measure-lowerarm-length-incr.target.gz"] } },
];

const sliderField = (slider: BodySlider): Field => ({ kind: "number", key: slider.id, label: slider.label, min: slider.macro ? 0 : -PERCENT, max: PERCENT });

/** What the pipeline's build_body.py makes a body from: its name, MPFB's macros, and targets with their weights. */
export function bodySpec(record: JsonObject): Json {
  const macros: Record<string, number> = {};
  const targets: Record<string, number> = {};
  for (const slider of SLIDERS) {
    const value = record[slider.id];
    if (typeof value !== "number") continue;
    if (slider.macro) macros[slider.macro] = value / PERCENT;
    else if (slider.targets && value !== 0) { for (const target of value < 0 ? slider.targets.decrease : slider.targets.increase) targets[target] = Math.abs(value) / PERCENT; }
  }
  return { name: idOf(record), macros, targets };
}

/** A body every fighter type of its build shares: a human made by MPFB from these sliders, cut into the parts a look shows. */
export const BODIES: Collection = {
  id: "bodies",
  label: "Bodies",
  itemLabel: "body",
  canAdd: true,
  made: { label: "3D model", madeFrom: (record) => ({ from: bodySpec(record) }) },
  schema: {
    titleKey: "name",
    fields: [{ kind: "text", key: "id", label: "Id", readOnly: true }, { kind: "text", key: "name", label: "Name" }, ...SLIDERS.map(sliderField)],
    blank: (existing, name) => ({ id: uniqueId(name, existing.map(idOf)), name, ...Object.fromEntries(SLIDERS.map((slider) => [slider.id, slider.macro ? PERCENT / 2 : 0])) }),
  },
};
