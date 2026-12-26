import type { ActionModel, BadgeModel } from "../../application/view/viewModel";
import type { Intent } from "../../application/view/intent";
import { buttonClass } from "./button";
import type { ButtonMeaning } from "./button";
import { el } from "./el";
import { withGold } from "./goldText";
import { svgDrawing } from "./svgDrawing";

export { button } from "./button";
export { type Child, type ElementOptions, el } from "./el";

export type Emit = (intent: Intent) => void;

/** A stable key for an intent, so focus can be put back after a redraw. */
export function focusKey(intent: unknown): string {
  return JSON.stringify(intent);
}

/** Puts the keyboard's focus on what has this key in a part of the page, if anything there does. */
export function focusOn(part: HTMLElement, key: string): void {
  [...part.querySelectorAll<HTMLElement>("[data-focus]")].find((element) => element.getAttribute("data-focus") === key)?.focus();
}

/** A button for an action, in the colour of what it does. `also` are the classes of its place on the screen. */
export function actionButton<I = Intent>(action: ActionModel<I>, emit: (intent: I) => void, meaning: ButtonMeaning, also = ""): HTMLButtonElement {
  return bareActionButton(action, emit, buttonClass(meaning, also));
}

/** A button for an action, looking as its class says; a disabled one explains why in its title. */
export function bareActionButton<I = Intent>(action: ActionModel<I>, emit: (intent: I) => void, className = ""): HTMLButtonElement {
  const button = el(
    "button",
    {
      className,
      attrs: {
        type: "button",
        "data-focus": focusKey(action.intent),
        ...(action.reason && !action.enabled ? { title: action.reason } : {}),
      },
      onClick: () => emit(action.intent),
    },
    ...withGold(action.label),
  );
  button.disabled = !action.enabled;
  return button;
}

export function badge(model: BadgeModel): HTMLSpanElement {
  return el("span", { className: `badge tone-${model.tone}` }, ...withGold(model.text));
}

/** A decorative stroke icon from SVG path data. */
export function icon(paths: readonly string[], size = 22): SVGSVGElement {
  return svgDrawing(24, 24, paths, { width: String(size), height: String(size), fill: "none", stroke: "currentColor", "stroke-width": "1.7" });
}

/** Marks what debug mode offers. */
export const WRENCH_ICON = ["M14.7 6.3a4 4 0 0 0-5.3 5.3L3.5 17.5a2.1 2.1 0 0 0 3 3l5.9-5.9a4 4 0 0 0 5.3-5.3l-2.6 2.6-2.4-.6-.6-2.4z"];

export const HOURGLASS_ICON = ["M6 3h12", "M6 21h12", "M7 3v3c0 3 5 4.5 5 6s-5 3-5 6v3", "M17 3v3c0 3-5 4.5-5 6s5 3 5 6v3"];

export const ARROW_ICON = ["M5 12h14", "M13 6l6 6-6 6"];

export const JAW_ICON = [
  "M2 12C4 5 9 3 12 3s8 2 10 9",
  "M2 12c2 7 7 9 10 9s8-2 10-9",
  "M4 11l2 3 2-3 2 3 2-3 2 3 2-3 2 3 2-3",
];
