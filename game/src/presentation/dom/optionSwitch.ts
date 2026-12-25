import { el } from "./elements";
import "./optionSwitch.css";

/** One of a few things to have, such as a view of the camp. */
export interface SwitchOption {
  readonly id: string;
  readonly name: string;
}

/** A few options side by side in one frame, the one had now lit; a click changes to another. */
export function optionSwitch(label: string, options: readonly SwitchOption[], chosen: string, choose: (id: string) => void): HTMLElement {
  return el(
    "div",
    { className: "option-switch", attrs: { role: "group", "aria-label": label } },
    ...options.map(({ id, name }) => el("button", { attrs: { type: "button", "aria-pressed": String(id === chosen), "data-option": id, "data-focus": `option:${id}` }, onClick: () => choose(id) }, name)),
  );
}

/** Lights another option of a switch already shown. */
export function markChosen(optionSwitch: HTMLElement, chosen: string): void {
  for (const button of optionSwitch.querySelectorAll<HTMLElement>("[data-option]")) button.setAttribute("aria-pressed", String(button.dataset["option"] === chosen));
}
