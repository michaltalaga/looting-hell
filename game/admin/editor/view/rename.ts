import { textOf } from "../json.ts";
import type { Path } from "../paths.ts";
import type { TextField } from "../schema.ts";
import { button, h } from "./dom.ts";
import { setValue, valueAt } from "./editTarget.ts";
import type { EditTarget } from "./editTarget.ts";

/**
 * A quiet button that turns into a box for the name and back, so a page isn't headed by a name and a field
 * that repeats it. Each letter goes into the record at once; Escape, or leaving the box empty, brings the old name back.
 */
export function renameButton(field: TextField, target: EditTarget, path: Path, onName: (name: string) => void): HTMLElement {
  const place = h("span", { className: "rename" });
  const nameNow = () => textOf(valueAt(target, path));
  const start = () => {
    const before = nameNow();
    const input = h("input", { attrs: { type: "text", "aria-label": field.label } });
    input.value = before;
    const rename = (name: string) => {
      setValue(target, path, name);
      onName(name);
    };
    // Taking the box off the page takes its focus too, which would end it twice.
    let ended = false;
    const end = () => {
      if (ended) return;
      ended = true;
      if (nameNow().trim() === "") rename(before);
      rest();
    };
    input.addEventListener("input", () => rename(input.value));
    input.addEventListener("blur", end);
    input.addEventListener("keydown", (event) => {
      const { key } = event as KeyboardEvent;
      if (key === "Escape") rename(before);
      if (key === "Escape" || key === "Enter") end();
    });
    place.replaceChildren(input);
    place.classList.add("renaming");
    input.focus();
    input.select();
  };
  const rest = () => {
    place.classList.remove("renaming");
    place.replaceChildren(button("Rename", start, { className: "quiet" }));
  };
  rest();
  return place;
}

/** A page's heading: the name of the record, or of the item at the path, and where it can be changed, the button that does. */
export function heading(name: string, field: TextField | null, target: EditTarget, path: Path = []): HTMLElement {
  const title = h("h2", { className: "view-title" }, name);
  return h("div", { className: "heading" }, title, field && renameButton(field, target, [...path, field.key], (text) => (title.textContent = text)));
}
