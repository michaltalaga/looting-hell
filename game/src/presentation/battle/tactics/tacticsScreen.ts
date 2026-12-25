import type { Aim, TacticalBattle } from "../../../application/battle/tactics/tacticalBattle";
import type { BattleHistoryModel } from "../../../application/battle/tactics/battleHistory";
import type { TacticalIntent } from "../../../application/battle/tactics/tacticalIntent";
import type { TacticalAction, TacticalBanner, TacticalFighterCard, TacticalViewModel } from "../../../application/battle/tactics/tacticalModel";
import type { TacticalView } from "../../../application/battle/tactics/tacticalView";
import type { BattleFighter, BattleFighterId, BattleState } from "../../../domain/battle/battleState";
import type { Board } from "../../../domain/battle/board";
import type { GridSpace } from "../../../domain/battle/ports/gridSpace";
import type { TacticalSessionEvent } from "../../../domain/battle/tacticalEvents";
import type { PropDefinition } from "../../../domain/model/battlefield";
import type { PartDefinition } from "../../../domain/model/look";
import type { Unsubscribe } from "../../../domain/ports/eventBus";
import { el } from "../../dom/elements";
import type { EngineFactory } from "../babylon/battleStage";
import { SIDE_COLOURS } from "../babylon/markers";
import { BattleViewport, woundMeter } from "../battleViewport";
import type { BoardLook } from "../boardLook";
import type { GridStage } from "../boardStage";
import type { EndingScript } from "../ending/battleEnding";
import { BattleEnding } from "../ending/battleEnding";
import type { FighterFigure } from "../fighterFigure";
import type { OpeningScript } from "../opening/battleOpening";
import { BattleOpening } from "../opening/battleOpening";
import { StylePicker } from "../stylePicker";
import { BattleHistoryTray } from "./battleHistoryTray";
import { EndTray } from "./endTray";
import "../../dom/styles.css";
import "../../dom/uiKit.css";
import "../battleScreen.css";
import "./tactics.css";

const PERCENT = 100;
/** Held to see which hexes can be walked on and which are closed. Tab is left for a map. */
const GROUND_KEY = "AltLeft";

/** What a turn-based battle's screen draws besides the battle: its grid, and the scenery and parts its models need. */
export interface TacticsScene {
  readonly battle: TacticalBattle;
  readonly space: GridSpace;
  readonly props: readonly PropDefinition[];
  readonly parts: readonly PartDefinition[];
  /** Whoever follows the battle frame by frame as the player sees it, such as its footsteps. */
  readonly follow?: (shown: BattleState) => void;
}

/**
 * The turn-based battle's screen: the 3D board with its hexes filling the window, a bar with the round
 * and the actions of the moment, a panel of the player's fighters, a line saying what clicking does,
 * and a banner when the battle is over. It may open with a splash, which the panels wait for, and end with another, which the banner waits for.
 */
export class TacticsScreen implements TacticalView {
  private readonly element: HTMLElement;
  private readonly viewport: BattleViewport<GridStage>;
  private readonly slots: Record<"bar" | "panel" | "hint" | "banner", HTMLElement>;
  private readonly drawn = new Map<string, string>();
  private readonly figures = new Map<string, FighterFigure | null>();
  private readonly lookSlot: HTMLElement;
  private readonly optionsSlot: HTMLElement;
  private readonly toolsSlot: HTMLElement;
  private readonly endTray = new EndTray((intent) => this.emit(intent));
  private readonly historySlot: HTMLElement;
  private readonly history = new BattleHistoryTray();
  private look: BoardLook;
  private scene: TacticsScene | null = null;
  private stopListening: Unsubscribe | null = null;
  private opening: BattleOpening | null = null;
  private endingScript: EndingScript | null = null;
  private ending: BattleEnding | null = null;
  /** The last fighter to fall, for the ending to show; nobody once a side has left the field. */
  private lastFallen: BattleFighterId | null = null;

