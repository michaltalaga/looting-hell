import type { Ranged } from "../../balance/numbers/ranges.ts";
import { percent, tenths, whole } from "../../balance/report/words.ts";
import type { FighterStudy, Worth } from "../../balance/studies/fighters.ts";
import type { WarbandType } from "../../src/domain/model/warband.ts";
import { h } from "../editor/view/dom.ts";
import type { Price, TriedPrices } from "./prices.ts";
import { pricesOf } from "./prices.ts";
import { roundMarks } from "./svg.ts";

/** One of the two prices of a fighter, and what was found out about it. */
export interface PriceKind {
  readonly name: string;
  readonly priceOf: (warband: WarbandType, typeId: string) => Price | null;
  /** The price that was played with. */
  readonly played: (study: FighterStudy) => number;
  readonly fair: (study: FighterStudy) => Ranged;
  readonly worth: (study: FighterStudy) => Worth;
}

export const TO_HIRE: PriceKind = { name: "To hire", priceOf: (warband, typeId) => pricesOf(warband, typeId).cost, played: ({ cost }) => cost, fair: ({ fairCost }) => fairCost, worth: ({ worth }) => worth };
export const FOR_A_MISSION: PriceKind = { name: "For a mission", priceOf: (warband, typeId) => pricesOf(warband, typeId).wage, played: ({ wage }) => wage.mission, fair: ({ fairWage }) => fairWage, worth: ({ wageWorth }) => wageWorth };

const MARKS = 4;

/** Every fighter who has such a price, with a field to try another in, and beside it where a price would lie that goes by what they do for the band. */
export function fighterRows(kind: PriceKind, warband: WarbandType, studies: readonly FighterStudy[] | null, tried: TriedPrices, onTried: () => void): HTMLElement {
  const rows = warband.recruits.flatMap((recruit) => {
    const price = kind.priceOf(warband, recruit.id);
    // Whoever is paid nothing isn't hired for gold, so there is nothing to weigh.
    return price && price.now > 0 ? [{ recruit, price, study: studies?.find(({ typeId }) => typeId === recruit.id) ?? null }] : [];
  });
  const marks = roundMarks(Math.max(...rows.flatMap(({ price, study }) => [tried.of(price), price.now, study ? kind.fair(study).high : 0])), MARKS);
  const most = marks.at(-1) ?? 1;
  const share = (gold: number) => `${((Math.min(gold, most) / most) * 100).toFixed(1)}%`;
  const at = (gold: number) => ({ style: `left: ${share(gold)}` });
  const axis = h("div", { className: "track axis", attrs: { "aria-hidden": "true" } }, ...marks.map((gold) => h("span", { attrs: at(gold) }, whole(gold))));
  return h(
    "div",
    { className: "fighter-rows" },
    h("div", { className: "fighter-row head" }, h("span", {}, "Fighter"), h("span", {}, "Price"), axis, h("span", {}, "Worth it?")),
    ...rows.map(({ recruit: { name }, price, study }) => {
      const input = h("input", { attrs: { type: "number", min: "0", step: "1", value: whole(tried.of(price)), "aria-label": `${name}, ${kind.name.toLowerCase()}` } });
      const now = tried.of(price);
      input.addEventListener("change", () => {
        tried.try(price, input.value === "" ? price.now : Math.max(0, Math.round(input.valueAsNumber)));
        onTried();
      });
      const fair = study && kind.fair(study);
      return h(
        "div",
        { className: now === price.now ? "fighter-row" : "fighter-row tried", attrs: { "data-fighter": name, title: study ? told(study, kind) : "" } },
        h("span", { className: "name" }, name),
        input,
        h("div", { className: "track" }, ...marks.map((gold) => h("i", { className: "grid", attrs: at(gold) })), fair && h("i", { className: "fair", attrs: { style: `left: ${share(fair.low)}; right: calc(100% - ${share(fair.high)})` } }), h("i", { className: "price", attrs: at(now) })),
        // Of a price typed in since, nothing has been found out yet.
        study && kind.played(study) === now ? h("span", { className: `worth is-${kind.worth(study)}` }, kind.worth(study)) : h("span", {}),
      );
    }),
    h("p", { className: "key" }, h("i", { className: "price" }), "its price", h("i", { className: "fair" }), "what it does for the band is worth this much"),
  );
}

function told(study: FighterStudy, kind: PriceKind): string {
  const { value, low, high } = kind.fair(study);
  return `${study.name}: does ${study.strength.value.toFixed(2)} times what the usual fighter does. A price that goes by that is ${whole(value)} (${whole(low)} to ${whole(high)}). Falls on ${percent(study.falls)} of missions, fells ${tenths(study.felled)} on each.`;
}
