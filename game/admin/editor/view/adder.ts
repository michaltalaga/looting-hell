import { button, h } from "./dom.ts";

/** A name box and a button that adds an item of that name. */
export function adder(itemLabel: string, onAdd: (name: string) => void): HTMLElement {
  const input = h("input", { attrs: { type: "text", placeholder: `New ${itemLabel}`, "aria-label": `Name of the new ${itemLabel}` } });
  const add = () => {
    const name = input.value.trim();
    if (name) onAdd(name);
  };
  input.addEventListener("keydown", (event) => {
    if ((event as KeyboardEvent).key === "Enter") add();
  });
  return h("div", { className: "adder" }, input, button("Add", add, { className: "small", attrs: { "aria-label": `Add the new ${itemLabel}` } }));
}
