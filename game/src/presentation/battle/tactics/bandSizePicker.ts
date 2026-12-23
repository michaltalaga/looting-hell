import { el } from "../../dom/elements";

/** Links to the same battle with other numbers of fighters a side, the one being fought marked. */
export function bandSizePicker(sizes: readonly number[], chosen: number): HTMLElement {
  return el(
    "nav",
    { className: "band-sizes", attrs: { "aria-label": "Fighters a side" } },
    el("span", { className: "band-sizes-label" }, "A side"),
    ...sizes.map((size) => el("a", { className: "band-size", attrs: { href: `?fighters=${size}`, ...(size === chosen ? { "aria-current": "page" } : {}) } }, String(size))),
  );
}
