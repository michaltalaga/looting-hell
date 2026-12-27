import { debugChoices } from "../dom/debugChoices";
import { el } from "../dom/elements";
import { AdminFold } from "./adminFold";
import type { FoldParts } from "./adminFold";
import type { Prompter } from "./campScene";
import { DOING_NAMES } from "./road/doingNames";
import type { Doing } from "./road/gathering";

const HOW_TO = "Pick what they do next.";
/** Said once somebody was asked, by whether they were free to go. */
const ANSWERS = { goes: "They do it now.", busy: "They are needed elsewhere. Ask again once they are back." } as const;

/** What a villager does in the camp, on their card, for an admin to have it done at once rather than wait for its turn. */
export class PromptFold {
  private readonly fold = new AdminFold("Animations", "animations");

  /** What there is to pick from; null for somebody who can't be asked for anything. */
  render(villagerId: string, prompter: Prompter): FoldParts | null {
    const things = prompter.thingsToDo(villagerId);
    if (things.length === 0) return null;
    const answer = el("p", { className: "admin-fold-words", attrs: { role: "status" } }, HOW_TO);
    const choice = (what: Doing | "everything", label: string) => {
      const ask = () => {
        answer.textContent = ANSWERS[prompter.ask(villagerId, what) ? "goes" : "busy"];
      };
      return { button: el("button", { attrs: { type: "button", "data-focus": `do ${what}` }, onClick: ask }, label) };
    };
    return this.fold.render(debugChoices([choice("everything", "Everything in turn"), ...things.map((doing) => choice(doing, DOING_NAMES[doing]))]), answer);
  }
}
