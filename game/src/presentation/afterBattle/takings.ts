import type { AftermathScreenModel, LootLineModel } from "../../application/view/viewModel";
import type { CampSetting } from "../camp/campScene";
import { pictureSlot } from "../camp/picture";
import { el } from "../dom/elements";
import { goldIcon } from "../dom/paintedIcons";

/**
 * What the battle brought, in one sum that counts up as gold lands in the chest. Coin needs no word beside the sign of
 * gold, and what was carried out is seen as it is sold; a relic that the mission paid is seen over the sum from when it
 * lands until the next one does, or all of it is counted.
 */
export class Takings {
  readonly element: HTMLElement;
  private readonly model: Pick<AftermathScreenModel, "loot" | "total">;
  /** How much of each kind has landed, from 0 to 1. */
  private readonly landed: number[];
  private readonly relics = el("div", { className: "takings-relics", attrs: { "aria-hidden": "true" } });
  private readonly amount = el("span", { className: "takings-amount", attrs: { "data-testid": "aftermath-total" } });

  constructor(model: Pick<AftermathScreenModel, "loot" | "total">) {
    this.model = model;
    this.landed = model.loot.map(() => 0);
    this.element = el(
      "div",
      { className: "takings", attrs: { "data-testid": "takings", role: "group", "aria-label": model.total.label } },
      this.relics,
      el("div", { className: "takings-total" }, goldIcon("large", model.total.currency), this.amount),
    );
    this.count(0);
  }

  /** Has the relics' pictures taken in the look everything is drawn in now, so that each is there by the time it lands. */
  dress({ look, pictures }: CampSetting): void {
    const relics = this.model.loot.filter(isRelicPaid);
    this.relics.replaceChildren(...relics.map(({ lootId, name }) => {
      const picture = pictureSlot("takings-relic", (room) => pictures.relic(look, lootId, room), () => el("span", {}, name));
      picture.dataset["relic"] = lootId;
      return picture;
    }));
  }

  /** So much of one kind of loot has landed. */
  land(spoil: number, share: number): void {
    this.landed[spoil] = Math.min(1, (this.landed[spoil] ?? 0) + share);
    const line = this.model.loot[spoil];
    if (line && isRelicPaid(line)) this.show(line.lootId);
    this.count(this.model.loot.reduce((sum, { funds }, index) => sum + funds * (this.landed[index] ?? 0), 0));
  }

  /** All of it is counted, the bonuses too. */
  countAll(): void {
    this.show(null);
    this.count(this.model.total.funds);
  }

  /** What is told of it at the foot of the screen where there is no chest to count it over. */
  get unchested(): readonly HTMLElement[] {
    const { loot, total } = this.model;
    if (loot.some(({ isTakenHome }) => !isTakenHome)) return [];
    if (total.funds > 0) return [this.element];
    return loot.length > 0 ? [] : [el("p", { className: "after-battle-hint heading", attrs: { "data-testid": "takings" } }, "Nothing was carried off")];
  }

  /** Shows one relic over the sum, or none. */
  private show(lootId: string | null): void {
    for (const picture of this.relics.children) if (picture instanceof HTMLElement) picture.classList.toggle("landed", picture.dataset["relic"] === lootId);
  }

  private count(funds: number): void {
    this.amount.textContent = String(Math.round(funds));
  }
}

/** Whether it goes into the chest as itself: what was carried out is sold off the pile, and what the client takes home never gets there. */
const isRelicPaid = ({ isCoin, isPay, isTakenHome }: LootLineModel): boolean => isPay && !isCoin && !isTakenHome;
