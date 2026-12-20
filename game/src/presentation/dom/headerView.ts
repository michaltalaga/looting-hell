import type { HeaderModel, StepModel } from "../../application/view/viewModel";
import type { Emit } from "./elements";
import { COIN_ICON, el, focusKey, icon } from "./elements";

/** The top bar; `besideFunds` is put at the end of the funds box, such as debug mode's tools. */
export function headerView(model: HeaderModel, emit: Emit, besideFunds: HTMLElement | null = null): HTMLElement {
  return el(
    "header",
    { className: "topbar" },
    el("a", { className: "wordmark", attrs: { href: "./", title: "Back to the title screen" } }, "Looting Hell"),
    el("span", { className: "divider", attrs: { "aria-hidden": "true" } }),
    el("div", { className: "warband" }, el("span", { className: "warband-name" }, model.warbandName), el("span", { className: "muted small" }, model.summary)),
    el("nav", { className: "steps", attrs: { "aria-label": "Between fights" } }, ...stepItems(model.steps, emit)),
    el("a", { className: "skirmish-link", attrs: { href: "battle.html", title: "Try fighters and boards in 3D" } }, "Skirmish"),
    el(
      "div",
      { className: "funds", attrs: { "data-testid": "funds" } },
      icon(COIN_ICON),
      el(
        "div",
        { className: "funds-text" },
        el("span", { className: "funds-amount" }, model.fundsLabel),
        el("span", { className: "muted small" }, model.fundsNote),
      ),
      besideFunds,
    ),
  );
}

function stepItems(steps: readonly StepModel[], emit: Emit): Node[] {
  return steps.flatMap((step, index) => [
    ...(index > 0 ? [el("span", { className: "step-arrow", attrs: { "aria-hidden": "true" } }, "›")] : []),
    stepItem(step, emit),
  ]);
}

function stepItem(step: StepModel, emit: Emit): HTMLElement {
  const className = `step step-${step.status}`;
  const current: Record<string, string> = step.status === "current" ? { "aria-current": "step" } : {};
  const intent = step.intent;
  if (!intent) return el("span", { className, attrs: current }, step.label);
  return el(
    "button",
    {
      className: `${className} step-link`,
      attrs: { type: "button", "data-focus": focusKey(intent), ...current },
      onClick: () => emit(intent),
    },
    step.label,
  );
}
