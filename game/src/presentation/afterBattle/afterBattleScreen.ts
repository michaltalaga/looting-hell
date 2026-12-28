import type { AftermathScreenModel, FallenModel } from "../../application/view/viewModel";
import type { CampSetting } from "../camp/campScene";
import type { CampStyles } from "../camp/campStyles";
import type { MissionBoardView } from "../dom/board/missionBoardView";
import type { Emit } from "../dom/elements";
import { el } from "../dom/elements";
import { ways } from "../ui/parts/ways";
import type { Child } from "../ui/piece";
import { actionButton, icon, keyOf, paragraph } from "../ui/pieces";
import "../camp/camp.css";
import "./afterBattle.css";
import { elementOf, PageSurface } from "../dom/ui/pageSurface";
import type { AfterBattleListener } from "./afterBattleMoments";
import type { AfterBattleView, AfterBattleViewMaker } from "./afterBattleView";
import { ClientTag } from "./clientTag";
import type { FateTag } from "./fighterTag";
import { haulOf } from "./haulOf";
import { Heart } from "./heart";
import { OutcomeSheet } from "./outcomeSheet";
import { PickedCard } from "./pickedCard";
import { speedsOf } from "./speeds";
import { Takings } from "./takings";
import type { PaceChoice } from "./tellingPaces";
import { USUAL_PACE } from "./tellingPaces";
import { Waits } from "./waits";
import { WhoFought } from "./whoFought";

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
 * waiting for one, looking at one just learnt, the loot being paid for, what everybody learnt being seen, or
 * all of it known.
 */
type Phase = "opening" | "choosing" | "awaiting" | "learnt" | "looting" | "learning" | "known";

/** The styles everybody can be drawn in and what shows them where that can't be done, how a mission is written up, what is told of what happens, and how fast the player wants it told. */
export interface AfterBattleParts {
  readonly styles: CampStyles;
  readonly standIn: AfterBattleViewMaker;
  readonly quests: Pick<MissionBoardView, "outcome">;
  readonly announce: AfterBattleListener;
  readonly pace: PaceChoice;
}

/**
 * All that is told after a battle, on the field itself: everybody who fought, the fallen on the ground, and nobody's
 * fate told until the player asks for it, one fighter at a time; then what the mission pays and the loot fetches, what everybody learnt and who rose a
 * level. The rules have long decided all of it; only the telling is here.
 */
