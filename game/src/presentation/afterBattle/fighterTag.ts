import type { FallenModel, GrowthModel, VeteranModel } from "../../application/view/viewModel";
import { el } from "../dom/elements";

const UNKNOWN = "?";

/** What is laid over a fighter after the battle: their name, what became of them once that is told, and what they learnt. */
export interface FighterTag {
  readonly element: HTMLElement;
  /** What they learnt is seen, and the way to their next level fills. */
  learn(): void;
  /** Every level they reached is told. */
  rise(): void;
}

/** Over somebody who stood to the end. */
export class NameTag implements FighterTag {
  readonly element: HTMLElement;
  private readonly growth: GrowthPlate;

  constructor({ fighterId, name, growth }: VeteranModel) {
    this.growth = new GrowthPlate(growth);
    this.element = el("div", { className: "name-tag", attrs: { "data-fighter": fighterId } }, el("span", { className: "plate" }, el("span", { className: "plate-name" }, name), this.growth.element));
  }

  learn(): void {
    this.growth.learn();
  }

  rise(): void {
    this.growth.rise();
  }
}

/** Over somebody who fell: what is clicked to learn their fate, and shows it then. */
export class FateTag implements FighterTag {
  readonly element: HTMLElement;
  private readonly fighter: FallenModel;
  private readonly growth: GrowthPlate;

  constructor(fighter: FallenModel, ask: () => void) {
    const { fighterId, name, figure, growth } = fighter;
    this.fighter = fighter;
    this.growth = new GrowthPlate(growth);
    this.element = el(
      "button",
      { className: "fate-tag", attrs: { type: "button", "data-fighter": fighterId, "aria-label": `Learn the fate of ${name}, ${figure.role}` }, onClick: ask },
      el("span", { className: "plate" }, el("span", { className: "fate-unknown", attrs: { "aria-hidden": "true" } }, UNKNOWN), name),
    );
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

  learn(): void {
    this.growth.learn();
  }

  rise(): void {
    this.growth.rise();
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
