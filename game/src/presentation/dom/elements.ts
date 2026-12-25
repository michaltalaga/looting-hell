import type { ActionModel, BadgeModel } from "../../application/view/viewModel";
import type { Intent } from "../../application/view/intent";

export type Emit = (intent: Intent) => void;

export type Child = Node | string | null | undefined | false;

export interface ElementOptions {
  readonly className?: string;
  readonly attrs?: Readonly<Record<string, string>>;
  readonly onClick?: () => void;
  readonly onChange?: () => void;
}

/** Creates an element with a class, attributes, a click or change handler and children. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, options: ElementOptions = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  if (options.className) element.className = options.className;
  for (const [name, value] of Object.entries(options.attrs ?? {})) element.setAttribute(name, value);
  if (options.onClick) element.addEventListener("click", options.onClick);
  if (options.onChange) element.addEventListener("change", options.onChange);
  for (const child of children) if (child) element.append(child);
  return element;
}

/** A stable key for an intent, so focus can be put back after a redraw. */
export function focusKey(intent: unknown): string {
  return JSON.stringify(intent);
}

/** A real button for an action; disabled ones explain why in their title. */
export function actionButton<I = Intent>(action: ActionModel<I>, emit: (intent: I) => void, className = "button"): HTMLButtonElement {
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
    action.label,
  );
  button.disabled = !action.enabled;
  return button;
}

export function badge(model: BadgeModel): HTMLSpanElement {
  return el("span", { className: `badge tone-${model.tone}` }, model.text);
}

const SVG_NS = "http://www.w3.org/2000/svg";

/** A decorative stroke icon from SVG path data. */
export function icon(paths: readonly string[], size = 22): SVGSVGElement {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.7");
  svg.setAttribute("aria-hidden", "true");
  for (const d of paths) {
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", d);
    svg.append(path);
  }
  return svg;
}

export const COIN_ICON = [
  "M5 7a7 3 0 1 0 14 0a7 3 0 1 0 -14 0",
  "M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7",
  "M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5",
];

/** Marks what debug mode offers. */
export const WRENCH_ICON = ["M14.7 6.3a4 4 0 0 0-5.3 5.3L3.5 17.5a2.1 2.1 0 0 0 3 3l5.9-5.9a4 4 0 0 0 5.3-5.3l-2.6 2.6-2.4-.6-.6-2.4z"];

export const HOURGLASS_ICON = ["M6 3h12", "M6 21h12", "M7 3v3c0 3 5 4.5 5 6s-5 3-5 6v3", "M17 3v3c0 3-5 4.5-5 6s5 3 5 6v3"];

export const ARROW_ICON = ["M5 12h14", "M13 6l6 6-6 6"];

export const JAW_ICON = [
  "M2 12C4 5 9 3 12 3s8 2 10 9",
  "M2 12c2 7 7 9 10 9s8-2 10-9",
  "M4 11l2 3 2-3 2 3 2-3 2 3 2-3 2 3 2-3",
];
