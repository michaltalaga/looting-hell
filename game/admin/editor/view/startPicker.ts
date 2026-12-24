import type { JsonObject } from "../json.ts";
import type { Path } from "../paths.ts";
import type { ItemStarts, Option } from "../schema.ts";
import { h } from "./dom.ts";
import { recordOf } from "./editTarget.ts";
import type { EditTarget } from "./editTarget.ts";
import { select } from "./valueInputs.ts";

/** What adds an item to a list by picking what it starts as: by its picture, behind a button, where there are pictures, or else from a list. */
export function startPicker(itemLabel: string, starts: ItemStarts, existing: () => readonly JsonObject[], target: EditTarget, path: Path, add: (item: JsonObject) => void): HTMLElement {
  const { workspace } = target;
  const record = () => recordOf(target) ?? {};
  const options = starts.from(record(), workspace.snapshot());
  const itemOf = (start: Option) => starts.item(start, existing(), record(), workspace.snapshot());
  const label = `Add ${itemLabel}`;
  if (!starts.pictured) {
    const picker = select(options, "", (id) => options.filter((start) => start.id === id).forEach((start) => add(itemOf(start))), `+ ${label}`);
    picker.setAttribute("aria-label", label);
    return h("div", { className: "adder" }, picker);
  }
  const cards = h("div", { className: "start-cards", attrs: { role: "group", "aria-label": `What the new ${itemLabel} is` } });
  const toggle = h("button", { className: "small", attrs: { type: "button", "aria-expanded": "false" }, on: { click: () => turn(cards.hidden === true) } }, `+ ${label}`);
  const turn = (isOpen: boolean) => {
    cards.hidden = !isOpen;
    toggle.setAttribute("aria-expanded", String(isOpen));
    // Pictures are taken once somebody looks for them, and again if the list is opened again: they are kept by who takes them.
    if (!isOpen) return;
    cards.replaceChildren(...options.map((start) => startCard(start.label, target.pictureOf?.(path, itemOf(start)) ?? null, () => add(itemOf(start)))));
    cards.scrollIntoView?.({ block: "nearest" });
  };
  cards.hidden = true;
  return h("div", { className: "adder start-adder" }, toggle, cards);
}

/** A thing to start as: its picture, once it is taken, over its name. */
function startCard(name: string, picture: Promise<string | null> | null, pick: () => void): HTMLElement {
  const frame = h("span", { className: "start-picture" });
  void picture?.then((url) => url && frame.replaceChildren(h("img", { attrs: { src: url, alt: "" } })));
  return h("button", { className: "start-card", attrs: { type: "button" }, on: { click: pick } }, frame, h("span", {}, name));
}
