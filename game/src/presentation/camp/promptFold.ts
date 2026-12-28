import { debugChoices } from "../ui/parts/debugChoices";
import { status } from "../ui/pieces";
import type { FoldParts } from "./adminFold";
import { AdminFold } from "./adminFold";
import type { Prompter } from "./campScene";
import { DOING_NAMES } from "./road/doingNames";
import type { Doing } from "./road/gathering";

const HOW_TO = "Pick what they do next.";
/** Said once somebody was asked, by whether they were free to go. */
const ANSWERS = { goes: "They do it now.", busy: "They are needed elsewhere. Ask again once they are back." } as const;

/** What a villager does in the camp, on their card, for an admin to have it done at once rather than wait for its turn. */
export class PromptFold {
  private readonly fold: AdminFold;
  private readonly changed: () => void;
  /** Who was asked last, and what came of it. */
  private asked: { readonly villagerId: string; readonly answer: string } | null = null;

  /** `changed` has the card shown again. */
  constructor(changed: () => void) {
    this.fold = new AdminFold("Animations", "animations", changed);
    this.changed = changed;
  }

  /** What there is to pick from; null for somebody who can't be asked for anything. */
  parts(villagerId: string, prompter: Prompter): FoldParts | null {
    const things = prompter.thingsToDo(villagerId);
    if (things.length === 0) return null;
    if (this.asked?.villagerId !== villagerId) this.asked = null;
    const choice = (what: Doing | "everything", label: string) => ({ key: `do ${what}`, label, press: () => this.ask(villagerId, what, prompter) });
    return this.fold.parts(debugChoices([choice("everything", "Everything in turn"), ...things.map((doing) => choice(doing, DOING_NAMES[doing]))]), status({ name: "debug-words" }, this.asked?.answer ?? HOW_TO));
  }

  private ask(villagerId: string, what: Doing | "everything", prompter: Prompter): void {
    this.asked = { villagerId, answer: ANSWERS[prompter.ask(villagerId, what) ? "goes" : "busy"] };
    this.changed();
  }
}
