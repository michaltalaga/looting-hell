import type { ChoiceModel } from "../../application/view/viewModel";
import { debugChoices } from "./debugChoices";
import { button, el } from "./elements";
import { withGold } from "./goldText";
import "./savedChoices.css";

/** Things to choose that belong together, under a heading where there are others beside them. */
export interface ChoiceGroup {
  readonly heading?: string;
  readonly choices: readonly ChoiceModel[];
}

/** What there is to choose for somebody or something, and what becomes of it. */
export interface WhatToChoose {
  /** Whom or what it is chosen for, by id. */
  readonly of: string;
  readonly groups: readonly ChoiceGroup[];
  /** Said until something is chosen. */
  readonly howTo: string;
  /** Told all that is to be so from now on, by id. */
  readonly save: (chosen: readonly string[]) => void;
}

/** What is chosen and not saved yet: what is to be so (true) or no longer, by id, and what was chosen last. */
interface Draft {
  readonly of: string;
  readonly changes: ReadonlyMap<string, boolean>;
  readonly last: string;
}

/**
 * Things an admin chooses by hand, those that are so now lit. What is chosen says what will come of it, and nothing does until
 * it is saved. It is drawn anew after every change of the game, so this remembers what was chosen, until it is drawn for another.
 */
export class SavedChoices {
  private readonly name: string;
  private draft: Draft | null = null;

  /** The name tells its buttons from others', as the focus is put back on the one that had it. */
  constructor(name: string) {
    this.name = name;
  }

  render({ of, groups, howTo, save: saved }: WhatToChoose): readonly HTMLElement[] {
    if (this.draft?.of !== of) this.draft = null;
    const choices = groups.flatMap((group) => group.choices);
    const isChosen = ({ id, isOn }: ChoiceModel) => this.draft?.changes.get(id) ?? isOn;
    const isChanged = (choice: ChoiceModel) => isChosen(choice) !== choice.isOn;
    const buttonsIn = groups.map((group) => group.choices.map((choice) => ({ choice, button: this.choiceButton(choice, () => choose(choice)) })));
    const outcome = el("p", { className: "debug-words", attrs: { role: "status" } });
    const save = button("make", {
      onClick: () => {
        const chosen = choices.filter(isChosen).map(({ id }) => id);
        this.draft = null;
        saved(chosen);
      },
    }, "Save");
    const discard = button("other", {
      onClick: () => {
        this.draft = null;
        show();
      },
    }, "Discard");
    const choose = (chosen: ChoiceModel) => {
      const isWanted = !isChosen(chosen);
      const replaced = isWanted ? choices.filter(({ id, slot }) => slot !== null && slot === chosen.slot && id !== chosen.id) : [];
      this.draft = { of, changes: new Map([...(this.draft?.changes ?? []), ...replaced.map(({ id }) => [id, false] as const), [chosen.id, isWanted]]), last: chosen.id };
      show();
    };
    const show = () => {
      for (const { choice, button } of buttonsIn.flat()) {
        button.setAttribute("aria-pressed", String(isChosen(choice)));
        button.classList.toggle("is-changed", isChanged(choice));
      }
      const last = choices.find((choice) => choice.id === this.draft?.last && isChanged(choice)) ?? choices.find(isChanged);
      outcome.replaceChildren(...withGold(last?.outcome ?? howTo));
      save.disabled = last === undefined;
      discard.disabled = last === undefined;
    };
    const drawn = groups.map(({ heading }, index) => underHeading(heading, debugChoices((buttonsIn[index] ?? []).map(({ choice, button }) => ({ button, isOn: isChosen(choice) })))));
    show();
    return [...drawn, outcome, el("div", { className: "choices-save" }, save, discard)];
  }

  private choiceButton({ id, label, enabled, reason }: ChoiceModel, onClick: () => void): HTMLButtonElement {
    const button = el("button", { attrs: { type: "button", "data-focus": `${this.name} ${id}`, ...(reason ? { title: reason } : {}) }, onClick }, label);
    button.disabled = !enabled;
    return button;
  }
}

function underHeading(heading: string | undefined, choices: HTMLElement): HTMLElement {
  return heading === undefined ? choices : el("div", { className: "choice-group", attrs: { role: "group", "aria-label": heading } }, el("h3", { className: "heading" }, heading), choices);
}
