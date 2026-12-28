import type { CampScreenModel, HireModel } from "../../application/view/viewModel";
import type { Emit } from "../dom/elements";
import { actionButton, button, el, focusKey, focusOn } from "../dom/elements";
import { withGold } from "../dom/goldText";
import type { CampSetting } from "./campScene";
import { fighterCard } from "./fighterCard";
import { picturedCard } from "./lineUpCard";

const BACK = "back to the hires";

/**
 * Where fighters are hired: all there are to hire lined up, and a click on one opens their card, on which they are hired.
 * A card is drawn anew after every change in the camp, so this remembers whom the player looks at.
 */
export class Hiring {
  /** Has the card drawn anew, and gives what it then stands in. */
  private readonly redraw: () => HTMLElement;
  private lookedAt: HireModel | null = null;

  constructor(redraw: () => HTMLElement) {
    this.redraw = redraw;
  }

  /** Everybody lined up once more, nobody looked at; false if nobody was. */
  stepBack(): boolean {
    const left = this.lookedAt;
    if (!left) return false;
    this.lookedAt = null;
    focusOn(this.redraw(), focusKey(left.fighter.action.intent));
    return true;
  }

  /** The player went elsewhere: the next time they come to hire, everybody is lined up. */
  leave(): void {
    this.lookedAt = null;
  }

  /** The card of whom the player looks at, or everybody, once more too when that one is no longer to be had. */
  render(model: CampScreenModel, setting: CampSetting, emit: Emit): HTMLElement {
    this.lookedAt = model.hires.find(({ id }) => id === this.lookedAt?.id) ?? null;
    return this.lookedAt ? this.oneOf(this.lookedAt, setting, emit) : this.all(model, setting);
  }

  /** Everybody there is to hire. */
  all({ hires, bandLabel }: CampScreenModel, setting: CampSetting): HTMLElement {
    return el(
      "article",
      { className: "card camp-card hire-card", attrs: { "aria-label": "Hire" } },
      el("div", { className: "card-top" }, el("h3", { className: "heading" }, "Hire"), el("span", { className: "muted small" }, bandLabel)),
      el("div", { className: "hires" }, ...hires.map((hire) => this.recruit(hire, setting))),
    );
  }

  /** Found by the same key as the button that hires them, so the keyboard is back at them once they are hired. */
  private recruit(hire: HireModel, setting: CampSetting): HTMLElement {
    const { id, price, fighter } = hire;
    const { enabled, reason, intent } = fighter.action;
    const look = () => {
      this.lookedAt = hire;
      focusOn(this.redraw(), BACK);
    };
    return picturedCard(setting, fighter, { className: enabled ? "recruit" : "recruit out-of-reach", attrs: { "data-recruit": id, "data-focus": focusKey(intent), ...(reason && !enabled ? { title: reason } : {}) }, onClick: look }, el("span", { className: "recruit-price" }, ...withGold(price)));
  }

  /** The card on which one of them is hired. */
  oneOf({ fighter }: HireModel, setting: CampSetting, emit: Emit): HTMLElement {
    const back = button("other", { attrs: { "data-focus": BACK }, onClick: () => this.stepBack() }, "Back");
    const hire = actionButton(
      fighter.action,
      (intent) => {
        this.leave();
        emit(intent);
      },
      "make",
    );
    return fighterCard(fighter, setting, { actions: [back, hire] });
  }
}
