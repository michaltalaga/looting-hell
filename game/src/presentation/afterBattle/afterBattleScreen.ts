import type { AftermathScreenModel, FallenModel, VeteranModel } from "../../application/view/viewModel";
import type { CampStyles } from "../camp/campStyles";
import { successionBanner } from "../dom/aftermathView";
import { ARROW_ICON, el, icon } from "../dom/elements";
import "../camp/camp.css";
import "./afterBattle.css";
import type { AfterBattleListener } from "./afterBattleMoments";
import type { AfterBattleView, AfterBattleViewMaker, Fought } from "./afterBattleView";
import { bandInPictures } from "./bandInPictures";

/** How long the title stands over everybody coming out of the dark, in seconds. */
const RISING = 2;
/** How long the player waits for a fate they asked for, and how long it is looked at before everybody is seen again, in seconds. */
const SUSPENSE = 2.2;
const LOOKED_AT = 2;
const MS = 1000;
const UNKNOWN = "?";

/**
 * How far the player is: everybody still on their way out of the dark, whose fate to learn being up to them, waiting
 * for one, looking at one just learnt, or knowing all of them.
 */
type Phase = "opening" | "choosing" | "awaiting" | "learnt" | "known";

/** The styles everybody can be drawn in, and what is told of what happens. */
export interface AfterBattleParts {
  readonly styles: CampStyles;
  readonly announce: AfterBattleListener;
}

/**
 * The first thing seen after a battle: everybody who fought, the fallen on the ground, and nobody's fate told until
 * the player asks for it, one fighter at a time. The rules have long decided the fates; only the telling is here.
 */
export class AfterBattleScreen {
  readonly element: HTMLElement;
  private readonly parts: AfterBattleParts;
  private readonly model: AftermathScreenModel;
  private readonly leave: () => void;
  private readonly stage = el("div", { className: "after-battle-stage" });
  private readonly foot = el("footer", { className: "after-battle-foot" });
  private readonly tags: ReadonlyMap<string, HTMLElement>;
  private readonly learnt = new Set<string>();
  private view: AfterBattleView | null = null;
  /** Who the player waits to learn of. */
  private awaited: FallenModel | null = null;
  private phase: Phase = "opening";
  private timer = 0;
  private isGone = false;

  /** `leave`: called once the player knows every fate and goes on. */
  constructor(model: AftermathScreenModel, parts: AfterBattleParts, leave: () => void) {
    this.model = model;
    this.parts = parts;
    this.leave = leave;
    this.tags = new Map([...model.fallen.map((fighter): [string, HTMLElement] => [fighter.fighterId, this.fateTag(fighter)]), ...model.standing.map((fighter): [string, HTMLElement] => [fighter.fighterId, nameTag(fighter)])]);
    const title = () => [el("span", { className: "eyebrow" }, model.mission ?? "The fight is over"), el("h1", { className: "fell" }, "After the battle")];
    this.element = el(
      "section",
      { className: "screen after-battle", attrs: { "data-testid": "after-battle", "aria-label": "After the battle" } },
      this.stage,
      el("div", { className: "after-battle-splash", attrs: { "aria-hidden": "true" } }, ...title()),
      el("header", { className: "after-battle-title" }, ...title(), el("p", {}, model.summary), el("p", { className: "muted" }, model.fellLabel)),
      this.foot,
    );
    this.turnTo("opening");
    this.show();
  }

  dispose(): void {
    if (this.isGone) return;
    this.isGone = true;
    window.clearTimeout(this.timer);
    this.view?.dispose();
    this.parts.announce({ type: "closed" });
  }

  /** Draws everybody anew, as the game's look has changed, with what the player knows of them so far. */
  redress(): void {
    this.view?.dispose();
    this.view = null;
    this.show();
  }

  /** Everybody in the style the camp is drawn in, or as pictures where that can't be drawn. */
  private show(): void {
    const style = this.parts.styles.chosen;
    const shown = (make: AfterBattleViewMaker) => {
      if (!this.isGone && !this.view && this.parts.styles.chosen === style) this.shown(make);
    };
    style.afterBattle().then(shown).catch((error: unknown) => {
      console.warn("The band couldn't be shown in 3D after the battle", error);
      shown(bandInPictures);
    });
  }

  private shown(make: AfterBattleViewMaker): void {
    const { warbandType, fallen, standing } = this.model;
    const view = make(this.parts.styles.settingFor(warbandType), inNoTellingOrder([...fallen.map((fighter) => this.fought(fighter, true, fighter.scar)), ...standing.map((fighter) => this.fought(fighter, false, null))]));
    this.view = view;
    this.stage.replaceChildren(view.element);
    for (const { fighterId, fate } of fallen) if (this.learnt.has(fighterId)) view.showFate(fighterId, fate);
    if (this.awaited) view.awaitFate(this.awaited.fighterId);
    void view.opened.then(() => {
      if (this.isGone || this.phase !== "opening") return;
      this.element.classList.add("rising");
      this.parts.announce({ type: "opened" });
      this.after(RISING, () => this.turnTo(this.model.fallen.length > 0 ? "choosing" : "known"));
    });
  }

