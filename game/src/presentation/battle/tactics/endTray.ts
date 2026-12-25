import type { TacticalIntent } from "../../../application/battle/tactics/tacticalIntent";
import type { EndByHandModel, EndChoice, PickedFate } from "../../../application/debug/endByHand";
import { debugChoices } from "../../dom/debugChoices";
import { WRENCH_ICON, el, icon } from "../../dom/elements";
import { Tray } from "../../dom/tray";
import "./endTray.css";

const ICON_SIZE = 18;

/**
 * Debug mode's way to a battle's end, behind a wrench in the bar: who wins, and a line for each of the player's fighters with
 * what becomes of them, one line at a time open to pick something else.
 */
export class EndTray {
  private readonly tray = new Tray("end-battle", "debug-toggle");
  private readonly outcomes = el("div");
  private readonly fatesLabel = el("p", { className: "end-battle-label" });
  // Kept between redraws, so that a long band's list stays where it was scrolled to.
  private readonly fates = el("div", { className: "end-battle-fates" });
  private readonly end: HTMLButtonElement;
  private readonly emit: (intent: TacticalIntent) => void;
  private model: EndByHandModel | null = null;
  /** The fighter whose line is open. */
  private picking: string | null = null;

  constructor(emit: (intent: TacticalIntent) => void) {
    this.emit = emit;
    this.end = el("button", { className: "button button-primary", attrs: { type: "button" }, onClick: () => emit({ type: "endByHand" }) });
  }

  get element(): HTMLElement {
    return this.tray.element;
  }

  get isOpen(): boolean {
    return this.tray.isOpen;
  }

  /** Shows what is picked now, drawn anew only when that changed. */
  show(model: EndByHandModel): void {
    if (JSON.stringify(model) === JSON.stringify(this.model)) return;
    if (!this.model) this.tray.render(model.heading, [icon(WRENCH_ICON, ICON_SIZE)], [this.outcomes, this.fatesLabel, this.fates, this.end]);
    this.model = model;
    this.outcomes.replaceChildren(this.choices(model.outcomes));
    this.fatesLabel.textContent = model.fatesLabel;
    this.end.textContent = model.end;
    this.drawFates(model.fates);
  }

  close(): void {
    this.tray.close();
  }

  private drawFates(fates: readonly PickedFate[]): void {
    this.fates.replaceChildren(...fates.flatMap((fate) => (fate.fighterId === this.picking ? [this.line(fate, true), this.choices(fate.choices)] : [this.line(fate, false)])));
  }

  private line({ fighterId, name, fate, falls }: PickedFate, isOpen: boolean): HTMLElement {
    const turn = () => {
      this.picking = isOpen ? null : fighterId;
      this.drawFates(this.model?.fates ?? []);
    };
    return el("button", { className: "end-battle-fighter", attrs: { type: "button", "data-fighter": fighterId, "aria-expanded": String(isOpen) }, onClick: turn }, el("span", {}, name), el("span", { className: `end-battle-fate${falls ? " falls" : ""}` }, fate));
  }

  private choices(choices: readonly EndChoice[]): HTMLElement {
    return debugChoices(choices.map(({ label, isOn, intent }) => ({ button: el("button", { attrs: { type: "button" }, onClick: () => this.emit(intent) }, label), isOn })));
  }
}
