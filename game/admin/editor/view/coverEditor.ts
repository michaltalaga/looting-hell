import { asArray, textOf } from "../json.ts";
import type { ColorsField, FileField, RecordSchema } from "../schema.ts";
import { h } from "./dom.ts";
import { valueAt } from "./editTarget.ts";
import type { EditTarget } from "./editTarget.ts";
import { filePicker } from "./fileInputs.ts";
import { foldable } from "./foldable.ts";
import { sectionKey, sectionsOf } from "./folds.ts";

/**
 * A record's main picture, such as a warband's concept art: big, or while there is none, a place to put one.
 * Under it are the colours taken from it, and folded with them everything else that puts one there: how it
 * was drawn, drafts to pick from, and once there is one, a file to put in its place.
 */
export function coverEditor(field: FileField, schema: RecordSchema, target: EditTarget, ...changes: (HTMLElement | null)[]): HTMLElement {
  const value = valueAt(target, [field.key]);
  const current = typeof value === "string" && value ? value : null;
  const files = target.files ?? null;
  const what = field.label.toLowerCase();
  const status = h("span", { className: "file-status", attrs: { role: "status" } });
  const upload = h("div", { className: "cover-upload" }, h("label", { className: "button-like" }, "Upload a picture", filePicker(field, target, [field.key], status)), status);
  const picture = current && files
    ? h("a", { className: "cover-picture", attrs: { href: files.url(current), target: "_blank", title: "Opens it full size" } }, h("img", { attrs: { src: files.url(current), alt: field.label } }))
    : h("div", { className: "cover-picture none" }, h("span", {}, `No ${what} yet`), upload);
  const colours = schema.fields.find((candidate): candidate is ColorsField => candidate.kind === "colors" && candidate.fromPicture?.key === field.key);
  const change = foldable(sectionKey(target, [], "change-cover"), sectionsOf(target), false, "cover-change", [current ? `Change the ${what}` : "Draw it from a prompt", swatches(colours, target)], current ? upload : null, ...changes);
  return h("section", { className: "cover", attrs: { "data-cover": field.key } }, picture, change);
}

function swatches(colours: ColorsField | undefined, target: EditTarget): HTMLElement {
  const taken = colours ? asArray(valueAt(target, [colours.key])).map((colour) => textOf(colour)) : [];
  return h("span", { className: "swatches", attrs: { "data-testid": `colours-${colours?.key ?? ""}`, title: "The colours taken from the picture" } }, ...taken.map((colour) => h("span", { className: "swatch", attrs: { style: `background:${colour}`, title: colour } })));
}