  private fought({ fighterId, recruitId, lastingInjuries, figure }: VeteranModel, fell: boolean, scar: string | null): Fought {
    return { id: fighterId, recruitId, lastingInjuries, scar, figure, fell, tag: this.tags.get(fighterId) as HTMLElement };
  }

  /** The player asked what became of somebody. */
  private ask(fighter: FallenModel): void {
    if (this.learnt.has(fighter.fighterId) || (this.phase !== "choosing" && this.phase !== "learnt")) return;
    this.turnTo("awaiting");
    this.awaited = fighter;
    for (const tag of this.tags.values()) tag.classList.remove("looked-at");
    this.tagOf(fighter).classList.add("awaited", "looked-at");
    this.view?.awaitFate(fighter.fighterId);
    this.parts.announce({ type: "fateAwaited", seconds: SUSPENSE });
    this.after(SUSPENSE, () => {
      this.reveal(fighter);
      this.turnTo("learnt");
      this.after(LOOKED_AT, () => this.lookUp(this.tagOf(fighter)));
    });
  }

  /** Tells every fate still unknown at once, for a player who won't wait. */
  private askAll(): void {
    window.clearTimeout(this.timer);
    this.view?.lookAtAll();
    for (const fighter of this.unknown) this.reveal(fighter);
    this.turnTo("known");
  }

  private reveal(fighter: FallenModel): void {
    const { fighterId, fate, name, verdict, consequence } = fighter;
    this.learnt.add(fighterId);
    this.awaited = null;
    const tag = this.tagOf(fighter);
    tag.classList.remove("awaited");
    tag.classList.add(`fate-${fate}`);
    tag.dataset["fate"] = fate;
    tag.setAttribute("aria-label", `${name}: ${verdict}. ${consequence}`);
    tag.replaceChildren(el("span", { className: "plate" }, name, el("strong", { className: "fate-stamp" }, verdict), el("span", { className: "fate-consequence small" }, consequence)));
    this.view?.showFate(fighterId, fate);
    this.parts.announce({ type: "fateRevealed", fate });
  }

  /** Looks up from the one just learnt of; a player at the keyboard is taken to the next. */
  private lookUp(from: HTMLElement): void {
    this.view?.lookAtAll();
    from.classList.remove("looked-at");
    const atKeyboard = from === document.activeElement;
    const next = this.unknown[0];
    this.turnTo(next ? "choosing" : "known");
    if (atKeyboard) (next ? this.tagOf(next) : this.foot.querySelector("button"))?.focus({ preventScroll: true });
  }

  private get unknown(): readonly FallenModel[] {
    return inNoTellingOrder(this.model.fallen.map((fighter) => ({ fighter, id: fighter.fighterId }))).map(({ fighter }) => fighter).filter(({ fighterId }) => !this.learnt.has(fighterId));
  }

  private tagOf({ fighterId }: FallenModel): HTMLElement {
    return this.tags.get(fighterId) as HTMLElement;
  }

  private after(seconds: number, next: () => void): void {
    window.clearTimeout(this.timer);
    this.timer = window.setTimeout(next, seconds * MS);
  }

  private turnTo(phase: Phase): void {
    this.phase = phase;
    this.element.dataset["phase"] = phase;
    const { succession, fallen } = this.model;
    if (phase === "opening") return;
    if (phase !== "known") {
      this.foot.replaceChildren(
        el("p", { className: "after-battle-hint fell" }, "Choose a fallen fighter to learn their fate"),
        el("button", { className: "button button-small button-quiet", attrs: { type: "button" }, onClick: () => this.askAll() }, "Tell me all of them"),
      );
      return;
    }
    const on = el("button", { className: "button button-primary", attrs: { type: "button" }, onClick: () => this.leave() }, "Count the loot", icon(ARROW_ICON, 18));
    this.foot.replaceChildren(...(succession ? [successionBanner(succession)] : []), ...(fallen.length === 0 ? [el("p", { className: "after-battle-hint fell" }, "Everybody came back on their feet")] : []), on);
  }

  /** What is clicked to learn a fallen fighter's fate, and shows it then. */
  private fateTag(fighter: FallenModel): HTMLElement {
    const { fighterId, name, figure } = fighter;
    return el(
      "button",
      { className: "fate-tag", attrs: { type: "button", "data-fighter": fighterId, "aria-label": `Learn the fate of ${name}, ${figure.role}` }, onClick: () => this.ask(fighter) },
      el("span", { className: "plate" }, el("span", { className: "fate-unknown", attrs: { "aria-hidden": "true" } }, UNKNOWN), name),
    );
  }
}

function nameTag({ fighterId, name }: VeteranModel): HTMLElement {
  return el("div", { className: "name-tag", attrs: { "data-fighter": fighterId } }, el("span", { className: "plate" }, name));
}

/** The model lists the gravest fates first, which would give them away. */
function inNoTellingOrder<T extends { readonly id: string }>(fighters: readonly T[]): readonly T[] {
  return fighters.toSorted((a, b) => a.id.localeCompare(b.id, "en", { numeric: true }));
}
