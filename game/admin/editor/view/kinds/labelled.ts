import { h } from "../dom.ts";

/** An input under its label. */
export function labelled(label: string, input: HTMLElement, className = "field"): HTMLElement {
  return h("label", { className }, h("span", { className: "label" }, label), input);
}

/**
 * Several controls under one title, such as chips each with its button. Not a label: a click on a label
 * presses the first control in it, which would take out the first chip.
 */
export function titled(title: string, controls: HTMLElement, className: string): HTMLElement {
  return h("div", { className }, h("span", { className: "label" }, title), controls);
}
