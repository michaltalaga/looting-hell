import { asArray, textOf } from "../../json.ts";
import type { Json } from "../../json.ts";
import type { Path } from "../../paths.ts";
import type { ColorField, ColorsField } from "../../schema.ts";
import { button, h } from "../dom.ts";
import { followValue, setValue, valueAt } from "../editTarget.ts";
import type { EditTarget } from "../editTarget.ts";
import type { FieldKind } from "./fieldKind.ts";
import { labelled, titled } from "./labelled.ts";

/** What a colour picker starts at before a colour is chosen. */
const DEFAULT_COLOR = "#808080";

/** One colour. */
export const COLOR: FieldKind<ColorField> = {
  blank: () => null,
  editor: (field, { target, path }) => labelled(field.label, colorInput(field, target, path), "color-field"),
  input: colorInput,
};

/** Several, such as a palette. */
export const COLORS: FieldKind<ColorsField> = {
  blank: () => [],
  editor: (field, { target, path }) => titled(field.label, colorsEditor(field, target, path), "chips-field"),
};

/** A colour picker, and for an optional colour a box that turns it on and off. */
function colorInput(field: ColorField, target: EditTarget, path: Path): HTMLElement {
  const shown = (stored: Json | undefined) => (stored === undefined ? field.unset : stored);
  const value = shown(valueAt(target, path));
  const picker = h("input", { attrs: { type: "color", "aria-label": field.label, title: field.label } });
  picker.value = typeof value === "string" ? value : DEFAULT_COLOR;
  picker.addEventListener("input", () => setValue(target, path, picker.value));
  followValue(picker, target, path, (stored) => (picker.value = textOf(shown(stored), picker.value)));
  if (!field.optional) return picker;
  const on = h("input", { attrs: { type: "checkbox", "aria-label": `Has ${field.label}` } });
  on.checked = typeof value === "string";
  picker.disabled = !on.checked;
  on.addEventListener("change", () => {
    picker.disabled = !on.checked;
    setValue(target, path, on.checked ? picker.value : null);
  });
  followValue(on, target, path, (stored) => (picker.disabled = !(on.checked = typeof shown(stored) === "string")));
  return h("span", { className: "color-pair" }, on, picker);
}

/** Colours side by side, each with its picker and a button that takes it out, and one that adds another. */
function colorsEditor(field: ColorsField, target: EditTarget, path: Path): HTMLElement {
  const colors = () => asArray(valueAt(target, path)).map((value) => textOf(value, DEFAULT_COLOR));
  const host = h("span", { className: "chips" });
  const draw = () => {
    const swatches = colors().map((color, index) => {
      const picker = h("input", { attrs: { type: "color", "aria-label": `${field.label} ${index + 1}` } });
      picker.value = color;
      picker.addEventListener("input", () => setValue(target, path, colors().map((old, at) => (at === index ? picker.value : old))));
      const remove = button("×", () => {
        setValue(target, path, colors().filter((_old, at) => at !== index));
        draw();
      }, { attrs: { "aria-label": `Take out ${field.label} ${index + 1}` } });
      return h("span", { className: "chip color-chip" }, picker, remove);
    });
    const add = button("+", () => {
      setValue(target, path, [...colors(), DEFAULT_COLOR]);
      draw();
    }, { attrs: { "aria-label": `Add to ${field.label}` } });
    host.replaceChildren(...swatches, add);
  };
  draw();
  return host;
}
