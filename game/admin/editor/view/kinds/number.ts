import { isJsonObject, textOf } from "../../json.ts";
import type { Path } from "../../paths.ts";
import type { NumberField } from "../../schema.ts";
import { button, h } from "../dom.ts";
import { followValue, followWhileShown, setValue, valueAt } from "../editTarget.ts";
import type { EditTarget } from "../editTarget.ts";
import type { FieldKind } from "./fieldKind.ts";
import { labelled } from "./labelled.ts";

/** A number typed in, or slid between two ends, with a value suggested beside it where the field works one out. */
export const NUMBER: FieldKind<NumberField> = {
  blank: ({ min, max }) => Math.min(Math.max(0, min), max),
  editor: (field, { target, path }) => {
    if (field.slider) return slider(field, field.slider, target, path);
    return field.suggest ? suggestedNumber(field, field.suggest, target, path) : labelled(field.label, numberInput(field, target, path));
  },
  input: numberInput,
  greatestFirst: true,
};

function numberInput(field: NumberField, target: EditTarget, path: Path): HTMLInputElement {
  const step = field.step ?? 1;
  const input = h("input", { className: "num", attrs: { type: "number", min: String(field.min), max: String(field.max), step: String(step) } });
  input.value = textOf(valueAt(target, path), String(field.min));
  input.addEventListener("input", () => {
    const typed = Number(input.value);
    if (input.value.trim() !== "" && Number.isFinite(typed)) setValue(target, path, clamp(roundedTo(typed, step), field));
  });
  input.addEventListener("change", () => {
    input.value = textOf(valueAt(target, path), String(field.min));
  });
  followValue(input, target, path, (value) => (input.value = textOf(value, String(field.min))));
  return input;
}

/** The multiple of the step nearest the value, without the float noise of the division (0.30000000000000004). */
function roundedTo(value: number, step: number): number {
  const decimals = (String(step).split(".")[1] ?? "").length;
  return Number((Math.round(value / step) * step).toFixed(decimals));
}

/** The value kept between the field's ends. */
function clamp(value: number, field: NumberField): number {
  return Math.min(field.max, Math.max(field.min, value));
}

/**
 * A number with a suggested value beside it where it holds another, worked out again after every edit, and a
 * button that puts the suggestion in. The suggestion line sits outside the label, so a click on the label never presses it.
 */
function suggestedNumber(field: NumberField, suggest: NonNullable<NumberField["suggest"]>, target: EditTarget, path: Path): HTMLElement {
  const input = numberInput(field, target, path);
  const words = h("span", { className: "suggestion-words" });
  const use = button("Use", () => {
    setValue(target, path, clamp(suggested(), field));
    input.value = textOf(valueAt(target, path));
    show();
  }, { className: "small", attrs: { "aria-label": `Use the suggested ${field.label.toLowerCase()}` } });
  const line = h("span", { className: "suggestion", attrs: { "data-testid": `suggested-${field.key}` } }, words, use);
  const suggested = () => {
    const holder = valueAt(target, path.slice(0, -1));
    return suggest(isJsonObject(holder) ? holder : {}, target.workspace.snapshot());
  };
  const show = () => {
    const value = suggested();
    words.textContent = `Suggested ${value}`;
    line.hidden = valueAt(target, path) === value;
  };
  show();
  followWhileShown(line, target, show);
  return h("div", { className: "suggested-field" }, labelled(field.label, input), line);
}

/** A number slid between two named ends. */
function slider(field: NumberField, ends: NonNullable<NumberField["slider"]>, target: EditTarget, path: Path): HTMLElement {
  const input = h("input", { attrs: { type: "range", min: String(field.min), max: String(field.max), step: String(field.step ?? 1), "aria-label": field.label } });
  input.value = textOf(valueAt(target, path), String(field.min));
  input.addEventListener("input", () => setValue(target, path, clamp(Number(input.value), field)));
  followValue(input, target, path, (value) => (input.value = textOf(value, String(field.min))));
  return labelled(field.label, h("span", { className: "slider" }, h("span", {}, ends.low), input, h("span", {}, ends.high)), "field slider-field");
}
