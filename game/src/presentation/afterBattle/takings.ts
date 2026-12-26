import type { AftermathScreenModel, LootLineModel } from "../../application/view/viewModel";
import { el } from "../dom/elements";
import { withGold } from "../dom/goldText";
import { goldIcon } from "../dom/paintedIcons";

/** What the battle brought, counted up as it lands in the chest: each kind of loot once some of it is there, and all the funds together. */
export class Takings {
  readonly element: HTMLElement;
  private readonly model: Pick<AftermathScreenModel, "loot" | "total" | "underdog">;
  /** How much of each kind has landed, from 0 to 1. */
  private readonly landed: number[];
  private readonly lines: readonly HTMLElement[];
  private readonly bonus: HTMLElement | null;
  private readonly amount = el("span", { className: "takings-amount", attrs: { "data-testid": "aftermath-total" } });

  constructor(model: Pick<AftermathScreenModel, "loot" | "total" | "underdog">) {
    this.model = model;
    this.landed = model.loot.map(() => 0);
    this.lines = model.loot.map(lineOf);
    this.bonus = model.underdog && lineIn("underdog", "Underdog bonus", model.underdog.amount);
    this.element = el(
      "div",
      { className: "box takings", attrs: { "data-testid": "takings", role: "group", "aria-label": model.total.label } },
      el("div", { className: "takings-total", attrs: { title: model.total.label } }, goldIcon("large", model.total.currency), this.amount),
      model.loot.length === 0 && !model.underdog ? el("span", { className: "muted" }, "Nothing was carried off.") : null,
      ...this.lines,
      this.bonus,
    );
    this.count(0);
  }

  /** So much of one kind of loot has landed. */
  land(spoil: number, share: number): void {
    this.landed[spoil] = Math.min(1, (this.landed[spoil] ?? 0) + share);
    const line = this.model.loot[spoil];
    this.lines[spoil]?.classList.add("landed");
    if (line) this.say(spoil, `+${Math.round(line.funds * (this.landed[spoil] ?? 0))} ${this.model.total.currency}`);
    this.count(this.model.loot.reduce((sum, { funds }, index) => sum + funds * (this.landed[index] ?? 0), 0));
  }

  /** All of it is counted, the bonuses too. */
  countAll(): void {
    for (const line of [...this.lines, this.bonus]) line?.classList.add("landed");
    for (const [spoil, { amount }] of this.model.loot.entries()) this.say(spoil, amount);
    this.count(this.model.total.funds);
  }

  /** What one kind of loot has brought so far; nothing is said of what brings nothing. */
  private say(spoil: number, amount: string): void {
    const brings = (this.model.loot[spoil]?.funds ?? 0) > 0;
    this.lines[spoil]?.querySelector(".gold")?.replaceChildren(...(brings ? withGold(amount) : []));
  }

  private count(funds: number): void {
    this.amount.textContent = String(Math.round(funds));
  }
}

function lineOf({ lootId, name, pieces, isCoin }: LootLineModel): HTMLElement {
  return lineIn(lootId, isCoin || pieces === 1 ? name : `${name} ×${pieces}`, "");
}

function lineIn(id: string, name: string, amount: string): HTMLElement {
  return el("div", { className: "takings-line", attrs: { "data-testid": id } }, el("span", {}, name), el("span", { className: "gold" }, ...withGold(amount)));
}
