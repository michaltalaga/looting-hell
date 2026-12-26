import type { RosterRowModel, StatusModel } from "../../application/view/viewModel";
import { debugChoices } from "../dom/debugChoices";
import type { Emit } from "../dom/elements";
import { el } from "../dom/elements";
import { withGold } from "../dom/goldText";
import "./statusFold.css";

/** Said until something is chosen, of the living and of the dead, whom nothing else can befall. */
const HOW_TO = { alive: "Pick what befell them, then save.", dead: "Take Dead off, then save, to bring them back." } as const;

/** What is chosen for one fighter and not saved yet: the statuses to be given (true) or taken away, by id, and the one chosen last. */
interface Draft {
  readonly fighterId: string;
  readonly changes: ReadonlyMap<string, boolean>;
  readonly last: string;
}

/** What the statuses are opened by, and what is opened. */
interface FoldParts {
  readonly toggle: HTMLButtonElement;
  readonly panel: HTMLElement;
}

/**
 * The statuses a fighter can be given by hand, on their card, folded away until asked for. What is chosen says what will come of it, and
 * nothing does until it is saved; another fighter's card forgets it. A card is drawn anew after every change and for
 * every fighter, so this remembers what was chosen, and whether it was left open.
 */
export class StatusFold {
  private open = false;
  private draft: Draft | null = null;

  /** The statuses to choose from, those the fighter has lit; null where none are offered. */
  render({ fighterId, statuses, dead }: Pick<RosterRowModel, "fighterId" | "statuses" | "dead">, emit: Emit): FoldParts | null {
    if (statuses.length === 0) return null;
    if (this.draft?.fighterId !== fighterId) this.draft = null;
    const panel = el("div", { className: "status-panel", attrs: { "data-testid": "statuses" } }, ...this.choices(fighterId, statuses, HOW_TO[dead ? "dead" : "alive"], emit));
    const turn = (open: boolean) => {
      this.open = open;
      panel.hidden = !open;
      toggle.setAttribute("aria-expanded", String(open));
    };
    const toggle = el("button", { attrs: { type: "button", "data-focus": "statuses" }, onClick: () => turn(!this.open) }, "Status");
    turn(this.open);
    return { toggle, panel };
  }

  private choices(fighterId: string, statuses: readonly StatusModel[], howTo: string, emit: Emit): readonly HTMLElement[] {
    const isChosen = ({ id, isOn }: StatusModel) => this.draft?.changes.get(id) ?? isOn;
    const isChanged = (status: StatusModel) => isChosen(status) !== status.isOn;
    const buttons = statuses.map((status) => ({ status, button: choiceButton(status, () => choose(status)) }));
    const outcome = el("p", { className: "status-outcome", attrs: { role: "status" } });
    const save = el("button", {
      className: "button button-small button-primary",
      attrs: { type: "button" },
      onClick: () => {
        const statusIds = statuses.filter(isChosen).map(({ id }) => id);
        this.draft = null;
        emit({ type: "setStatuses", fighterId, statusIds });
      },
    }, "Save");
    const discard = el("button", {
      className: "button button-small button-quiet",
      attrs: { type: "button" },
      onClick: () => {
        this.draft = null;
        show();
      },
    }, "Discard");
    const choose = (chosen: StatusModel) => {
      const isWanted = !isChosen(chosen);
      const replaced = isWanted ? statuses.filter(({ id, slot }) => slot !== null && slot === chosen.slot && id !== chosen.id) : [];
      this.draft = { fighterId, changes: new Map([...(this.draft?.changes ?? []), ...replaced.map(({ id }) => [id, false] as const), [chosen.id, isWanted]]), last: chosen.id };
      show();
    };
    const show = () => {
      for (const { status, button } of buttons) {
        button.setAttribute("aria-pressed", String(isChosen(status)));
        button.classList.toggle("is-changed", isChanged(status));
      }
      const last = statuses.find((status) => status.id === this.draft?.last && isChanged(status)) ?? statuses.find(isChanged);
      outcome.replaceChildren(...withGold(last ? comesOf(last, isChosen(last)) : howTo));
      save.disabled = last === undefined;
      discard.disabled = last === undefined;
    };
    const choices = debugChoices(buttons.map(({ status, button }) => ({ button, isOn: isChosen(status) })));
    show();
    return [choices, outcome, el("div", { className: "status-save" }, save, discard)];
  }
}

/** What saving will do. */
function comesOf({ label, outcome }: StatusModel, isGiven: boolean): string {
  return isGiven ? outcome : `${label}: taken away, as if it had never been.`;
}

function choiceButton({ id, label, enabled, reason }: StatusModel, onClick: () => void): HTMLButtonElement {
  const button = el("button", { attrs: { type: "button", "data-focus": `status ${id}`, ...(reason ? { title: reason } : {}) }, onClick }, label);
  button.disabled = !enabled;
  return button;
}
