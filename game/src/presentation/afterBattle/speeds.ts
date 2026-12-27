import { button, el } from "../dom/elements";
import { markChosen, optionSwitch } from "../dom/optionSwitch";
import type { PaceChoice } from "./tellingPaces";

/** The paces side by side, the one it is told at lit, and the way straight to the end. */
export function speedsOf(pace: PaceChoice, on: { readonly chosen: () => void; readonly skip: () => void }): HTMLElement {
  const { offered, chosen } = pace;
  const paces = optionSwitch("Speed", offered, chosen.id, (id) => {
    pace.choose(id);
    markChosen(paces, id);
    on.chosen();
  });
  return el("div", { className: "after-battle-speed" }, offered.length > 1 && paces, button("other", { onClick: on.skip }, "Skip"));
}
