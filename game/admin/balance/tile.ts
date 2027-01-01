import type { Judgement } from "../../balance/targets.ts";
import { h } from "../editor/view/dom.ts";

/** One number that counts: what it is, and what it was before something was changed. */
export interface Verdict {
  readonly label: string;
  readonly value: string;
  /** How it lies to what is wanted, and that in a word; null where nobody has said what is wanted. */
  readonly judgement: Judgement | null;
  readonly word?: string;
  readonly note: string;
  readonly was: string | null;
}

/** A judgement in a word, with a sign of its own, so that none is told by its colour alone. */
const SAID: Readonly<Record<Judgement, { readonly sign: string; readonly well: boolean }>> = {
  within: { sign: "✓", well: true },
  below: { sign: "↓", well: false },
  above: { sign: "↑", well: false },
  unsure: { sign: "?", well: false },
};

/** Such a number on a tile of its own. */
export function tile({ label, value, judgement, note, was, word }: Verdict): HTMLElement {
  const said = judgement && SAID[judgement];
  return h(
    "section",
    { className: "verdict", attrs: { "aria-label": label } },
    h("h3", {}, label),
    h("p", { className: "verdict-value" }, h("strong", {}, value), was !== null && was !== value && h("span", { className: "was" }, `was ${was}`)),
    said && h("p", { className: `verdict-word ${said.well ? "well" : judgement === "unsure" ? "open" : "off"}` }, h("span", { className: "sign", attrs: { "aria-hidden": "true" } }, said.sign), word),
    h("p", { className: "note" }, note),
  );
}
