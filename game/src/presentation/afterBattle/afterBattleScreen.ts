import type { AftermathScreenModel, FallenModel, Fate, VeteranModel } from "../../application/view/viewModel";
import type { CampStyles } from "../camp/campStyles";
import type { Emit } from "../dom/elements";
import { ARROW_ICON, actionButton, button, el, icon } from "../dom/elements";
import { markChosen, optionSwitch } from "../dom/optionSwitch";
import "../camp/camp.css";
import "./afterBattle.css";
import type { AfterBattleListener } from "./afterBattleMoments";
import type { AfterBattleView, AfterBattleViewMaker, Fought } from "./afterBattleView";
import { bandInPictures } from "./bandInPictures";
import { FateTag, NameTag } from "./fighterTag";
import type { FighterTag } from "./fighterTag";
import { Heart } from "./heart";
import { battleReport } from "./report";
import { successionBanner } from "./succession";
import { Takings } from "./takings";
import { USUAL_PACE } from "./tellingPaces";
import type { PaceChoice } from "./tellingPaces";
import { Waits } from "./waits";

/** How long the title stands over everybody coming out of the dark, in seconds. */
const RISING = 2;
/** How long the player waits for a fate once somebody is with the fallen one, and how long it is looked at before everybody is seen again, in seconds. */
const SUSPENSE = 1.8;
const LOOKED_AT = 2.2;
/** How long what everybody learnt is looked at, in seconds. */
const LEARNING = 2;
/** From this many on, they stand so close that what is said over each must be short. */
const CROWD = 10;

/**
 * How far the telling is: everybody still on their way out of the dark, whose fate to learn being up to the player,
 * waiting for one, looking at one just learnt, the loot being put into the chest, what everybody learnt being seen, or
 * all of it known.
 */
type Phase = "opening" | "choosing" | "awaiting" | "learnt" | "looting" | "learning" | "known";

/** The styles everybody can be drawn in, what is told of what happens, and how fast the player wants it told. */
export interface AfterBattleParts {
  readonly styles: CampStyles;
  readonly announce: AfterBattleListener;
  readonly pace: PaceChoice;
}

/**
 * All that is told after a battle, on the field itself: everybody who fought, the fallen on the ground, and nobody's
 * fate told until the player asks for it, one fighter at a time; then the loot, what everybody learnt and who rose a
 * level. The rules have long decided all of it; only the telling is here.
 */
export class AfterBattleScreen {
  readonly element: HTMLElement;
  private readonly parts: AfterBattleParts;
  private readonly model: AftermathScreenModel;
  private readonly emit: Emit;
  private readonly stage = el("div", { className: "after-battle-stage" });
  private readonly head: HTMLElement;
  private readonly foot = el("div", { className: "after-battle-foot" });
  private readonly speed: HTMLElement;
  private readonly fallen: ReadonlyMap<string, FateTag>;
  private readonly tags: ReadonlyMap<string, FighterTag>;
  private readonly takings: Takings;
  private readonly onward: HTMLButtonElement;
  private readonly told = new Set<string>();
  private readonly waits = new Waits();
  private readonly heart = new Heart(() => {
    this.view?.beat();
    this.parts.announce({ type: "heartBeats" });
  });
  private view: AfterBattleView | null = null;
  /** Who the player waits to learn of. */
  private awaited: FallenModel | null = null;
  private phase: Phase = "opening";
  /** How many fates have been asked for: looking away from one gives way to asking for the next. */
  private asked = 0;
  private hasOpened = false;
  private isGone = false;

  constructor(model: AftermathScreenModel, parts: AfterBattleParts, emit: Emit) {
    this.model = model;
    this.parts = parts;
    this.emit = emit;
    this.fallen = new Map(model.fallen.map((fighter) => [fighter.fighterId, new FateTag(fighter, () => void this.ask(fighter))]));
    this.tags = new Map<string, FighterTag>([...this.fallen, ...model.standing.map((fighter): [string, FighterTag] => [fighter.fighterId, new NameTag(fighter)])]);
    this.takings = new Takings(model);
    this.onward = actionButton(model.continue, emit, "onward");
    this.onward.append(icon(ARROW_ICON, 18));
    const eyebrow = () => el("span", { className: "eyebrow" }, model.mission ?? "The fight is over");
    this.head = el("header", { className: "after-battle-title" }, eyebrow(), el("h1", { className: `heading outcome outcome-${model.outcome}` }, model.title), el("p", {}, model.summary), el("p", { className: "muted" }, model.fellLabel));
    this.speed = this.speeds();
    this.element = el(
      "section",
      { className: `screen after-battle${this.tags.size < CROWD ? "" : " crowded"}`, attrs: { "data-testid": "after-battle", "aria-label": "After the battle" } },
      this.stage,
      el("div", { className: "after-battle-splash", attrs: { "aria-hidden": "true" } }, eyebrow(), el("h1", { className: "heading" }, "After the battle")),
      this.head,
      el("div", { className: "after-battle-bar" }, this.foot, this.speed),
    );
    this.hurry();
    this.turnTo("opening");
    this.show();
  }

