import type { Child, ElementOptions } from "./el";
import { el } from "./el";
import "./button.css";

/**
 * What a click on a button does, told by its colour alike on every screen (`docs/design/ui-kits.md`, "Buttons"):
 * `onward` leads on, to what the screen is for, and stands alone on it; `make` creates or mends something; `destroy`
 * loses something for good; `other` is all the rest, such as the way back.
 */
export type ButtonMeaning = "onward" | "make" | "destroy" | "other";

/** The classes of a button, for one that something else makes, such as a tray's. `also` are those of its place on the screen. */
export function buttonClass(meaning: ButtonMeaning, also = ""): string {
  return `button button-${meaning}${also ? ` ${also}` : ""}`;
}

/** A button of the game's interface. Every one is made here, but for what is clicked in the world, switches, and what only an admin is given. */
export function button(meaning: ButtonMeaning, { className, attrs, ...options }: ElementOptions, ...children: readonly Child[]): HTMLButtonElement {
  return el("button", { ...options, className: buttonClass(meaning, className), attrs: { type: "button", ...attrs } }, ...children);
}
