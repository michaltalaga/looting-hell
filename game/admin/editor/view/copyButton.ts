import { adder } from "./adder.ts";
import { button, h } from "./dom.ts";

/** The button that copies an item, and what tells it that the item is called otherwise now. */
export interface CopyButton {
  readonly element: HTMLElement;
  renamed(name: string): void;
}

/**
 * A quiet button that opens a box for the copy's name beside it, and shuts it again, as Escape does. A free name stands
 * in the box to be typed over, so the copy is one more press away for whoever has no name for it yet.
 */
export function copyButton(title: string, freeName: () => string, copyAs: (name: string) => void): CopyButton {
  let called = title;
  const place = h("span", { className: "copying" });
  const toggle = button("Copy", () => (place.hasChildNodes() ? close() : open()), { className: "quiet" });
  const open = () => {
    const box = adder(`copy of ${called}`, copyAs, freeName());
    box.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      close();
      toggle.focus();
    });
    place.replaceChildren(box);
    toggle.setAttribute("aria-expanded", "true");
    const input = box.querySelector("input");
    input?.focus();
    input?.select();
  };
  const close = () => {
    place.replaceChildren();
    toggle.setAttribute("aria-expanded", "false");
  };
  const renamed = (name: string) => {
    called = name;
    toggle.setAttribute("aria-label", `Copy ${name}`);
  };
  close();
  renamed(title);
  return { element: h("span", { className: "copy" }, place, toggle), renamed };
}
