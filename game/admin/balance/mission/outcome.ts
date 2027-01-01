import { percent, signed, tenths } from "../../../balance/report/words.ts";
import type { OneMissionStudy } from "../../../balance/studies/oneMission.ts";
import type { OpenSections } from "../../editor/openSections.ts";
import { h } from "../../editor/view/dom.ts";
import { tabbed } from "../../editor/view/tabs.ts";
import { goldFlows, numbers } from "../details.ts";
import { tile } from "../tile.ts";

/** What is called what in an outcome: types of fighters, by their id. */
export type NameOf = (typeId: string) => string;

/** What came of a mission fought over and over: how often it was won, who fell, and what it was worth; beside it how the same mission went before. */
export function outcome(study: OneMissionStudy, before: OneMissionStudy | null, nameOf: NameOf, sections: OpenSections): readonly HTMLElement[] {
  const details = tabbed("simulate/outcome", sections, [
    { label: "Who falls", badge: null, content: [typeTable(study, nameOf)] },
    { label: "How many fall", badge: null, content: [fallenBars(study)] },
    { label: "Gold", badge: null, content: [goldFlows(study.gold)] },
  ]);
  return [tiles(study, before), h("section", { className: "panel", attrs: { "aria-label": "Details" } }, details.element)];
}

/** Who went, in a line, such as "Matriarch, 2 × Brute". */
export const teamInWords = ({ types }: Pick<OneMissionStudy, "types">, nameOf: NameOf): string => types.map(({ typeId, count }) => (count > 1 ? `${count} × ${nameOf(typeId)}` : nameOf(typeId))).join(", ");

function tiles(study: OneMissionStudy, before: OneMissionStudy | null): HTMLElement {
  const { done, rounds, fell, died, left, order } = study;
  const all = [
    { label: "Won", value: percent(done.value), note: `surely ${percent(done.low)} to ${percent(done.high)}; takes ${tenths(rounds)} rounds`, was: before && percent(before.done.value) },
    { label: `Fall, of ${order.team.length}`, value: tenths(fell), note: `each time; ${died.toFixed(2)} die`, was: before && tenths(before.fell) },
    { label: "Gold it leaves", value: signed(left), note: "each time, after wages, healing and the dead", was: before && signed(before.left) },
  ];
  return h("div", { className: "verdicts" }, ...all.map((one) => tile({ ...one, judgement: null })));
}

function typeTable({ types }: OneMissionStudy, nameOf: NameOf): HTMLElement {
  return numbers(["Fighter", "Went", "Falls", "Dies", "Fells each time"], types.map(({ typeId, count, falls, dies, felled }) => [nameOf(typeId), String(count), percent(falls), percent(dies), tenths(felled)]));
}

/** How often nobody fell, one of them, and so on: the longest bar is what happens most. */
function fallenBars({ byFallen }: OneMissionStudy): HTMLElement {
  const most = Math.max(...byFallen);
  const last = byFallen.length - 1;
  const name = (count: number) => (count === 0 ? "Nobody" : count === last ? `All ${count}` : String(count));
  return h(
    "div",
    { className: "fallen scrolls" },
    ...byFallen.map((share, count) => h("div", { className: "fallen-row", attrs: { "data-fallen": String(count) } }, h("span", { className: "name" }, name(count)), h("div", { className: "bar-place" }, h("i", { attrs: { style: `width: ${((share / most) * 100).toFixed(1)}%` } })), h("span", { className: "amount" }, percent(share)))),
  );
}