  constructor(root: HTMLElement, makeEngine: EngineFactory, look: BoardLook) {
    this.look = look;
    this.viewport = new BattleViewport(makeEngine, look.stage, root.ownerDocument);
    // The bar is drawn again whenever what it shows changes; the look's picker, the options and the tools move into each new bar, keeping their state.
    this.lookSlot = el("div", { className: "battle-look-slot" });
    this.optionsSlot = el("div", { className: "battle-options-slot" });
    this.toolsSlot = el("div", { className: "battle-options-slot trays-left" });
    this.historySlot = el("div", { className: "battle-options-slot trays-left" });
    this.slots = {
      bar: el("div", { className: "battle-bar-slot" }),
      panel: el("div", { className: "side-slot first" }),
      hint: el("div", { className: "battle-hint-slot" }),
      banner: el("div", { className: "tactics-banner-slot" }),
    };
    const { canvas, tags, frameRate } = this.viewport;
    this.element = el("div", { className: "battle-screen tactics in-kit", attrs: { "data-state": "loading", "data-testid": "hex-battle" } }, canvas, tags, this.slots.bar, this.slots.panel, this.slots.hint, this.slots.banner, frameRate);
    root.append(this.element);
    this.viewport.attach({ click: (x, y) => this.clickAt(x, y), key: (code) => this.key(code), holdable: [GROUND_KEY] });
  }

  /** The board as drawn now. */
  get stage(): GridStage {
    return this.viewport.stage;
  }

  /** Lets the player choose how the battle is drawn, among these looks from now on: the one of the same name as the last is worn at once. `remember` keeps the choice. */
  offerLooks(looks: readonly BoardLook[], remember: (id: string) => void): void {
    const wear = (id: string) => {
      const look = looks.find((each) => each.id === id);
      if (look) this.wear(look);
    };
    wear(this.look.id);
    const picker = new StylePicker(looks, this.look.id, (id) => {
      wear(id);
      remember(id);
    });
    this.lookSlot.replaceChildren(picker.element);
  }

  /** Opens the battle with a splash and a flight over the board; without this, it starts at once. */
  openWith(script: OpeningScript): void {
    this.opening = new BattleOpening(this.element, script);
    this.element.setAttribute("data-opening", this.opening.stage);
  }

  /** Ends the battle with a splash over its last fall; without this, its banner shows at once. */
  endWith(script: EndingScript): void {
    this.endingScript = script;
  }

  /** Puts options that have nothing to do with this battle, such as those of the whole game, in its bar. */
  offerOptions(...options: readonly HTMLElement[]): void {
    this.optionsSlot.replaceChildren(...options);
  }

  /** Starts drawing this battle and passing it what the player does. */
  connect(scene: TacticsScene): void {
    this.scene = scene;
    this.stopListening = scene.battle.listen((event) => this.hear(event));
    this.expectEverybody(scene);
    this.viewport.run((seconds) => this.frame(seconds));
    this.viewport.canvas.focus();
  }

  show(model: TacticalViewModel): void {
    this.element.setAttribute("data-phase", model.phase);
    if (model.banner) this.end(model.banner);
    this.showEndTray(model.endByHand);
    if (model.history) this.offerHistory(model.history);
    this.put("bar", [model.title, model.heading, model.turn, model.actions, model.retreat], () => this.bar(model));
    this.put("panel", [model.fighters, model.enemiesLabel, model.warbandName], () => this.panel(model));
    this.put("hint", [model.hint, model.notice, model.strikeLine], () =>
      el(
        "div",
        { className: "tactics-lines" },
        model.strikeLine ? el("p", { className: "tactics-strike", attrs: { "data-testid": "strike-line", role: "log" } }, model.strikeLine) : null,
        el("p", { className: `battle-hint${model.notice ? " notice" : ""}`, attrs: { "data-testid": "hint", role: "status" } }, model.notice ?? model.hint),
      ));
    this.put("banner", [model.banner], () => (model.banner ? this.banner(model.banner) : el("span")));
  }

