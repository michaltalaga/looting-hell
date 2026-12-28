import type { CampaignStudy } from "../../balance/studies/campaigns.ts";
import type { Judgement, Target } from "../../balance/targets.ts";
import { TARGETS } from "../../balance/targets.ts";
import type { Ranged } from "../../balance/numbers/ranges.ts";
import { percent, tenths } from "../../balance/report/words.ts";
import { h } from "../editor/view/dom.ts";

/** One number that counts: what it is, how it lies to what is wanted, and what it was before the prices were changed. */
interface Verdict {
  readonly label: string;
  readonly value: string;
  readonly judgement: Judgement | null;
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

/** What the campaigns came to, in the few numbers that say whether the economy is as wanted. */
export function verdictTiles(study: CampaignStudy, before: CampaignStudy | null): HTMLElement {
  const broke = judgedShare("Bands that go broke", study.broke, study.brokeIs, TARGETS.broke, before?.broke ?? null, { below: "too few", above: "too many" });
  const wanting = judgedShare("Something they can’t afford yet", study.wanting, study.wantingIs, TARGETS.wanting, before?.wanting ?? null, { below: "too rich", above: "" });
  const won = { label: "Missions won", value: percent(study.won), judgement: null, note: `the player expected ${percent(study.expected)}; ${tenths(study.fell)} fall on each, ${study.died.toFixed(2)} die`, was: before && percent(before.won) };
  return h("div", { className: "verdicts" }, ...[broke, wanting, won].map(tile));
}

function judgedShare(label: string, share: Ranged, judgement: Judgement, target: Target, was: Ranged | null, off: { readonly below: string; readonly above: string }): Verdict & { readonly word: string } {
  const word = { within: "as wanted", unsure: "can't tell yet", ...off }[judgement];
  return { label, value: percent(share.value), judgement, word, note: `wanted ${percent(target.least)} to ${percent(target.most)}, surely ${percent(share.low)} to ${percent(share.high)}`, was: was && percent(was.value) };
}

function tile({ label, value, judgement, note, was, word }: Verdict & { readonly word?: string }): HTMLElement {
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
