import { el } from "../../dom/elements";

/** Links to the same battle with other numbers of fighters a side, the one being fought marked; `addressOf` says where each leads. */
export function bandSizePicker(sizes: readonly number[], chosen: number, addressOf: (size: number) => string): HTMLElement {
  return el(
    "nav",
    { className: "band-sizes", attrs: { "aria-label": "Fighters a side" } },
    el("span", { className: "band-sizes-label" }, "A side"),
    ...sizes.map((size) => el("a", { className: "band-size", attrs: { href: addressOf(size), ...(size === chosen ? { "aria-current": "page" } : {}) } }, String(size))),
  );
}