  dispose(): void {
    this.stopListening?.();
    this.opening?.dispose();
    this.ending?.dispose();
    this.viewport.dispose();
    this.element.remove();
  }

  /** One frame: the battle moves on, the board and its lit cells are drawn, and the tags follow their fighters. */
  frame(seconds: number): void {
    this.viewport.tick(seconds);
    const scene = this.scene;
    if (!scene) return;
    const { battle } = scene;
    // The battle waits while its end is being picked, so that nobody falls meanwhile.
    if (!this.endTray.isOpen && !this.history.isOpen) battle.frame(seconds);
    battle.lookOverGround(this.viewport.isHeld(GROUND_KEY));
    const shown = battle.shown;
    this.playOpening(seconds, shown.board);
    this.playEnding(seconds, shown.board);
    scene.follow?.(shown);
    const state = this.look.boardAs ? { ...shown, board: this.look.boardAs(shown.board) } : shown;
    this.viewport.stage.draw({ state, chosen: battle.selection, props: scene.props, sideIndex: (sideId) => battle.sideIndex(sideId), figureOf: (fighter) => this.figureOf(fighter) });
    this.viewport.stage.drawCells(scene.space, battle.highlights);
    const { aims } = battle.highlights;
    const aimAt = (fighter: BattleFighter) => aims.find((aim) => aim.fighterId === fighter.id);
    const tagged = shown.fighters.filter((fighter) => battle.selection.has(fighter.id) || aimAt(fighter));
    this.viewport.placeTags(tagged, (fighter) => `${fighter.name} ${fighter.woundsLeft}/${fighter.wounds} ${oddsLabel(aimAt(fighter))}`, (fighter) => {
      const aim = aimAt(fighter);
      return [`${fighter.name} `, woundMeter(fighter.woundsLeft, fighter.wounds), ...(aim ? [el("span", { className: "tag-odds", attrs: { "data-testid": "hit-chance", title: oddsTitle(aim) } }, oddsLabel(aim))] : [])];
    });
    this.viewport.stage.render();
    const readiness = this.viewport.stage.isReady ? "ready" : "loading";
    if (this.element.getAttribute("data-state") !== readiness) this.element.setAttribute("data-state", readiness);
    this.element.toggleAttribute("data-expecting", this.viewport.stage.isExpecting);
  }

  /** The opening's part of a frame, while there is one: `data-opening` says how far it is, and hides the panels until it is over. */
  private playOpening(seconds: number, board: Board): void {
    if (!this.opening) return;
    this.opening.frame(seconds, this.viewport.stage, board, this.viewport.width / this.viewport.height);
    if (this.element.getAttribute("data-opening") !== this.opening.stage) this.element.setAttribute("data-opening", this.opening.stage);
    if (!this.opening.isGone) return;
    this.opening.dispose();
    this.opening = null;
  }

  /** Starts the ending of a battle that is over. */
  private end({ won }: TacticalBanner): void {
    if (this.ending || !this.endingScript) return;
    const fallen = this.scene?.battle.state.battle.fighters.find((fighter) => fighter.id === this.lastFallen);
    this.ending = new BattleEnding(this.element, this.endingScript, { won, fallenAt: fallen?.at ?? null });
    this.element.setAttribute("data-ending", this.ending.stage);
  }

  /** The ending's part of a frame, once there is one: `data-ending` says how far it is, and hides the panels, and the banner until the outcome is told. */
  private playEnding(seconds: number, board: Board): void {
    if (!this.ending) return;
    this.ending.frame(seconds, this.viewport.stage, board, this.viewport.width / this.viewport.height);
    if (this.element.getAttribute("data-ending") !== this.ending.stage) this.element.setAttribute("data-ending", this.ending.stage);
  }

  /** The tool that ends the battle by hand, where the player has it. */
  private showEndTray(model: TacticalViewModel["endByHand"]): void {
    const { element } = this.endTray;
    if (!model) {
      this.endTray.close();
      element.remove();
      return;
    }
    this.endTray.show(model);
    if (!this.toolsSlot.contains(element)) this.toolsSlot.append(element);
  }

