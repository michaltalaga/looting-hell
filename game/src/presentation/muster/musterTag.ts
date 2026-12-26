import type { MusterChoiceModel } from "../../application/view/viewModel";
import { el } from "../dom/elements";
import { withGold } from "../dom/goldText";

/** What is read and clicked of somebody in the band, laid where they are seen: who they are, and what sending them costs or why they stay. */
export class MusterTag {
  readonly button: HTMLButtonElement;
  private readonly press: (choice: MusterChoiceModel) => void;
  private choice: MusterChoiceModel;

  constructor(choice: MusterChoiceModel, press: (choice: MusterChoiceModel) => void) {
    this.choice = choice;
    this.press = press;
    const { fighterId } = choice;
    this.button = el("button", { className: "muster-fighter", attrs: { type: "button", "data-fighter": fighterId, "data-focus": `fighter:${fighterId}` }, onClick: () => this.press(this.choice) });
    this.write();
  }

  /** Tells what has changed of them. */
  tell(choice: MusterChoiceModel): void {
    if (JSON.stringify(choice) === JSON.stringify(this.choice)) return;
    this.choice = choice;
    this.write();
  }

  private write(): void {
    const { button } = this;
    const { figure, name, checked, enabled, note, wage } = this.choice;
    button.setAttribute("aria-label", `${figure.name}, ${figure.role}`);
    button.setAttribute("aria-pressed", String(checked));
    button.disabled = !enabled;
    button.classList.toggle("going", checked);
    button.classList.toggle("hurt", note !== null);
    button.replaceChildren(
      el("span", { className: "muster-name" }, el("span", { className: "fell" }, name), el("span", { className: "muster-word small" }, ...withGold(note ?? (checked ? wage : "Stays")))),
      tip(this.choice),
    );
  }
}

/** Everything about somebody pointed at that a player weighs in sending them. */
function tip({ name, figure, level, wounds, stats, gear, checked, note, wage }: MusterChoiceModel): HTMLElement {
  return el(
    "span",
    { className: "muster-tip", attrs: { role: "tooltip" } },
    el("strong", { className: "fell" }, name),
    el("span", { className: "small" }, `${figure.role} · ${level} · `, el("span", { className: wounds.length > 0 ? "muster-wounds" : "" }, wounds.join(", ") || "unhurt")),
    el("span", { className: "muster-stats num" }, ...stats.map(({ label, text, boosted }) => el("span", {}, el("b", { className: boosted ? "green" : "" }, text), el("small", {}, label)))),
    gear.length > 0 && el("span", { className: "small muted" }, gear.join(", ")),
    el("span", { className: `muster-act small${note ? " muster-wounds" : ""}` }, ...withGold(note ?? (checked ? "Click: step back" : `Click: step forward, ${lowered(wage)}`))),
  );
}

const lowered = (words: string) => words.charAt(0).toLowerCase() + words.slice(1);