  dispose(): void {
    if (this.isGone) return;
    this.isGone = true;
    this.waits.giveUp();
    this.heart.stop();
    this.view?.dispose();
    this.parts.announce({ type: "closed" });
  }

  /** Draws everybody anew, as the game's look has changed, with what the player knows of them so far. */
  redress(): void {
    this.waits.giveUp();
    this.heart.stop();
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
    const { warbandType, fallen, standing, loot } = this.model;
    const lying = fallen.map((fighter): Fought => ({ ...this.fought(fighter), fell: true, scar: fighter.scar, fate: this.told.has(fighter.fighterId) ? fighter.fate : null }));
    const view = make(this.parts.styles.settingFor(warbandType), inNoTellingOrder([...lying, ...standing.map((fighter) => this.fought(fighter))]), { loot, sum: this.takings.element });
    this.view = view;
    this.hurry();
    this.stage.replaceChildren(view.element);
    void this.begin(view);
  }

  private async begin(view: AfterBattleView): Promise<void> {
    await view.opened;
    if (this.isGone || this.view !== view) return;
    this.takings.dress(this.parts.styles.settingFor(this.model.warbandType));
    await (this.phase === "opening" ? this.open(view) : this.goOn(view));
  }

  /** Somebody as they came through the battle on their feet. */
  private fought({ fighterId, recruitId, lastingInjuries, figure }: VeteranModel): Fought {
    return { id: fighterId, recruitId, lastingInjuries, scar: null, figure, fell: false, fate: null, tag: (this.tags.get(fighterId) as FighterTag).element };
  }

  private async open(view: AfterBattleView): Promise<void> {
    this.element.classList.add("rising");
    if (!this.hasOpened) this.parts.announce({ type: "opened" });
    this.hasOpened = true;
    await this.unlessOver(this.waits.after(RISING));
    if (this.model.fallen.length > 0) this.turnTo("choosing");
    else await this.tellWhatTheyGot(view);
  }

  /** Goes on in a new view from where the last one was left. */
  private async goOn(view: AfterBattleView): Promise<void> {
    const { awaited } = this;
    if (this.phase === "known") view.finish(this.fates);
    else if (this.phase === "looting" || this.phase === "learning") this.skip();
    else if (this.unknown.length === 0) await this.tellWhatTheyGot(view);
    else {
      this.turnTo("choosing");
      if (awaited) await this.ask(awaited);
    }
  }

  /** The player asked what became of somebody: a comrade goes to see, and it befalls them before it is put into words. */
  private async ask(fighter: FallenModel): Promise<void> {
    const { view } = this;
    const { fighterId, fate } = fighter;
    const tag = this.fallen.get(fighterId);
    if (!view || !tag || this.told.has(fighterId) || (this.phase !== "choosing" && this.phase !== "learnt")) return;
    this.asked += 1;
    const asked = this.asked;
    this.awaited = fighter;
    this.turnTo("awaiting");
    for (const each of this.fallen.values()) each.lookAway();
    tag.awaitFate();
    this.heart.start();
    await this.unlessOver(view.awaitFate(fighterId));
    await this.unlessOver(this.waits.after(SUSPENSE));
    if (fate === "dead") this.heart.stop();
    else this.heart.calm();
    this.parts.announce({ type: "fateBefalls", fate });
    const { worded, over } = view.showFate(fighterId, fate);
    await this.unlessOver(worded);
    this.tell(fighterId);
    this.turnTo("learnt");
    const lookedAt = this.waits.after(LOOKED_AT);
    await this.unlessOver(over);
    await this.unlessOver(lookedAt);
    if (this.asked === asked) await this.lookUp(tag, view);
  }

  /** Looks up from the one just learnt of; a player at the keyboard is taken to the next. Once all are known, the rest is told. */
  private async lookUp(tag: FateTag, view: AfterBattleView): Promise<void> {
    this.heart.stop();
    view.lookAtAll();
    tag.lookAway();
    const [next] = this.unknown;
    if (!next) {
      await this.tellWhatTheyGot(view);
      return;
    }
    this.turnTo("choosing");
    if (tag.element === document.activeElement) this.fallen.get(next.fighterId)?.element.focus({ preventScroll: true });
  }

  /** The loot goes into the chest, what everybody learnt is seen, and whoever rises a level does. */
  private async tellWhatTheyGot(view: AfterBattleView): Promise<void> {
    this.turnTo("looting");
    await this.unlessOver(view.bringLoot((spoil, share) => this.land(spoil, share)));
    this.takings.countAll();
    const learnt = this.veterans.filter(({ growth }) => growth !== null);
    if (learnt.length > 0) {
      this.turnTo("learning");
      for (const { fighterId } of learnt) this.tags.get(fighterId)?.learn();
      await this.unlessOver(this.waits.after(LEARNING));
      const risen = learnt.filter(({ growth }) => growth !== null && growth.levels.length > 0).map(({ fighterId }) => fighterId);
      if (risen.length > 0) await this.unlessOver(view.raiseUp(risen, (fighterId) => this.rise(fighterId)));
    }
    this.end();
  }