  private hear(event: TacticalSessionEvent): void {
    this.stage.announce(event);
    if (event.type === "fighterDown") this.lastFallen = event.fighterId;
    if (event.type === "retreated" || event.type === "wentBack") this.lastFallen = null;
    if (event.type === "wentBack") this.takeBackEnding();
  }

  /** The battle isn't over after all: the player went back in it. */
  private takeBackEnding(): void {
    this.ending?.dispose();
    this.ending = null;
    this.element.removeAttribute("data-ending");
  }

  /** The way back to earlier moments, drawn again only when there are others: a list being read stays as it is. */
  private offerHistory(model: BattleHistoryModel): void {
    if (!this.changed("history", [model])) return;
    this.history.render(model, (intent) => this.emit(intent));
    this.historySlot.replaceChildren(this.history.element);
  }

  /** Draws the battle this way from now on; it goes on as it was, seen from the same spot. */
  wear(look: BoardLook): void {
    if (look === this.look) return;
    this.look = look;
    this.figures.clear();
    this.viewport.restage(look.stage);
    if (this.scene) this.expectEverybody(this.scene);
  }

  /** Has the stage make everybody ready who is still to be set down or seen, enemies too. */
  private expectEverybody({ battle }: TacticsScene): void {
    const { reserve, battle: { fighters } } = battle.state;
    this.stage.expect([...new Set([...reserve, ...fighters].flatMap((fighter) => this.figureOf(fighter) ?? []))]);
  }

  private figureOf(fighter: BattleFighter): FighterFigure | null {
    const scene = this.scene as TacticsScene;
    const key = [fighter.sideId, fighter.recruitId, ...(fighter.lastingInjuries ?? [])].join("/");
    if (!this.figures.has(key)) {
      const warbandTypeId = scene.battle.shown.sides.find((side) => side.id === fighter.sideId)?.warbandTypeId ?? "";
      const fitOf = (partId: string) => scene.parts.find((part) => part.id === partId)?.fit ?? null;
      const kind = scene.battle.kindOf(fighter);
      this.figures.set(key, this.look.figureOf({ fighter, warbandTypeId, figure: kind?.figure ?? null, look: kind?.look ?? null, fitOf }));
    }
    return this.figures.get(key) ?? null;
  }

  private emit(intent: TacticalIntent): void {
    this.scene?.battle.handle(intent);
  }

  /** A click on a fighter of the board picks it; anywhere else on the board picks the cell there. */
  private clickAt(x: number, y: number): void {
    const scene = this.scene;
    if (!scene) return;
    const picked = this.viewport.stage.pick(x, y, this.viewport.width, this.viewport.height, scene.battle.shown.fighters);
    if (!picked) return;
    if ("fighterId" in picked) this.emit({ type: "pointAtFighter", fighterId: picked.fighterId });
    else this.emit({ type: "pointAtCell", at: picked.ground });
  }

  /** Enter or Space ends the activation of the fighter acting. */
  private key(code: string): boolean {
    if (code !== "Enter" && code !== "Space") return false;
    this.emit({ type: "endActivation" });
    return true;
  }

  /** Swaps a part of the screen only when what it shows changed, so a click is never lost to a redraw. */
  private put(slot: keyof TacticsScreen["slots"], shows: readonly unknown[], draw: () => HTMLElement): void {
    if (this.changed(slot, shows)) this.slots[slot].replaceChildren(draw());
  }

  /** Whether a part of the screen shows something else than when it was last asked about. */
  private changed(part: string, shows: readonly unknown[]): boolean {
    const key = JSON.stringify(shows);
    if (this.drawn.get(part) === key) return false;
    this.drawn.set(part, key);
    return true;
  }

