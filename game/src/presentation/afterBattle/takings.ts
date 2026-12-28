import type { AftermathScreenModel, LootLineModel } from "../../application/view/viewModel";
import type { CampSetting } from "../camp/campScene";
import { pictureOfRelic } from "../camp/pictured";
import type { Child, PieceOf } from "../ui/piece";
import { box, group, icon, line, live, paragraph } from "../ui/pieces";

/** What the battle brought, as far as it is told. */
export type Brought = Pick<AftermathScreenModel, "loot" | "total">;

/**
 * What the battle brought, in one sum that counts up as gold lands in the chest. Coin needs no word beside the sign of
 * gold, and what was carried out is seen as it is sold; a relic that the mission paid is seen over the sum from when it
 * lands until the next one does, or all of it is counted.
 */
export class Takings {
  /** The sum, which counts up by itself wherever it is shown. */
  readonly sum: PieceOf<"live">;
  private readonly brought: Brought;
  private changed: () => void = () => undefined;
  /** How much of each kind has landed, from 0 to 1. */
  private readonly landed: number[];
  /** What everything is drawn in now; null until it is known. */
  private setting: CampSetting | null = null;
  private relicSeen: string | null = null;
  private funds = 0;

  constructor(brought: Brought) {
    this.brought = brought;
    this.landed = brought.loot.map(() => 0);
    this.sum = live((changed) => {
      this.changed = changed;
      return () => (this.changed = () => undefined);
    }, () => this.counted());
  }

  /** Has the relics' pictures taken in the look everything is drawn in now, so that each is there by the time it lands. */
  dress(setting: CampSetting): void {
    this.setting = setting;
    this.changed();
  }

  /** So much of one kind of loot has landed. */
  land(spoil: number, share: number): void {
    const { loot } = this.brought;
    this.landed[spoil] = Math.min(1, (this.landed[spoil] ?? 0) + share);
    const landing = loot[spoil];
    if (landing && isRelicPaid(landing)) this.relicSeen = landing.lootId;
    this.funds = loot.reduce((sum, { funds }, index) => sum + funds * (this.landed[index] ?? 0), 0);
    this.changed();
  }

  /** All of it is counted, the bonuses too. */
  countAll(): void {
    this.relicSeen = null;
    this.funds = this.brought.total.funds;
    this.changed();
  }

  /** What is told of it at the foot of the screen where there is no chest to count it over. */
  get unchested(): Child {
    const { loot, total } = this.brought;
    if (loot.some(({ isTakenHome }) => !isTakenHome)) return null;
    if (total.funds > 0) return this.sum;
    return loot.length > 0 ? null : paragraph({ name: "after-battle-hint heading", marks: { testid: "takings" } }, "Nothing was carried off");
  }

  private counted(): PieceOf<"part"> {
    const { setting, brought: { loot, total } } = this;
    return group(
      { name: "takings", label: total.label, marks: { testid: "takings" } },
      box({ name: "takings-relics", unread: true }, ...(setting ? loot.filter(isRelicPaid).map(({ lootId, name }) => this.relic(lootId, name, setting)) : [])),
      box({ name: "takings-total" }, icon("gold-large", { label: total.currency }), line({ name: "takings-amount", marks: { testid: "aftermath-total" } }, String(Math.round(this.funds)))),
    );
  }

  private relic(lootId: string, name: string, setting: CampSetting): PieceOf<"picture"> {
    return { ...pictureOfRelic(setting, lootId, { name: `takings-relic${lootId === this.relicSeen ? " landed" : ""}`, standIn: name }), key: lootId, marks: { relic: lootId } };
  }
}

/** Whether it goes into the chest as itself: what was carried out is sold off the pile, and what the client takes home never gets there. */
const isRelicPaid = ({ isCoin, isPay, isTakenHome }: LootLineModel): boolean => isPay && !isCoin && !isTakenHome;
