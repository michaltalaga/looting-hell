import type { FallenModel, GrowthModel, VeteranModel } from "../../application/view/viewModel";
import { coveringFor } from "../dom/coverings";
import { el } from "../dom/elements";

const UNKNOWN = "?";

/** What is laid over a fighter after the battle: their name, what became of them once that is told, and what they learnt. A click on it, or on the fighter, does what is on offer just then. */
export abstract class FighterTag {
  readonly element: HTMLButtonElement;
  /** Covers the fighter in the picture, who lights up while they can be clicked. */
  readonly covering: HTMLElement;
  protected readonly growth: GrowthPlate;

  protected constructor(className: string, { fighterId, growth }: VeteranModel, onClick: () => void) {
    this.element = el("button", { className, attrs: { type: "button", "data-fighter": fighterId }, onClick });
    this.covering = coveringFor(this.element, `fighter ${fighterId}`);
    this.growth = new GrowthPlate(growth);
    this.offer(false);
  }

  /** Whether a click does anything now. */
  offer(isOffered: boolean): void {
    this.element.setAttribute("aria-disabled", String(!isOffered));
    this.covering.classList.toggle("unlit", !isOffered);
  }

  /** Whether the player picked them. */
  mark(isPicked: boolean): void {
    for (const { classList } of [this.element, this.covering]) classList.toggle("selected", isPicked);
    this.element.setAttribute("aria-pressed", String(isPicked));
  }

  /** What they learnt is seen, and the way to their next level fills. */
  learn(): void {
    this.growth.learn();
  }

  /** Every level they reached is told. */
  rise(): void {
    this.growth.rise();
  }
}

/** Over somebody who stood to the end. */
export class NameTag extends FighterTag {
  constructor(fighter: VeteranModel, onClick: () => void) {
    super("name-tag", fighter, onClick);
    this.element.setAttribute("aria-label", fighter.name);
    this.element.append(el("span", { className: "plate" }, el("span", { className: "plate-name" }, fighter.name), this.growth.element));
  }
}

/** Over somebody who fell: what is clicked to learn their fate, and shows it then. */
export class FateTag extends FighterTag {
  private readonly fighter: FallenModel;

  constructor(fighter: FallenModel, onClick: () => void) {
    super("fate-tag", fighter, onClick);
    const { name, figure } = fighter;
    this.fighter = fighter;
    this.element.setAttribute("aria-label", `Learn the fate of ${name}, ${figure.role}`);
    this.element.append(el("span", { className: "plate" }, el("span", { className: "fate-unknown", attrs: { "aria-hidden": "true" } }, UNKNOWN), name));
  }

  awaitFate(): void {
    this.element.classList.add("awaited", "looked-at");
  }

  lookAway(): void {
    this.element.classList.remove("looked-at");
  }

  tell(): void {
    const { fate, name, verdict, consequence } = this.fighter;
    const { element } = this;
    element.classList.remove("awaited");
    element.classList.add(`fate-${fate}`);
    element.dataset["fate"] = fate;
    element.setAttribute("aria-label", `${name}: ${verdict}. ${consequence}`);
    element.replaceChildren(
      el("span", { className: "plate" }, el("span", { className: "plate-name" }, name), el("strong", { className: "fate-stamp" }, verdict), el("span", { className: "fate-consequence small" }, consequence), this.growth.element),
    );
  }
}

/** What somebody learnt and the levels it raised them, or nothing for one who learnt nothing. */
class GrowthPlate {
  readonly element: HTMLElement | null;
  private readonly growth: GrowthModel | null;
  private readonly fill = el("span", { className: "growth-fill" });
  private readonly levels = el("span", { className: "growth-levels" });

  constructor(growth: GrowthModel | null) {
    this.growth = growth;
    this.element = growth && el("span", { className: "growth" }, this.levels, el("span", { className: "growth-learnt" }, growth.learnt, el("span", { className: "growth-of" }, ` ${growth.of}`)), el("span", { className: "growth-bar", attrs: { "aria-hidden": "true" } }, this.fill));
    this.fillTo(0);
  }

  learn(): void {
    this.element?.classList.add("learnt");
    this.fillTo(0);
  }

  rise(): void {
    if (!this.growth || this.growth.levels.length === 0) return;
    this.levels.replaceChildren(...this.growth.levels.flatMap(({ label, gain }) => [el("strong", {}, label), el("span", { className: "growth-gain" }, gain)]));
    this.element?.classList.add("risen");
    this.fillTo(this.growth.fills.length - 1);
  }

  /** Fills the way to one of the levels, from as far as it was. */
  private fillTo(level: number): void {
    const fill = this.growth?.fills[level];
    if (!fill) return;
    this.fill.style.setProperty("--from", String(fill.from));
    this.fill.style.setProperty("--to", String(fill.to));
    // Begun anew once the browser has laid it out without one, the filling plays from its start.
    this.fill.style.animationName = "none";
    this.fill.getBoundingClientRect();
    this.fill.style.animationName = "";
  }
}