  private bar(model: TacticalViewModel): HTMLElement {
    return el(
      "header",
      { className: "battle-bar" },
      this.toolsSlot,
      this.historySlot,
      el("span", { className: "battle-title" }, model.title),
      el("span", { className: "tactics-heading", attrs: { "data-testid": "round" } }, model.heading),
      model.turn ? el("span", { className: `tactics-turn${model.yourTurn ? " yours" : ""}`, attrs: { "data-testid": "turn" } }, model.turn) : null,
      this.lookSlot,
      el("span", { className: "grow" }),
      this.optionsSlot,
      model.retreat ? this.action(model.retreat, "plain-button") : null,
      ...model.actions.map((action, index) => this.action(action, index === model.actions.length - 1 ? "fight-button" : "plain-button")),
    );
  }

  private panel(model: TacticalViewModel): HTMLElement {
    const colour = SIDE_COLOURS[0] as string;
    return el(
      "section",
      { className: "side-panel", attrs: { "aria-label": "Your fighters", style: `--side: ${colour}` } },
      el("div", { className: "side-head" }, el("span", { className: "side-crest", attrs: { "aria-hidden": "true" } }), el("div", { className: "stack" }, el("span", { className: "side-title" }, "Your band"), el("span", { className: "side-warband" }, model.warbandName))),
      el("div", { className: "fighter-chips" }, ...model.fighters.map((fighter) => this.fighterChip(fighter))),
      el("p", { className: "tactics-enemies", attrs: { "data-testid": "enemies" } }, model.enemiesLabel),
    );
  }

  private fighterChip(fighter: TacticalFighterCard): HTMLElement {
    const intent = fighter.intent;
    return el(
      "button",
      {
        className: `fighter-chip tactics-chip standing-${fighter.standing}${fighter.chosen ? " chosen" : ""}${fighter.standing === "down" ? " activity-down" : ""}`,
        attrs: { type: "button", title: fighter.weapons.length > 0 ? `${fighter.kind}: ${fighter.weapons.join(", ")}` : fighter.kind, "data-fighter": fighter.id, "aria-pressed": String(fighter.chosen), ...(intent ? {} : { disabled: "" }) },
        onClick: () => intent && this.emit(intent),
      },
      el("span", { className: "chip-name" }, fighter.name),
      woundMeter(fighter.woundsLeft, fighter.wounds, "chip-wounds"),
      el("span", { className: "chip-doing" }, fighter.status),
    );
  }

  private banner(banner: TacticalBanner): HTMLElement {
    return el(
      "div",
      { className: "box tactics-banner", attrs: { "data-testid": "banner", role: "dialog", "aria-label": banner.title } },
      // The ending's splash says it already.
      this.ending ? null : el("h2", { className: "fell big" }, banner.title),
      el("p", { className: "tactics-banner-detail" }, banner.detail),
      el("div", { className: "tactics-banner-actions" }, banner.goBack && this.action(banner.goBack, "button"), this.action(banner.leave, "button button-primary", () => this.leave(banner.leave.intent))),
    );
  }

  /** Leaves the field, which goes dark first. */
  private leave(intent: TacticalIntent): void {
    if (this.ending) this.ending.leave(() => this.emit(intent));
    else this.emit(intent);
  }

  private action(action: TacticalAction, className: string, onClick = () => this.emit(action.intent)): HTMLElement {
    return el("button", { className, attrs: { type: "button", ...(action.enabled ? {} : { disabled: "", title: action.reason ?? "" }) }, onClick }, action.label);
  }
}

/** The chance each attack of the strike on offer hits, as the tag over its target shows it. */
function oddsLabel(aim: Aim | undefined): string {
  return aim ? `${Math.round(aim.odds.hitChance * PERCENT)}%` : "";
}

/** The strike on offer in full, for a pointer resting on the tag. */
function oddsTitle({ odds }: Aim): string {
  return `${odds.weapon.name}: ${odds.attacks} attacks, each hits ${oddsLabel({ fighterId: "", odds })}, ${odds.damage} wounds a hit, ${odds.criticalDamage} a critical`;
}