export class AfterBattleScreen {
  readonly element: HTMLElement;
  private readonly parts: AfterBattleParts;
  private readonly model: AftermathScreenModel;
  private readonly emit: Emit;
  private readonly stage = el("div", { className: "after-battle-stage" });
  private readonly sheet: OutcomeSheet;
  /** The part of the screen that is left for everybody. */
  private readonly room = el("div", { className: "after-battle-room", attrs: { "aria-hidden": "true" } });
  /** What is told in the middle of its foot, and the buttons in its corners. */
  private readonly foot = el("div", { className: "after-battle-foot" });
  private readonly atFoot = new PageSurface(this.foot);
  private readonly corners = el("div");
  private readonly inCorners = new PageSurface(this.corners);
  private readonly fighters: WhoFought;
  private readonly takings: Takings;
  private readonly sum: HTMLElement;
  private readonly client: ClientTag | null;
  private readonly card: PickedCard;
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
    this.fighters = new WhoFought(model, (fighterId) => this.click(fighterId));
    this.takings = new Takings(model);
    this.sum = elementOf(this.takings.sum);
    this.client = model.client && new ClientTag(model.client);
    this.sheet = new OutcomeSheet(model, parts.quests);
    this.card = new PickedCard(model.cards, { setting: () => this.setting, mark: (picked) => this.fighters.mark(picked) });
    this.inCorners.show(ways({ left: [speedsOf(parts.pace, { chosen: () => this.hurry(), skip: () => this.skip() })], right: [] }));
    this.element = el(
      "section",
      { className: `screen after-battle${this.fighters.size < CROWD ? "" : " crowded"}`, attrs: { "data-testid": "after-battle", "aria-label": "After the battle" } },
      this.stage,
      this.room,
      el("div", { className: "after-battle-splash", attrs: { "aria-hidden": "true" } }, el("span", { className: "eyebrow" }, model.mission?.name ?? "The fight is over"), el("h1", { className: "heading" }, "After the battle")),
      this.sheet.element,
      this.foot,
      this.card.element,
      this.corners,
    );
    this.card.closesOn(this.stage, this.element);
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
    this.card.redraw();
    this.show();
  }

  /** Everybody in the style the camp is drawn in, or as their stand-in shows them. */
  private show(): void {
    this.sheet.show();
    const style = this.parts.styles.chosen;
    const shown = (make: AfterBattleViewMaker) => {
      if (!this.isGone && !this.view && this.parts.styles.chosen === style) this.shown(make);
    };
    style.afterBattle().then(shown).catch((error: unknown) => {
      console.warn("The band couldn't be shown in 3D after the battle", error);
      shown(this.parts.standIn);
    });
  }

  private shown(make: AfterBattleViewMaker): void {
    const view = make(this.setting, this.fighters.shown, haulOf(this.model, this.sum, this.client), { room: this.room, sheet: this.sheet.element });
    this.view = view;
    this.hurry();
    this.stage.replaceChildren(view.element);
    void this.begin(view);
  }

  private async begin(view: AfterBattleView): Promise<void> {
    await view.opened;
    if (this.isGone || this.view !== view) return;
    this.takings.dress(this.setting);
    await (this.phase === "opening" ? this.open(view) : this.goOn(view));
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
    if (this.phase === "known") view.finish(this.fighters.fates);
    else if (this.phase === "looting" || this.phase === "learning") this.skip();
    else if (this.fighters.unknown.length === 0) await this.tellWhatTheyGot(view);
    else {
      this.turnTo("choosing");
      if (awaited) await this.ask(awaited);
    }
  }

  /** A click on somebody: the fate of a fallen one is asked for, and once all is known, all else about anybody. */
  private click(fighterId: string): void {
    const fallen = this.fighters.unknown.find((each) => each.fighterId === fighterId);
    if (this.phase === "known") this.card.pick(fighterId);
    else if (fallen) void this.ask(fallen);
  }

  /** The player asked what became of somebody: a comrade goes to see, and it befalls them before it is put into words. */
  private async ask(fighter: FallenModel): Promise<void> {
    const { view } = this;
    const { fighterId, fate } = fighter;
    const tag = this.fighters.fateTagOf(fighterId);
    if (!view || !tag || (this.phase !== "choosing" && this.phase !== "learnt")) return;
    this.asked += 1;
    const asked = this.asked;
    this.awaited = fighter;
    this.turnTo("awaiting");
    this.fighters.lookAway();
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
    const [next] = this.fighters.unknown;
    if (!next) {
      await this.tellWhatTheyGot(view);
      return;
    }
    this.turnTo("choosing");
    if (tag.element === document.activeElement) this.fighters.tagOf(next.fighterId)?.element.focus({ preventScroll: true });
  }

  /** Whoever had the mission done pays, what was carried out is sold, what everybody learnt is seen, and whoever rises a level does. */
  private async tellWhatTheyGot(view: AfterBattleView): Promise<void> {
    this.turnTo("looting");
    await this.unlessOver(view.bringLoot({
      answered: () => {
        if (!this.isOver) this.client?.answer();
      },
      thrownDown: ({ inArms }) => {
        if (!this.isOver) this.parts.announce({ type: "findThrownDown", isLarge: inArms });
      },
      landed: (spoil, share) => this.land(spoil, share),
    }));
    this.takings.countAll();
    const learnt = this.fighters.veterans.filter(({ growth }) => growth !== null);
    if (learnt.length > 0) {
      this.turnTo("learning");
      for (const { fighterId } of learnt) this.fighters.tagOf(fighterId)?.learn();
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
    this.fighters.tagOf(fighterId)?.rise();
    this.parts.announce({ type: "levelReached" });
  }

  /** All of it at once, for a player who won't wait. */
  private skip(): void {
    const { view } = this;
    if (!view || this.isOver) return;
    for (const { fighterId } of this.fighters.unknown) this.tell(fighterId);
    this.client?.answer();
    this.takings.countAll();
    this.fighters.tellWhatTheyLearnt();
    this.fighters.lookAway();
    this.element.classList.add("skipped");
    this.end();
    view.finish(this.fighters.fates);
  }

  private end(): void {
    this.waits.giveUp();
    this.heart.stop();
    this.turnTo("known");
  }

  /** Puts a fighter's fate into words. */
  private tell(fighterId: string): void {
    const fate = this.fighters.tell(fighterId);
    if (!fate) return;
    this.awaited = null;
    this.parts.announce({ type: "fateRevealed", fate });
  }

  /** Tells it at the pace the player chose. */
  private hurry(): void {
    const { times } = this.parts.pace.chosen;
    this.waits.times = times;
    this.view?.hurry(times);
    this.element.classList.toggle("hurried", times > USUAL_PACE.times);
  }

  /** What everybody is drawn in now. */
  private get setting(): CampSetting {
    return this.parts.styles.settingFor(this.model.warbandType);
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
    this.atFoot.show(this.footFor(phase));
    this.fighters.offer(phase === "known" ? "everybody" : phase === "choosing" || phase === "learnt" ? "unknown" : "nobody");
    if (phase === "known") this.giveWayOn();
  }

  private footFor(phase: Phase): Child {
    switch (phase) {
      case "opening":
        return null;
      case "choosing":
      case "awaiting":
      case "learnt":
        return paragraph({ name: "after-battle-hint heading" }, "Choose a fallen fighter to learn their fate");
      case "looting":
      case "learning":
      case "known":
        return this.takings.unchested;
    }
  }

  /** The way on, in the corner that was empty until now, so that nobody leaves who meant to press Skip once more: a player at the keyboard is taken to it. */
  private giveWayOn(): void {
    this.sheet.nameSuccessor();
    const atKeyboard = this.element.contains(document.activeElement) && document.activeElement !== document.body;
    const { details, continue: onward } = this.model;
    const button = actionButton(onward, this.emit, "onward");
    this.inCorners.show(ways({ left: [actionButton(details.open, this.emit, "other")], right: [{ ...button, within: [...button.within, icon("onward")] }] }));
    if (atKeyboard) this.inCorners.focusOn(keyOf(onward.intent));
  }
}
