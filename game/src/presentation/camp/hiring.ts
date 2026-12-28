import type { Emit, Intent } from "../../application/view/intent";
import type { CampScreenModel, HireModel } from "../../application/view/viewModel";
import type { PieceOf } from "../ui/piece";
import { actionButton, box, button, card, heading, keyOf, line } from "../ui/pieces";
import type { CampSetting } from "./campScene";
import { fighterCard } from "./fighterCard";
import { picturedCard } from "./lineUpCard";

const BACK = "back to the hires";

/** Where fighters are hired: all there are to hire lined up, and a click on one opens their card, on which they are hired. */
export class Hiring {
  /** Has the card shown again, with the keyboard's focus on what has this key. */
  private readonly showAgain: (focus: string) => void;
  /** Whom the player looks at. */
  private lookedAt: HireModel | null = null;

  constructor(showAgain: (focus: string) => void) {
    this.showAgain = showAgain;
  }

  /** Everybody lined up once more, nobody looked at; false if nobody was. */
  stepBack(): boolean {
    const left = this.lookedAt;
    if (!left) return false;
    this.lookedAt = null;
    this.showAgain(keyOf(left.fighter.action.intent));
    return true;
  }

  /** The player went elsewhere: the next time they come to hire, everybody is lined up. */
  leave(): void {
    this.lookedAt = null;
  }

  /** The card of whom the player looks at, or everybody, once more too when that one is no longer to be had. */
  card(model: CampScreenModel, setting: CampSetting, emit: Emit): PieceOf<"part"> {
    this.lookedAt = model.hires.find(({ id }) => id === this.lookedAt?.id) ?? null;
    return this.lookedAt ? this.oneOf(this.lookedAt, setting, emit) : this.all(model, setting);
  }

  /** Everybody there is to hire. */
  all({ hires, bandLabel }: CampScreenModel, setting: CampSetting): PieceOf<"part"> {
    return card(
      { name: "card camp-card hire-card", key: "hire", label: "Hire" },
      box({ name: "card-top" }, heading({ name: "heading" }, "Hire"), line({ name: "muted small" }, bandLabel)),
      box({ name: "hires" }, ...hires.map((hire) => this.recruit(hire, setting))),
    );
  }

  /** Found by the same key as the button that hires them, so the keyboard is back at them once they are hired. */
  private recruit(hire: HireModel, setting: CampSetting): PieceOf<"button"> {
    const { id, price, fighter } = hire;
    const { enabled, reason, intent } = fighter.action;
    const look = () => {
      this.lookedAt = hire;
      this.showAgain(BACK);
    };
    return picturedCard(setting, fighter, { name: enabled ? "recruit" : "recruit out-of-reach", key: keyOf(intent), tip: enabled ? undefined : (reason ?? undefined), marks: { recruit: id }, press: look }, line({ name: "recruit-price" }, price));
  }

  /** The card on which one of them is hired. */
  oneOf({ fighter }: HireModel, setting: CampSetting, emit: Emit): PieceOf<"part"> {
    const hire = (intent: Intent) => {
      this.leave();
      emit(intent);
    };
    return fighterCard(fighter, setting, { actions: [button("other", { key: BACK, press: () => this.stepBack() }, "Back"), actionButton(fighter.action, hire, "make")] });
  }
}