  private land(spoil: number, share: number): void {
    if (this.isOver) return;
    this.takings.land(spoil, share);
    this.parts.announce({ type: "lootLands", isCoin: this.model.loot[spoil]?.isCoin ?? true });
  }

  private rise(fighterId: string): void {
    if (this.isOver) return;
    this.tags.get(fighterId)?.rise();
    this.parts.announce({ type: "levelReached" });
  }

  /** All of it at once, for a player who won't wait. */
  private skip(): void {
    const { view } = this;
    if (!view || this.isOver) return;
    for (const { fighterId } of this.unknown) this.tell(fighterId);
    this.takings.countAll();
    for (const tag of this.tags.values()) {
      tag.learn();
      tag.rise();
    }
    for (const tag of this.fallen.values()) tag.lookAway();
    this.element.classList.add("skipped");
    this.end();
    view.finish(this.fates);
  }

  private end(): void {
    this.waits.giveUp();
    this.heart.stop();
    this.turnTo("known");
  }

  /** Puts a fighter's fate into words. */
  private tell(fighterId: string): void {
    const fighter = this.model.fallen.find((each) => each.fighterId === fighterId);
    if (!fighter) return;
    this.told.add(fighterId);
    this.awaited = null;
    this.fallen.get(fighterId)?.tell();
    this.parts.announce({ type: "fateRevealed", fate: fighter.fate });
  }

  /** The paces side by side, the one it is told at lit, and the way straight to the end. */
  private speeds(): HTMLElement {
    const { offered, chosen } = this.parts.pace;
    const paces = optionSwitch("Speed", offered, chosen.id, (id) => {
      this.parts.pace.choose(id);
      markChosen(paces, id);
      this.hurry();
    });
    return el("div", { className: "after-battle-speed" }, offered.length > 1 && paces, button("other", { onClick: () => this.skip() }, "Skip"));
  }

  /** Tells it at the pace the player chose. */
  private hurry(): void {
    const { times } = this.parts.pace.chosen;
    this.waits.times = times;
    this.view?.hurry(times);
    this.element.classList.toggle("hurried", times > USUAL_PACE.times);
  }

  private get veterans(): readonly VeteranModel[] {
    return [...this.model.fallen, ...this.model.standing];
  }

  private get fates(): ReadonlyMap<string, Fate> {
    return new Map(this.model.fallen.map(({ fighterId, fate }) => [fighterId, fate]));
  }

  private get unknown(): readonly FallenModel[] {
    return inNoTellingOrder(this.model.fallen.map((fighter) => ({ fighter, id: fighter.fighterId }))).map(({ fighter }) => fighter).filter(({ fighterId }) => !this.told.has(fighterId));
  }

  private get isOver(): boolean {
    return this.isGone || this.phase === "known";
  }

  /** Waits for a part of the telling; once all is told, the screen is gone or everybody is drawn anew, what would have come after it never does. */
  private unlessOver(part: Promise<void>): Promise<void> {
    const { view } = this;
    return new Promise((resolve, reject) => {
      part.then(() => {
        if (!this.isOver && this.view === view) resolve();
      }, reject);
    });
  }

  private turnTo(phase: Phase): void {
    this.phase = phase;
    this.element.dataset["phase"] = phase;
    this.foot.replaceChildren(...this.footFor(phase));
    if (phase === "known") this.giveWayOn();
  }

  private footFor(phase: Phase): readonly HTMLElement[] {
    switch (phase) {
      case "opening":
        return [];
      case "choosing":
      case "awaiting":
      case "learnt":
        return [el("p", { className: "after-battle-hint heading" }, "Choose a fallen fighter to learn their fate")];
      case "looting":
      case "learning":
        return this.unchested;
      case "known":
        return [...this.unchested, el("div", { className: "after-battle-onward" }, battleReport(this.model, this.emit), this.onward)];
    }
  }

  /** What the battle brought where there is no chest to count it over. */
  private get unchested(): readonly HTMLElement[] {
    const { loot, total } = this.model;
    if (loot.length > 0) return [];
    return [total.funds > 0 ? this.takings.element : el("p", { className: "after-battle-hint heading", attrs: { "data-testid": "takings" } }, "Nothing was carried off")];
  }

  /** The way on is all that is left to click: a player at the keyboard is taken to it. */
  private giveWayOn(): void {
    const { succession } = this.model;
    if (succession) this.head.append(successionBanner(succession));
    const atKeyboard = this.element.contains(document.activeElement) && document.activeElement !== document.body;
    this.speed.remove();
    if (atKeyboard) this.onward.focus({ preventScroll: true });
  }
}

/** The model lists the gravest fates first, which would give them away. */
function inNoTellingOrder<T extends { readonly id: string }>(fighters: readonly T[]): readonly T[] {
  return fighters.toSorted((a, b) => a.id.localeCompare(b.id, "en", { numeric: true }));
}
