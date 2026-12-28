import { h } from "./dom.ts";

const SVG = "http://www.w3.org/2000/svg";
/** A magnifying glass, in a square of 16. */
const LENS = { cx: "6.5", cy: "6.5", r: "4.5" };
const HANDLE = "M10 10 14.5 14.5";

/** A magnifying glass on an item's line, which shows the item in the panel beside the record; pressed while that is the one shown there. */
export function previewButton(title: string, show: () => void): HTMLButtonElement {
  return h("button", {
    className: "item-preview",
    attrs: { type: "button", "aria-label": `Preview ${title}`, "aria-pressed": "false" },
    tip: "Show in the preview",
    on: {
      click: (event) => {
        // It stands on a line that opens at a click: looking at an item doesn't open it.
        event.preventDefault();
        event.stopPropagation();
        show();
      },
    },
  }, magnifier());
}

function magnifier(): Element {
  const picture = document.createElementNS(SVG, "svg");
  picture.setAttribute("viewBox", "0 0 16 16");
  picture.setAttribute("aria-hidden", "true");
  const lens = document.createElementNS(SVG, "circle");
  for (const [name, value] of Object.entries(LENS)) lens.setAttribute(name, value);
  const handle = document.createElementNS(SVG, "path");
  handle.setAttribute("d", HANDLE);
  picture.append(lens, handle);
  return picture;
}
