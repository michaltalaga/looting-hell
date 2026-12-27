import { el } from "./elements";
import "./debugChoices.css";

/** One of the things debug mode lets a tester pick: the button that picks it, and whether it is picked; without that, one that has something done. */
export interface DebugChoice {
  readonly button: HTMLButtonElement;
  readonly isOn?: boolean;
}

/** Things to pick side by side, those picked lit. */
export function debugChoices(choices: readonly DebugChoice[]): HTMLElement {
  for (const { button, isOn } of choices) {
    button.className = "debug-choice";
    if (isOn !== undefined) button.setAttribute("aria-pressed", String(isOn));
  }
  return el("div", { className: "debug-choices" }, ...choices.map(({ button }) => button));
}
