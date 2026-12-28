import type { ChoiceModel } from "../../../application/view/viewModel";
import type { PieceOf } from "../piece";
import { box, button, group, heading as headingOf, status } from "../pieces";
import { debugChoices } from "./debugChoices";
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
 * it is saved. This remembers what was chosen, until it is asked for another.
 */
export class SavedChoices {
  private readonly name: string;
  /** Has the screen shown again. */
  private readonly changed: () => void;
  private draft: Draft | null = null;

  /** The name tells its buttons from others'. */
  constructor(name: string, changed: () => void) {
    this.name = name;
    this.changed = changed;
  }

  pieces({ of, groups, howTo, save }: WhatToChoose): readonly PieceOf<"part">[] {
    if (this.draft?.of !== of) this.draft = null;
    const choices = groups.flatMap((group) => group.choices);
    const changes = choices.filter((choice) => this.isChanged(choice));
    const last = changes.find(({ id }) => id === this.draft?.last) ?? changes[0];
    const saved = () => {
      const chosen = choices.filter((choice) => this.isChosen(choice)).map(({ id }) => id);
      this.draft = null;
      save(chosen);
    };
    return [
      ...groups.map(({ heading, choices: together }) => underHeading(heading, debugChoices(together.map((choice) => this.toChoose(choice, () => this.choose(of, choice, choices)))))),
      status({ name: "debug-words" }, last?.outcome ?? howTo),
      box({ name: "choices-save" }, button("make", { key: `${this.name} save`, enabled: last !== undefined, press: saved }, "Save"), button("other", { key: `${this.name} discard`, enabled: last !== undefined, press: () => this.take(null) }, "Discard")),
    ];
  }

  private toChoose(choice: ChoiceModel, press: () => void) {
    const { id, label, enabled, reason } = choice;
    return { key: `${this.name} ${id}`, label, enabled, tip: reason ?? undefined, isOn: this.isChosen(choice), isChanged: this.isChanged(choice), press };
  }

  private choose(of: string, chosen: ChoiceModel, choices: readonly ChoiceModel[]): void {
    const isWanted = !this.isChosen(chosen);
    const replaced = isWanted ? choices.filter(({ id, slot }) => slot !== null && slot === chosen.slot && id !== chosen.id) : [];
    this.take({ of, changes: new Map([...(this.draft?.changes ?? []), ...replaced.map(({ id }) => [id, false] as const), [chosen.id, isWanted]]), last: chosen.id });
  }

  private take(draft: Draft | null): void {
    this.draft = draft;
    this.changed();
  }

  private isChosen({ id, isOn }: ChoiceModel): boolean {
    return this.draft?.changes.get(id) ?? isOn;
  }

  private isChanged(choice: ChoiceModel): boolean {
    return this.isChosen(choice) !== choice.isOn;
  }
}

const underHeading = (heading: string | undefined, choices: PieceOf<"part">): PieceOf<"part"> => heading === undefined ? choices : group({ name: "choice-group", label: heading }, headingOf({ name: "heading" }, heading), choices);
